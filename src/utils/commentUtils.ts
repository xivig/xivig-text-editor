import { EditorView } from '@codemirror/view';
import { EditorSelection, SelectionRange } from '@codemirror/state';
import { useEditorStore } from '../stores/editorStore';

export interface CommentTokens {
  line?: string;
  block?: { open: string; close: string };
}

export type EmbeddedContext = 'html' | 'blade' | 'php' | 'css' | 'js';

const MIXED_TEMPLATE_EXTS = new Set([
  'html',
  'htm',
  'xhtml',
  'xml',
  'svg',
  'php',
  'phtml',
  'blade',
  'vue',
  'svelte',
  'astro',
  'ejs',
  'erb',
]);

const SPECIAL_FILENAME_TOKENS: Record<string, CommentTokens> = {
  dockerfile: { line: '# ' },
  containerfile: { line: '# ' },
  makefile: { line: '# ' },
  gnumakefile: { line: '# ' },
  justfile: { line: '# ' },
  gemfile: { line: '# ' },
  rakefile: { line: '# ' },
  podfile: { line: '# ' },
  procfile: { line: '# ' },
  vagrantfile: { line: '# ' },
  'cmakelists.txt': { line: '# ' },
  'meson.build': { line: '# ' },
  'build.bazel': { line: '# ' },
  workspace: { line: '# ' },
  '.gitignore': { line: '# ' },
  '.gitattributes': { line: '# ' },
  '.gitmodules': { line: '# ' },
  '.dockerignore': { line: '# ' },
  '.npmignore': { line: '# ' },
  '.eslintignore': { line: '# ' },
  '.prettierignore': { line: '# ' },
  '.editorconfig': { line: '# ' },
  '.bashrc': { line: '# ' },
  '.bash_profile': { line: '# ' },
  '.zshrc': { line: '# ' },
  '.zshenv': { line: '# ' },
  '.profile': { line: '# ' },
  '.htaccess': { line: '# ' },
  '.htpasswd': { line: '# ' },
  '.env': { line: '# ' },
  '.eslintrc': { line: '// ', block: { open: '/* ', close: ' */' } },
  '.prettierrc': { line: '// ', block: { open: '/* ', close: ' */' } },
  '.babelrc': { line: '// ', block: { open: '/* ', close: ' */' } },
  jenkinsfile: { line: '// ', block: { open: '/* ', close: ' */' } },
};

const EXT_OR_LANG_TOKENS: Record<string, CommentTokens> = {
  // Blade
  blade: { block: { open: '{{-- ', close: ' --}}' } },

  // HTML / XML / SVG / Markup / Markdown
  html: { block: { open: '<!-- ', close: ' -->' } },
  htm: { block: { open: '<!-- ', close: ' -->' } },
  xhtml: { block: { open: '<!-- ', close: ' -->' } },
  xml: { block: { open: '<!-- ', close: ' -->' } },
  xsl: { block: { open: '<!-- ', close: ' -->' } },
  xslt: { block: { open: '<!-- ', close: ' -->' } },
  xsd: { block: { open: '<!-- ', close: ' -->' } },
  svg: { block: { open: '<!-- ', close: ' -->' } },
  rss: { block: { open: '<!-- ', close: ' -->' } },
  atom: { block: { open: '<!-- ', close: ' -->' } },
  plist: { block: { open: '<!-- ', close: ' -->' } },
  xaml: { block: { open: '<!-- ', close: ' -->' } },
  csproj: { block: { open: '<!-- ', close: ' -->' } },
  vbproj: { block: { open: '<!-- ', close: ' -->' } },
  vue: { block: { open: '<!-- ', close: ' -->' } },
  svelte: { block: { open: '<!-- ', close: ' -->' } },
  astro: { block: { open: '<!-- ', close: ' -->' } },
  md: { block: { open: '<!-- ', close: ' -->' } },
  markdown: { block: { open: '<!-- ', close: ' -->' } },
  mdx: { block: { open: '<!-- ', close: ' -->' } },
  rst: { line: '.. ' },

  // Template engines
  twig: { block: { open: '{# ', close: ' #}' } },
  jinja: { block: { open: '{# ', close: ' #}' } },
  jinja2: { block: { open: '{# ', close: ' #}' } },
  j2: { block: { open: '{# ', close: ' #}' } },
  njk: { block: { open: '{# ', close: ' #}' } },
  nunjucks: { block: { open: '{# ', close: ' #}' } },
  hbs: { block: { open: '{{!-- ', close: ' --}}' } },
  handlebars: { block: { open: '{{!-- ', close: ' --}}' } },
  mustache: { block: { open: '{{!-- ', close: ' --}}' } },
  liquid: { block: { open: '{% comment %}', close: '{% endcomment %}' } },
  ejs: { block: { open: '<%# ', close: ' %>' } },
  erb: { block: { open: '<%# ', close: ' %>' } },

  // CSS (no // line comment in standard CSS)
  css: { block: { open: '/* ', close: ' */' } },
  pcss: { block: { open: '/* ', close: ' */' } },
  postcss: { block: { open: '/* ', close: ' */' } },

  // CSS Preprocessors
  scss: { line: '// ', block: { open: '/* ', close: ' */' } },
  sass: { line: '// ', block: { open: '/* ', close: ' */' } },
  less: { line: '// ', block: { open: '/* ', close: ' */' } },
  styl: { line: '// ', block: { open: '/* ', close: ' */' } },
  stylus: { line: '// ', block: { open: '/* ', close: ' */' } },

  // Python
  py: { line: '# ', block: { open: '"""\n', close: '\n"""' } },
  pyw: { line: '# ', block: { open: '"""\n', close: '\n"""' } },
  pyi: { line: '# ', block: { open: '"""\n', close: '\n"""' } },
  python: { line: '# ', block: { open: '"""\n', close: '\n"""' } },
  pyx: { line: '# ', block: { open: '"""\n', close: '\n"""' } },
  pxd: { line: '# ', block: { open: '"""\n', close: '\n"""' } },
  cython: { line: '# ', block: { open: '"""\n', close: '\n"""' } },

  // Ruby / Crystal
  rb: { line: '# ', block: { open: '=begin\n', close: '\n=end' } },
  ruby: { line: '# ', block: { open: '=begin\n', close: '\n=end' } },
  gemspec: { line: '# ', block: { open: '=begin\n', close: '\n=end' } },
  rake: { line: '# ', block: { open: '=begin\n', close: '\n=end' } },
  ru: { line: '# ', block: { open: '=begin\n', close: '\n=end' } },
  cr: { line: '# ' },
  crystal: { line: '# ' },

  // Perl
  pl: { line: '# ', block: { open: '=pod\n', close: '\n=cut' } },
  pm: { line: '# ', block: { open: '=pod\n', close: '\n=cut' } },
  perl: { line: '# ', block: { open: '=pod\n', close: '\n=cut' } },

  // PowerShell
  ps1: { line: '# ', block: { open: '<# ', close: ' #>' } },
  psm1: { line: '# ', block: { open: '<# ', close: ' #>' } },
  psd1: { line: '# ', block: { open: '<# ', close: ' #>' } },
  powershell: { line: '# ', block: { open: '<# ', close: ' #>' } },
  pwsh: { line: '# ', block: { open: '<# ', close: ' #>' } },

  // Shell / YAML / TOML / Config / DevOps / Hash-comment languages
  sh: { line: '# ' },
  bash: { line: '# ' },
  zsh: { line: '# ' },
  fish: { line: '# ' },
  ksh: { line: '# ' },
  csh: { line: '# ' },
  tcsh: { line: '# ' },
  shell: { line: '# ' },
  shellscript: { line: '# ' },
  awk: { line: '# ' },
  sed: { line: '# ' },
  yaml: { line: '# ' },
  yml: { line: '# ' },
  toml: { line: '# ' },
  env: { line: '# ' },
  dotenv: { line: '# ' },
  properties: { line: '# ' },
  props: { line: '# ' },
  conf: { line: '# ' },
  cfg: { line: '# ' },
  cnf: { line: '# ' },
  editorconfig: { line: '# ' },
  gitignore: { line: '# ' },
  gitattributes: { line: '# ' },
  dockerignore: { line: '# ' },
  dockerfile: { line: '# ' },
  makefile: { line: '# ' },
  make: { line: '# ' },
  mk: { line: '# ' },
  cmake: { line: '# ' },
  meson: { line: '# ' },
  ninja: { line: '# ' },
  bazel: { line: '# ' },
  bzl: { line: '# ' },
  starlark: { line: '# ' },
  nix: { line: '# ', block: { open: '/* ', close: ' */' } },
  r: { line: '# ' },
  rmd: { block: { open: '<!-- ', close: ' -->' } },
  jl: { line: '# ', block: { open: '#= ', close: ' =#' } },
  julia: { line: '# ', block: { open: '#= ', close: ' =#' } },
  ex: { line: '# ' },
  exs: { line: '# ' },
  elixir: { line: '# ' },
  eex: { block: { open: '<%# ', close: ' %>' } },
  heex: { block: { open: '<%!-- ', close: ' --%>' } },
  nim: { line: '# ', block: { open: '#[ ', close: ' ]#' } },
  coffee: { line: '# ', block: { open: '###\n', close: '\n###' } },
  coffeescript: { line: '# ', block: { open: '###\n', close: '\n###' } },
  tf: { line: '# ', block: { open: '/* ', close: ' */' } },
  tfvars: { line: '# ', block: { open: '/* ', close: ' */' } },
  hcl: { line: '# ', block: { open: '/* ', close: ' */' } },
  terraform: { line: '# ', block: { open: '/* ', close: ' */' } },
  graphql: { line: '# ' },
  gql: { line: '# ' },
  nginx: { line: '# ' },
  apache: { line: '# ' },
  htaccess: { line: '# ' },
  tcl: { line: '# ' },
  gd: { line: '# ' },
  gdscript: { line: '# ' },
  sln: { line: '# ' },

  // INI / Assembly / Lisp / Clojure / Scheme
  ini: { line: '; ' },
  asm: { line: '; ' },
  s: { line: '; ' },
  nasm: { line: '; ' },
  masm: { line: '; ' },
  assembly: { line: '; ' },
  lisp: { line: '; ', block: { open: '#| ', close: ' |#' } },
  cl: { line: '; ', block: { open: '#| ', close: ' |#' } },
  lsp: { line: '; ', block: { open: '#| ', close: ' |#' } },
  el: { line: '; ' },
  elisp: { line: '; ' },
  'emacs-lisp': { line: '; ' },
  scm: { line: '; ', block: { open: '#| ', close: ' |#' } },
  scheme: { line: '; ', block: { open: '#| ', close: ' |#' } },
  rkt: { line: '; ', block: { open: '#| ', close: ' |#' } },
  racket: { line: '; ', block: { open: '#| ', close: ' |#' } },
  clj: { line: '; ' },
  cljs: { line: '; ' },
  cljc: { line: '; ' },
  edn: { line: '; ' },
  clojure: { line: '; ' },

  // SQL / Lua / Haskell / Ada / VHDL / Elm / OCaml / F#
  sql: { line: '-- ', block: { open: '/* ', close: ' */' } },
  mysql: { line: '-- ', block: { open: '/* ', close: ' */' } },
  pgsql: { line: '-- ', block: { open: '/* ', close: ' */' } },
  postgresql: { line: '-- ', block: { open: '/* ', close: ' */' } },
  sqlite: { line: '-- ', block: { open: '/* ', close: ' */' } },
  plsql: { line: '-- ', block: { open: '/* ', close: ' */' } },
  tsql: { line: '-- ', block: { open: '/* ', close: ' */' } },
  lua: { line: '-- ', block: { open: '--[[ ', close: ' ]]' } },
  luau: { line: '-- ', block: { open: '--[[ ', close: ' ]]' } },
  hs: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  lhs: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  haskell: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  elm: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  purs: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  purescript: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  agda: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  idris: { line: '-- ', block: { open: '{- ', close: ' -}' } },
  ada: { line: '-- ' },
  adb: { line: '-- ' },
  ads: { line: '-- ' },
  vhd: { line: '-- ' },
  vhdl: { line: '-- ' },
  ml: { block: { open: '(* ', close: ' *)' } },
  mli: { block: { open: '(* ', close: ' *)' } },
  ocaml: { block: { open: '(* ', close: ' *)' } },
  sml: { block: { open: '(* ', close: ' *)' } },
  fs: { line: '// ', block: { open: '(* ', close: ' *)' } },
  fsi: { line: '// ', block: { open: '(* ', close: ' *)' } },
  fsx: { line: '// ', block: { open: '(* ', close: ' *)' } },
  fsharp: { line: '// ', block: { open: '(* ', close: ' *)' } },

  // Windows Batch / CMD
  bat: { line: 'REM ' },
  cmd: { line: 'REM ' },
  batch: { line: 'REM ' },

  // LaTeX / TeX / Erlang / Prolog / MATLAB / Octave
  tex: { line: '% ' },
  latex: { line: '% ' },
  ltx: { line: '% ' },
  sty: { line: '% ' },
  cls: { line: '% ' },
  bib: { line: '% ' },
  erl: { line: '% ' },
  hrl: { line: '% ' },
  erlang: { line: '% ' },
  pro: { line: '% ' },
  prolog: { line: '% ' },
  m: { line: '% ', block: { open: '%{ ', close: ' %}' } },
  matlab: { line: '% ', block: { open: '%{ ', close: ' %}' } },
  octave: { line: '% ', block: { open: '%{ ', close: ' %}' } },

  // Visual Basic / VBScript
  vb: { line: "' " },
  vbs: { line: "' " },
  vbnet: { line: "' " },
  bas: { line: "' " },

  // Fortran
  f: { line: '! ' },
  f90: { line: '! ' },
  f95: { line: '! ' },
  f03: { line: '! ' },
  f08: { line: '! ' },
  for: { line: '! ' },
  fortran: { line: '! ' },

  // Pascal / Delphi
  pas: { line: '// ', block: { open: '{ ', close: ' }' } },
  pp: { line: '// ', block: { open: '{ ', close: ' }' } },
  dpr: { line: '// ', block: { open: '{ ', close: ' }' } },
  pascal: { line: '// ', block: { open: '{ ', close: ' }' } },

  // C-family, JVM, JS/TS, PHP, Go, Rust, Swift, Kotlin, Dart, Zig, JSON/JSONC, etc.
  js: { line: '// ', block: { open: '/* ', close: ' */' } },
  mjs: { line: '// ', block: { open: '/* ', close: ' */' } },
  cjs: { line: '// ', block: { open: '/* ', close: ' */' } },
  jsx: { line: '// ', block: { open: '/* ', close: ' */' } },
  javascript: { line: '// ', block: { open: '/* ', close: ' */' } },
  ts: { line: '// ', block: { open: '/* ', close: ' */' } },
  mts: { line: '// ', block: { open: '/* ', close: ' */' } },
  cts: { line: '// ', block: { open: '/* ', close: ' */' } },
  tsx: { line: '// ', block: { open: '/* ', close: ' */' } },
  typescript: { line: '// ', block: { open: '/* ', close: ' */' } },
  c: { line: '// ', block: { open: '/* ', close: ' */' } },
  h: { line: '// ', block: { open: '/* ', close: ' */' } },
  cpp: { line: '// ', block: { open: '/* ', close: ' */' } },
  cc: { line: '// ', block: { open: '/* ', close: ' */' } },
  cxx: { line: '// ', block: { open: '/* ', close: ' */' } },
  hpp: { line: '// ', block: { open: '/* ', close: ' */' } },
  hh: { line: '// ', block: { open: '/* ', close: ' */' } },
  hxx: { line: '// ', block: { open: '/* ', close: ' */' } },
  'c++': { line: '// ', block: { open: '/* ', close: ' */' } },
  cs: { line: '// ', block: { open: '/* ', close: ' */' } },
  csharp: { line: '// ', block: { open: '/* ', close: ' */' } },
  java: { line: '// ', block: { open: '/* ', close: ' */' } },
  kt: { line: '// ', block: { open: '/* ', close: ' */' } },
  kts: { line: '// ', block: { open: '/* ', close: ' */' } },
  kotlin: { line: '// ', block: { open: '/* ', close: ' */' } },
  scala: { line: '// ', block: { open: '/* ', close: ' */' } },
  sc: { line: '// ', block: { open: '/* ', close: ' */' } },
  groovy: { line: '// ', block: { open: '/* ', close: ' */' } },
  gradle: { line: '// ', block: { open: '/* ', close: ' */' } },
  go: { line: '// ', block: { open: '/* ', close: ' */' } },
  golang: { line: '// ', block: { open: '/* ', close: ' */' } },
  rs: { line: '// ', block: { open: '/* ', close: ' */' } },
  rust: { line: '// ', block: { open: '/* ', close: ' */' } },
  swift: { line: '// ', block: { open: '/* ', close: ' */' } },
  dart: { line: '// ', block: { open: '/* ', close: ' */' } },
  zig: { line: '// ' },
  v: { line: '// ', block: { open: '/* ', close: ' */' } },
  d: { line: '// ', block: { open: '/* ', close: ' */' } },
  php: { line: '// ', block: { open: '/* ', close: ' */' } },
  phtml: { line: '// ', block: { open: '/* ', close: ' */' } },
  proto: { line: '// ', block: { open: '/* ', close: ' */' } },
  protobuf: { line: '// ', block: { open: '/* ', close: ' */' } },
  prisma: { line: '// ', block: { open: '/* ', close: ' */' } },
  sol: { line: '// ', block: { open: '/* ', close: ' */' } },
  solidity: { line: '// ', block: { open: '/* ', close: ' */' } },
  glsl: { line: '// ', block: { open: '/* ', close: ' */' } },
  hlsl: { line: '// ', block: { open: '/* ', close: ' */' } },
  wgsl: { line: '// ', block: { open: '/* ', close: ' */' } },
  vert: { line: '// ', block: { open: '/* ', close: ' */' } },
  frag: { line: '// ', block: { open: '/* ', close: ' */' } },
  mm: { line: '// ', block: { open: '/* ', close: ' */' } },
  objc: { line: '// ', block: { open: '/* ', close: ' */' } },
  'objective-c': { line: '// ', block: { open: '/* ', close: ' */' } },
  json: { line: '// ', block: { open: '/* ', close: ' */' } },
  jsonc: { line: '// ', block: { open: '/* ', close: ' */' } },
  json5: { line: '// ', block: { open: '/* ', close: ' */' } },
  odin: { line: '// ', block: { open: '/* ', close: ' */' } },
  gleam: { line: '// ' },
  hx: { line: '// ', block: { open: '/* ', close: ' */' } },
  haxe: { line: '// ', block: { open: '/* ', close: ' */' } },
  apex: { line: '// ', block: { open: '/* ', close: ' */' } },
  sv: { line: '// ', block: { open: '/* ', close: ' */' } },
  verilog: { line: '// ', block: { open: '/* ', close: ' */' } },
};

function getBaseName(filenameOrLang = ''): string {
  const lower = (filenameOrLang || '').toLowerCase().trim();
  const lastSlash = Math.max(lower.lastIndexOf('/'), lower.lastIndexOf('\\'));
  return lastSlash >= 0 ? lower.slice(lastSlash + 1) : lower;
}

function getNormalizedKey(filenameOrLang = ''): string {
  const base = getBaseName(filenameOrLang);
  if (!base) return '';
  if (base.endsWith('.blade.php') || base.endsWith('.blade') || base === 'blade') return 'blade';
  if (base.endsWith('.html.erb')) return 'erb';
  if (base.startsWith('.env.') || base === '.env') return 'env';
  if (base.endsWith('.d.ts')) return 'ts';
  if (SPECIAL_FILENAME_TOKENS[base]) return base;
  const dotIdx = base.lastIndexOf('.');
  return dotIdx >= 0 ? base.slice(dotIdx + 1) : base;
}

function isKnownCommentLanguage(filenameOrLang = ''): boolean {
  const base = getBaseName(filenameOrLang);
  if (!base || base === 'text' || base === 'plaintext' || base === 'txt' || base === 'log') return false;
  if (SPECIAL_FILENAME_TOKENS[base]) return true;
  const key = getNormalizedKey(base);
  return Boolean(key && EXT_OR_LANG_TOKENS[key]);
}

function isMixedTemplate(filenameOrLang = ''): boolean {
  const key = getNormalizedKey(filenameOrLang);
  return MIXED_TEMPLATE_EXTS.has(key);
}

export function getCommentTokens(filenameOrLang = ''): CommentTokens {
  const base = getBaseName(filenameOrLang);
  if (!base) {
    return { line: '// ', block: { open: '/* ', close: ' */' } };
  }

  // Compound extensions checked before simple extension
  if (base.endsWith('.blade.php') || base.endsWith('.blade') || base === 'blade') {
    return { block: { open: '{{-- ', close: ' --}}' } };
  }
  if (base.endsWith('.html.erb')) {
    return { block: { open: '<%# ', close: ' %>' } };
  }
  if (base.startsWith('.env.') || base === '.env') {
    return { line: '# ' };
  }

  if (SPECIAL_FILENAME_TOKENS[base]) {
    return SPECIAL_FILENAME_TOKENS[base];
  }

  const key = getNormalizedKey(base);
  if (key && EXT_OR_LANG_TOKENS[key]) {
    return EXT_OR_LANG_TOKENS[key];
  }

  return {
    line: '// ',
    block: { open: '/* ', close: ' */' },
  };
}

/**
 * Sniff language comment tokens from document content for untitled / plain text buffers.
 */
function sniffTokensFromContent(docText: string): CommentTokens | null {
  if (!docText) return null;
  const head = docText.slice(0, 512).trimStart();
  if (head.startsWith('#!')) {
    const firstLine = head.slice(0, head.indexOf('\n') === -1 ? head.length : head.indexOf('\n')).toLowerCase();
    if (/(python|bash|sh|zsh|fish|ruby|perl|awk|rscript|env\s+python|env\s+bash|env\s+sh)/.test(firstLine)) {
      return { line: '# ' };
    }
    if (/(node|deno|bun|php)/.test(firstLine)) {
      return { line: '// ', block: { open: '/* ', close: ' */' } };
    }
  }
  if (/^<\?(?:php|=)/i.test(head)) {
    return { line: '// ', block: { open: '/* ', close: ' */' } };
  }
  if (/^(?:<!doctype\s+html|<html\b|<\?xml\b)/i.test(head)) {
    return { block: { open: '<!-- ', close: ' -->' } };
  }
  return null;
}

/**
 * Linearly scan document text from 0 up to `targetPos` to determine whether the cursor
 * sits inside HTML/Blade markup, PHP (`<?php`/`<?=`/`<?`/`@php`), `<style>`, or `<script>`.
 */
export function detectEmbeddedContext(docText: string, targetPos: number, isBlade: boolean): EmbeddedContext {
  const len = Math.min(targetPos, docText.length);
  let mode: EmbeddedContext = isBlade ? 'blade' : 'html';
  let i = 0;
  let scriptIsHtmlTemplate = false;

  while (i < len) {
    if (mode === 'html' || mode === 'blade') {
      // Skip Blade comments {{-- ... --}}
      if (isBlade && docText.startsWith('{{--', i)) {
        const end = docText.indexOf('--}}', i + 4);
        if (end === -1 || end >= len) return 'blade';
        i = end + 4;
        continue;
      }
      // Skip HTML comments <!-- ... -->
      if (docText.startsWith('<!--', i)) {
        const end = docText.indexOf('-->', i + 4);
        if (end === -1 || end >= len) return isBlade ? 'blade' : 'html';
        i = end + 3;
        continue;
      }
      // Enter PHP tag (ignore <?xml)
      if (docText.charCodeAt(i) === 60 && docText.charCodeAt(i + 1) === 63) {
        const slice = docText.slice(i, i + 6).toLowerCase();
        if (slice.startsWith('<?xml')) {
          i += 5;
          continue;
        }
        if (slice.startsWith('<?php') && (i + 5 >= docText.length || !/[a-z0-9_]/i.test(docText[i + 5]))) {
          mode = 'php';
          i += 5;
          continue;
        }
        if (slice.startsWith('<?=')) {
          mode = 'php';
          i += 3;
          continue;
        }
        if (slice.startsWith('<?') && (i + 2 >= docText.length || /[\s\r\n]/.test(docText[i + 2]))) {
          mode = 'php';
          i += 2;
          continue;
        }
      }
      // Enter Blade @php block (not @php(...))
      if (isBlade && docText.charCodeAt(i) === 64 && docText.startsWith('@php', i)) {
        const next = docText[i + 4] || '';
        if (!/[a-zA-Z0-9_(]/.test(next)) {
          mode = 'php';
          i += 4;
          continue;
        }
      }
      // Enter <style ...> or <script ...>
      if (docText.charCodeAt(i) === 60) {
        const tagSlice = docText.slice(i, i + 8).toLowerCase();
        if (tagSlice.startsWith('<style') && /[\s>]/.test(docText[i + 6] || '')) {
          const gt = docText.indexOf('>', i + 6);
          if (gt === -1 || gt >= len) return isBlade ? 'blade' : 'html';
          mode = 'css';
          i = gt + 1;
          continue;
        }
        if (tagSlice.startsWith('<script') && /[\s>]/.test(docText[i + 7] || '')) {
          const gt = docText.indexOf('>', i + 7);
          if (gt === -1 || gt >= len) return isBlade ? 'blade' : 'html';
          const openTag = docText.slice(i, gt + 1).toLowerCase();
          scriptIsHtmlTemplate = /type\s*=\s*["']text\/(?:html|template|x-template|ng-template|mustache|handlebars)/.test(openTag);
          if (!scriptIsHtmlTemplate) {
            mode = 'js';
          }
          i = gt + 1;
          continue;
        }
      }
      i++;
      continue;
    }

    if (mode === 'php') {
      // Blade @endphp
      if (isBlade && docText.charCodeAt(i) === 64 && docText.startsWith('@endphp', i)) {
        const next = docText[i + 7] || '';
        if (!/[a-zA-Z0-9_]/.test(next)) {
          mode = 'blade';
          i += 7;
          continue;
        }
      }
      // Close PHP tag
      if (docText.charCodeAt(i) === 63 && docText.charCodeAt(i + 1) === 62) {
        mode = isBlade ? 'blade' : 'html';
        i += 2;
        continue;
      }
      // Single-line comment (still closed by ?> in PHP!)
      if (
        (docText.charCodeAt(i) === 47 && docText.charCodeAt(i + 1) === 47) ||
        docText.charCodeAt(i) === 35
      ) {
        i += docText.charCodeAt(i) === 35 ? 1 : 2;
        while (i < len) {
          if (docText.charCodeAt(i) === 10) {
            i++;
            break;
          }
          if (docText.charCodeAt(i) === 63 && docText.charCodeAt(i + 1) === 62) {
            mode = isBlade ? 'blade' : 'html';
            i += 2;
            break;
          }
          i++;
        }
        continue;
      }
      // Block comment /* ... */
      if (docText.charCodeAt(i) === 47 && docText.charCodeAt(i + 1) === 42) {
        const end = docText.indexOf('*/', i + 2);
        if (end === -1 || end >= len) return 'php';
        i = end + 2;
        continue;
      }
      // Quoted string
      const ch = docText.charCodeAt(i);
      if (ch === 39 || ch === 34) {
        const quote = ch;
        i++;
        while (i < len) {
          const c = docText.charCodeAt(i);
          if (c === 92) {
            i += 2;
            continue;
          }
          i++;
          if (c === quote) break;
        }
        continue;
      }
      i++;
      continue;
    }

    if (mode === 'css') {
      // Allow PHP inside <style>
      if (docText.charCodeAt(i) === 60 && docText.charCodeAt(i + 1) === 63 && docText.slice(i, i + 5).toLowerCase() !== '<?xml') {
        const slice = docText.slice(i, i + 6).toLowerCase();
        if (slice.startsWith('<?php') || slice.startsWith('<?=') || /^<\?[\s\r\n]/.test(slice)) {
          const closePhp = docText.indexOf('?>', i + 2);
          if (closePhp === -1 || closePhp >= len) return 'php';
          i = closePhp + 2;
          continue;
        }
      }
      if (docText.charCodeAt(i) === 47 && docText.charCodeAt(i + 1) === 42) {
        const end = docText.indexOf('*/', i + 2);
        if (end === -1 || end >= len) return 'css';
        i = end + 2;
        continue;
      }
      if (docText.charCodeAt(i) === 60 && docText.slice(i, i + 8).toLowerCase().startsWith('</style') && /[\s>]/.test(docText[i + 7] || '>')) {
        const gt = docText.indexOf('>', i + 7);
        if (gt === -1 || gt >= len) return isBlade ? 'blade' : 'html';
        mode = isBlade ? 'blade' : 'html';
        i = gt + 1;
        continue;
      }
      i++;
      continue;
    }

    if (mode === 'js') {
      // Allow PHP inside <script>
      if (docText.charCodeAt(i) === 60 && docText.charCodeAt(i + 1) === 63 && docText.slice(i, i + 5).toLowerCase() !== '<?xml') {
        const slice = docText.slice(i, i + 6).toLowerCase();
        if (slice.startsWith('<?php') || slice.startsWith('<?=') || /^<\?[\s\r\n]/.test(slice)) {
          const closePhp = docText.indexOf('?>', i + 2);
          if (closePhp === -1 || closePhp >= len) return 'php';
          i = closePhp + 2;
          continue;
        }
      }
      if (docText.charCodeAt(i) === 47 && docText.charCodeAt(i + 1) === 47) {
        const nl = docText.indexOf('\n', i + 2);
        if (nl === -1 || nl >= len) return 'js';
        i = nl + 1;
        continue;
      }
      if (docText.charCodeAt(i) === 47 && docText.charCodeAt(i + 1) === 42) {
        const end = docText.indexOf('*/', i + 2);
        if (end === -1 || end >= len) return 'js';
        i = end + 2;
        continue;
      }
      const ch = docText.charCodeAt(i);
      if (ch === 39 || ch === 34 || ch === 96) {
        const quote = ch;
        i++;
        while (i < len) {
          const c = docText.charCodeAt(i);
          if (c === 92) {
            i += 2;
            continue;
          }
          i++;
          if (c === quote) break;
        }
        continue;
      }
      if (docText.charCodeAt(i) === 60 && docText.slice(i, i + 9).toLowerCase().startsWith('</script') && /[\s>]/.test(docText[i + 8] || '>')) {
        const gt = docText.indexOf('>', i + 8);
        if (gt === -1 || gt >= len) return isBlade ? 'blade' : 'html';
        mode = isBlade ? 'blade' : 'html';
        i = gt + 1;
        continue;
      }
      i++;
      continue;
    }
  }

  return mode;
}

function resolveLangKey(filenameOrLang?: string): string {
  if (filenameOrLang && filenameOrLang.trim()) {
    return filenameOrLang.trim();
  }
  const activeDoc = useEditorStore.getState().getActiveDocument();
  if (!activeDoc) return '';
  const nameLower = (activeDoc.name || '').toLowerCase();
  if (nameLower.endsWith('.blade.php') || nameLower.endsWith('.blade')) {
    return activeDoc.name;
  }
  if (activeDoc.language && isKnownCommentLanguage(activeDoc.language)) {
    return activeDoc.language;
  }
  if (activeDoc.name && activeDoc.name.trim()) {
    return activeDoc.name.trim();
  }
  return activeDoc.language || '';
}

function resolveTokensForPosition(view: EditorView, pos: number, filenameOrLang?: string): CommentTokens {
  const langKey = resolveLangKey(filenameOrLang);
  const key = getNormalizedKey(langKey);
  const docText = view.state.doc.toString();

  const shouldCheckEmbedded =
    isMixedTemplate(langKey) ||
    (!isKnownCommentLanguage(langKey) && /<\?(?:php|=)|<!doctype\s+html|<html\b/i.test(docText.slice(0, 1024)));

  if (shouldCheckEmbedded) {
    const isBlade = key === 'blade';
    const ctx = detectEmbeddedContext(docText, pos, isBlade);
    if (ctx === 'php' || ctx === 'js') {
      return { line: '// ', block: { open: '/* ', close: ' */' } };
    }
    if (ctx === 'css') {
      return { block: { open: '/* ', close: ' */' } };
    }
    if (ctx === 'blade') {
      return { block: { open: '{{-- ', close: ' --}}' } };
    }
    return { block: { open: '<!-- ', close: ' -->' } };
  }

  if (isKnownCommentLanguage(langKey)) {
    return getCommentTokens(langKey);
  }

  return sniffTokensFromContent(docText) || getCommentTokens(langKey);
}

/**
 * Toggle block comment on the active selection or cursor position.
 * Context-aware across all supported languages and embedded HTML/PHP/CSS/JS/Blade blocks.
 */
export function smartToggleBlockComment(view: EditorView, filenameOrLang?: string): boolean {
  const state = view.state;
  const changes: { from: number; to: number; insert: string }[] = [];
  const newRanges: SelectionRange[] = [];

  for (const range of state.selection.ranges) {
    const tokens = resolveTokensForPosition(view, range.from, filenameOrLang);
    const block = tokens.block || (tokens.line ? undefined : { open: '/* ', close: ' */' });

    // Languages with only line comment tokens (e.g. Shell/YAML/Batch) fall back to line comments
    if (!block && tokens.line) {
      return smartToggleLineComment(view, filenameOrLang);
    }

    const activeBlock = block || { open: '/* ', close: ' */' };

    if (range.empty) {
      const insertText = `${activeBlock.open}${activeBlock.close}`;
      changes.push({
        from: range.from,
        to: range.from,
        insert: insertText,
      });
      const cursorPos = range.from + activeBlock.open.length;
      newRanges.push(EditorSelection.cursor(cursorPos));
    } else {
      const selectedText = state.sliceDoc(range.from, range.to);
      const openTrim = activeBlock.open.trim();
      const closeTrim = activeBlock.close.trim();
      const trimmed = selectedText.trim();

      if (trimmed.startsWith(openTrim) && trimmed.endsWith(closeTrim) && trimmed.length >= openTrim.length + closeTrim.length) {
        let unwrapped = trimmed.slice(openTrim.length, trimmed.length - closeTrim.length);
        if (unwrapped.startsWith('\n') && unwrapped.endsWith('\n') && unwrapped.length >= 2) {
          unwrapped = unwrapped.slice(1, -1);
        } else if (unwrapped.startsWith(' ') && unwrapped.endsWith(' ') && unwrapped.length >= 2) {
          unwrapped = unwrapped.slice(1, -1);
        }
        changes.push({
          from: range.from,
          to: range.to,
          insert: unwrapped,
        });
        newRanges.push(EditorSelection.range(range.from, range.from + unwrapped.length));
      } else {
        const wrapped = `${activeBlock.open}${selectedText}${activeBlock.close}`;
        changes.push({
          from: range.from,
          to: range.to,
          insert: wrapped,
        });
        newRanges.push(EditorSelection.range(range.from, range.from + wrapped.length));
      }
    }
  }

  if (changes.length > 0) {
    view.dispatch({
      changes,
      selection: EditorSelection.create(newRanges),
      userEvent: 'comment',
    });
    return true;
  }

  return false;
}

/**
 * Toggle line comment on the current line(s) or selection.
 * Detects the active document's language (and embedded HTML/PHP/CSS/JS/Blade context)
 * instead of defaulting blindly to C++ `//` comments.
 */
export function smartToggleLineComment(view: EditorView, filenameOrLang?: string): boolean {
  const state = view.state;
  const lineNumbers = new Set<number>();

  for (const range of state.selection.ranges) {
    const startLine = state.doc.lineAt(range.from).number;
    // If a selection ends exactly at column 0 of the next line (e.g. after Select Line), don't include that trailing line
    const effectiveTo =
      range.to > range.from && state.doc.lineAt(range.to).from === range.to
        ? range.to - 1
        : range.to;
    const endLine = state.doc.lineAt(effectiveTo).number;
    for (let i = startLine; i <= endLine; i++) {
      lineNumbers.add(i);
    }
  }

  const sortedLines = Array.from(lineNumbers).sort((a, b) => a - b);
  if (sortedLines.length === 0) return false;

  // Detect context at the first non-whitespace character of the first non-empty line
  // (falling back to the first selected line if all lines are blank).
  const firstNonEmptyNum =
    sortedLines.find((num) => state.doc.line(num).text.trim().length > 0) ?? sortedLines[0];
  const probeLine = state.doc.line(firstNonEmptyNum);
  const probeLeadingWs = probeLine.text.match(/^\s*/)?.[0].length || 0;
  let tokens = resolveTokensForPosition(view, probeLine.from + probeLeadingWs, filenameOrLang);

  // For opening/closing HTML tags like <style> or <script src="..."></script>, comment as HTML
  const probeTrimmed = probeLine.text.trim().toLowerCase();
  const langKey = resolveLangKey(filenameOrLang);
  if (
    isMixedTemplate(langKey) &&
    (/^<(?:\/?(?:style|script))\b/.test(probeTrimmed) &&
      (tokens.line === '// ' || (tokens.block && tokens.block.open.trim() === '/*')))
  ) {
    const isBlade = getNormalizedKey(langKey) === 'blade';
    tokens = isBlade
      ? { block: { open: '{{-- ', close: ' --}}' } }
      : { block: { open: '<!-- ', close: ' -->' } };
  }

  const changes: { from: number; to: number; insert: string }[] = [];

  // For languages without single-line comment tokens (HTML, XML, SVG, Blade, CSS, Markdown, etc.),
  // wrap/unwrap each line in block comment delimiters.
  if (!tokens.line && tokens.block) {
    const block = tokens.block;
    const openTrim = block.open.trim();
    const closeTrim = block.close.trim();
    const nonEmptyLines = sortedLines.filter((num) => state.doc.line(num).text.trim().length > 0);
    const targetLines = nonEmptyLines.length > 0 ? nonEmptyLines : sortedLines;

    const allBlockCommented =
      nonEmptyLines.length > 0 &&
      nonEmptyLines.every((num) => {
        const text = state.doc.line(num).text.trim();
        return text.startsWith(openTrim) && text.endsWith(closeTrim) && text.length >= openTrim.length + closeTrim.length;
      });

    const unwrapRegex = new RegExp(
      `^(\\s*)${escapeRegex(openTrim)} ?(.*?) ?${escapeRegex(closeTrim)}(\\s*)$`
    );

    for (const num of targetLines) {
      const line = state.doc.line(num);
      const text = line.text;

      if (allBlockCommented) {
        const match = text.match(unwrapRegex);
        if (match) {
          changes.push({
            from: line.from + match[1].length,
            to: line.to - match[3].length,
            insert: match[2],
          });
        }
      } else {
        const leadingWhitespace = text.match(/^\s*/)?.[0] || '';
        const content = text.slice(leadingWhitespace.length);
        changes.push({
          from: line.from,
          to: line.to,
          insert: `${leadingWhitespace}${block.open}${content}${block.close}`,
        });
      }
    }

    if (changes.length > 0) {
      view.dispatch({
        changes,
        userEvent: 'comment',
      });
      return true;
    }
    return false;
  }

  const linePrefix = tokens.line || '// ';
  const prefixTrim = linePrefix.trim();
  const nonEmptyLines = sortedLines.filter((num) => state.doc.line(num).text.trim().length > 0);
  const targetLines = nonEmptyLines.length > 0 ? nonEmptyLines : sortedLines;

  const prefixNeedsBoundary = /[a-zA-Z0-9]$/.test(prefixTrim);
  const allCommentedRegex = prefixNeedsBoundary
    ? new RegExp(`^${escapeRegex(prefixTrim)}(?:\\s|$)`)
    : new RegExp(`^${escapeRegex(prefixTrim)}`);

  const allCommented =
    nonEmptyLines.length > 0 &&
    nonEmptyLines.every((num) => {
      const text = state.doc.line(num).text.trim();
      return allCommentedRegex.test(text);
    });

  // Compute common minimum indentation across non-empty lines so multi-line blocks align cleanly
  let minIndent = Infinity;
  if (!allCommented) {
    for (const num of targetLines) {
      const text = state.doc.line(num).text;
      if (nonEmptyLines.length > 0 && text.trim().length === 0) continue;
      const indent = text.match(/^\s*/)?.[0].length || 0;
      if (indent < minIndent) minIndent = indent;
    }
    if (!Number.isFinite(minIndent)) minIndent = 0;
  }

  const removeRegex = prefixNeedsBoundary
    ? new RegExp(`^(\\s*)${escapeRegex(prefixTrim)}(?: |(?=\\s|$))`)
    : new RegExp(`^(\\s*)${escapeRegex(prefixTrim)} ?`);

  for (const num of targetLines) {
    const line = state.doc.line(num);
    const text = line.text;
    if (allCommented) {
      const match = text.match(removeRegex);
      if (match) {
        changes.push({
          from: line.from + match[1].length,
          to: line.from + match[0].length,
          insert: '',
        });
      }
    } else {
      const insertPos = line.from + Math.min(minIndent, text.length);
      changes.push({
        from: insertPos,
        to: insertPos,
        insert: linePrefix,
      });
    }
  }

  if (changes.length > 0) {
    view.dispatch({
      changes,
      userEvent: 'comment',
    });
    return true;
  }

  return false;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
