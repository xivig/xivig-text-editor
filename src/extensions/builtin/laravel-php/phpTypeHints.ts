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

const refreshPhpTypeHintsEffect = StateEffect.define<boolean>();

export interface PhpTypeHint {
  /** Character offset in the document right after the variable identifier */
  pos: number;
  /** 1-based line number */
  line: number;
  /** Variable name including leading `$` (e.g. `$user`) */
  name: string;
  /** Inferred PHP/Laravel type without leading `: ` */
  type: string;
  /** Binding kind */
  kind: 'assign' | 'foreach' | 'prop' | 'inject';
}

interface PhpFnSignatureInfo {
  returnType: string;
}

const MAX_HINT_DOC_LENGTH = 250_000;

const PHP_INT_RE = /^-?(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*)$/;
const PHP_FLOAT_RE = /^-?(?:\d[\d_]*\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*[eE][+-]?\d+)$/;
const SINGLE_STR_RE = /^'(?:\\.|[^'\\])*'$/;
const DOUBLE_STR_RE = /^"(?:\\.|[^"\\])*"$/;
const CAST_RE = /^\(\s*(int|integer|float|double|real|string|bool|boolean|array|object)\s*\)\s*(.+)$/i;

const PHP_BUILTIN_RETURN_TYPES: Record<string, string> = {
  // int
  strlen: 'int',
  mb_strlen: 'int',
  count: 'int',
  sizeof: 'int',
  time: 'int',
  strtotime: 'int|false',
  intval: 'int',
  ord: 'int',
  array_sum: 'int|float',
  array_product: 'int|float',
  strpos: 'int|false',
  strrpos: 'int|false',
  stripos: 'int|false',
  mb_strpos: 'int|false',
  preg_match: 'int|false',
  preg_match_all: 'int|false',
  rand: 'int',
  random_int: 'int',
  min: 'mixed',
  max: 'mixed',
  round: 'float',
  floor: 'float',
  ceil: 'float',
  floatval: 'float',
  // bool
  in_array: 'bool',
  array_key_exists: 'bool',
  isset: 'bool',
  empty: 'bool',
  is_array: 'bool',
  is_string: 'bool',
  is_int: 'bool',
  is_integer: 'bool',
  is_float: 'bool',
  is_bool: 'bool',
  is_null: 'bool',
  is_numeric: 'bool',
  is_object: 'bool',
  is_iterable: 'bool',
  is_callable: 'bool',
  file_exists: 'bool',
  is_file: 'bool',
  is_dir: 'bool',
  str_contains: 'bool',
  str_starts_with: 'bool',
  str_ends_with: 'bool',
  boolval: 'bool',
  method_exists: 'bool',
  property_exists: 'bool',
  class_exists: 'bool',
  // string
  trim: 'string',
  ltrim: 'string',
  rtrim: 'string',
  strtolower: 'string',
  strtoupper: 'string',
  mb_strtolower: 'string',
  mb_strtoupper: 'string',
  ucfirst: 'string',
  lcfirst: 'string',
  ucwords: 'string',
  str_replace: 'string|array',
  str_ireplace: 'string|array',
  preg_replace: 'string|array|null',
  implode: 'string',
  join: 'string',
  sprintf: 'string',
  substr: 'string',
  mb_substr: 'string',
  md5: 'string',
  sha1: 'string',
  hash: 'string',
  json_encode: 'string|false',
  htmlspecialchars: 'string',
  htmlentities: 'string',
  strip_tags: 'string',
  nl2br: 'string',
  number_format: 'string',
  date: 'string',
  gmdate: 'string',
  basename: 'string',
  dirname: 'string',
  file_get_contents: 'string|false',
  chr: 'string',
  str_repeat: 'string',
  str_pad: 'string',
  urlencode: 'string',
  rawurlencode: 'string',
  base64_encode: 'string',
  uniqid: 'string',
  strval: 'string',
  get_class: 'string',
  // array
  explode: 'array',
  array_map: 'array',
  array_filter: 'array',
  array_keys: 'array',
  array_values: 'array',
  array_merge: 'array',
  array_merge_recursive: 'array',
  array_slice: 'array',
  array_splice: 'array',
  array_unique: 'array',
  array_reverse: 'array',
  array_flip: 'array',
  array_combine: 'array',
  array_chunk: 'array',
  array_column: 'array',
  array_diff: 'array',
  array_intersect: 'array',
  array_fill: 'array',
  array_pad: 'array',
  array_pluck: 'array',
  range: 'array',
  compact: 'array',
  preg_split: 'array|false',
  str_split: 'array',
  scandir: 'array|false',
  glob: 'array|false',
  // Laravel global helpers
  view: 'View',
  route: 'string',
  to_route: 'RedirectResponse',
  url: 'string',
  asset: 'string',
  secure_asset: 'string',
  mix: 'HtmlString',
  action: 'string',
  back: 'RedirectResponse',
  redirect: 'RedirectResponse',
  response: 'ResponseFactory',
  request: 'Request',
  auth: 'Guard',
  session: 'SessionManager',
  cache: 'CacheManager',
  cookie: 'CookieJar',
  collect: 'Collection',
  now: 'Carbon',
  today: 'Carbon',
  app: 'Application',
  str: 'Stringable',
  bcrypt: 'string',
  csrf_token: 'string',
  csrf_field: 'HtmlString',
  method_field: 'HtmlString',
  trans: 'string',
  __: 'string',
  old: 'mixed',
  config: 'mixed',
  env: 'mixed',
  data_get: 'mixed',
  data_set: 'mixed',
  value: 'mixed',
  logger: 'LoggerInterface',
  validator: 'Validator',
  event: 'array|null',
  dispatch: 'PendingDispatch',
  base_path: 'string',
  app_path: 'string',
  config_path: 'string',
  database_path: 'string',
  public_path: 'string',
  resource_path: 'string',
  storage_path: 'string',
  lang_path: 'string',
  class_basename: 'string',
  e: 'string',
  filled: 'bool',
  blank: 'bool',
  throw_if: 'mixed',
  throw_unless: 'mixed',
};

const LARAVEL_STATIC_RETURN_TYPES: Record<string, string> = {
  // DB & Schema
  'DB::table': 'QueryBuilder',
  'DB::select': 'array',
  'DB::selectOne': 'object|null',
  'DB::scalar': 'mixed',
  'DB::connection': 'Connection',
  'DB::raw': 'Expression',
  // Auth
  'Auth::user': '?User',
  'Auth::id': '?int',
  'Auth::check': 'bool',
  'Auth::guest': 'bool',
  'Auth::guard': 'Guard',
  'Auth::attempt': 'bool',
  // Http facade
  'Http::get': 'Response',
  'Http::post': 'Response',
  'Http::put': 'Response',
  'Http::patch': 'Response',
  'Http::delete': 'Response',
  'Http::withToken': 'PendingRequest',
  'Http::withHeaders': 'PendingRequest',
  'Http::timeout': 'PendingRequest',
  'Http::retry': 'PendingRequest',
  'Http::asJson': 'PendingRequest',
  'Http::asForm': 'PendingRequest',
  // Cache / Session / Config / Storage
  'Cache::get': 'mixed',
  'Cache::has': 'bool',
  'Cache::put': 'bool',
  'Cache::forever': 'bool',
  'Cache::forget': 'bool',
  'Session::get': 'mixed',
  'Session::has': 'bool',
  'Session::exists': 'bool',
  'Storage::disk': 'Filesystem',
  'Storage::exists': 'bool',
  'Storage::get': '?string',
  'Storage::url': 'string',
  'Storage::put': 'bool',
  'Storage::delete': 'bool',
  'Config::get': 'mixed',
  'Config::has': 'bool',
  'Config::string': 'string',
  'Config::integer': 'int',
  'Config::boolean': 'bool',
  'Config::array': 'array',
  // Carbon
  'Carbon::now': 'Carbon',
  'Carbon::today': 'Carbon',
  'Carbon::tomorrow': 'Carbon',
  'Carbon::yesterday': 'Carbon',
  'Carbon::parse': 'Carbon',
  'Carbon::create': 'Carbon',
  'Carbon::createFromFormat': 'Carbon',
  // Str
  'Str::of': 'Stringable',
  'Str::slug': 'string',
  'Str::uuid': 'UuidInterface',
  'Str::ulid': 'Ulid',
  'Str::random': 'string',
  'Str::lower': 'string',
  'Str::upper': 'string',
  'Str::title': 'string',
  'Str::headline': 'string',
  'Str::camel': 'string',
  'Str::snake': 'string',
  'Str::kebab': 'string',
  'Str::studly': 'string',
  'Str::plural': 'string',
  'Str::singular': 'string',
  'Str::limit': 'string',
  'Str::words': 'string',
  'Str::substr': 'string',
  'Str::replace': 'string',
  'Str::contains': 'bool',
  'Str::startsWith': 'bool',
  'Str::endsWith': 'bool',
  'Str::is': 'bool',
  'Str::isUuid': 'bool',
  'Str::isJson': 'bool',
  'Str::isEmpty': 'bool',
  'Str::length': 'int',
  // Arr
  'Arr::only': 'array',
  'Arr::except': 'array',
  'Arr::pluck': 'array',
  'Arr::flatten': 'array',
  'Arr::wrap': 'array',
  'Arr::where': 'array',
  'Arr::map': 'array',
  'Arr::collapse': 'array',
  'Arr::exists': 'bool',
  'Arr::has': 'bool',
  'Arr::isAssoc': 'bool',
  'Arr::isList': 'bool',
  // Collection
  'Collection::make': 'Collection',
  'Collection::empty': 'Collection',
  'Collection::wrap': 'Collection',
  'Collection::times': 'Collection',
  // View / Redirect / Route / Response
  'View::make': 'View',
  'Redirect::route': 'RedirectResponse',
  'Redirect::to': 'RedirectResponse',
  'Redirect::back': 'RedirectResponse',
  'Route::currentRouteName': '?string',
  'Route::is': 'bool',
  'Validator::make': 'Validator',
  'Hash::make': 'string',
  'Hash::check': 'bool',
  'Crypt::encrypt': 'string',
  'Crypt::encryptString': 'string',
  'Crypt::decryptString': 'string',
  'URL::route': 'string',
  'URL::signedRoute': 'string',
  'URL::to': 'string',
  'URL::current': 'string',
  'URL::full': 'string',
  'URL::previous': 'string',
};

const MODEL_QUERY_STATIC_METHODS = new Set([
  'query',
  'where',
  'whereIn',
  'whereNotNull',
  'whereNull',
  'whereHas',
  'with',
  'withCount',
  'orderBy',
  'latest',
  'oldest',
  'limit',
  'take',
]);

const MODEL_SINGLE_STATIC_METHODS = new Set([
  'create',
  'findOrFail',
  'firstOrCreate',
  'updateOrCreate',
  'firstOrNew',
  'firstOrFail',
  'make',
  'sole',
]);

const MODEL_NULLABLE_STATIC_METHODS = new Set(['find', 'first']);

const ELOQUENT_NON_MODELS = new Set([
  'DB',
  'Schema',
  'Route',
  'Auth',
  'Cache',
  'Session',
  'Storage',
  'Config',
  'Log',
  'Http',
  'Str',
  'Arr',
  'Carbon',
  'View',
  'Redirect',
  'Validator',
  'Hash',
  'Crypt',
  'URL',
  'Mail',
  'Queue',
  'Event',
  'Gate',
  'File',
  'Artisan',
  'Cookie',
  'Request',
  'Response',
  'Collection',
  'App',
  'Lang',
  'Notification',
  'Process',
  'Vite',
  'Blade',
  'Date',
  'Number',
  'Benchmark',
  'Context',
  'Concurrency',
  'self',
  'static',
  'parent',
]);

function normalizeCastType(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === 'integer') return 'int';
  if (lower === 'double' || lower === 'real') return 'float';
  if (lower === 'boolean') return 'bool';
  return lower;
}

function stripTrailingPhpComment(line: string): string {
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
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    } else if (ch === '#') {
      // Skip PHP 8 attributes `#[...]`
      if (line[i + 1] === '[') continue;
      return line.slice(0, i);
    }
  }
  return line;
}

function splitTopLevelArgs(expr: string, sep = ','): string[] {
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
    if (inner !== null && inner.length + 2 === e.length) {
      e = inner.trim();
    } else {
      break;
    }
  }
  return e;
}

function extractGenericInner(ty: string, wrapper: string): string | null {
  const prefix = `${wrapper}<`;
  if (!ty.startsWith(prefix) || !ty.endsWith('>')) return null;
  return ty.slice(prefix.length, -1).trim();
}

function shortClassName(raw: string): string {
  const cleaned = raw.trim().replace(/^\\+/, '');
  const parts = cleaned.split('\\');
  return parts[parts.length - 1] || cleaned;
}

function findLastTopLevelArrowCall(
  expr: string
): { receiver: string; method: string; args: string } | null {
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = expr.length - 1; i >= 1; i--) {
    const ch = expr[i];
    const prev = expr[i - 1];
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
    else if (
      depthParen === 0 &&
      depthBracket === 0 &&
      depthBrace === 0 &&
      ch === '>' &&
      prev === '-'
    ) {
      const receiver = expr.slice(0, i - 1).trim();
      const isNullsafe = receiver.endsWith('?');
      const cleanReceiver = isNullsafe ? receiver.slice(0, -1).trim() : receiver;
      const tail = expr.slice(i + 1).trim();
      if (!cleanReceiver) return null;

      const m = tail.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
      if (m) {
        const parenIdx = tail.indexOf('(');
        const inner = extractBalancedInner(tail, parenIdx, '(', ')');
        if (inner !== null && parenIdx + inner.length + 2 === tail.length) {
          return {
            receiver: cleanReceiver,
            method: m[1],
            args: inner.trim(),
          };
        }
      }
      return null;
    }
  }
  return null;
}

function collectPhpFunctionSignatures(lines: string[]): {
  fns: Map<string, PhpFnSignatureInfo>;
  methods: Map<string, PhpFnSignatureInfo>;
} {
  const fns = new Map<string, PhpFnSignatureInfo>();
  const methods = new Map<string, PhpFnSignatureInfo>();
  const sigRe =
    /(?:(public|protected|private)\s+)?(?:static\s+)?(?:final\s+|abstract\s+)?function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/;

  for (let i = 0; i < lines.length; i++) {
    const clean = stripTrailingPhpComment(lines[i]).trim();
    if (!clean.includes('function ')) continue;
    const match = clean.match(sigRe);
    if (!match) continue;

    let sig = clean;
    let j = i;
    while (!sig.includes('{') && !sig.includes(';') && j + 1 < lines.length && j - i < 4) {
      j++;
      sig += ' ' + stripTrailingPhpComment(lines[j]).trim();
    }

    const retMatch = sig.match(/\)\s*:\s*(\??\\?[a-zA-Z_][a-zA-Z0-9_\\|&?]*)\s*(?:\{|;|$)/);
    if (retMatch) {
      const returnType = retMatch[1]
        .split('|')
        .map((part) => (part.startsWith('?') ? `?${shortClassName(part.slice(1))}` : shortClassName(part)))
        .join('|');
      if (match[1]) {
        methods.set(match[2], { returnType });
      } else {
        fns.set(match[2], { returnType });
      }
    }
  }

  return { fns, methods };
}

/**
 * Lightweight local PHP & Laravel expression type inference.
 */
export function inferPhpExpressionType(
  rawExpr: string,
  env: Map<string, string>,
  fns: Map<string, PhpFnSignatureInfo> = new Map(),
  methods: Map<string, PhpFnSignatureInfo> = new Map()
): string | null {
  const expr = unwrapOuterParens(rawExpr).replace(/;$/, '').trim();
  if (!expr) return null;

  // 1. Explicit cast: `(int) $x`, `(string) $x`, `(array) $x`, etc.
  const castMatch = expr.match(CAST_RE);
  if (castMatch) {
    return normalizeCastType(castMatch[1]);
  }

  // 2. Method chains: `$q->get()`, `$users->first()`, `response()->json(...)`, `$this->getUser()`
  const arrow = findLastTopLevelArrowCall(expr);
  if (arrow) {
    const recvType = inferPhpExpressionType(arrow.receiver, env, fns, methods);
    const builderInner = recvType ? extractGenericInner(recvType, 'Builder') : null;
    const collectionInner = recvType ? extractGenericInner(recvType, 'Collection') : null;

    if (arrow.receiver === '$this') {
      const methodSig = methods.get(arrow.method);
      if (methodSig) return methodSig.returnType;
    }

    switch (arrow.method) {
      case 'get':
        if (builderInner) return `Collection<${builderInner}>`;
        if (recvType === 'QueryBuilder') return 'Collection';
        if (recvType === 'Request') return 'mixed';
        if (recvType === 'CacheManager' || recvType === 'SessionManager') return 'mixed';
        return null;
      case 'pluck':
      case 'values':
      case 'keys':
      case 'filter':
      case 'map':
      case 'sortBy':
      case 'sortByDesc':
      case 'unique':
      case 'flatten':
      case 'take':
      case 'skip':
      case 'slice':
      case 'merge':
      case 'collect':
        if (collectionInner) return `Collection<${collectionInner}>`;
        if (builderInner && arrow.method === 'pluck') return 'Collection';
        if (recvType === 'Collection' || recvType === 'QueryBuilder' || recvType === 'Builder') {
          return 'Collection';
        }
        return null;
      case 'where':
      case 'orWhere':
      case 'whereIn':
      case 'whereNotIn':
      case 'whereNull':
      case 'whereNotNull':
      case 'whereHas':
      case 'withCount':
      case 'orderBy':
      case 'orderByDesc':
      case 'latest':
      case 'oldest':
      case 'groupBy':
      case 'having':
      case 'select':
      case 'join':
      case 'leftJoin':
      case 'limit':
        if (builderInner) return `Builder<${builderInner}>`;
        if (recvType === 'QueryBuilder') return 'QueryBuilder';
        if (collectionInner) return `Collection<${collectionInner}>`;
        if (recvType === 'Collection') return 'Collection';
        return null;
      case 'first':
      case 'find':
        if (builderInner) return `?${builderInner}`;
        if (collectionInner) return `?${collectionInner}`;
        return null;
      case 'firstOrFail':
      case 'findOrFail':
      case 'sole':
        if (builderInner) return builderInner;
        return null;
      case 'paginate':
        return builderInner ? `LengthAwarePaginator<${builderInner}>` : 'LengthAwarePaginator';
      case 'simplePaginate':
        return builderInner ? `Paginator<${builderInner}>` : 'Paginator';
      case 'cursorPaginate':
        return builderInner ? `CursorPaginator<${builderInner}>` : 'CursorPaginator';
      case 'count':
      case 'status':
      case 'getStatusCode':
        return 'int';
      case 'sum':
      case 'avg':
        return 'int|float';
      case 'exists':
      case 'doesntExist':
      case 'isEmpty':
      case 'isNotEmpty':
      case 'contains':
      case 'has':
      case 'filled':
      case 'boolean':
      case 'ok':
      case 'successful':
      case 'failed':
      case 'clientError':
      case 'serverError':
      case 'check':
      case 'guest':
      case 'save':
      case 'update':
      case 'delete':
        return 'bool';
      case 'toArray':
      case 'all':
      case 'validated':
      case 'only':
      case 'except':
      case 'headers':
        if (arrow.method === 'all' && builderInner) return `Collection<${builderInner}>`;
        return 'array';
      case 'json':
        if (recvType === 'ResponseFactory') return 'JsonResponse';
        if (recvType === 'Response') return 'array';
        if (recvType === 'Request') return 'mixed';
        return 'JsonResponse';
      case 'view':
        if (recvType === 'ResponseFactory') return 'Response';
        return 'View';
      case 'toJson':
      case 'body':
      case 'render':
      case 'toString':
      case 'format':
      case 'toDateString':
      case 'toDateTimeString':
      case 'toIso8601String':
      case 'diffForHumans':
      case 'getContent':
      case 'path':
      case 'fullUrl':
      case 'method':
      case 'header':
      case 'slug':
      case 'upper':
      case 'lower':
      case 'trim':
      case 'camel':
      case 'snake':
      case 'kebab':
      case 'title':
        return 'string';
      case 'string':
        return recvType === 'Request' ? 'Stringable' : 'string';
      case 'integer':
        return 'int';
      case 'float':
        return 'float';
      case 'user':
        return recvType === 'Guard' || recvType === 'Request' ? '?User' : null;
      case 'id':
        return recvType === 'Guard' ? '?int' : null;
      case 'with':
        if (recvType === 'View' || recvType === 'RedirectResponse') return recvType;
        if (builderInner) return `Builder<${builderInner}>`;
        if (recvType === 'QueryBuilder') return 'QueryBuilder';
        if (collectionInner) return `Collection<${collectionInner}>`;
        if (recvType === 'Collection') return 'Collection';
        return null;
      case 'withErrors':
      case 'withInput':
        return 'RedirectResponse';
      case 'route':
        return recvType === 'RedirectResponse' ? 'RedirectResponse' : 'mixed';
      case 'input':
      case 'query':
      case 'post':
        return recvType === 'Request' ? 'mixed' : null;
      default: {
        const methodSig = methods.get(arrow.method);
        if (methodSig) return methodSig.returnType;
        return null;
      }
    }
  }

  // 3. Literals
  if (expr === 'true' || expr === 'false' || expr.toLowerCase() === 'true' || expr.toLowerCase() === 'false') {
    if (/^(true|false)$/i.test(expr)) return 'bool';
  }
  if (/^null$/i.test(expr)) return 'null';
  if (PHP_INT_RE.test(expr)) return 'int';
  if (PHP_FLOAT_RE.test(expr)) return 'float';
  if (SINGLE_STR_RE.test(expr) || DOUBLE_STR_RE.test(expr)) return 'string';
  if (expr.startsWith('[') && expr.endsWith(']')) return 'array';
  if (/^array\s*\(/i.test(expr) && expr.endsWith(')')) return 'array';

  // 4. `new ClassName(...)`
  const newMatch = expr.match(/^new\s+\\?([a-zA-Z_][a-zA-Z0-9_\\]*)(?:\s*\(|$)/);
  if (newMatch) {
    return shortClassName(newMatch[1]);
  }

  // 5. `fn(...) => ...` / `function (...)`
  if (/^(?:fn|function)\s*\(/.test(expr)) {
    return 'Closure';
  }

  // 6. Static calls: `User::all()`, `Carbon::now()`, `DB::table(...)`, `Str::slug(...)`
  const staticMatch = expr.match(/^\\?([a-zA-Z_][a-zA-Z0-9_\\]*)::([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (staticMatch) {
    const className = shortClassName(staticMatch[1]);
    const methodName = staticMatch[2];
    const key = `${className}::${methodName}`;

    if (LARAVEL_STATIC_RETURN_TYPES[key]) {
      return LARAVEL_STATIC_RETURN_TYPES[key];
    }

    if (!ELOQUENT_NON_MODELS.has(className) && /^[A-Z]/.test(className)) {
      if (methodName === 'all' || methodName === 'get') return `Collection<${className}>`;
      if (methodName === 'paginate') return `LengthAwarePaginator<${className}>`;
      if (methodName === 'simplePaginate') return `Paginator<${className}>`;
      if (methodName === 'cursorPaginate') return `CursorPaginator<${className}>`;
      if (MODEL_QUERY_STATIC_METHODS.has(methodName)) return `Builder<${className}>`;
      if (MODEL_SINGLE_STATIC_METHODS.has(methodName)) return className;
      if (MODEL_NULLABLE_STATIC_METHODS.has(methodName)) return `?${className}`;
    }

    return null;
  }

  // 7. Function call: `strlen(...)`, `json_decode($s, true)`, `view(...)`, `collect(...)`, local fn
  const fnCall = expr.match(/^\\?([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  if (fnCall) {
    const name = fnCall[1];
    const parenIdx = expr.indexOf('(');
    const inner = extractBalancedInner(expr, parenIdx, '(', ')');
    if (inner !== null && parenIdx + inner.length + 2 === expr.length) {
      if (name === 'json_decode') {
        const args = splitTopLevelArgs(inner);
        if (args[1] && /^(?:true|1)$/i.test(args[1].trim())) return 'array';
        return 'object|array|null';
      }
      if (name === 'collect') {
        const args = splitTopLevelArgs(inner);
        if (args.length === 1 && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(args[0]) === false) {
          return 'Collection';
        }
        return 'Collection';
      }
      if (PHP_BUILTIN_RETURN_TYPES[name]) {
        return PHP_BUILTIN_RETURN_TYPES[name];
      }
      const localSig = fns.get(name);
      if (localSig) return localSig.returnType;
    }
    return null;
  }

  // 8. Class constant reference: `User::class` -> `class-string<User>`
  const classConst = expr.match(/^\\?([a-zA-Z_][a-zA-Z0-9_\\]*)::class$/);
  if (classConst) {
    return `class-string<${shortClassName(classConst[1])}>`;
  }

  // 9. Local variable propagation: `$b = $a;`
  if (/^\$[a-zA-Z_][a-zA-Z0-9_]*$/.test(expr)) {
    return env.get(expr) || null;
  }

  return null;
}

function inferForeachItemType(
  sourceExpr: string,
  env: Map<string, string>,
  fns: Map<string, PhpFnSignatureInfo>,
  methods: Map<string, PhpFnSignatureInfo>
): string | null {
  const srcType = inferPhpExpressionType(sourceExpr, env, fns, methods);
  if (!srcType) return null;
  const colInner = extractGenericInner(srcType, 'Collection');
  if (colInner) return colInner;
  const pagInner =
    extractGenericInner(srcType, 'LengthAwarePaginator') ||
    extractGenericInner(srcType, 'Paginator') ||
    extractGenericInner(srcType, 'CursorPaginator');
  if (pagInner) return pagInner;
  const arrInner = extractGenericInner(srcType, 'array');
  if (arrInner) return arrInner;
  return null;
}

interface PhpContextState {
  inPhpTag: boolean;
  inBladePhpBlock: boolean;
  inBlockComment: boolean;
  inBladeComment: boolean;
}

/**
 * Infers inline PHP & Laravel Blade inlay type hints across `source`, returning only
 * hints whose offsets fall within `[fromOffset, toOffset]`.
 *
 * Strictly ignores HTML, CSS, JS, and Blade comments so non-PHP markup never gets hints.
 */
export function inferPhpTypeHints(
  source: string,
  options: { isBlade?: boolean; fromOffset?: number; toOffset?: number } = {}
): PhpTypeHint[] {
  if (!source || source.length > MAX_HINT_DOC_LENGTH) return [];

  const isBlade = Boolean(options.isBlade);
  const fromOffset = options.fromOffset ?? 0;
  const toOffset = options.toOffset ?? source.length;

  const lines = source.split('\n');
  const { fns, methods } = collectPhpFunctionSignatures(lines);
  const env = new Map<string, string>();
  const hints: PhpTypeHint[] = [];

  const state: PhpContextState = {
    inPhpTag: false,
    inBladePhpBlock: false,
    inBlockComment: false,
    inBladeComment: false,
  };

  let offset = 0;

  const pushHint = (hint: PhpTypeHint) => {
    if (hint.pos >= fromOffset && hint.pos <= toOffset) {
      hints.push(hint);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineStart = offset;
    offset += rawLine.length + 1;

    if (lineStart > toOffset) break;

    let line = rawLine;

    // Strip Blade comments `{{-- ... --}}`
    if (state.inBladeComment) {
      const end = line.indexOf('--}}');
      if (end === -1) continue;
      line = ' '.repeat(end + 4) + line.slice(end + 4);
      state.inBladeComment = false;
    }
    if (isBlade) {
      const bStart = line.indexOf('{{--');
      if (bStart !== -1) {
        const bEnd = line.indexOf('--}}', bStart + 4);
        if (bEnd !== -1) {
          line = line.slice(0, bStart) + ' '.repeat(bEnd + 4 - bStart) + line.slice(bEnd + 4);
        } else {
          line = line.slice(0, bStart);
          state.inBladeComment = true;
        }
      }
    }

    // Track `@php` / `@endphp` blocks in Blade
    if (isBlade) {
      const trimmedBlade = line.trim();

      // `@inject('service', \App\Services\PaymentService::class)` or `@inject('service', 'App\Services\Foo')`
      const injectMatch = line.match(
        /@inject\s*\(\s*['"]([a-zA-Z_][a-zA-Z0-9_]*)['"]\s*,\s*(?:['"]([^'"]+)['"]|\\?([a-zA-Z_][a-zA-Z0-9_\\]*)::class)\s*\)/
      );
      if (injectMatch) {
        const varName = `$${injectMatch[1]}`;
        const cls = shortClassName(injectMatch[2] || injectMatch[3]);
        env.set(varName, cls);
        const idx = line.indexOf(injectMatch[0]);
        if (idx !== -1) {
          pushHint({
            pos: lineStart + idx + injectMatch[0].length,
            line: i + 1,
            name: varName,
            type: cls,
            kind: 'inject',
          });
        }
        continue;
      }

      // `@foreach ($users as $user)` / `@foreach ($users as $key => $user)` / `@forelse (...)`
      const bladeForMatch = line.match(
        /^(\s*@(?:foreach|forelse)\s*\(\s*(.+?)\s+as\s+(?:(\$[a-zA-Z_][a-zA-Z0-9_]*)\s*=>\s*)?(\$[a-zA-Z_][a-zA-Z0-9_]*))\s*\)/
      );
      if (bladeForMatch) {
        const sourceExpr = bladeForMatch[2].trim();
        const keyVar = bladeForMatch[3];
        const itemVar = bladeForMatch[4];
        const itemType = inferForeachItemType(sourceExpr, env, fns, methods);
        if (keyVar) {
          env.set(keyVar, 'int|string');
        }
        if (itemType) {
          env.set(itemVar, itemType);
          const pos = lineStart + bladeForMatch[1].length;
          pushHint({
            pos,
            line: i + 1,
            name: itemVar,
            type: itemType,
            kind: 'foreach',
          });
        }
        continue;
      }

      // Inline `@php($x = expr)` (using balanced parenthesis matching so nested calls work)
      const inlinePhpHeader = line.match(/^(\s*@php\s*\()/);
      if (inlinePhpHeader) {
        const openParenIdx = inlinePhpHeader[1].length - 1;
        const inner = extractBalancedInner(line, openParenIdx, '(', ')');
        if (inner !== null) {
          const assign = inner.match(/^(\s*(\$[a-zA-Z_][a-zA-Z0-9_]*))\s*(?<![=!<>+\-*/%.&|^?])=(?![=>])\s*(.+)$/);
          if (assign) {
            const varName = assign[2];
            const rhs = assign[3].trim();
            const inferred = inferPhpExpressionType(rhs, env, fns, methods);
            if (inferred) {
              env.set(varName, inferred);
              pushHint({
                pos: lineStart + openParenIdx + 1 + assign[1].length,
                line: i + 1,
                name: varName,
                type: inferred,
                kind: 'assign',
              });
            }
          }
          continue;
        }
      }

      // `@php` opening block (not followed by `(`)
      if (/^@php\b(?!\s*\()/.test(trimmedBlade)) {
        state.inBladePhpBlock = true;
        // Also handle single-line `@php $x = 1; @endphp`
        if (trimmedBlade.includes('@endphp')) {
          const inner = line.replace(/^.*@php\b/, '').replace(/@endphp.*$/, '');
          const assign = inner.match(/^\s*(\$[a-zA-Z_][a-zA-Z0-9_]*)\s*(?<![=!<>])=(?![=>])\s*(.+?);?\s*$/);
          if (assign) {
            const inferred = inferPhpExpressionType(assign[2], env, fns, methods);
            if (inferred) {
              env.set(assign[1], inferred);
              const varOffset = line.indexOf(assign[1]);
              if (varOffset !== -1) {
                pushHint({
                  pos: lineStart + varOffset + assign[1].length,
                  line: i + 1,
                  name: assign[1],
                  type: inferred,
                  kind: 'assign',
                });
              }
            }
          }
          state.inBladePhpBlock = false;
        }
        continue;
      }

      if (/^@endphp\b/.test(trimmedBlade)) {
        state.inBladePhpBlock = false;
        continue;
      }

      // `@props(['active' => false, 'title' => 'Hello', 'count' => 0])` (single-line)
      const propsLineMatch = line.match(/@props\s*\(\s*\[([^\]]+)\]\s*\)/);
      if (propsLineMatch) {
        const inner = propsLineMatch[1];
        let searchFrom = Math.max(0, line.indexOf(inner));
        for (const entry of splitTopLevelArgs(inner)) {
          const kv = entry.match(/^['"]([a-zA-Z_][a-zA-Z0-9_]*)['"]\s*=>\s*(.+)$/);
          if (kv) {
            const varName = `$${kv[1]}`;
            const inferred = inferPhpExpressionType(kv[2], env, fns, methods);
            const entryPos = line.indexOf(entry, searchFrom);
            if (entryPos !== -1) {
              searchFrom = entryPos + entry.length;
              if (inferred) {
                env.set(varName, inferred);
                const keyTokenLen = kv[1].length + 2; // quotes + key
                pushHint({
                  pos: lineStart + entryPos + keyTokenLen,
                  line: i + 1,
                  name: varName,
                  type: inferred,
                  kind: 'prop',
                });
              }
            }
          }
        }
        continue;
      }
    }

    // Track `<?php ... ?>` tags
    let activePhpSlice = '';
    let activeSliceStartCol = 0;

    if (state.inBladePhpBlock) {
      activePhpSlice = line;
      activeSliceStartCol = 0;
    } else if (!state.inPhpTag) {
      const openMatch = line.match(/<\?(?:php\b|=|\s)/i);
      if (!openMatch || openMatch.index === undefined) continue;
      state.inPhpTag = true;
      activeSliceStartCol = openMatch.index + openMatch[0].length;
      const closeIdx = line.indexOf('?>', activeSliceStartCol);
      if (closeIdx !== -1) {
        activePhpSlice = line.slice(activeSliceStartCol, closeIdx);
        state.inPhpTag = false;
      } else {
        activePhpSlice = line.slice(activeSliceStartCol);
      }
    } else {
      const closeIdx = line.indexOf('?>');
      if (closeIdx !== -1) {
        activePhpSlice = line.slice(0, closeIdx);
        state.inPhpTag = false;
      } else {
        activePhpSlice = line;
      }
    }

    if (!activePhpSlice.trim()) continue;

    // Track PHP block comments `/* ... */`
    if (state.inBlockComment) {
      const end = activePhpSlice.indexOf('*/');
      if (end === -1) continue;
      activePhpSlice = ' '.repeat(end + 2) + activePhpSlice.slice(end + 2);
      state.inBlockComment = false;
    }
    const bcStart = activePhpSlice.indexOf('/*');
    if (bcStart !== -1) {
      const bcEnd = activePhpSlice.indexOf('*/', bcStart + 2);
      if (bcEnd !== -1) {
        activePhpSlice =
          activePhpSlice.slice(0, bcStart) +
          ' '.repeat(bcEnd + 2 - bcStart) +
          activePhpSlice.slice(bcEnd + 2);
      } else {
        activePhpSlice = activePhpSlice.slice(0, bcStart);
        state.inBlockComment = true;
      }
    }

    const clean = stripTrailingPhpComment(activePhpSlice);
    if (!clean.trim()) continue;

    // 1. PHP `foreach ($items as [$key =>] $item)`
    const foreachMatch = clean.match(
      /^(\s*foreach\s*\(\s*(.+?)\s+as\s+(?:(\$[a-zA-Z_][a-zA-Z0-9_]*)\s*=>\s*)?(\$[a-zA-Z_][a-zA-Z0-9_]*))\s*\)/
    );
    if (foreachMatch) {
      const sourceExpr = foreachMatch[2].trim();
      const keyVar = foreachMatch[3];
      const itemVar = foreachMatch[4];
      const itemType = inferForeachItemType(sourceExpr, env, fns, methods);
      if (keyVar) env.set(keyVar, 'int|string');
      if (itemType) {
        env.set(itemVar, itemType);
        pushHint({
          pos: lineStart + activeSliceStartCol + foreachMatch[1].length,
          line: i + 1,
          name: itemVar,
          type: itemType,
          kind: 'foreach',
        });
      }
      continue;
    }

    // 2. Local variable assignment: `$user = User::findOrFail($id);`
    // Skips `$this->prop = ...`, `Foo::$bar = ...`, `$arr[] = ...`, `==`, `===`, `=>`, `+=`, `.=`
    const assignMatch = clean.match(
      /^(\s*(\$[a-zA-Z_][a-zA-Z0-9_]*))\s*(?<![=!<>+\-*/%.&|^?])=(?![=>])\s*(.+)$/
    );
    if (assignMatch) {
      const varName = assignMatch[2];
      let rhs = assignMatch[3].trim();
      if (rhs.endsWith(';')) rhs = rhs.slice(0, -1).trim();

      const inferred = inferPhpExpressionType(rhs, env, fns, methods);
      if (inferred) {
        env.set(varName, inferred);
        pushHint({
          pos: lineStart + activeSliceStartCol + assignMatch[1].length,
          line: i + 1,
          name: varName,
          type: inferred,
          kind: 'assign',
        });
      }
    }
  }

  return hints;
}

class PhpTypeHintWidget extends WidgetType {
  constructor(readonly typeText: string) {
    super();
  }

  eq(other: PhpTypeHintWidget) {
    return other.typeText === this.typeText;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-lsp-inlay-hint cm-php-type-hint';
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

function isPhpLspRunning(): boolean {
  const servers = useLspStore.getState().servers || [];
  return servers.some(
    (s) =>
      s.status === 'running' &&
      (s.languages?.some((l) => {
        const low = l.toLowerCase();
        return low === 'php' || low === 'blade';
      }) ??
        false)
  );
}

/**
 * CodeMirror 6 ViewPlugin that renders inline PHP & Laravel Blade type hints
 * (`: int`, `: string`, `: User`, `: Collection<User>`, `: View`, etc.)
 * automatically when a PHP/Blade LSP server (e.g. Intelephense) is not running.
 */
export function createPhpTypeHintsExtension(
  getTarget: () => { enabled: boolean; isBlade: boolean }
): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private timer: ReturnType<typeof setTimeout> | null = null;

      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }

      update(update: ViewUpdate) {
        const forceRefresh = update.transactions.some((tr) =>
          tr.effects.some((e) => e.is(refreshPhpTypeHintsEffect))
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
            this.decorations = this.build(update.view);
          } else {
            this.timer = setTimeout(() => {
              this.timer = null;
              try {
                update.view.dispatch({ effects: refreshPhpTypeHintsEffect.of(true) });
              } catch {}
            }, 80);
          }
        } else if (update.viewportChanged) {
          this.decorations = this.build(update.view);
        }
      }

      build(view: EditorView): DecorationSet {
        const { enabled, isBlade } = getTarget();
        if (!enabled || isPhpLspRunning() || view.state.doc.length > MAX_HINT_DOC_LENGTH) {
          return Decoration.none;
        }
        const source = view.state.doc.toString();
        const hints = inferPhpTypeHints(source, {
          isBlade,
          fromOffset: view.viewport.from,
          toOffset: view.viewport.to,
        });
        if (hints.length === 0) return Decoration.none;

        const builder = new RangeSetBuilder<Decoration>();
        const sortedHints = hints.length > 1 ? [...hints].sort((a, b) => a.pos - b.pos) : hints;
        for (const hint of sortedHints) {
          if (hint.pos >= 0 && hint.pos <= view.state.doc.length) {
            builder.add(
              hint.pos,
              hint.pos,
              Decoration.widget({
                widget: new PhpTypeHintWidget(hint.type),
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
