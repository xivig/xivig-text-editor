import { RustToolchain, RustSymbol } from './types';
import { CompletionContext, CompletionResult } from '@codemirror/autocomplete';

const RUST_KEYWORDS = [
  'fn', 'let', 'mut', 'const', 'static', 'struct', 'enum', 'union', 'trait',
  'impl', 'for', 'in', 'type', 'pub', 'pub(crate)', 'pub(super)', 'use', 'mod',
  'as', 'match', 'if', 'else', 'while', 'loop', 'return', 'break', 'continue',
  'async', 'await', 'unsafe', 'where', 'ref', 'move', 'dyn', 'self', 'Self',
  'crate', 'super', 'extern', 'macro_rules!', 'true', 'false',
];

const RUST_PRIMITIVES_AND_TYPES = [
  'i8', 'i16', 'i32', 'i64', 'i128', 'isize',
  'u8', 'u16', 'u32', 'u64', 'u128', 'usize',
  'f32', 'f64', 'bool', 'char', 'str', 'String',
  'Vec', 'VecDeque', 'BinaryHeap', 'Option', 'Some', 'None', 'Result', 'Ok', 'Err',
  'Box', 'Rc', 'Arc', 'Mutex', 'RwLock', 'Cell', 'RefCell', 'Cow',
  'HashMap', 'HashSet', 'BTreeMap', 'BTreeSet',
  'Path', 'PathBuf', 'OsStr', 'OsString', 'CStr', 'CString',
  'Duration', 'Instant', 'PhantomData', 'Pin', 'Ordering',
  // Core traits
  'Copy', 'Clone', 'Debug', 'Display', 'Default', 'PartialEq', 'Eq',
  'PartialOrd', 'Ord', 'Hash', 'Send', 'Sync', 'Sized', 'Unpin', 'Drop',
  'Iterator', 'IntoIterator', 'From', 'Into', 'TryFrom', 'TryInto',
  'AsRef', 'AsMut', 'Deref', 'DerefMut', 'Error', 'Future', 'Fn', 'FnMut', 'FnOnce',
];

const RUST_MACROS = [
  { label: 'println!', detail: 'Print line to stdout' },
  { label: 'print!', detail: 'Print to stdout' },
  { label: 'eprintln!', detail: 'Print line to stderr' },
  { label: 'eprint!', detail: 'Print to stderr' },
  { label: 'format!', detail: 'Format into String' },
  { label: 'vec!', detail: 'Create Vec<T>' },
  { label: 'panic!', detail: 'Abort thread with message' },
  { label: 'assert!', detail: 'Assert boolean condition' },
  { label: 'assert_eq!', detail: 'Assert two expressions equal' },
  { label: 'assert_ne!', detail: 'Assert two expressions differ' },
  { label: 'debug_assert!', detail: 'Debug-only assertion' },
  { label: 'debug_assert_eq!', detail: 'Debug-only equality assertion' },
  { label: 'todo!', detail: 'Unfinished code marker' },
  { label: 'unimplemented!', detail: 'Unimplemented code marker' },
  { label: 'unreachable!', detail: 'Unreachable branch marker' },
  { label: 'dbg!', detail: 'Print and return expression' },
  { label: 'matches!', detail: 'Test value against pattern' },
  { label: 'write!', detail: 'Write formatted text to buffer' },
  { label: 'writeln!', detail: 'Write formatted line to buffer' },
  { label: 'include_str!', detail: 'Include UTF-8 file at compile time' },
  { label: 'include_bytes!', detail: 'Include raw bytes at compile time' },
  { label: 'env!', detail: 'Compile-time environment variable' },
  { label: 'option_env!', detail: 'Optional compile-time env var' },
  { label: 'cfg!', detail: 'Evaluate cfg flag to bool' },
  { label: 'concat!', detail: 'Concatenate literals' },
  { label: 'stringify!', detail: 'Stringify tokens' },
];

const RUST_DOT_METHODS = [
  { label: 'unwrap()', apply: 'unwrap()', detail: 'Option/Result -> T (panics on empty/err)' },
  { label: 'expect()', apply: 'expect("msg")', detail: 'Option/Result -> T with panic message' },
  { label: 'unwrap_or()', apply: 'unwrap_or()', detail: 'Option/Result -> T or default value' },
  { label: 'unwrap_or_else()', apply: 'unwrap_or_else(|| )', detail: 'Option/Result -> T or closure' },
  { label: 'unwrap_or_default()', apply: 'unwrap_or_default()', detail: 'Option/Result -> T or Default::default()' },
  { label: 'ok_or()', apply: 'ok_or()', detail: 'Option<T> -> Result<T, E>' },
  { label: 'is_some()', apply: 'is_some()', detail: 'Option -> bool' },
  { label: 'is_none()', apply: 'is_none()', detail: 'Option -> bool' },
  { label: 'is_ok()', apply: 'is_ok()', detail: 'Result -> bool' },
  { label: 'is_err()', apply: 'is_err()', detail: 'Result -> bool' },
  { label: 'map()', apply: 'map(|x| )', detail: 'Transform contained/iterated value' },
  { label: 'and_then()', apply: 'and_then(|x| )', detail: 'Chain fallible operation' },
  { label: 'filter()', apply: 'filter(|x| )', detail: 'Filter iterator items' },
  { label: 'fold()', apply: 'fold(init, |acc, x| )', detail: 'Reduce iterator to single value' },
  { label: 'for_each()', apply: 'for_each(|x| )', detail: 'Execute closure for each item' },
  { label: 'enumerate()', apply: 'enumerate()', detail: 'Yield (index, item) pairs' },
  { label: 'zip()', apply: 'zip()', detail: 'Pair two iterators' },
  { label: 'collect()', apply: 'collect::<Vec<_>>()', detail: 'Consume iterator into collection' },
  { label: 'iter()', apply: 'iter()', detail: 'Borrowing iterator (&T)' },
  { label: 'iter_mut()', apply: 'iter_mut()', detail: 'Mutable iterator (&mut T)' },
  { label: 'into_iter()', apply: 'into_iter()', detail: 'Consuming iterator (T)' },
  { label: 'clone()', apply: 'clone()', detail: 'Duplicate value' },
  { label: 'to_string()', apply: 'to_string()', detail: 'Convert Display value to String' },
  { label: 'to_owned()', apply: 'to_owned()', detail: 'Create owned copy from borrowed data' },
  { label: 'as_str()', apply: 'as_str()', detail: 'Borrow as &str' },
  { label: 'as_ref()', apply: 'as_ref()', detail: 'Borrow inner reference' },
  { label: 'parse()', apply: 'parse::<i32>()', detail: 'Parse string slice via FromStr' },
  { label: 'len()', apply: 'len()', detail: 'Number of elements / bytes' },
  { label: 'is_empty()', apply: 'is_empty()', detail: 'Check if empty' },
  { label: 'push()', apply: 'push()', detail: 'Append element' },
  { label: 'pop()', apply: 'pop()', detail: 'Remove and return last element' },
  { label: 'insert()', apply: 'insert(k, v)', detail: 'Insert key/value or at index' },
  { label: 'get()', apply: 'get()', detail: 'Lookup returning Option<&V>' },
  { label: 'contains()', apply: 'contains()', detail: 'Check membership' },
  { label: 'lines()', apply: 'lines()', detail: 'Iterate lines of &str' },
  { label: 'trim()', apply: 'trim()', detail: 'Trim leading/trailing whitespace' },
  { label: 'split()', apply: 'split()', detail: 'Split &str by pattern' },
  { label: 'chars()', apply: 'chars()', detail: 'Iterate Unicode scalar values' },
  { label: 'bytes()', apply: 'bytes()', detail: 'Iterate UTF-8 bytes' },
  { label: 'lock()', apply: 'lock()', detail: 'Acquire MutexGuard' },
  { label: 'await', apply: 'await', detail: 'Await Future completion' },
];

const RUST_ATTRIBUTES = [
  { label: '#[derive(Debug, Clone)]', detail: 'Derive common traits' },
  { label: '#[test]', detail: 'Mark unit test function' },
  { label: '#[cfg(test)]', detail: 'Compile only during tests' },
  { label: '#[allow(dead_code)]', detail: 'Suppress dead_code lint' },
  { label: '#[allow(unused_variables)]', detail: 'Suppress unused variable lint' },
  { label: '#[warn(clippy::all)]', detail: 'Enable Clippy warnings' },
  { label: '#[inline]', detail: 'Hint compiler to inline' },
  { label: '#[must_use]', detail: 'Warn if return value is ignored' },
  { label: '#[tokio::main]', detail: 'Tokio async entrypoint' },
];

/**
 * Detects local cargo and rustc executables.
 */
export function detectRustToolchain(candidatePaths: string[]): RustToolchain | null {
  let cargo: string | undefined;
  let rustc: string | undefined;

  for (const p of candidatePaths) {
    if (!p) continue;
    const clean = p.replace(/\\/g, '/');
    const lower = clean.toLowerCase();

    if (lower.endsWith('/cargo') || lower.endsWith('/cargo.exe')) {
      cargo = clean;
    } else if (lower.endsWith('/rustc') || lower.endsWith('/rustc.exe')) {
      rustc = clean;
    }
  }

  if (cargo || rustc) {
    return {
      cargoPath: cargo || 'cargo',
      rustcPath: rustc || 'rustc',
      isDefault: true,
    };
  }

  return null;
}

/**
 * Extracts Rust language symbols: functions, structs, enums, traits, and modules.
 */
export function parseRustSymbols(sourceCode: string): RustSymbol[] {
  if (!sourceCode || !sourceCode.trim()) return [];

  const symbols: RustSymbol[] = [];
  const lines = sourceCode.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const trimmed = line.trim();
    const lineNum = idx + 1;

    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*')) {
      continue;
    }

    // Determine visibility
    let visibility: RustSymbol['visibility'] = 'private';
    if (trimmed.startsWith('pub(crate) ')) {
      visibility = 'pub(crate)';
    } else if (trimmed.startsWith('pub ')) {
      visibility = 'pub';
    }

    // Function: [pub ] [async ] fn name(...)
    const fnMatch = trimmed.match(/(?:pub(?:\(crate\))?\s+)?(?:async\s+)?fn\s+([a-zA-Z0-9_]+)/);
    if (fnMatch) {
      symbols.push({
        name: fnMatch[1],
        kind: 'fn',
        visibility,
        lineNumber: lineNum,
      });
      continue;
    }

    // Struct: [pub ] struct Name
    const structMatch = trimmed.match(/(?:pub(?:\(crate\))?\s+)?struct\s+([a-zA-Z0-9_]+)/);
    if (structMatch) {
      symbols.push({
        name: structMatch[1],
        kind: 'struct',
        visibility,
        lineNumber: lineNum,
      });
      continue;
    }

    // Enum: [pub ] enum Name
    const enumMatch = trimmed.match(/(?:pub(?:\(crate\))?\s+)?enum\s+([a-zA-Z0-9_]+)/);
    if (enumMatch) {
      symbols.push({
        name: enumMatch[1],
        kind: 'enum',
        visibility,
        lineNumber: lineNum,
      });
      continue;
    }

    // Trait: [pub ] trait Name
    const traitMatch = trimmed.match(/(?:pub(?:\(crate\))?\s+)?trait\s+([a-zA-Z0-9_]+)/);
    if (traitMatch) {
      symbols.push({
        name: traitMatch[1],
        kind: 'trait',
        visibility,
        lineNumber: lineNum,
      });
      continue;
    }

    // Impl: impl Name or impl Trait for Name
    const implMatch = trimmed.match(/^impl(?:<[^>]+>)?\s+(?:([a-zA-Z0-9_]+)\s+for\s+)?([a-zA-Z0-9_]+)/);
    if (implMatch) {
      const name = implMatch[1] ? `${implMatch[1]} for ${implMatch[2]}` : implMatch[2];
      symbols.push({
        name,
        kind: 'impl',
        visibility: 'private',
        lineNumber: lineNum,
      });
      continue;
    }

    // Mod: [pub ] mod name;
    const modMatch = trimmed.match(/(?:pub(?:\(crate\))?\s+)?mod\s+([a-zA-Z0-9_]+)/);
    if (modMatch) {
      symbols.push({
        name: modMatch[1],
        kind: 'mod',
        visibility,
        lineNumber: lineNum,
      });
    }
  }

  return symbols;
}

/**
 * Builds Cargo execution commands with flags.
 */
export function buildCargoCliCommand(
  action: 'check' | 'build' | 'test' | 'run' | 'clippy',
  release = false,
  pkg?: string
): string {
  const parts: string[] = ['cargo', action];

  if (release) parts.push('--release');
  if (pkg) parts.push(`-p ${pkg}`);

  return parts.join(' ');
}

/**
 * Autocompletion for Rust keywords, traits, and primitive types.
 */
export function createRustCompletionSource(isRustFile?: () => boolean) {
  return (context: CompletionContext): CompletionResult | null => {
    if (isRustFile && !isRustFile()) return null;

    const line = context.state.doc.lineAt(context.pos);
    const beforeCursor = line.text.slice(0, context.pos - line.from);

    // Attribute completion: #[...
    const attrMatch = context.matchBefore(/#\[[a-zA-Z0-9_:()]*/);
    if (attrMatch) {
      const options = RUST_ATTRIBUTES.filter((a) =>
        a.label.toLowerCase().startsWith(attrMatch.text.toLowerCase())
      ).map((a) => ({
        label: a.label,
        type: 'keyword',
        detail: a.detail,
        boost: 5,
      }));
      if (options.length > 0) {
        return { from: attrMatch.from, options };
      }
    }

    // Dot method completion: value.unwrap(), iter.map(), ...
    const dotMatch = context.matchBefore(/\.[a-zA-Z0-9_]*/);
    if (dotMatch && !beforeCursor.trimEnd().endsWith('..')) {
      const typed = dotMatch.text.slice(1);
      const options = RUST_DOT_METHODS.filter((m) => m.label.startsWith(typed)).map((m) => ({
        label: m.label,
        apply: m.apply,
        type: 'method',
        detail: m.detail,
        boost: 4,
      }));
      if (options.length > 0) {
        return { from: dotMatch.from + 1, options };
      }
    }

    const word = context.matchBefore(/[a-zA-Z0-9_!]+/);
    if (!word || (word.from === word.to && !context.explicit)) return null;

    const norm = word.text;
    const options: any[] = [];

    for (const kw of RUST_KEYWORDS) {
      if (kw.startsWith(norm)) {
        options.push({
          label: kw,
          type: 'keyword',
          detail: 'Rust Keyword',
          boost: 3,
        });
      }
    }

    for (const ty of RUST_PRIMITIVES_AND_TYPES) {
      if (ty.startsWith(norm)) {
        options.push({
          label: ty,
          type: 'type',
          detail: 'Rust Type',
          boost: 2,
        });
      }
    }

    for (const mac of RUST_MACROS) {
      if (mac.label.startsWith(norm)) {
        options.push({
          label: mac.label,
          type: 'function',
          detail: mac.detail,
          boost: 3,
        });
      }
    }

    if (options.length === 0) return null;

    return {
      from: word.from,
      options,
    };
  };
}
