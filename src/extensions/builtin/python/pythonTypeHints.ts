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

const refreshPythonTypeHintsEffect = StateEffect.define<boolean>();

export interface PythonTypeHint {
  /** Character offset in the document right after the variable identifier */
  pos: number;
  /** 1-based line number */
  line: number;
  /** Variable name being annotated */
  name: string;
  /** Inferred Python type without leading ": " */
  type: string;
  /** Binding kind */
  kind: 'assign' | 'for' | 'with';
}

interface PythonFnSignatureInfo {
  returnType: string;
  isAsync: boolean;
}

const MAX_HINT_DOC_LENGTH = 250_000;

const PY_INT_RE = /^-?(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*)$/;
const PY_FLOAT_RE = /^-?(?:\d[\d_]*\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*[eE][+-]?\d+)$/;
const PY_COMPLEX_RE = /^-?\d[\d_]*(?:\.\d[\d_]*)?[jJ]$/;
const PY_SINGLE_STR_RE = /^(?:[rRfFuU]|[fFrR]{2})?'(?:\\.|[^'\\])*'$/;
const PY_DOUBLE_STR_RE = /^(?:[rRfFuU]|[fFrR]{2})?"(?:\\.|[^"\\])*"$/;
const PY_BYTE_STR_RE = /^(?:[bB]|[bB][rR]|[rR][bB])(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")$/;

const PY_BUILTIN_RETURNS: Record<string, string> = {
  int: 'int',
  float: 'float',
  complex: 'complex',
  str: 'str',
  bool: 'bool',
  bytes: 'bytes',
  bytearray: 'bytearray',
  list: 'list',
  dict: 'dict',
  set: 'set',
  frozenset: 'frozenset',
  tuple: 'tuple',
  range: 'range',
  len: 'int',
  ord: 'int',
  id: 'int',
  hash: 'int',
  round: 'int|float',
  abs: 'int|float',
  sum: 'int|float',
  chr: 'str',
  hex: 'str',
  oct: 'str',
  bin: 'str',
  repr: 'str',
  input: 'str',
  format: 'str',
  ascii: 'str',
  any: 'bool',
  all: 'bool',
  isinstance: 'bool',
  issubclass: 'bool',
  hasattr: 'bool',
  callable: 'bool',
  sorted: 'list',
  reversed: 'Iterator',
  enumerate: 'enumerate',
  zip: 'zip',
  open: 'TextIO',
  type: 'type',
  Path: 'Path',
  PurePath: 'PurePath',
  Counter: 'Counter',
  defaultdict: 'defaultdict',
  deque: 'deque',
  timedelta: 'timedelta',
};

const PY_MODULE_RETURNS: Record<string, string> = {
  'json.loads': 'dict|list|Any',
  'json.dumps': 'str',
  're.compile': 'Pattern',
  're.match': 'Match|None',
  're.search': 'Match|None',
  're.fullmatch': 'Match|None',
  're.findall': 'list[str]',
  're.sub': 'str',
  're.split': 'list[str]',
  'os.getenv': 'str|None',
  'os.getcwd': 'str',
  'os.listdir': 'list[str]',
  'os.path.join': 'str',
  'os.path.exists': 'bool',
  'os.path.isfile': 'bool',
  'os.path.isdir': 'bool',
  'os.path.basename': 'str',
  'os.path.dirname': 'str',
  'os.path.abspath': 'str',
  'time.time': 'float',
  'time.monotonic': 'float',
  'time.perf_counter': 'float',
  'math.sqrt': 'float',
  'math.sin': 'float',
  'math.cos': 'float',
  'math.tan': 'float',
  'math.log': 'float',
  'math.floor': 'int',
  'math.ceil': 'int',
  'random.random': 'float',
  'random.randint': 'int',
  'random.randrange': 'int',
  'uuid.uuid4': 'UUID',
  'datetime.now': 'datetime',
  'datetime.utcnow': 'datetime',
  'datetime.strptime': 'datetime',
  'datetime.fromisoformat': 'datetime',
  'date.today': 'date',
  'Path.cwd': 'Path',
  'Path.home': 'Path',
  'asyncio.run': 'Any',
  'asyncio.sleep': 'Coroutine',
  'asyncio.gather': 'list',
  'logging.getLogger': 'Logger',
  'argparse.ArgumentParser': 'ArgumentParser',
  'pd.read_csv': 'DataFrame',
  'pd.read_json': 'DataFrame',
  'pd.read_excel': 'DataFrame',
  'pd.read_parquet': 'DataFrame',
  'pd.DataFrame': 'DataFrame',
  'pd.Series': 'Series',
  'np.array': 'ndarray',
  'np.zeros': 'ndarray',
  'np.ones': 'ndarray',
  'np.arange': 'ndarray',
  'np.linspace': 'ndarray',
  'np.empty': 'ndarray',
  'np.random.rand': 'ndarray',
  'requests.get': 'Response',
  'requests.post': 'Response',
  'requests.put': 'Response',
  'requests.patch': 'Response',
  'requests.delete': 'Response',
  'httpx.get': 'Response',
  'httpx.post': 'Response',
  'sqlite3.connect': 'Connection',
};

function stripTrailingPythonComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '#') return line.slice(0, i);
  }
  return line;
}

function splitTopLevel(expr: string, sep: string): string[] {
  const parts: string[] = [];
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let inSingle = false;
  let inDouble = false;
  let start = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);
    else if (ch === sep && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      parts.push(expr.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = expr.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function extractBalancedInner(expr: string, openIdx: number, openCh: string, closeCh: string): string | null {
  if (openIdx < 0 || expr[openIdx] !== openCh) return null;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = openIdx; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return expr.slice(openIdx + 1, i);
    }
  }
  return null;
}

function unwrapOuterParens(expr: string): string {
  let e = expr.trim();
  while (e.startsWith('(') && e.endsWith(')')) {
    const inner = extractBalancedInner(e, 0, '(', ')');
    if (inner === null || inner.length + 2 !== e.length) break;
    // Do not unwrap tuple literals like `(1, "a")` or `(1,)`
    if (splitTopLevel(inner, ',').length > 1 || inner.trim().endsWith(',')) break;
    e = inner.trim();
  }
  return e;
}

function extractGenericInner(ty: string, wrapper: string): string | null {
  const prefix = `${wrapper}[`;
  if (!ty.startsWith(prefix) || !ty.endsWith(']')) return null;
  return ty.slice(prefix.length, -1).trim();
}

function findLastTopLevelMethodCall(
  expr: string
): { receiver: string; method: string; args: string } | null {
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === ')') depthParen++;
    else if (ch === ']') depthBracket++;
    else if (ch === '}') depthBrace++;
    else if (ch === '(') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '{') depthBrace = Math.max(0, depthBrace - 1);
    else if (depthParen === 0 && depthBracket === 0 && depthBrace === 0 && ch === '.') {
      const receiver = expr.slice(0, i).trim();
      const tail = expr.slice(i + 1).trim();
      if (!receiver) return null;
      const m = tail.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
      if (m) {
        const parenIdx = tail.indexOf('(');
        const inner = extractBalancedInner(tail, parenIdx, '(', ')');
        if (inner !== null && parenIdx + inner.length + 2 === tail.length) {
          return { receiver, method: m[1], args: inner.trim() };
        }
      }
      return null;
    }
  }
  return null;
}

function collectPythonFunctionSignatures(lines: string[]): {
  fns: Map<string, PythonFnSignatureInfo>;
  methods: Map<string, PythonFnSignatureInfo>;
  classes: Set<string>;
} {
  const fns = new Map<string, PythonFnSignatureInfo>();
  const methods = new Map<string, PythonFnSignatureInfo>();
  const classes = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const clean = stripTrailingPythonComment(raw);
    const trimmed = clean.trim();
    if (!trimmed) continue;

    const classMatch = trimmed.match(/^class\s+([a-zA-Z_][a-zA-Z0-9_]*)\b/);
    if (classMatch) {
      classes.add(classMatch[1]);
      continue;
    }

    const fnMatch = trimmed.match(/^(async\s+)?def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
    if (!fnMatch) continue;

    const isMethod = /^\s+/.test(raw);
    let sig = trimmed;
    let j = i;
    while (!sig.includes(':') && j + 1 < lines.length && j - i < 5) {
      j++;
      sig += ' ' + stripTrailingPythonComment(lines[j]).trim();
    }

    const retMatch = sig.match(/\)\s*->\s*([^:]+):/);
    if (retMatch) {
      const returnType = retMatch[1].trim();
      const info = { returnType, isAsync: Boolean(fnMatch[1]) };
      if (isMethod) {
        methods.set(fnMatch[2], info);
      } else {
        fns.set(fnMatch[2], info);
      }
    }
  }

  return { fns, methods, classes };
}

/**
 * Lightweight local Python expression type inference.
 */
export function inferPythonExpressionType(
  rawExpr: string,
  env: Map<string, string>,
  fns: Map<string, PythonFnSignatureInfo> = new Map(),
  methods: Map<string, PythonFnSignatureInfo> = new Map(),
  classes: Set<string> = new Set()
): string | null {
  let expr = unwrapOuterParens(rawExpr).trim();
  if (!expr) return null;

  // Handle `await expr`
  let isAwaited = false;
  if (expr.startsWith('await ')) {
    isAwaited = true;
    expr = expr.slice(6).trim();
  }

  // 1. Literals
  if (expr === 'True' || expr === 'False') return 'bool';
  if (expr === 'None') return 'None';
  if (PY_BYTE_STR_RE.test(expr)) return 'bytes';
  if (PY_SINGLE_STR_RE.test(expr) || PY_DOUBLE_STR_RE.test(expr)) return 'str';
  if (PY_COMPLEX_RE.test(expr)) return 'complex';
  if (PY_INT_RE.test(expr)) return 'int';
  if (PY_FLOAT_RE.test(expr)) return 'float';

  // 2. List / list comprehension: `[...]`, `[x for x in items]`
  if (expr.startsWith('[') && expr.endsWith(']')) {
    const inner = extractBalancedInner(expr, 0, '[', ']');
    if (inner !== null && inner.length + 2 === expr.length) {
      const trimmed = inner.trim();
      if (!trimmed) return 'list';
      const compIdx = trimmed.indexOf(' for ');
      if (compIdx !== -1) {
        const elemExpr = trimmed.slice(0, compIdx).trim();
        const elemType = inferPythonExpressionType(elemExpr, env, fns, methods, classes);
        return elemType ? `list[${elemType}]` : 'list';
      }
      const items = splitTopLevel(trimmed, ',');
      if (items.length > 0) {
        const firstType = inferPythonExpressionType(items[0], env, fns, methods, classes);
        return firstType ? `list[${firstType}]` : 'list';
      }
    }
  }

  // 3. Dict / Set / Comprehensions: `{...}`
  if (expr.startsWith('{') && expr.endsWith('}')) {
    const inner = extractBalancedInner(expr, 0, '{', '}');
    if (inner !== null && inner.length + 2 === expr.length) {
      const trimmed = inner.trim();
      if (!trimmed) return 'dict';
      const firstParts = splitTopLevel(trimmed, ',');
      const firstItem = firstParts[0] || '';
      const isDict = splitTopLevel(firstItem.split(' for ')[0], ':').length >= 2;
      if (isDict) {
        const kvPart = firstItem.split(' for ')[0];
        const kv = splitTopLevel(kvPart, ':');
        if (kv.length >= 2) {
          const kType = inferPythonExpressionType(kv[0], env, fns, methods, classes);
          const vType = inferPythonExpressionType(kv[1], env, fns, methods, classes);
          if (kType && vType) return `dict[${kType}, ${vType}]`;
        }
        return 'dict';
      }
      const elemExpr = firstItem.split(' for ')[0].trim();
      const elemType = inferPythonExpressionType(elemExpr, env, fns, methods, classes);
      return elemType ? `set[${elemType}]` : 'set';
    }
  }

  // 4. Tuple: `(a, b)`
  if (expr.startsWith('(') && expr.endsWith(')')) {
    const inner = extractBalancedInner(expr, 0, '(', ')');
    if (inner !== null && inner.length + 2 === expr.length) {
      const parts = splitTopLevel(inner, ',');
      if (parts.length >= 2 || inner.trim().endsWith(',')) {
        const types = parts.map(
          (p) => inferPythonExpressionType(p, env, fns, methods, classes) || 'Any'
        );
        return `tuple[${types.join(', ')}]`;
      }
    }
  }

  // 5. Lambda
  if (/^lambda\b/.test(expr)) return 'Callable';

  // 6. Module or method call: `json.loads(...)`, `text.split()`, `self.compute()`
  const call = findLastTopLevelMethodCall(expr);
  if (call) {
    const dottedKey = `${call.receiver}.${call.method}`;
    if (PY_MODULE_RETURNS[dottedKey]) {
      return PY_MODULE_RETURNS[dottedKey];
    }

    if (call.receiver === 'self') {
      const mInfo = methods.get(call.method);
      if (mInfo) {
        if (mInfo.isAsync && !isAwaited) return `Coroutine[${mInfo.returnType}]`;
        return mInfo.returnType;
      }
    }

    const recvType = inferPythonExpressionType(call.receiver, env, fns, methods, classes);
    switch (call.method) {
      case 'strip':
      case 'lstrip':
      case 'rstrip':
      case 'lower':
      case 'upper':
      case 'title':
      case 'capitalize':
      case 'replace':
      case 'join':
      case 'format':
      case 'decode':
      case 'read_text':
      case 'read':
        return 'str';
      case 'encode':
      case 'read_bytes':
        return 'bytes';
      case 'split':
      case 'rsplit':
      case 'splitlines':
      case 'readlines':
        return 'list[str]';
      case 'startswith':
      case 'endswith':
      case 'isdigit':
      case 'isalpha':
      case 'isalnum':
      case 'isspace':
      case 'islower':
      case 'isupper':
      case 'exists':
      case 'is_file':
      case 'is_dir':
        return 'bool';
      case 'find':
      case 'rfind':
      case 'index':
      case 'count':
        return 'int';
      case 'copy':
        return recvType;
      case 'json':
        if (recvType === 'Response') return 'dict|list|Any';
        return null;
      case 'get':
        if (recvType) {
          const dictInner = extractGenericInner(recvType, 'dict');
          if (dictInner) {
            const kv = splitTopLevel(dictInner, ',');
            if (kv[1]) return `${kv[1]}|None`;
          }
        }
        return null;
      default: {
        const mInfo = methods.get(call.method);
        if (mInfo) {
          if (mInfo.isAsync && !isAwaited) return `Coroutine[${mInfo.returnType}]`;
          return mInfo.returnType;
        }
        return null;
      }
    }
  }

  // 7. Plain function / class constructor call: `len(x)`, `User("a")`, `load_data()`
  const fnCall = expr.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (fnCall) {
    const name = fnCall[1];
    const parenIdx = expr.indexOf('(');
    const inner = extractBalancedInner(expr, parenIdx, '(', ')');
    if (inner !== null && parenIdx + inner.length + 2 === expr.length) {
      if (PY_BUILTIN_RETURNS[name]) return PY_BUILTIN_RETURNS[name];
      const fnInfo = fns.get(name);
      if (fnInfo) {
        if (fnInfo.isAsync && !isAwaited) return `Coroutine[${fnInfo.returnType}]`;
        return fnInfo.returnType;
      }
      if (classes.has(name) || /^[A-Z][a-zA-Z0-9_]*$/.test(name)) {
        return name;
      }
    }
    return null;
  }

  // 8. Local variable propagation: `b = a`
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(expr)) {
    return env.get(expr) || null;
  }

  return null;
}

function inferForLoopItemType(
  iterExpr: string,
  env: Map<string, string>,
  fns: Map<string, PythonFnSignatureInfo>,
  methods: Map<string, PythonFnSignatureInfo>,
  classes: Set<string>
): string | null {
  const trimmed = iterExpr.trim();
  if (/^range\s*\(/.test(trimmed)) return 'int';
  const enumMatch = trimmed.match(/^enumerate\s*\((.+)\)$/);
  if (enumMatch) {
    const inner = inferForLoopItemType(enumMatch[1], env, fns, methods, classes) || 'Any';
    return `tuple[int, ${inner}]`;
  }
  const ty = inferPythonExpressionType(trimmed, env, fns, methods, classes);
  if (!ty) return null;
  if (ty === 'str') return 'str';
  if (ty === 'bytes') return 'int';
  if (ty === 'range') return 'int';
  const listInner = extractGenericInner(ty, 'list');
  if (listInner) return listInner;
  const setInner = extractGenericInner(ty, 'set');
  if (setInner) return setInner;
  const dictInner = extractGenericInner(ty, 'dict');
  if (dictInner) return splitTopLevel(dictInner, ',')[0] || null;
  return null;
}

/**
 * Infers inline Python inlay type hints across `source`, returning only hints
 * whose offsets fall within `[fromOffset, toOffset]`.
 */
export function inferPythonTypeHints(
  source: string,
  fromOffset = 0,
  toOffset = source.length
): PythonTypeHint[] {
  if (!source || source.length > MAX_HINT_DOC_LENGTH) return [];

  const lines = source.split('\n');
  const { fns, methods, classes } = collectPythonFunctionSignatures(lines);
  const env = new Map<string, string>();
  const hints: PythonTypeHint[] = [];

  let offset = 0;
  let inTripleQuote: '"""' | "'''" | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineStart = offset;
    offset += rawLine.length + 1;

    if (lineStart > toOffset) break;

    // Skip triple-quoted docstrings / multiline strings
    if (inTripleQuote) {
      if (rawLine.includes(inTripleQuote)) {
        inTripleQuote = null;
      }
      continue;
    }

    const clean = stripTrailingPythonComment(rawLine);
    const trimmed = clean.trim();
    if (!trimmed) continue;

    // Detect opening triple-quote that doesn't close on the same line
    const tqDouble = (clean.match(/"""/g) || []).length;
    const tqSingle = (clean.match(/'''/g) || []).length;
    if (tqDouble % 2 === 1) {
      inTripleQuote = '"""';
      continue;
    }
    if (tqSingle % 2 === 1) {
      inTripleQuote = "'''";
      continue;
    }

    // 1. Track explicit type annotation for propagation (do NOT emit hint)
    const explicitAnn = clean.match(/^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*([^=]+?)(?:\s*=\s*(.+))?$/);
    if (
      explicitAnn &&
      !/^(?:return|if|elif|else|for|while|def|async|class|with|try|except|finally|match|case|raise|yield)\b/.test(
        trimmed
      )
    ) {
      env.set(explicitAnn[1], explicitAnn[2].trim());
      continue;
    }

    // 2. `for ident in expr:`
    const forMatch = clean.match(/^(\s*for\s+([a-zA-Z_][a-zA-Z0-9_]*))\s+in\s+(.+):\s*$/);
    if (forMatch) {
      const ident = forMatch[2];
      if (ident === '_') continue;
      const elemType = inferForLoopItemType(forMatch[3], env, fns, methods, classes);
      if (elemType) {
        env.set(ident, elemType);
        const pos = lineStart + forMatch[1].length;
        if (pos >= fromOffset && pos <= toOffset) {
          hints.push({ pos, line: i + 1, name: ident, type: elemType, kind: 'for' });
        }
      }
      continue;
    }

    // 3. `with open(...) as f:`
    const withMatch = clean.match(/^(\s*with\s+(.+?)\s+as\s+([a-zA-Z_][a-zA-Z0-9_]*))\s*:\s*$/);
    if (withMatch) {
      const ident = withMatch[3];
      const ctxExpr = withMatch[2].trim();
      let ctxType: string | null = null;
      if (/^open\s*\(/.test(ctxExpr)) {
        ctxType = /['"][rwa]?b['"]/.test(ctxExpr) ? 'BinaryIO' : 'TextIO';
      } else {
        ctxType = inferPythonExpressionType(ctxExpr, env, fns, methods, classes);
      }
      if (ctxType) {
        env.set(ident, ctxType);
        const pos = lineStart + withMatch[1].length;
        if (pos >= fromOffset && pos <= toOffset) {
          hints.push({ pos, line: i + 1, name: ident, type: ctxType, kind: 'with' });
        }
      }
      continue;
    }

    // 4. Plain assignment: `ident = expr`
    // Skips `==`, `!=`, `<=`, `>=`, `:=`, compound ops (`+=`), `self.x = ...`, `arr[i] = ...`
    const assignMatch = clean.match(
      /^(\s*([a-zA-Z_][a-zA-Z0-9_]*))\s*(?<![=!<>+\-*/%&|^:])=(?!=)\s*(.+)$/
    );
    if (assignMatch) {
      const ident = assignMatch[2];
      if (
        ident === '_' ||
        ident === 'return' ||
        ident === 'if' ||
        ident === 'elif' ||
        ident === 'while' ||
        ident === 'assert' ||
        ident === 'yield'
      ) {
        continue;
      }

      const rhs = assignMatch[3].trim();
      const inferred = inferPythonExpressionType(rhs, env, fns, methods, classes);
      if (inferred) {
        env.set(ident, inferred);
        const pos = lineStart + assignMatch[1].length;
        if (pos >= fromOffset && pos <= toOffset) {
          hints.push({ pos, line: i + 1, name: ident, type: inferred, kind: 'assign' });
        }
      }
    }
  }

  return hints;
}

class PythonTypeHintWidget extends WidgetType {
  constructor(readonly typeText: string) {
    super();
  }

  eq(other: PythonTypeHintWidget) {
    return other.typeText === this.typeText;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-lsp-inlay-hint cm-python-type-hint';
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

function isPythonLspRunning(): boolean {
  const servers = useLspStore.getState().servers || [];
  return servers.some(
    (s) =>
      s.status === 'running' &&
      (s.languages?.some((l) => {
        const low = l.toLowerCase();
        return low === 'python' || low === 'py';
      }) ??
        false)
  );
}

/**
 * CodeMirror 6 ViewPlugin that renders inline Python type hints
 * (`: int`, `: str`, `: list[int]`, `: dict[str, int]`, `: DataFrame`, etc.)
 * automatically when a Python LSP server (e.g. Pyright / Pylance) is not running.
 */
export function createPythonTypeHintsExtension(isPythonFile: () => boolean): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private timer: ReturnType<typeof setTimeout> | null = null;

      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }

      update(update: ViewUpdate) {
        const forceRefresh = update.transactions.some((tr) =>
          tr.effects.some((e) => e.is(refreshPythonTypeHintsEffect))
        );
        if (forceRefresh) {
          this.decorations = this.build(update.view);
          return;
        }
        if (update.docChanged) {
          this.decorations = this.decorations.map(update.changes);
          if (this.timer) clearTimeout(this.timer);
          if (update.state.doc.length <= 25_000) {
            this.decorations = this.build(update.view);
          } else {
            this.timer = setTimeout(() => {
              this.timer = null;
              try {
                update.view.dispatch({ effects: refreshPythonTypeHintsEffect.of(true) });
              } catch {}
            }, 80);
          }
        } else if (update.viewportChanged) {
          this.decorations = this.build(update.view);
        }
      }

      build(view: EditorView): DecorationSet {
        if (!isPythonFile() || isPythonLspRunning() || view.state.doc.length > MAX_HINT_DOC_LENGTH) {
          return Decoration.none;
        }
        const source = view.state.doc.toString();
        const hints = inferPythonTypeHints(source, view.viewport.from, view.viewport.to);
        if (hints.length === 0) return Decoration.none;

        const builder = new RangeSetBuilder<Decoration>();
        const sortedHints = hints.length > 1 ? [...hints].sort((a, b) => a.pos - b.pos) : hints;
        for (const hint of sortedHints) {
          if (hint.pos >= 0 && hint.pos <= view.state.doc.length) {
            builder.add(
              hint.pos,
              hint.pos,
              Decoration.widget({
                widget: new PythonTypeHintWidget(hint.type),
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
