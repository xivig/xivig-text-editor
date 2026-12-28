import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  WidgetType,
} from '@codemirror/view';
import { Extension, RangeSetBuilder, StateEffect } from '@codemirror/state';
import { useLspStore } from '../../../lsp/lspStore';

const refreshRustTypeHintsEffect = StateEffect.define<boolean>();

export interface RustTypeHint {
  /** Character offset in the document right after the variable identifier */
  pos: number;
  /** 1-based line number */
  line: number;
  /** Variable name being annotated */
  name: string;
  /** Inferred Rust type without leading ": " */
  type: string;
  /** Binding kind */
  kind: 'let' | 'for';
}

const MAX_HINT_DOC_LENGTH = 250_000;
const INT_SUFFIX_RE = /^-?[\d_]+(i8|i16|i32|i64|i128|isize|u8|u16|u32|u64|u128|usize)$/;
const FLOAT_SUFFIX_RE = /^-?[\d_]+(?:\.[\d_]+)?(?:[eE][+-]?[\d_]+)?(f32|f64)$/;
const HEX_BIN_OCT_RE = /^-?0[xXbBoO][\da-fA-F_]+(i8|i16|i32|i64|i128|isize|u8|u16|u32|u64|u128|usize)?$/;
const FLOAT_LITERAL_RE = /^-?[\d_]+(?:\.[\d_]+(?:[eE][+-]?[\d_]+)?|[eE][+-]?[\d_]+)$/;
const INT_LITERAL_RE = /^-?[\d_]+$/;
const BYTE_CHAR_RE = /^b'(?:\\.|[^'\\])'$/;
const CHAR_LITERAL_RE = /^'(?:\\.|[^'\\])'$/;
const RAW_STRING_RE = /^r(#*)"[\s\S]*"\1$/;
const RAW_BYTE_STRING_RE = /^br(#*)"[\s\S]*"\1$/;
const BYTE_STRING_RE = /^b"(?:\\.|[^"\\])*"$/;
const STRING_LITERAL_RE = /^"(?:\\.|[^"\\])*"$/;

function stripTrailingComment(line: string): string {
  let inDouble = false;
  let inSingle = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
    } else if (ch === "'" && i + 1 < line.length) {
      // Only enter char literal if it closes shortly (avoids lifetimes like 'a)
      if (line[i + 1] === '\\' && line[i + 3] === "'") {
        i += 3;
      } else if (line[i + 2] === "'") {
        i += 2;
      }
    } else if (ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

function splitTopLevel(expr: string, sep: string): string[] {
  const parts: string[] = [];
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let depthAngle = 0;
  let inDouble = false;
  let inSingle = false;
  let start = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
    } else if (ch === "'" && (expr[i + 2] === "'" || (expr[i + 1] === '\\' && expr[i + 3] === "'"))) {
      inSingle = true;
    } else if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);
    else if (ch === '<' && expr[i + 1] !== '=') depthAngle++;
    else if (ch === '>' && prev !== '-') depthAngle = Math.max(0, depthAngle - 1);
    else if (
      ch === sep &&
      depthParen === 0 &&
      depthBracket === 0 &&
      depthBrace === 0 &&
      depthAngle === 0
    ) {
      parts.push(expr.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = expr.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function unwrapOuterParens(expr: string): string {
  let e = expr.trim();
  while (e.startsWith('(') && e.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < e.length; i++) {
      if (e[i] === '(') depth++;
      else if (e[i] === ')') {
        depth--;
        if (depth === 0 && i < e.length - 1) {
          wrapsAll = false;
          break;
        }
      }
    }
    if (!wrapsAll) break;
    // Do not unwrap tuple literals like (1, 2)
    if (splitTopLevel(e.slice(1, -1), ',').length > 1) break;
    e = e.slice(1, -1).trim();
  }
  return e;
}

function extractBalancedInner(expr: string, openIdx: number, openCh: string, closeCh: string): string | null {
  if (openIdx < 0 || expr[openIdx] !== openCh) return null;
  let depth = 0;
  let inDouble = false;
  for (let i = openIdx; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
    } else if (ch === openCh) {
      depth++;
    } else if (ch === closeCh) {
      depth--;
      if (depth === 0) return expr.slice(openIdx + 1, i);
    }
  }
  return null;
}

function extractGenericInner(ty: string, wrapper: string): string | null {
  const prefix = `${wrapper}<`;
  if (!ty.startsWith(prefix) || !ty.endsWith('>')) return null;
  return ty.slice(prefix.length, -1).trim();
}

function findTopLevelAsCast(expr: string): string | null {
  let depth = 0;
  let inDouble = false;
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === '"') inDouble = true;
    else if (ch === ')' || ch === ']' || ch === '}') depth++;
    else if (ch === '(' || ch === '[' || ch === '{') depth = Math.max(0, depth - 1);
    else if (depth === 0 && expr.slice(i, i + 4) === ' as ') {
      const target = expr.slice(i + 4).trim();
      if (/^[&a-zA-Z0-9_<>,\s[\]();']+$/.test(target)) {
        return target;
      }
    }
  }
  return null;
}

function findLastTopLevelMethodCall(expr: string): { receiver: string; method: string; turbofish: string | null; args: string | null } | null {
  let depth = 0;
  let inDouble = false;
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === '"') inDouble = true;
    else if (ch === ')' || ch === ']' || ch === '}') depth++;
    else if (ch === '(' || ch === '[' || ch === '{') depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === '.' && prev !== '.' && expr[i + 1] !== '.') {
      const receiver = expr.slice(0, i).trim();
      const tail = expr.slice(i + 1).trim();
      if (!receiver) return null;

      // .await
      if (tail === 'await') {
        return { receiver, method: 'await', turbofish: null, args: null };
      }

      // .method::<T>(args) or .method(args)
      const m = tail.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:::<([^>]*)>)?\(/);
      if (m) {
        const parenIdx = tail.indexOf('(');
        const inner = extractBalancedInner(tail, parenIdx, '(', ')');
        if (inner !== null && parenIdx + inner.length + 2 === tail.length) {
          return {
            receiver,
            method: m[1],
            turbofish: m[2] ? m[2].trim() : null,
            args: inner.trim(),
          };
        }
      }
      return null;
    }
  }
  return null;
}

function isSimplePathType(ty: string): boolean {
  return /^[A-Z][a-zA-Z0-9_]*(?:::[A-Z][a-zA-Z0-9_]*)?(?:<.+>)?$/.test(ty);
}

interface FnSignatureInfo {
  returnType: string;
  isAsync: boolean;
}

/**
 * Collects function return types in the file so calls like `let x = compute();`
 * and `let y = fetch_data().await;` resolve cleanly without rust-analyzer.
 */
function collectFunctionSignatures(lines: string[]): Map<string, FnSignatureInfo> {
  const fns = new Map<string, FnSignatureInfo>();
  const fnRe = /(?:pub(?:\([^)]*\))?\s+)?(?:(async)\s+)?(?:unsafe\s+)?(?:const\s+)?fn\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:<[^>]*>)?\s*\(/;

  for (let i = 0; i < lines.length; i++) {
    const clean = stripTrailingComment(lines[i]).trim();
    if (!clean.includes('fn ')) continue;
    const match = clean.match(fnRe);
    if (!match) continue;

    // Gather signature header across up to 4 lines until `{` or `;`
    let sig = clean;
    let j = i;
    while (!sig.includes('{') && !sig.includes(';') && j + 1 < lines.length && j - i < 4) {
      j++;
      sig += ' ' + stripTrailingComment(lines[j]).trim();
    }

    const retMatch = sig.match(/->\s*([^\{;]+?)(?:\s+where\b|\s*\{|\s*;|$)/);
    if (retMatch) {
      const returnType = retMatch[1].trim();
      if (returnType) {
        fns.set(match[2], { returnType, isAsync: Boolean(match[1]) });
      }
    }
  }

  return fns;
}

/**
 * Lightweight local Rust type inference for `let` and `for` bindings.
 */
export function inferRustExpressionType(
  rawExpr: string,
  env: Map<string, string>,
  fns: Map<string, FnSignatureInfo>
): string | null {
  const expr = unwrapOuterParens(rawExpr).replace(/;$/, '').trim();
  if (!expr) return null;

  // 1. Cast: `expr as Type`
  const castTarget = findTopLevelAsCast(expr);
  if (castTarget) return castTarget;

  // 2. Method calls & .await (checked before literals/references so `"hi".to_string()` resolves to String)
  const call = findLastTopLevelMethodCall(expr);
  if (call) {
    const recvType = inferRustExpressionType(call.receiver, env, fns);
    switch (call.method) {
      case 'await': {
        if (recvType) {
          const fut = extractGenericInner(recvType, 'Future');
          if (fut) return fut;
          if (recvType.startsWith('impl Future<Output = ') && recvType.endsWith('>')) {
            return recvType.slice('impl Future<Output = '.length, -1).trim();
          }
        }
        return null;
      }
      case 'to_string':
      case 'to_owned':
      case 'to_uppercase':
      case 'to_lowercase':
      case 'replace':
      case 'replacen':
      case 'trim_matches':
        if (call.method === 'trim_matches') return '&str';
        return 'String';
      case 'as_str':
      case 'trim':
      case 'trim_start':
      case 'trim_end':
        return '&str';
      case 'len':
      case 'count':
      case 'capacity':
      case 'chars_count':
        return 'usize';
      case 'is_empty':
      case 'is_some':
      case 'is_none':
      case 'is_ok':
      case 'is_err':
      case 'contains':
      case 'starts_with':
      case 'ends_with':
      case 'is_ascii':
      case 'eq_ignore_ascii_case':
        return 'bool';
      case 'parse':
        return call.turbofish ? `Result<${call.turbofish}, _>` : 'Result<_, _>';
      case 'collect':
        return call.turbofish || 'Vec<_>';
      case 'clone':
        return recvType;
      case 'unwrap':
      case 'expect':
      case 'unwrap_or':
      case 'unwrap_or_else':
      case 'unwrap_or_default': {
        if (recvType) {
          const opt = extractGenericInner(recvType, 'Option');
          if (opt) return opt;
          const res = extractGenericInner(recvType, 'Result');
          if (res) {
            const okPart = splitTopLevel(res, ',')[0];
            if (okPart) return okPart;
          }
        }
        if (call.args && call.method === 'unwrap_or') {
          return inferRustExpressionType(call.args, env, fns);
        }
        return null;
      }
      case 'ok': {
        if (recvType) {
          const res = extractGenericInner(recvType, 'Result');
          if (res) {
            const okPart = splitTopLevel(res, ',')[0];
            if (okPart) return `Option<${okPart}>`;
          }
        }
        return 'Option<_>';
      }
      case 'err': {
        if (recvType) {
          const res = extractGenericInner(recvType, 'Result');
          if (res) {
            const parts = splitTopLevel(res, ',');
            if (parts[1]) return `Option<${parts[1]}>`;
          }
        }
        return 'Option<_>';
      }
      case 'as_ref': {
        if (recvType) {
          const opt = extractGenericInner(recvType, 'Option');
          if (opt) return `Option<&${opt}>`;
          const res = extractGenericInner(recvType, 'Result');
          if (res) {
            const parts = splitTopLevel(res, ',');
            if (parts.length === 2) return `Result<&${parts[0]}, &${parts[1]}>`;
          }
          return `&${recvType}`;
        }
        return null;
      }
      case 'as_bytes':
        return '&[u8]';
      case 'chars':
        return 'Chars';
      case 'bytes':
        return 'Bytes';
      case 'lines':
        return 'Lines';
      case 'iter':
        if (recvType) {
          const vec = extractGenericInner(recvType, 'Vec');
          if (vec) return `Iter<${vec}>`;
        }
        return null;
      case 'get': {
        if (recvType) {
          const vec = extractGenericInner(recvType, 'Vec');
          if (vec) return `Option<&${vec}>`;
          const map = extractGenericInner(recvType, 'HashMap') || extractGenericInner(recvType, 'BTreeMap');
          if (map) {
            const parts = splitTopLevel(map, ',');
            if (parts[1]) return `Option<&${parts[1]}>`;
          }
        }
        return 'Option<&_>';
      }
      case 'first':
      case 'last': {
        if (recvType) {
          const vec = extractGenericInner(recvType, 'Vec');
          if (vec) return `Option<&${vec}>`;
        }
        return null;
      }
      case 'pop': {
        if (recvType) {
          const vec = extractGenericInner(recvType, 'Vec');
          if (vec) return `Option<${vec}>`;
        }
        return null;
      }
      case 'to_vec': {
        if (recvType?.startsWith('&[') && recvType.endsWith(']')) {
          return `Vec<${recvType.slice(2, -1)}>`;
        }
        return 'Vec<_>';
      }
      default: {
        const fnInfo = fns.get(call.method);
        if (fnInfo) {
          return fnInfo.isAsync ? `impl Future<Output = ${fnInfo.returnType}>` : fnInfo.returnType;
        }
        return null;
      }
    }
  }

  // 3. References: `&mut expr`, `&expr`
  if (expr.startsWith('&mut ')) {
    const inner = inferRustExpressionType(expr.slice(5), env, fns);
    if (inner === '&str') return '&mut str';
    return inner ? `&mut ${inner}` : null;
  }
  if (expr.startsWith('&') && !expr.startsWith('&&')) {
    const inner = inferRustExpressionType(expr.slice(1), env, fns);
    if (!inner) return null;
    if (inner === 'String') return '&String';
    return `&${inner}`;
  }

  // 4. Literals
  if (expr === 'true' || expr === 'false') return 'bool';
  if (expr === '()') return '()';
  if (BYTE_CHAR_RE.test(expr)) return 'u8';
  if (CHAR_LITERAL_RE.test(expr)) return 'char';
  if (RAW_BYTE_STRING_RE.test(expr) || BYTE_STRING_RE.test(expr)) return '&[u8]';
  if (RAW_STRING_RE.test(expr) || STRING_LITERAL_RE.test(expr)) return '&str';

  const intSuffix = expr.match(INT_SUFFIX_RE);
  if (intSuffix) return intSuffix[1];
  const floatSuffix = expr.match(FLOAT_SUFFIX_RE);
  if (floatSuffix) return floatSuffix[1];
  const hexBinOct = expr.match(HEX_BIN_OCT_RE);
  if (hexBinOct) return hexBinOct[1] || 'i32';
  if (FLOAT_LITERAL_RE.test(expr)) return 'f64';
  if (INT_LITERAL_RE.test(expr)) return 'i32';

  // 5. Ranges: `0..=10`, `0..10`
  if (/^[\w\d_]+\s*\.\.=\s*[\w\d_]+$/.test(expr)) {
    const lhs = expr.split('..=')[0].trim();
    const t = inferRustExpressionType(lhs, env, fns) || 'i32';
    return `RangeInclusive<${t}>`;
  }
  if (/^[\w\d_]+\s*\.\.\s*[\w\d_]+$/.test(expr)) {
    const lhs = expr.split('..')[0].trim();
    const t = inferRustExpressionType(lhs, env, fns) || 'i32';
    return `Range<${t}>`;
  }

  // 6. Common macros
  if (/^format!\s*\(/.test(expr)) return 'String';
  if (/^vec!\s*[\[(]/.test(expr)) {
    const openerIdx = expr.search(/[\[(]/);
    const openCh = expr[openerIdx];
    const closeCh = openCh === '[' ? ']' : ')';
    const inner = extractBalancedInner(expr, openerIdx, openCh, closeCh);
    if (inner !== null) {
      const trimmed = inner.trim();
      if (!trimmed) return 'Vec<_>';
      const semiParts = splitTopLevel(trimmed, ';');
      const firstElem = semiParts.length === 2 ? semiParts[0] : splitTopLevel(trimmed, ',')[0];
      const elemType = firstElem ? inferRustExpressionType(firstElem, env, fns) : null;
      return `Vec<${elemType || '_'}>`;
    }
    return 'Vec<_>';
  }
  if (/^matches!\s*\(/.test(expr)) return 'bool';
  if (/^include_str!\s*\(/.test(expr)) return '&str';
  if (/^include_bytes!\s*\(/.test(expr)) return '&[u8]';
  if (/^env!\s*\(/.test(expr)) return '&str';
  if (/^option_env!\s*\(/.test(expr)) return 'Option<&str>';
  if (/^stringify!\s*\(/.test(expr)) return '&str';
  if (/^concat!\s*\(/.test(expr)) return '&str';

  // 7. Tuples: `(a, b, ...)`
  if (expr.startsWith('(') && expr.endsWith(')')) {
    const inner = extractBalancedInner(expr, 0, '(', ')');
    if (inner !== null && inner.length + 2 === expr.length) {
      const parts = splitTopLevel(inner, ',');
      if (parts.length >= 2) {
        const types = parts.map((p) => inferRustExpressionType(p, env, fns) || '_');
        if (types.some((t) => t !== '_')) {
          return `(${types.join(', ')})`;
        }
      }
    }
  }

  // 8. Arrays: `[a, b, c]` or `[0; 10]`
  if (expr.startsWith('[') && expr.endsWith(']')) {
    const inner = extractBalancedInner(expr, 0, '[', ']');
    if (inner !== null && inner.length + 2 === expr.length) {
      const semi = splitTopLevel(inner, ';');
      if (semi.length === 2) {
        const elemType = inferRustExpressionType(semi[0], env, fns) || '_';
        return `[${elemType}; ${semi[1].trim()}]`;
      }
      const items = splitTopLevel(inner, ',');
      if (items.length > 0) {
        const elemType = inferRustExpressionType(items[0], env, fns) || '_';
        return `[${elemType}; ${items.length}]`;
      }
    }
  }

  // 9. Option / Result constructors
  if (expr === 'None') return 'Option<_>';
  if (expr.startsWith('Some(') && expr.endsWith(')')) {
    const inner = extractBalancedInner(expr, 4, '(', ')');
    const t = inner !== null ? inferRustExpressionType(inner, env, fns) : null;
    return `Option<${t || '_'}>`;
  }
  if (expr.startsWith('Ok(') && expr.endsWith(')')) {
    const inner = extractBalancedInner(expr, 2, '(', ')');
    const t = inner !== null ? inferRustExpressionType(inner, env, fns) : null;
    return `Result<${t || '_'}, _>`;
  }
  if (expr.startsWith('Err(') && expr.endsWith(')')) {
    const inner = extractBalancedInner(expr, 3, '(', ')');
    const e = inner !== null ? inferRustExpressionType(inner, env, fns) : null;
    return `Result<_, ${e || '_'}>`;
  }

  // 10. Smart pointers & standard constructors
  const ptrMatch = expr.match(/^(Box|Rc|Arc|Mutex|RwLock|RefCell|Cell)::new\(/);
  if (ptrMatch) {
    const inner = extractBalancedInner(expr, expr.indexOf('('), '(', ')');
    const t = inner !== null ? inferRustExpressionType(inner, env, fns) : null;
    return `${ptrMatch[1]}<${t || '_'}>`;
  }
  if (/^String::(?:from|new|with_capacity)\(/.test(expr)) return 'String';
  if (/^PathBuf::(?:from|new)\(/.test(expr)) return 'PathBuf';
  if (/^Vec::(?:new|with_capacity)\(/.test(expr)) return 'Vec<_>';
  if (/^(HashMap|BTreeMap)::(?:new|with_capacity)\(/.test(expr)) return `${expr.split('::')[0]}<_, _>`;
  if (/^(HashSet|BTreeSet)::(?:new|with_capacity)\(/.test(expr)) return `${expr.split('::')[0]}<_>`;
  if (/^Duration::(?:from_secs|from_millis|from_micros|from_nanos|new)\(/.test(expr)) return 'Duration';
  if (/^Instant::now\(/.test(expr)) return 'Instant';

  // 11. Associated constructors: `Type::new(...)`, `Type::default()`, `Type::from(...)`
  const assocMatch = expr.match(/^([A-Z][a-zA-Z0-9_]*)::(?:new|default|from|with_capacity)\(/);
  if (assocMatch) {
    return assocMatch[1];
  }

  // 12. Struct literal: `User { ... }`
  const structLit = expr.match(/^([A-Z][a-zA-Z0-9_]*)\s*\{/);
  if (structLit) {
    return structLit[1];
  }

  // 13. Enum variant: `Status::Active` or `Color::Rgb(...)`
  const enumVariant = expr.match(/^([A-Z][a-zA-Z0-9_]*)::[A-Z][a-zA-Z0-9_]*(?:\([^)]*\))?$/);
  if (enumVariant && isSimplePathType(enumVariant[1])) {
    return enumVariant[1];
  }

  // 14. Known free function call: `compute_total(...)`
  const fnCall = expr.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\(/);
  if (fnCall) {
    const parenIdx = fnCall[1].length;
    const inner = extractBalancedInner(expr, parenIdx, '(', ')');
    if (inner !== null && parenIdx + inner.length + 2 === expr.length) {
      const fnInfo = fns.get(fnCall[1]);
      if (fnInfo) {
        return fnInfo.isAsync ? `impl Future<Output = ${fnInfo.returnType}>` : fnInfo.returnType;
      }
    }
  }

  // 15. Known local variable propagation: `let b = a;`
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(expr)) {
    return env.get(expr) || null;
  }

  return null;
}

function inferForLoopElementType(
  iterExpr: string,
  env: Map<string, string>,
  fns: Map<string, FnSignatureInfo>
): string | null {
  const trimmed = iterExpr.trim();
  if (/^[\w\d_]+\s*\.\.=?\s*[\w\d_]+$/.test(trimmed)) {
    const lhs = trimmed.split(/\.\.=?/)[0].trim();
    return inferRustExpressionType(lhs, env, fns) || 'i32';
  }
  if (trimmed.endsWith('.lines()')) return '&str';
  if (trimmed.endsWith('.chars()')) return 'char';
  if (trimmed.endsWith('.bytes()')) return 'u8';

  const iterMethod = trimmed.match(/^(.+)\.(iter|iter_mut|into_iter)\(\)$/);
  if (iterMethod) {
    const recvType = inferRustExpressionType(iterMethod[1].trim(), env, fns);
    if (recvType) {
      const vec = extractGenericInner(recvType, 'Vec');
      if (vec) {
        return iterMethod[2] === 'iter'
          ? `&${vec}`
          : iterMethod[2] === 'iter_mut'
          ? `&mut ${vec}`
          : vec;
      }
    }
  }

  if (trimmed.startsWith('&mut ')) {
    const inner = inferRustExpressionType(trimmed.slice(5), env, fns);
    const vec = inner ? extractGenericInner(inner, 'Vec') : null;
    if (vec) return `&mut ${vec}`;
  } else if (trimmed.startsWith('&')) {
    const inner = inferRustExpressionType(trimmed.slice(1), env, fns);
    const vec = inner ? extractGenericInner(inner, 'Vec') : null;
    if (vec) return `&${vec}`;
  }

  const direct = inferRustExpressionType(trimmed, env, fns);
  if (direct) {
    const vec = extractGenericInner(direct, 'Vec');
    if (vec) return vec;
  }
  return null;
}

/**
 * Infers Rust inlay type hints across `source`, returning only hints whose
 * positions fall within `[fromOffset, toOffset]` when specified.
 */
export function inferRustTypeHints(
  source: string,
  fromOffset = 0,
  toOffset = source.length
): RustTypeHint[] {
  if (!source || source.length > MAX_HINT_DOC_LENGTH) return [];

  const lines = source.split('\n');
  const fns = collectFunctionSignatures(lines);
  const env = new Map<string, string>();
  const hints: RustTypeHint[] = [];

  let offset = 0;
  let inBlockComment = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineStart = offset;
    offset += rawLine.length + 1;

    if (lineStart > toOffset) break;

    let line = rawLine;
    if (inBlockComment) {
      const endIdx = line.indexOf('*/');
      if (endIdx === -1) continue;
      line = ' '.repeat(endIdx + 2) + line.slice(endIdx + 2);
      inBlockComment = false;
    }

    const blockStart = line.indexOf('/*');
    if (blockStart !== -1 && line.indexOf('*/', blockStart + 2) === -1) {
      line = line.slice(0, blockStart);
      inBlockComment = true;
    }

    const clean = stripTrailingComment(line);
    const trimmed = clean.trim();
    if (!trimmed) continue;

    // 1. Track explicit type annotations for variable propagation (do not emit hint)
    const explicitLet = clean.match(/^\s*let\s+(?:mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*([^=;]+)(?:=|$)/);
    if (explicitLet) {
      env.set(explicitLet[1], explicitLet[2].trim());
      continue;
    }

    // 2. Un-annotated `let [mut] ident = expr;`
    const letMatch = clean.match(/^(\s*let\s+(?:mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*))\s*=\s*(.+)$/);
    if (letMatch) {
      const ident = letMatch[2];
      if (ident === '_' || ident.startsWith('_') && ident.length === 1) continue;

      let rhs = letMatch[3].trim();
      // Skip multi-line blocks that don't finish or match/if expressions unless on single line
      if (rhs.endsWith(';')) rhs = rhs.slice(0, -1).trim();

      const inferred = inferRustExpressionType(rhs, env, fns);
      if (inferred) {
        env.set(ident, inferred);
        const pos = lineStart + letMatch[1].length;
        if (pos >= fromOffset && pos <= toOffset) {
          hints.push({
            pos,
            line: i + 1,
            name: ident,
            type: inferred,
            kind: 'let',
          });
        }
      }
      continue;
    }

    // 3. `for ident in expr {`
    const forMatch = clean.match(/^(\s*for\s+([a-zA-Z_][a-zA-Z0-9_]*))\s+in\s+([^\{]+)\{/);
    if (forMatch) {
      const ident = forMatch[2];
      if (ident === '_') continue;
      const elemType = inferForLoopElementType(forMatch[3], env, fns);
      if (elemType) {
        env.set(ident, elemType);
        const pos = lineStart + forMatch[1].length;
        if (pos >= fromOffset && pos <= toOffset) {
          hints.push({
            pos,
            line: i + 1,
            name: ident,
            type: elemType,
            kind: 'for',
          });
        }
      }
    }
  }

  return hints;
}

class RustTypeHintWidget extends WidgetType {
  constructor(readonly typeText: string) {
    super();
  }

  eq(other: RustTypeHintWidget) {
    return other.typeText === this.typeText;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-lsp-inlay-hint cm-rust-type-hint';
    span.textContent = `: ${this.typeText}`;
    Object.assign(span.style, {
      fontSize: '0.86em',
      opacity: '0.68',
      color: 'var(--xivig-text-dim, #7c8596)',
      userSelect: 'none',
      pointerEvents: 'none',
      fontStyle: 'italic',
      padding: '0 2px',
    });
    return span;
  }

  ignoreEvent() {
    return true;
  }
}

function isRustAnalyzerRunning(): boolean {
  const servers = useLspStore.getState().servers || [];
  return servers.some(
    (s) => s.status === 'running' && (s.languages?.some((l) => l.toLowerCase() === 'rust') ?? false)
  );
}

/**
 * CodeMirror 6 ViewPlugin that renders inline Rust type hints (`: i32`, `: String`, `: Vec<T>`, etc.)
 * automatically when rust-analyzer LSP is not running.
 */
export function createRustTypeHintsExtension(isRustFile: () => boolean): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private timer: ReturnType<typeof setTimeout> | null = null;

      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }

      update(update: ViewUpdate) {
        const forceRefresh = update.transactions.some((tr) =>
          tr.effects.some((e) => e.is(refreshRustTypeHintsEffect))
        );
        if (forceRefresh) {
          this.decorations = this.build(update.view);
          return;
        }
        if (update.docChanged) {
          // Immediately map existing hints so positions stay crisp while typing
          this.decorations = this.decorations.map(update.changes);
          if (this.timer) clearTimeout(this.timer);
          if (update.state.doc.length <= 25_000) {
            // Instant synchronous update on typical Rust source files
            this.decorations = this.build(update.view);
          } else {
            this.timer = setTimeout(() => {
              this.timer = null;
              try {
                update.view.dispatch({ effects: refreshRustTypeHintsEffect.of(true) });
              } catch {}
            }, 80);
          }
        } else if (update.viewportChanged) {
          this.decorations = this.build(update.view);
        }
      }

      build(view: EditorView): DecorationSet {
        if (!isRustFile() || isRustAnalyzerRunning() || view.state.doc.length > MAX_HINT_DOC_LENGTH) {
          return Decoration.none;
        }
        const source = view.state.doc.toString();
        const hints = inferRustTypeHints(source, view.viewport.from, view.viewport.to);
        if (hints.length === 0) return Decoration.none;

        const builder = new RangeSetBuilder<Decoration>();
        for (const hint of hints) {
          if (hint.pos >= 0 && hint.pos <= view.state.doc.length) {
            builder.add(
              hint.pos,
              hint.pos,
              Decoration.widget({
                widget: new RustTypeHintWidget(hint.type),
                side: 1,
              })
            );
          }
        }
        return builder.finish();
      }

      destroy() {
        if (this.timer) clearTimeout(this.timer);
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );
}
