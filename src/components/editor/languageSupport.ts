import { Extension } from '@codemirror/state';
import { StreamLanguage, StringStream } from '@codemirror/language';
import { javascript } from '@codemirror/lang-javascript';
import { html, htmlLanguage } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { swiftCompletionSource } from '../../extensions/builtin/swift/swiftAutocompletePlugin';

interface CStyleParserState {
  inBlockComment: boolean;
  inString: string | false;
  braceDepth: number;
}

// -------------------------------------------------------------
// 1. Java Stream Language
// -------------------------------------------------------------
const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class',
  'const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final',
  'finally', 'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int',
  'interface', 'long', 'native', 'new', 'package', 'private', 'protected', 'public',
  'return', 'short', 'static', 'strictfp', 'super', 'switch', 'synchronized', 'this',
  'throw', 'throws', 'transient', 'try', 'void', 'volatile', 'while', 'record',
  'sealed', 'permits', 'non-sealed', 'var', 'yield',
]);

const JAVA_BUILTIN_TYPES = new Set([
  'String', 'Object', 'System', 'Integer', 'Double', 'Float', 'Long', 'Short', 'Byte',
  'Boolean', 'Character', 'Math', 'List', 'Map', 'Set', 'ArrayList', 'HashMap', 'HashSet',
  'Arrays', 'Collections', 'Optional', 'Exception', 'Throwable', 'RuntimeException',
  'Class', 'Thread', 'Runnable', 'Scanner', 'PrintStream', 'StringBuilder', 'StringBuffer',
]);

const JAVA_ATOMS = new Set(['true', 'false', 'null']);

export const javaLanguage = StreamLanguage.define<CStyleParserState>({
  name: 'java',
  startState: () => ({
    inBlockComment: false,
    inString: false,
    braceDepth: 0,
  }),
  token(stream: StringStream, state: CStyleParserState): string | null {
    if (state.inBlockComment) {
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
        return 'blockComment';
      }
      stream.skipToEnd();
      return 'blockComment';
    }

    if (stream.eatSpace()) return null;

    // Line comment
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'lineComment';
    }

    // Block comment
    if (stream.match('/*')) {
      state.inBlockComment = true;
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
      } else {
        stream.skipToEnd();
      }
      return 'blockComment';
    }

    // Strings
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return 'string';
    }
    // Character literals
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) {
      return 'string';
    }

    // Annotation e.g. @Override
    if (stream.match(/^@[a-zA-Z_]\w*/)) {
      return 'annotation';
    }

    // Numbers (hex, binary, float, integer)
    if (stream.match(/^0x[0-9a-fA-F_]+/i) || stream.match(/^0b[01_]+/i) || stream.match(/^\d[\d_]*(\.[\d_]+)?([eE][+-]?\d+)?[fFdDlL]?/)) {
      return 'number';
    }

    // Braces tracking for auto-indent
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) {
      return 'bracket';
    }

    // Operators
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|&&|\|\||<<|>>|>>>|\+\+|--|==|!=|<=|>=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=)/)) {
      return 'operator';
    }

    // Identifiers & keywords
    const match = stream.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
    if (match) {
      const word = stream.current();
      if (JAVA_KEYWORDS.has(word)) return 'keyword';
      if (JAVA_ATOMS.has(word)) return 'atom';
      if (JAVA_BUILTIN_TYPES.has(word)) return 'typeName';
      if (/^[A-Z]/.test(word)) return 'className';
      return 'variableName';
    }

    stream.next();
    return null;
  },
  indent(state: CStyleParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'"] },
    indentOnInput: /^\s*\}$/,
  },
});

// -------------------------------------------------------------
// 2. C / C++ Stream Language
// -------------------------------------------------------------
const CPP_KEYWORDS = new Set([
  'auto', 'break', 'case', 'catch', 'class', 'const', 'constexpr', 'const_cast',
  'continue', 'decltype', 'default', 'delete', 'do', 'dynamic_cast', 'else', 'enum',
  'explicit', 'export', 'extern', 'for', 'friend', 'goto', 'if', 'inline', 'mutable',
  'namespace', 'new', 'noexcept', 'operator', 'private', 'protected', 'public',
  'reinterpret_cast', 'return', 'sizeof', 'static', 'static_assert', 'static_cast',
  'struct', 'switch', 'template', 'this', 'thread_local', 'throw', 'try', 'typedef',
  'typeid', 'typename', 'union', 'using', 'virtual', 'volatile', 'while', 'concept',
  'requires', 'co_await', 'co_return', 'co_yield',
]);

const CPP_BUILTIN_TYPES = new Set([
  'void', 'bool', 'char', 'char8_t', 'char16_t', 'char32_t', 'wchar_t', 'short',
  'int', 'long', 'signed', 'unsigned', 'float', 'double', 'size_t', 'int8_t', 'int16_t',
  'int32_t', 'int64_t', 'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t', 'string',
  'vector', 'map', 'set', 'unordered_map', 'unordered_set', 'pair', 'tuple',
  'shared_ptr', 'unique_ptr', 'weak_ptr', 'iostream', 'cout', 'cin', 'cerr', 'endl',
]);

export const cppLanguage = StreamLanguage.define<CStyleParserState>({
  name: 'cpp',
  startState: () => ({
    inBlockComment: false,
    inString: false,
    braceDepth: 0,
  }),
  token(stream: StringStream, state: CStyleParserState): string | null {
    if (state.inBlockComment) {
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
        return 'blockComment';
      }
      stream.skipToEnd();
      return 'blockComment';
    }

    if (stream.eatSpace()) return null;

    // Preprocessor directive
    if (stream.match(/^#(?:include|define|ifdef|ifndef|endif|if|else|elif|pragma|undef|error)\b/)) {
      return 'meta';
    }

    // Line comment
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'lineComment';
    }

    // Block comment
    if (stream.match('/*')) {
      state.inBlockComment = true;
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
      } else {
        stream.skipToEnd();
      }
      return 'blockComment';
    }

    // Strings & include angle paths
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return 'string';
    }
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) {
      return 'string';
    }

    // Numbers
    if (stream.match(/^0x[0-9a-fA-F]+/i) || stream.match(/^0b[01]+/i) || stream.match(/^\d+(\.\d+)?([eE][+-]?\d+)?[fFlLuU]*/)) {
      return 'number';
    }

    // Braces tracking
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) {
      return 'bracket';
    }

    // Operators
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|&&|\|\||<<|>>|::|->|\+\+|--|==|!=|<=|>=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=)/)) {
      return 'operator';
    }

    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current();
      if (CPP_KEYWORDS.has(word)) return 'keyword';
      if (word === 'true' || word === 'false' || word === 'nullptr' || word === 'NULL') return 'atom';
      if (CPP_BUILTIN_TYPES.has(word)) return 'typeName';
      if (/^[A-Z]/.test(word)) return 'className';
      return 'variableName';
    }

    stream.next();
    return null;
  },
  indent(state: CStyleParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'", '<'] },
    indentOnInput: /^\s*\}$/,
  },
});

// -------------------------------------------------------------
// 3. C# Stream Language
// -------------------------------------------------------------
const CSHARP_KEYWORDS = new Set([
  'abstract', 'as', 'async', 'await', 'base', 'bool', 'break', 'byte', 'case', 'catch',
  'char', 'checked', 'class', 'const', 'continue', 'decimal', 'default', 'delegate',
  'do', 'double', 'else', 'enum', 'event', 'explicit', 'extern', 'false', 'finally',
  'fixed', 'float', 'for', 'foreach', 'goto', 'if', 'implicit', 'in', 'int', 'interface',
  'internal', 'is', 'lock', 'long', 'namespace', 'new', 'null', 'object', 'operator',
  'out', 'override', 'params', 'private', 'protected', 'public', 'readonly', 'ref',
  'return', 'sbyte', 'sealed', 'short', 'sizeof', 'stackalloc', 'static', 'string',
  'struct', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint', 'ulong',
  'unchecked', 'unsafe', 'ushort', 'using', 'virtual', 'void', 'volatile', 'while',
  'record', 'init', 'var', 'yield',
]);

export const csharpLanguage = StreamLanguage.define<CStyleParserState>({
  name: 'csharp',
  startState: () => ({ inBlockComment: false, inString: false, braceDepth: 0 }),
  token(stream: StringStream, state: CStyleParserState): string | null {
    if (state.inBlockComment) {
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
        return 'blockComment';
      }
      stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.eatSpace()) return null;

    if (stream.match(/^#(?:region|endregion|if|else|elif|endif|nullable|pragma)\b/)) {
      return 'meta';
    }
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'lineComment';
    }
    if (stream.match('/*')) {
      state.inBlockComment = true;
      if (stream.match(/.*?\*\//)) state.inBlockComment = false;
      else stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.match(/^@"[^"]*"/)) return 'string';
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    if (stream.match(/^0x[0-9a-fA-F_]+/i) || stream.match(/^\d[\d_]*(\.[\d_]+)?([eE][+-]?\d+)?[fFdDmM]?/)) {
      return 'number';
    }
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) return 'bracket';
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|&&|\|\||\+\+|--|==|!=|<=|>=|\+=|-=|\*=|\/=|%=)/)) {
      return 'operator';
    }
    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current();
      if (CSHARP_KEYWORDS.has(word)) return 'keyword';
      if (word === 'true' || word === 'false' || word === 'null') return 'atom';
      if (/^[A-Z]/.test(word)) return 'className';
      return 'variableName';
    }
    stream.next();
    return null;
  },
  indent(state: CStyleParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'"] },
    indentOnInput: /^\s*\}$/,
  },
});

// -------------------------------------------------------------
// 4. Go Stream Language
// -------------------------------------------------------------
const GO_KEYWORDS = new Set([
  'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else',
  'fallthrough', 'for', 'func', 'go', 'goto', 'if', 'import', 'interface',
  'map', 'package', 'range', 'return', 'select', 'struct', 'switch', 'type', 'var',
]);

const GO_BUILTIN_TYPES = new Set([
  'bool', 'byte', 'complex64', 'complex128', 'error', 'float32', 'float64',
  'int', 'int8', 'int16', 'int32', 'int64', 'rune', 'string',
  'uint', 'uint8', 'uint16', 'uint32', 'uint64', 'uintptr',
  'true', 'false', 'iota', 'nil', 'make', 'new', 'len', 'cap',
  'append', 'copy', 'close', 'delete', 'panic', 'recover', 'print', 'println',
]);

export const goLanguage = StreamLanguage.define<CStyleParserState>({
  name: 'go',
  startState: () => ({ inBlockComment: false, inString: false, braceDepth: 0 }),
  token(stream: StringStream, state: CStyleParserState): string | null {
    if (state.inBlockComment) {
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
        return 'blockComment';
      }
      stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'lineComment';
    }
    if (stream.match('/*')) {
      state.inBlockComment = true;
      if (stream.match(/.*?\*\//)) state.inBlockComment = false;
      else stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.match(/^`[^`]*`/)) return 'string';
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    if (stream.match(/^0x[0-9a-fA-F_]+/i) || stream.match(/^\d+(\.\d+)?/)) return 'number';
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) return 'bracket';
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|:=|&&|\|\||<-|\+\+|--|==|!=|<=|>=|\+=|-=|\*=|\/=|%=)/)) {
      return 'operator';
    }
    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current();
      if (GO_KEYWORDS.has(word)) return 'keyword';
      if (GO_BUILTIN_TYPES.has(word)) return 'typeName';
      if (/^[A-Z]/.test(word)) return 'className';
      return 'variableName';
    }
    stream.next();
    return null;
  },
  indent(state: CStyleParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'", '`'] },
    indentOnInput: /^\s*\}$/,
  },
});

// -------------------------------------------------------------
// 5. SQL Stream Language
// -------------------------------------------------------------
const SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'insert', 'into', 'values', 'update', 'set', 'delete',
  'create', 'table', 'drop', 'alter', 'add', 'constraint', 'primary', 'key', 'foreign',
  'references', 'join', 'inner', 'left', 'right', 'full', 'outer', 'cross', 'on',
  'group', 'by', 'order', 'having', 'limit', 'offset', 'asc', 'desc', 'union', 'all',
  'distinct', 'as', 'and', 'or', 'not', 'in', 'between', 'like', 'is', 'null', 'case',
  'when', 'then', 'else', 'end', 'exists', 'count', 'sum', 'avg', 'min', 'max', 'cast',
  'coalesce', 'view', 'index', 'trigger', 'procedure', 'database', 'schema', 'with',
  'recursive', 'default', 'check', 'unique', 'cascade',
]);

export const sqlLanguage = StreamLanguage.define<{ inBlockComment: boolean }>({
  name: 'sql',
  startState: () => ({ inBlockComment: false }),
  token(stream: StringStream, state: { inBlockComment: boolean }): string | null {
    if (state.inBlockComment) {
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
        return 'blockComment';
      }
      stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('--')) {
      stream.skipToEnd();
      return 'lineComment';
    }
    if (stream.match('/*')) {
      state.inBlockComment = true;
      if (stream.match(/.*?\*\//)) state.inBlockComment = false;
      else stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^\d+(\.\d+)?/)) return 'number';
    if (stream.match(/^[(),;.]/)) return 'punctuation';
    if (stream.match(/^(?:[-+*/%=<>!]|<=|>=|!=|<>)/)) return 'operator';

    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current().toLowerCase();
      if (SQL_KEYWORDS.has(word)) return 'keyword';
      return 'variableName';
    }
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { line: '--', block: { open: '/*', close: '*/' } },
  },
});

// -------------------------------------------------------------
// 6. YAML Stream Language
// -------------------------------------------------------------
export const yamlLanguage = StreamLanguage.define<{ inDoc: boolean }>({
  name: 'yaml',
  startState: () => ({ inDoc: true }),
  token(stream: StringStream): string | null {
    if (stream.eatSpace()) return null;
    if (stream.match(/^#.*/)) {
      return 'lineComment';
    }
    // YAML key
    if (stream.match(/^[\w\-]+(?=\s*:)/)) {
      return 'propertyName';
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    if (stream.match(/^(?:true|false|yes|no|on|off|null)\b/i)) return 'atom';
    if (stream.match(/^[-+]?\d+(\.\d+)?/)) return 'number';
    if (stream.match(/^[-:]/)) return 'operator';
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { line: '#' },
  },
});

// -------------------------------------------------------------
// 7. PHP Stream Language & Mixed HTML/CSS/JS/PHP Language
// -------------------------------------------------------------
const PHP_KEYWORDS = new Set([
  'abstract', 'and', 'array', 'as', 'break', 'callable', 'case', 'catch', 'class',
  'clone', 'const', 'continue', 'declare', 'default', 'die', 'do', 'echo', 'else',
  'elseif', 'empty', 'enddeclare', 'endfor', 'endforeach', 'endif', 'endswitch',
  'endwhile', 'enum', 'eval', 'exit', 'extends', 'final', 'finally', 'fn', 'for',
  'foreach', 'function', 'global', 'goto', 'if', 'implements', 'include',
  'include_once', 'instanceof', 'insteadof', 'interface', 'isset', 'list', 'match',
  'namespace', 'new', 'or', 'print', 'private', 'protected', 'public', 'readonly',
  'require', 'require_once', 'return', 'static', 'switch', 'throw', 'trait', 'try',
  'unset', 'use', 'var', 'while', 'xor', 'yield', 'from', 'self', 'parent',
]);

const JS_EMBEDDED_KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'finally',
  'for', 'from', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new',
  'of', 'return', 'static', 'super', 'switch', 'this', 'throw', 'try', 'typeof',
  'var', 'void', 'while', 'with', 'yield',
]);

const PHP_TAG_REGEX = /<\?(?:php(?=\s|$|\(|\/|\*)|=|\s|$)/i;

/**
 * Returns true if the given content contains PHP opening tags (`<?php`, `<?=`, or `<? `).
 */
export function containsPhpCode(content?: string): boolean {
  if (!content || content.indexOf('<?') === -1) return false;
  return PHP_TAG_REGEX.test(content);
}

/**
 * Consumes a quoted string in chunked regex steps without backtracking so long
 * single- or multi-line strings never stall or lose highlighting.
 * Returns true if the closing quote was found before end of line.
 */
function consumeQuotedString(stream: StringStream, quote: string): boolean {
  const chunkRe =
    quote === '"' ? /^[^"\\]+/ : quote === "'" ? /^[^'\\]+/ : /^[^`\\]+/;
  while (!stream.eol()) {
    if (stream.match(chunkRe)) continue;
    const ch = stream.next();
    if (ch === '\\') {
      if (!stream.eol()) stream.next();
    } else if (ch === quote) {
      return true;
    }
  }
  return false;
}

type HtmlPhpMode = 'html' | 'tag' | 'attr-double' | 'attr-single' | 'html-comment' | 'style' | 'script' | 'php';

interface HtmlPhpParserState {
  mode: HtmlPhpMode;
  phpReturnMode: Exclude<HtmlPhpMode, 'php'>;
  inBlockComment: boolean;
  inString: '"' | "'" | '`' | false;
  heredocTag: string | null;
  pendingEmbedded: 'style' | 'script' | null;
  braceDepth: number;
  expectTagName: boolean;
  isClosingTag: boolean;
}

function tryEnterPhp(stream: StringStream, state: HtmlPhpParserState): string | null {
  if (stream.match(/^<\?(?:php(?=\s|$|\(|\/|\*)|=|\s|$)/i)) {
    state.phpReturnMode = state.mode === 'php' ? 'html' : state.mode;
    state.mode = 'php';
    state.inBlockComment = false;
    state.inString = false;
    state.heredocTag = null;
    return 'meta';
  }
  return null;
}

/**
 * Mixed HTML + CSS + JavaScript + PHP StreamLanguage.
 * Avoids @lezer/html parse corruption caused by `<?php ... ?>` blocks containing `>`, `<`,
 * `->`, `=>`, quotes, or HTML strings, and safely handles very long text/strings at any position.
 */
export const phpHtmlLanguage = StreamLanguage.define<HtmlPhpParserState>({
  name: 'php-html',
  startState: (): HtmlPhpParserState => ({
    mode: 'html',
    phpReturnMode: 'html',
    inBlockComment: false,
    inString: false,
    heredocTag: null,
    pendingEmbedded: null,
    braceDepth: 0,
    expectTagName: false,
    isClosingTag: false,
  }),
  copyState: (state: HtmlPhpParserState): HtmlPhpParserState => ({ ...state }),
  token(stream: StringStream, state: HtmlPhpParserState): string | null {
    // ---------------- PHP MODE ----------------
    if (state.mode === 'php') {
      if (state.heredocTag) {
        if (stream.sol()) {
          const endMatch = stream.match(/^[ \t]*([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*)\b/);
          if (endMatch && Array.isArray(endMatch) && endMatch[1] === state.heredocTag) {
            state.heredocTag = null;
            return 'string';
          }
        }
        stream.skipToEnd();
        return 'string';
      }

      if (state.inBlockComment) {
        while (!stream.eol()) {
          if (stream.match('*/')) {
            state.inBlockComment = false;
            break;
          }
          stream.next();
        }
        return 'blockComment';
      }

      if (state.inString) {
        if (consumeQuotedString(stream, state.inString)) {
          state.inString = false;
        }
        return 'string';
      }

      if (stream.eatSpace()) return null;

      if (stream.match('?>')) {
        state.mode = state.phpReturnMode;
        return 'meta';
      }

      // PHP 8 attribute #[...]
      if (stream.match('#[')) {
        return 'meta';
      }

      // Line comments stop before closing `?>` tag
      if (stream.match('//') || stream.peek() === '#') {
        while (!stream.eol()) {
          if (stream.match('?>', false)) break;
          stream.next();
        }
        return 'lineComment';
      }

      if (stream.match('/*')) {
        state.inBlockComment = true;
        while (!stream.eol()) {
          if (stream.match('*/')) {
            state.inBlockComment = false;
            break;
          }
          stream.next();
        }
        return 'blockComment';
      }

      // Heredoc / Nowdoc
      const hdMatch = stream.match(/^<<<[ \t]*(?:'([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*)'|"([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*)"|([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*))/);
      if (hdMatch && Array.isArray(hdMatch)) {
        state.heredocTag = hdMatch[1] || hdMatch[2] || hdMatch[3] || null;
        stream.skipToEnd();
        return 'string';
      }

      // Quoted strings (multiline-safe, backtracking-free)
      const ch = stream.peek();
      if (ch === '"' || ch === "'") {
        stream.next();
        if (!consumeQuotedString(stream, ch)) {
          state.inString = ch;
        }
        return 'string';
      }

      // PHP variables
      if (stream.match(/^\$[a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*/)) {
        return 'variableName';
      }

      // Numbers (hex, binary, octal, float, int)
      if (
        stream.match(/^0x[0-9a-fA-F_]+/i) ||
        stream.match(/^0b[01_]+/i) ||
        stream.match(/^0o[0-7_]+/i) ||
        stream.match(/^\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?/)
      ) {
        return 'number';
      }

      if (stream.eat('{')) {
        state.braceDepth++;
        return 'bracket';
      }
      if (stream.eat('}')) {
        state.braceDepth = Math.max(0, state.braceDepth - 1);
        return 'bracket';
      }
      if (stream.match(/^[()[\]]/)) {
        return 'bracket';
      }

      if (stream.match(/^(?:\?->|->|=>|::|<=>|\?\?=|\?\?|===|!==|==|!=|<>|<=|>=|\+\+|--|&&|\|\||\*\*|\.\.\.|\+=|-=|\*=|\/=|%=|\.=|[-+*/%&|^!=<>?~:;.,@])/)) {
        return 'operator';
      }

      const idMatch = stream.match(/^[a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*/);
      if (idMatch) {
        const word = stream.current();
        const lower = word.toLowerCase();
        if (PHP_KEYWORDS.has(lower)) return 'keyword';
        if (lower === 'true' || lower === 'false' || lower === 'null') return 'atom';
        if (/^[A-Z]/.test(word)) return 'className';
        return 'variableName';
      }

      stream.next();
      return null;
    }

    // ---------------- HTML COMMENT MODE ----------------
    if (state.mode === 'html-comment') {
      while (!stream.eol()) {
        if (stream.match('-->')) {
          state.mode = 'html';
          break;
        }
        stream.next();
      }
      return 'comment';
    }

    // ---------------- ATTRIBUTE STRING MODES ----------------
    if (state.mode === 'attr-double' || state.mode === 'attr-single') {
      const phpTok = tryEnterPhp(stream, state);
      if (phpTok) return phpTok;

      const quote = state.mode === 'attr-double' ? '"' : "'";
      if (stream.eat(quote)) {
        state.mode = 'tag';
        return 'string';
      }
      let escaped = false;
      while (!stream.eol()) {
        if (!escaped && stream.match(/^<\?(?:php(?=\s|$|\(|\/|\*)|=|\s|$)/i, false)) {
          break;
        }
        const c = stream.next();
        if (escaped) {
          escaped = false;
        } else if (c === '\\') {
          escaped = true;
        } else if (c === quote) {
          state.mode = 'tag';
          break;
        }
      }
      return 'string';
    }

    // ---------------- STYLE MODE ----------------
    if (state.mode === 'style') {
      if (state.inBlockComment) {
        while (!stream.eol()) {
          if (stream.match('*/')) {
            state.inBlockComment = false;
            break;
          }
          stream.next();
        }
        return 'blockComment';
      }

      const phpTok = tryEnterPhp(stream, state);
      if (phpTok) return phpTok;

      if (stream.match(/^<\/style\s*>/i)) {
        state.mode = 'html';
        return 'tagName';
      }

      if (stream.eatSpace()) return null;

      if (stream.match('/*')) {
        state.inBlockComment = true;
        while (!stream.eol()) {
          if (stream.match('*/')) {
            state.inBlockComment = false;
            break;
          }
          stream.next();
        }
        return 'blockComment';
      }

      const ch = stream.peek();
      if (ch === '"' || ch === "'") {
        stream.next();
        consumeQuotedString(stream, ch);
        return 'string';
      }
      if (stream.match(/^#[0-9a-fA-F]{3,8}\b/)) return 'color';
      if (stream.match(/^@[a-zA-Z-]+/)) return 'keyword';
      if (stream.match(/^--[a-zA-Z0-9-]+/)) return 'variableName';
      if (stream.match(/^[a-zA-Z-]+(?=\s*:)/)) return 'propertyName';
      if (stream.match(/^-?\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|vmin|vmax|s|ms|deg|fr|pt|ch|ex)?/)) return 'number';
      if (stream.match(/^[{}()[\]]/)) return 'bracket';
      if (stream.match(/^[:;,>+~*=!]/)) return 'operator';
      if (stream.match(/^[.#][a-zA-Z_-][a-zA-Z0-9_-]*/)) return 'className';
      if (stream.match(/^[a-zA-Z_-][a-zA-Z0-9_-]*/)) return 'atom';
      stream.next();
      return null;
    }

    // ---------------- SCRIPT MODE ----------------
    if (state.mode === 'script') {
      if (state.inBlockComment) {
        while (!stream.eol()) {
          if (stream.match('*/')) {
            state.inBlockComment = false;
            break;
          }
          stream.next();
        }
        return 'blockComment';
      }

      if (state.inString) {
        if (consumeQuotedString(stream, state.inString)) {
          state.inString = false;
        }
        return 'string';
      }

      const phpTok = tryEnterPhp(stream, state);
      if (phpTok) return phpTok;

      if (stream.match(/^<\/script\s*>/i)) {
        state.mode = 'html';
        return 'tagName';
      }

      if (stream.eatSpace()) return null;

      if (stream.match('//')) {
        while (!stream.eol()) {
          if (stream.match(/^<\/script\s*>/i, false) || stream.match(/^<\?(?:php(?=\s|$|\(|\/|\*)|=|\s|$)/i, false)) {
            break;
          }
          stream.next();
        }
        return 'lineComment';
      }

      if (stream.match('/*')) {
        state.inBlockComment = true;
        while (!stream.eol()) {
          if (stream.match('*/')) {
            state.inBlockComment = false;
            break;
          }
          stream.next();
        }
        return 'blockComment';
      }

      const ch = stream.peek();
      if (ch === '"' || ch === "'" || ch === '`') {
        stream.next();
        if (!consumeQuotedString(stream, ch)) {
          state.inString = ch;
        }
        return 'string';
      }

      if (stream.match(/^0x[0-9a-fA-F]+/i) || stream.match(/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)) return 'number';
      if (stream.match(/^[{}()[\]]/)) return 'bracket';
      if (stream.match(/^(?:===|!==|==|!=|<=|>=|=>|\?\?|\.\.\.|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|[-+*/%&|^!=<>?~:;.,])/)) {
        return 'operator';
      }
      const idMatch = stream.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
      if (idMatch) {
        const word = stream.current();
        if (JS_EMBEDDED_KEYWORDS.has(word)) return 'keyword';
        if (word === 'true' || word === 'false' || word === 'null' || word === 'undefined') return 'atom';
        return 'variableName';
      }
      stream.next();
      return null;
    }

    // ---------------- HTML TAG MODE ----------------
    if (state.mode === 'tag') {
      const phpTok = tryEnterPhp(stream, state);
      if (phpTok) return phpTok;

      if (stream.eatSpace()) return null;

      if (stream.match('/>')) {
        state.mode = 'html';
        state.pendingEmbedded = null;
        state.expectTagName = false;
        state.isClosingTag = false;
        return 'angleBracket';
      }

      if (stream.eat('>')) {
        state.mode = !state.isClosingTag && state.pendingEmbedded ? state.pendingEmbedded : 'html';
        state.pendingEmbedded = null;
        state.expectTagName = false;
        state.isClosingTag = false;
        return 'angleBracket';
      }

      if (state.expectTagName) {
        if (stream.match(/^[a-zA-Z][a-zA-Z0-9_:-]*/)) {
          const tag = stream.current().toLowerCase();
          state.expectTagName = false;
          if (!state.isClosingTag && (tag === 'style' || tag === 'script')) {
            state.pendingEmbedded = tag;
          }
          return 'tagName';
        }
        state.expectTagName = false;
      }

      const ch = stream.peek();
      if (ch === '"' || ch === "'") {
        stream.next();
        state.mode = ch === '"' ? 'attr-double' : 'attr-single';
        return 'string';
      }

      if (stream.eat('=')) {
        return 'operator';
      }

      if (stream.match(/^[a-zA-Z_:@][a-zA-Z0-9_.:@-]*/)) {
        return 'attributeName';
      }

      stream.next();
      return null;
    }

    // ---------------- HTML TEXT MODE ----------------
    const phpTok = tryEnterPhp(stream, state);
    if (phpTok) return phpTok;

    if (stream.match('<!--')) {
      state.mode = 'html-comment';
      while (!stream.eol()) {
        if (stream.match('-->')) {
          state.mode = 'html';
          break;
        }
        stream.next();
      }
      return 'comment';
    }

    if (stream.match(/^<!DOCTYPE[^>]*>/i) || stream.match(/^<\?xml[^>]*\?>/i)) {
      return 'meta';
    }

    if (stream.match('</')) {
      state.mode = 'tag';
      state.pendingEmbedded = null;
      state.expectTagName = true;
      state.isClosingTag = true;
      return 'angleBracket';
    }

    if (stream.peek() === '<' && stream.match(/^<[a-zA-Z]/, false)) {
      stream.next();
      state.mode = 'tag';
      state.pendingEmbedded = null;
      state.expectTagName = true;
      state.isClosingTag = false;
      return 'angleBracket';
    }

    // Consume plain HTML text in a single native C++ scan up to the next `<`
    if (!stream.eatWhile(/[^<]/)) {
      stream.next();
    }
    return null;
  },
  indent(state: HtmlPhpParserState, textAfter: string, cx): number | null {
    if (state.mode === 'php') {
      const depth = state.braceDepth || 0;
      if (/^\s*\}/.test(textAfter)) {
        return Math.max(0, depth - 1) * cx.unit;
      }
      return depth * cx.unit;
    }
    return null;
  },
  languageData: {
    commentTokens: { block: { open: '<!--', close: '-->' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'"] },
  },
});

export const phpLanguage = StreamLanguage.define<CStyleParserState>({
  name: 'php',
  startState: () => ({ inBlockComment: false, inString: false, braceDepth: 0 }),
  token(stream: StringStream, state: CStyleParserState): string | null {
    if (state.inBlockComment) {
      if (stream.match(/.*?\*\//)) {
        state.inBlockComment = false;
        return 'blockComment';
      }
      stream.skipToEnd();
      return 'blockComment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^<\?(?:php)?|\?>/)) return 'meta';
    if (stream.match('//') || stream.match('#')) {
      stream.skipToEnd();
      return 'lineComment';
    }
    if (stream.match('/*')) {
      state.inBlockComment = true;
      if (stream.match(/.*?\*\//)) state.inBlockComment = false;
      else stream.skipToEnd();
      return 'blockComment';
    }
    // PHP variables
    if (stream.match(/^\$[a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*/)) {
      return 'variableName';
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    if (stream.match(/^\d+(\.\d+)?/)) return 'number';
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) return 'bracket';
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|->|=>|::|\+\+|--|==|!=|<=|>=|\+=|-=|\*=|\/=|%=)/)) {
      return 'operator';
    }
    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current().toLowerCase();
      if (PHP_KEYWORDS.has(word)) return 'keyword';
      if (word === 'true' || word === 'false' || word === 'null') return 'atom';
      return 'variableName';
    }
    stream.next();
    return null;
  },
  indent(state: CStyleParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'"] },
    indentOnInput: /^\s*\}$/,
  },
});

// -------------------------------------------------------------
// 8. Shell / Bash Stream Language
// -------------------------------------------------------------
const SHELL_KEYWORDS = new Set([
  'if', 'then', 'else', 'elif', 'fi', 'case', 'esac', 'for', 'select', 'while',
  'until', 'do', 'done', 'in', 'function', 'time', 'export', 'source', 'alias',
  'echo', 'exit', 'return', 'set', 'unset', 'local', 'readonly',
]);

export const shellLanguage = StreamLanguage.define<{ inString: boolean }>({
  name: 'shell',
  startState: () => ({ inString: false }),
  token(stream: StringStream): string | null {
    if (stream.eatSpace()) return null;
    if (stream.match(/^#.*/)) return 'lineComment';
    if (stream.match(/^\$\w+|\$\{[^}]+\}/)) return 'variableName';
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    if (stream.match(/^\d+/)) return 'number';
    if (stream.match(/^(?:[-+*/%=<>!&|]|&&|\|\||\|)/)) return 'operator';
    const match = stream.match(/^[a-zA-Z_][\w-]*/);
    if (match) {
      const word = stream.current();
      if (SHELL_KEYWORDS.has(word)) return 'keyword';
      return 'variableName';
    }
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { line: '#' },
  },
});

// -------------------------------------------------------------
// 9. Swift Stream Language
// -------------------------------------------------------------
interface SwiftParserState {
  blockCommentDepth: number;
  inString: boolean;
  braceDepth: number;
}

const SWIFT_KEYWORDS = new Set([
  'associatedtype', 'actor', 'any', 'async', 'await', 'as', 'break', 'case', 'catch',
  'class', 'continue', 'convenience', 'default', 'defer', 'deinit', 'didSet', 'do',
  'dynamic', 'else', 'enum', 'extension', 'fallthrough', 'fileprivate', 'final',
  'for', 'func', 'get', 'guard', 'if', 'import', 'in', 'infix', 'init', 'inout',
  'internal', 'is', 'isolated', 'lazy', 'let', 'macro', 'mutating', 'nonisolated',
  'nonmutating', 'open', 'operator', 'optional', 'override', 'postfix', 'precedencegroup',
  'prefix', 'private', 'protocol', 'public', 'repeat', 'required', 'rethrows',
  'return', 'self', 'Self', 'set', 'some', 'static', 'struct', 'subscript', 'super',
  'switch', 'throw', 'throws', 'true', 'try', 'typealias', 'unowned', 'var', 'weak',
  'where', 'while', 'willSet', 'yield',
]);

const SWIFT_ATOMS = new Set(['true', 'false', 'nil']);

const SWIFT_BUILTIN_TYPES = new Set([
  'Int', 'Int8', 'Int16', 'Int32', 'Int64', 'UInt', 'UInt8', 'UInt16', 'UInt32', 'UInt64',
  'Float', 'Double', 'Float80', 'Bool', 'String', 'Character', 'UnicodeScalar', 'Substring',
  'Array', 'Dictionary', 'Set', 'Optional', 'Result', 'Void', 'Any', 'AnyObject', 'Error',
  'Task', 'URL', 'Data', 'Date', 'UUID', 'Sequence', 'Collection',
]);

export const swiftLanguage = StreamLanguage.define<SwiftParserState>({
  name: 'swift',
  startState: () => ({ blockCommentDepth: 0, inString: false, braceDepth: 0 }),
  token(stream: StringStream, state: SwiftParserState): string | null {
    // Nested block comments
    if (state.blockCommentDepth > 0) {
      while (!stream.eol()) {
        if (stream.match('/*')) {
          state.blockCommentDepth++;
        } else if (stream.match('*/')) {
          state.blockCommentDepth--;
          if (state.blockCommentDepth === 0) break;
        } else {
          stream.next();
        }
      }
      return 'blockComment';
    }

    if (stream.eatSpace()) return null;

    // Line comment
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'lineComment';
    }

    // Start block comment
    if (stream.match('/*')) {
      state.blockCommentDepth = 1;
      while (!stream.eol()) {
        if (stream.match('/*')) {
          state.blockCommentDepth++;
        } else if (stream.match('*/')) {
          state.blockCommentDepth--;
          if (state.blockCommentDepth === 0) break;
        } else {
          stream.next();
        }
      }
      return 'blockComment';
    }

    // Attributes / Annotations (e.g. @main, @State, @Binding, @Observable, @objc)
    if (stream.match(/^@[a-zA-Z_]\w*/)) {
      return 'annotation';
    }

    // Compiler directives (e.g. #if, #available, #preview, #selector)
    if (stream.match(/^#[a-zA-Z_]\w*/)) {
      return 'meta';
    }

    // Multiline Strings
    if (stream.match(/^"""[\s\S]*?"""/)) {
      return 'string';
    }

    // Standard Strings
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return 'string';
    }

    // Numbers
    if (
      stream.match(/^0x[0-9a-fA-F_]+/i) ||
      stream.match(/^0b[01_]+/i) ||
      stream.match(/^0o[0-7_]+/i) ||
      stream.match(/^\d[\d_]*(\.[\d_]+)?([eE][+-]?\d+)?/)
    ) {
      return 'number';
    }

    // Braces tracking for auto-indent
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) {
      return 'bracket';
    }

    // Operators
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|&&|\|\||\?\?|->|\.\.<|\.\.\.|\+\+|--|==|!=|<=|>=|\+=|-=|\*=|\/=|%=)/)) {
      return 'operator';
    }

    // Identifiers & keywords
    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current();
      if (SWIFT_KEYWORDS.has(word)) return 'keyword';
      if (SWIFT_ATOMS.has(word)) return 'atom';
      if (SWIFT_BUILTIN_TYPES.has(word)) return 'typeName';
      if (/^[A-Z]/.test(word)) return 'className';
      return 'variableName';
    }

    stream.next();
    return null;
  },
  indent(state: SwiftParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"'] },
    indentOnInput: /^\s*\}$/,
    autocomplete: swiftCompletionSource,
  },
});

// -------------------------------------------------------------
// 10. Kotlin Stream Language
// -------------------------------------------------------------
interface KotlinParserState {
  blockCommentDepth: number;
  inString: boolean;
  braceDepth: number;
}

const KOTLIN_KEYWORDS = new Set([
  'abstract', 'actual', 'annotation', 'as', 'break', 'by', 'catch', 'class',
  'companion', 'const', 'constructor', 'continue', 'crossinline', 'data', 'delegate',
  'do', 'dynamic', 'else', 'enum', 'expect', 'external', 'field', 'file', 'final',
  'finally', 'for', 'fun', 'get', 'import', 'in', 'infix', 'init', 'inline', 'inner',
  'interface', 'internal', 'is', 'it', 'lateinit', 'noinline', 'object', 'open',
  'operator', 'out', 'override', 'package', 'param', 'private', 'property',
  'protected', 'public', 'receiver', 'reified', 'return', 'sealed', 'set',
  'setparam', 'super', 'suspend', 'tailrec', 'this', 'throw', 'try', 'typealias',
  'val', 'value', 'var', 'vararg', 'when', 'where', 'while', 'yield',
]);

const KOTLIN_ATOMS = new Set(['true', 'false', 'null']);

const KOTLIN_BUILTIN_TYPES = new Set([
  'Any', 'Unit', 'Nothing', 'Int', 'Long', 'Short', 'Byte', 'Double', 'Float',
  'Boolean', 'Char', 'String', 'Array', 'IntArray', 'LongArray', 'ByteArray',
  'ShortArray', 'DoubleArray', 'FloatArray', 'BooleanArray', 'CharArray',
  'List', 'MutableList', 'Map', 'MutableMap', 'Set', 'MutableSet', 'Sequence',
  'Pair', 'Triple', 'Exception', 'Throwable',
]);

export const kotlinLanguage = StreamLanguage.define<KotlinParserState>({
  name: 'kotlin',
  startState: () => ({ blockCommentDepth: 0, inString: false, braceDepth: 0 }),
  token(stream: StringStream, state: KotlinParserState): string | null {
    // Nested block comments
    if (state.blockCommentDepth > 0) {
      while (!stream.eol()) {
        if (stream.match('/*')) {
          state.blockCommentDepth++;
        } else if (stream.match('*/')) {
          state.blockCommentDepth--;
          if (state.blockCommentDepth === 0) break;
        } else {
          stream.next();
        }
      }
      return 'blockComment';
    }

    if (stream.eatSpace()) return null;

    // Line comment
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'lineComment';
    }

    // Start block comment
    if (stream.match('/*')) {
      state.blockCommentDepth = 1;
      while (!stream.eol()) {
        if (stream.match('/*')) {
          state.blockCommentDepth++;
        } else if (stream.match('*/')) {
          state.blockCommentDepth--;
          if (state.blockCommentDepth === 0) break;
        } else {
          stream.next();
        }
      }
      return 'blockComment';
    }

    // Annotations (e.g. @JvmStatic, @Composable, @OptIn, @Suppress)
    if (stream.match(/^@[a-zA-Z_]\w*/)) {
      return 'annotation';
    }

    // Raw multiline Strings
    if (stream.match(/^"""[\s\S]*?"""/)) {
      return 'string';
    }

    // Standard Strings
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return 'string';
    }

    // Character literals
    if (stream.match(/^'(?:[^'\\]|\\.)*'/)) {
      return 'string';
    }

    // String templates ($var or ${expr})
    if (stream.match(/^\$[a-zA-Z_]\w*/) || stream.match(/^\$\{[^}]+\}/)) {
      return 'variableName';
    }

    // Numbers
    if (
      stream.match(/^0x[0-9a-fA-F_]+/i) ||
      stream.match(/^0b[01_]+/i) ||
      stream.match(/^\d[\d_]*(\.[\d_]+)?([eE][+-]?\d+)?[fFLuU]*/)
    ) {
      return 'number';
    }

    // Braces tracking for auto-indent
    if (stream.eat('{')) {
      state.braceDepth++;
      return 'bracket';
    }
    if (stream.eat('}')) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) {
      return 'bracket';
    }

    // Operators
    if (stream.match(/^(?:[-+*/%&|^!=<>?~:;]|&&|\|\||===|!==|==|!=|<=|>=|\?:|::|->|\.\.<\.\.|\+=|-=|\*=|\/=|%=)/)) {
      return 'operator';
    }

    // Identifiers & keywords
    const match = stream.match(/^[a-zA-Z_]\w*/);
    if (match) {
      const word = stream.current();
      if (KOTLIN_KEYWORDS.has(word)) return 'keyword';
      if (KOTLIN_ATOMS.has(word)) return 'atom';
      if (KOTLIN_BUILTIN_TYPES.has(word)) return 'typeName';
      if (/^[A-Z]/.test(word)) return 'className';
      return 'variableName';
    }

    stream.next();
    return null;
  },
  indent(state: KotlinParserState, textAfter: string, cx): number | null {
    const depth = state.braceDepth || 0;
    if (/^\s*\}/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"', "'"] },
    indentOnInput: /^\s*\}$/,
  },
});

// -------------------------------------------------------------
// 11. Windows Batch / CMD Stream Language (.bat, .cmd)
// -------------------------------------------------------------
interface BatParserState {
  inString: boolean;
  parenDepth: number;
}

const BAT_KEYWORDS = new Set([
  'assoc', 'attrib', 'call', 'cd', 'chdir', 'cls', 'color', 'copy', 'date', 'del',
  'dir', 'do', 'echo', 'else', 'endlocal', 'erase', 'errorlevel', 'exist', 'exit',
  'find', 'findstr', 'for', 'ftype', 'goto', 'if', 'in', 'md', 'mkdir', 'move',
  'not', 'pause', 'popd', 'prompt', 'pushd', 'rd', 'rem', 'ren', 'rename', 'rmdir',
  'robocopy', 'set', 'setlocal', 'shift', 'start', 'time', 'title', 'type', 'ver',
  'vol', 'xcopy', 'choice', 'timeout', 'defined', 'equ', 'neq', 'lss', 'leq',
  'gtr', 'geq',
]);

export const batLanguage = StreamLanguage.define<BatParserState>({
  name: 'bat',
  startState: () => ({ inString: false, parenDepth: 0 }),
  token(stream: StringStream, state: BatParserState): string | null {
    if (stream.eatSpace()) return null;

    // Line comment via REM or @REM (case-insensitive)
    if (stream.match(/^@?rem\b/i)) {
      stream.skipToEnd();
      return 'lineComment';
    }

    // Line comment via :: (colon-colon pseudo label)
    if (stream.match(/^::.*/)) {
      stream.skipToEnd();
      return 'lineComment';
    }

    // Labels: :label_name
    if (stream.match(/^:[a-zA-Z0-9_\-]+/)) {
      return 'labelName';
    }

    // Directives: @echo off, @echo on, or @ prefix
    if (stream.eat('@')) {
      return 'meta';
    }

    // Strings: "..."
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return 'string';
    }

    // Environment variables %VAR%, delayed expansion !VAR!, arguments %1-%9, %*, %~dp0, loop %%i
    if (
      stream.match(/^%~[a-zA-Z0-9_$]+/) ||
      stream.match(/^%[a-zA-Z0-9_#$]+%/) ||
      stream.match(/^![a-zA-Z0-9_#$]+!/) ||
      stream.match(/^%\d\b/) ||
      stream.match(/^%\*/) ||
      stream.match(/^%%[a-zA-Z]/)
    ) {
      return 'variableName';
    }

    // Numbers
    if (stream.match(/^\d+/)) {
      return 'number';
    }

    // Parentheses tracking for block auto-indent (e.g. IF (...) ELSE (...))
    if (stream.eat('(')) {
      state.parenDepth++;
      return 'bracket';
    }
    if (stream.eat(')')) {
      state.parenDepth = Math.max(0, state.parenDepth - 1);
      return 'bracket';
    }
    if (stream.match(/^[()[\]]/)) {
      return 'bracket';
    }

    // Operators and redirections (|, >, >>, <, 2>&1, &, &&, ||, ==)
    if (stream.match(/^(?:2>&1|>>|>|<|\|\||&&|\||==|&|\+)/)) {
      return 'operator';
    }

    // Identifiers and commands
    const match = stream.match(/^[a-zA-Z_][\w-]*/);
    if (match) {
      const word = stream.current().toLowerCase();
      if (BAT_KEYWORDS.has(word)) return 'keyword';
      return 'variableName';
    }

    stream.next();
    return null;
  },
  indent(state: BatParserState, textAfter: string, cx): number | null {
    const depth = state.parenDepth || 0;
    if (/^\s*\)/.test(textAfter)) {
      return Math.max(0, depth - 1) * cx.unit;
    }
    return depth * cx.unit;
  },
  languageData: {
    commentTokens: { line: 'REM ' },
    closeBrackets: { brackets: ['(', '[', '"'] },
    indentOnInput: /^\s*\)$/,
  },
});

// -------------------------------------------------------------
// TOML Stream Language (Cargo.toml, rustfmt.toml, pyproject.toml, etc.)
// -------------------------------------------------------------
export const tomlLanguage = StreamLanguage.define<{ inMultiline: '"""' | "'''" | null }>({
  name: 'toml',
  startState: (): { inMultiline: '"""' | "'''" | null } => ({ inMultiline: null }),
  token(stream: StringStream, state): string | null {
    if (state.inMultiline) {
      const endIdx = stream.string.indexOf(state.inMultiline, stream.pos);
      if (endIdx !== -1) {
        stream.pos = endIdx + 3;
        state.inMultiline = null;
      } else {
        stream.skipToEnd();
      }
      return 'string';
    }
    if (stream.eatSpace()) return null;
    if (stream.peek() === '#') {
      stream.skipToEnd();
      return 'lineComment';
    }
    if (stream.sol() && stream.match(/^\[\[[^\]]+\]\]|^\[[^\]]+\]/)) {
      return 'heading';
    }
    if (stream.match(/^"""/)) {
      const endIdx = stream.string.indexOf('"""', stream.pos);
      if (endIdx !== -1) {
        stream.pos = endIdx + 3;
      } else {
        state.inMultiline = '"""';
        stream.skipToEnd();
      }
      return 'string';
    }
    if (stream.match(/^'''/)) {
      const endIdx = stream.string.indexOf("'''", stream.pos);
      if (endIdx !== -1) {
        stream.pos = endIdx + 3;
      } else {
        state.inMultiline = "'''";
        stream.skipToEnd();
      }
      return 'string';
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"/) || stream.match(/^'[^']*'/)) {
      return 'string';
    }
    if (stream.match(/^(?:true|false)\b/)) {
      return 'bool';
    }
    if (stream.match(/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?/)) {
      return 'number';
    }
    if (stream.match(/^[+-]?(?:0x[0-9a-fA-F_]+|0o[0-7_]+|0b[01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)/)) {
      return 'number';
    }
    if (stream.match(/^[a-zA-Z0-9_-]+(?=\s*[=.])/)) {
      return 'propertyName';
    }
    if (stream.match(/^[=.,{}\[\]]/)) {
      return 'punctuation';
    }
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { line: '#' },
    closeBrackets: { brackets: ['[', '{', '"', "'"] },
  },
});

// -------------------------------------------------------------
// Language Extension Resolver
// -------------------------------------------------------------
export function getLanguageExtension(
  languageOrFilename?: string,
  fallbackFilename?: string,
  content?: string
): Extension {
  const target = (languageOrFilename || fallbackFilename || '').trim().toLowerCase();
  if (!target) return [];

  // Match by filename extension
  if (target.endsWith('.js') || target.endsWith('.mjs') || target.endsWith('.cjs')) {
    return javascript();
  }
  if (target.endsWith('.jsx')) {
    return javascript({ jsx: true });
  }
  if (target.endsWith('.ts') || target.endsWith('.mts') || target.endsWith('.cts')) {
    return javascript({ typescript: true });
  }
  if (target.endsWith('.tsx')) {
    return javascript({ jsx: true, typescript: true });
  }
  if (target.endsWith('.html') || target.endsWith('.htm')) {
    return containsPhpCode(content) ? phpHtmlLanguage : html();
  }
  if (target.endsWith('.xml') || target.endsWith('.svg')) {
    return html();
  }
  if (target.endsWith('.css') || target.endsWith('.scss') || target.endsWith('.less')) {
    return css();
  }
  if (target.endsWith('.json')) {
    return json();
  }
  if (target.endsWith('.md') || target.endsWith('.markdown')) {
    return markdown();
  }
  if (target.endsWith('.py')) {
    return python();
  }
  if (target.endsWith('.rs')) {
    return rust();
  }
  if (target.endsWith('.java')) {
    return javaLanguage;
  }
  if (target.endsWith('.c') || target.endsWith('.h')) {
    return cppLanguage;
  }
  if (target.endsWith('.cpp') || target.endsWith('.hpp') || target.endsWith('.cc') || target.endsWith('.cxx') || target.endsWith('.hh') || target.endsWith('.hxx')) {
    return cppLanguage;
  }
  if (target.endsWith('.cs')) {
    return csharpLanguage;
  }
  if (target.endsWith('.go')) {
    return goLanguage;
  }
  if (target.endsWith('.blade.php') || target.endsWith('.blade') || target === 'blade') {
    return [
      html(),
      htmlLanguage.data.of({
        commentTokens: {
          block: { open: '{{--', close: '--}}' },
        },
      }),
    ];
  }
  if (target.endsWith('.php') || target.endsWith('.phtml')) {
    return phpHtmlLanguage;
  }
  if (target.endsWith('.sql')) {
    return sqlLanguage;
  }
  if (target.endsWith('.yaml') || target.endsWith('.yml')) {
    return yamlLanguage;
  }
  if (target.endsWith('.toml') || target.endsWith('cargo.lock')) {
    return tomlLanguage;
  }
  if (target.endsWith('.sh') || target.endsWith('.bash') || target.endsWith('.zsh')) {
    return shellLanguage;
  }
  if (target.endsWith('.swift')) {
    return swiftLanguage;
  }
  if (target.endsWith('.kt') || target.endsWith('.kts')) {
    return kotlinLanguage;
  }
  if (target.endsWith('.bat') || target.endsWith('.cmd')) {
    return batLanguage;
  }

  // Match by exact language identifier
  switch (target) {
    case 'javascript':
    case 'js':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'typescript':
    case 'ts':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ jsx: true, typescript: true });
    case 'html':
      return containsPhpCode(content) ? phpHtmlLanguage : html();
    case 'xml':
    case 'svg':
      return html();
    case 'css':
    case 'scss':
    case 'less':
      return css();
    case 'json':
      return json();
    case 'markdown':
    case 'md':
      return markdown();
    case 'python':
    case 'py':
      return python();
    case 'rust':
    case 'rs':
      return rust();
    case 'java':
      return javaLanguage;
    case 'c':
      return cppLanguage;
    case 'cpp':
    case 'c++':
      return cppLanguage;
    case 'csharp':
    case 'cs':
      return csharpLanguage;
    case 'go':
    case 'golang':
      return goLanguage;
    case 'blade':
      return [
        html(),
        htmlLanguage.data.of({
          commentTokens: {
            block: { open: '{{--', close: '--}}' },
          },
        }),
      ];
    case 'php':
      return phpHtmlLanguage;
    case 'sql':
      return sqlLanguage;
    case 'yaml':
    case 'yml':
      return yamlLanguage;
    case 'toml':
      return tomlLanguage;
    case 'shell':
    case 'bash':
    case 'sh':
      return shellLanguage;
    case 'swift':
      return swiftLanguage;
    case 'kotlin':
    case 'kt':
    case 'kts':
      return kotlinLanguage;
    case 'bat':
    case 'cmd':
    case 'batch':
      return batLanguage;
    default:
      // If language identifier didn't match, try checking fallback filename if provided
      if (fallbackFilename && fallbackFilename.toLowerCase() !== target) {
        return getLanguageExtension(fallbackFilename, undefined, content);
      }
      return [];
  }
}

// -------------------------------------------------------------
// Language Name Detector for UI & Status Bar
// -------------------------------------------------------------
export function detectLanguageName(filenameOrLang?: string, fallbackLangId?: string): string {
  const target = (filenameOrLang || fallbackLangId || '').trim();
  if (!target) return 'Plain Text';

  const lower = target.toLowerCase();
  if (lower.endsWith('.blade.php') || lower.endsWith('.blade') || lower === 'blade') {
    return 'Blade';
  }

  const ext = target.includes('.') ? target.split('.').pop()?.toLowerCase() : target.toLowerCase();

  switch (ext) {
    case 'js':
    case 'mjs':
    case 'cjs':
    case 'javascript':
      return 'JavaScript';
    case 'ts':
    case 'mts':
    case 'cts':
    case 'typescript':
      return 'TypeScript';
    case 'jsx':
      return 'JavaScript (JSX)';
    case 'tsx':
      return 'TypeScript (TSX)';
    case 'html':
    case 'htm':
      return 'HTML';
    case 'xml':
      return 'XML';
    case 'svg':
      return 'SVG';
    case 'css':
    case 'scss':
    case 'less':
      return 'CSS';
    case 'json':
      return 'JSON';
    case 'md':
    case 'markdown':
      return 'Markdown';
    case 'py':
    case 'python':
      return 'Python';
    case 'rs':
    case 'rust':
      return 'Rust';
    case 'java':
      return 'Java';
    case 'c':
      return 'C';
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
    case 'hh':
    case 'hxx':
    case 'c++':
      return 'C++';
    case 'cs':
    case 'csharp':
      return 'C#';
    case 'go':
    case 'golang':
      return 'Go';
    case 'blade':
      return 'Blade';
    case 'php':
    case 'phtml':
      return 'PHP';
    case 'sql':
      return 'SQL';
    case 'yaml':
    case 'yml':
      return 'YAML';
    case 'toml':
      return 'TOML';
    case 'sh':
    case 'bash':
    case 'zsh':
    case 'shell':
      return 'Shell Script';
    case 'swift':
      return 'Swift';
    case 'kt':
    case 'kts':
    case 'kotlin':
      return 'Kotlin';
    case 'bat':
    case 'cmd':
    case 'batch':
      return 'Batch Script';
    case 'png':
      return 'PNG Image';
    case 'jpg':
    case 'jpeg':
      return 'JPEG Image';
    case 'gif':
      return 'GIF Image';
    case 'webp':
      return 'WebP Image';
    case 'bmp':
      return 'BMP Image';
    case 'ico':
      return 'Icon Image';
    default:
      if (fallbackLangId && fallbackLangId !== target) {
        return detectLanguageName(fallbackLangId);
      }
      return 'Plain Text';
  }
}
