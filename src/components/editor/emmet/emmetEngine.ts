import { EditorView } from '@codemirror/view';
import { CompletionContext, CompletionResult, snippet } from '@codemirror/autocomplete';
import { expandHtmlAbbreviation } from './emmetHtml';
import { expandCssAbbreviation } from './emmetCss';
import { generateWords, generateSentences, generateParagraphs } from '../../../utils/loremIpsum';
import { detectEmbeddedContext } from '../../../utils/commentUtils';

export type EmmetSyntax = 'html' | 'css' | 'jsx' | 'none';

const CSS_EMMET_KEYS = new Set(['css', 'scss', 'sass', 'less', 'styl', 'stylus', 'pcss', 'postcss']);
const JSX_EMMET_KEYS = new Set(['jsx', 'tsx']);
const HTML_EMMET_KEYS = new Set([
  'html',
  'htm',
  'xhtml',
  'xml',
  'svg',
  'vue',
  'svelte',
  'astro',
  'php',
  'phtml',
  'blade',
  'twig',
  'hbs',
  'handlebars',
  'mustache',
  'njk',
  'nunjucks',
  'jinja',
  'jinja2',
  'j2',
  'ejs',
  'erb',
  'liquid',
  'eex',
  'heex',
  'jsp',
  'asp',
  'aspx',
]);
const MIXED_EMMET_KEYS = new Set([
  'html',
  'htm',
  'xhtml',
  'php',
  'phtml',
  'blade',
  'vue',
  'svelte',
  'astro',
  'ejs',
  'erb',
]);

function extractEmmetKey(docNameOrLang?: string | null): string {
  if (!docNameOrLang) return '';
  const lower = docNameOrLang.toLowerCase().trim();
  if (!lower) return '';
  const lastSlash = Math.max(lower.lastIndexOf('/'), lower.lastIndexOf('\\'));
  const base = lastSlash >= 0 ? lower.slice(lastSlash + 1) : lower;
  if (base.endsWith('.blade.php') || base.endsWith('.blade') || base === 'blade') return 'blade';
  if (base.endsWith('.html.erb')) return 'erb';
  const dotIdx = base.lastIndexOf('.');
  return dotIdx >= 0 ? base.slice(dotIdx + 1) : base;
}

/**
 * Detect Emmet syntax mode strictly from document name or language string.
 * Returns 'none' for non-markup languages (Python, JS, TS, C/C++, Java, Go, Rust, SQL, YAML, etc.)
 * so Emmet never turns normal words into HTML tags in code files.
 */
export function detectEmmetSyntax(docNameOrLang?: string | null, fallbackName?: string | null): EmmetSyntax {
  const key = extractEmmetKey(docNameOrLang);

  if (CSS_EMMET_KEYS.has(key)) return 'css';
  if (JSX_EMMET_KEYS.has(key)) return 'jsx';
  if (HTML_EMMET_KEYS.has(key)) return 'html';

  // If primary argument was an unknown/empty/plain label (e.g. 'text' or filename without extension), check fallback
  if (fallbackName && (!key || key === 'text' || key === 'plaintext')) {
    return detectEmmetSyntax(fallbackName);
  }

  // If primary argument looks like a filename whose extension isn't markup, check fallback only if fallback is a language override
  if (fallbackName && docNameOrLang && docNameOrLang.includes('.') && !fallbackName.includes('.')) {
    return detectEmmetSyntax(fallbackName);
  }

  return 'none';
}

/**
 * Resolve Emmet syntax at a specific document position, disabling HTML Emmet inside
 * PHP (`<?php ... ?>` / `@php ... @endphp`) and `<script>` blocks, and switching to CSS inside `<style>`.
 */
export function resolveEmmetSyntaxAtPosition(
  docNameOrLang?: string | null,
  fallbackName?: string | null,
  docText = '',
  pos = 0
): EmmetSyntax {
  const baseSyntax = detectEmmetSyntax(docNameOrLang, fallbackName);
  if (baseSyntax === 'none' || baseSyntax === 'css' || baseSyntax === 'jsx') {
    return baseSyntax;
  }

  const primaryKey = extractEmmetKey(docNameOrLang);
  const fallbackKey = extractEmmetKey(fallbackName);
  const effectiveKey = HTML_EMMET_KEYS.has(primaryKey) ? primaryKey : fallbackKey;

  if (MIXED_EMMET_KEYS.has(effectiveKey) && docText) {
    const isBlade = effectiveKey === 'blade';
    const embedded = detectEmbeddedContext(docText, pos, isBlade);
    if (embedded === 'php' || embedded === 'js') return 'none';
    if (embedded === 'css') return 'css';
    return 'html';
  }

  return baseSyntax;
}

/**
 * Scan backwards from cursor on current line to find an Emmet abbreviation candidate.
 */
export function getAbbreviationAtCursor(
  lineText: string,
  col: number
): { abbr: string; fromCol: number; toCol: number } | null {
  if (col <= 0 || col > lineText.length) return null;

  let i = col - 1;
  let inCurlyBraces = 0;
  let inSquareBrackets = 0;
  let inQuotes = false;
  let quoteChar = '';

  // Scan backwards
  while (i >= 0) {
    const ch = lineText[i];

    if (inQuotes) {
      if (ch === quoteChar) {
        inQuotes = false;
      }
      i--;
      continue;
    }

    if (ch === '"' || ch === "'") {
      inQuotes = true;
      quoteChar = ch;
      i--;
      continue;
    }

    if (ch === '}') {
      inCurlyBraces++;
      i--;
      continue;
    }
    if (ch === '{') {
      if (inCurlyBraces > 0) inCurlyBraces--;
      i--;
      continue;
    }

    if (ch === ']') {
      inSquareBrackets++;
      i--;
      continue;
    }
    if (ch === '[') {
      if (inSquareBrackets > 0) inSquareBrackets--;
      i--;
      continue;
    }

    // If inside text or attributes, spaces are allowed
    if (inCurlyBraces > 0 || inSquareBrackets > 0) {
      i--;
      continue;
    }

    // Delimiters that terminate an abbreviation
    if (/\s/.test(ch) || ch === '<' || ch === ';' || ch === '`') {
      break;
    }

    // Allowed Emmet characters
    if (/[a-zA-Z0-9_#.:>+^*()$-=!"'/]/.test(ch)) {
      i--;
    } else {
      break;
    }
  }

  const fromCol = i + 1;
  const toCol = col;
  const abbr = lineText.slice(fromCol, toCol).trim();

  if (!abbr || abbr.length < 1) return null;

  return { abbr, fromCol, toCol };
}

/**
 * Expands an Emmet abbreviation into snippet-formatted code.
 */
export function expandEmmet(
  abbr: string,
  syntax: EmmetSyntax,
  indentSpaces = 2
): string | null {
  if (!abbr || syntax === 'none') return null;

  // Standalone Lorem Ipsum shortcuts across any file or syntax
  const loremMatch = abbr.match(/^(?:lorem|lipsum)([0-9]+)?$/i);
  if (loremMatch && !abbr.includes('>') && !abbr.includes('+') && !abbr.includes('*') && !abbr.includes('^')) {
    const count = loremMatch[1] ? parseInt(loremMatch[1], 10) : 30;
    return generateWords(count, true);
  }
  if (abbr === 'lorem_p' || /^lorem_p([0-9]+)?$/i.test(abbr)) {
    const pMatch = abbr.match(/^lorem_p([0-9]+)?$/i);
    const count = pMatch && pMatch[1] ? parseInt(pMatch[1], 10) : 1;
    return generateParagraphs(count, true, true);
  }
  if (abbr === 'lorem_s' || /^lorem_s([0-9]+)?$/i.test(abbr)) {
    const sMatch = abbr.match(/^lorem_s([0-9]+)?$/i);
    const count = sMatch && sMatch[1] ? parseInt(sMatch[1], 10) : 1;
    return generateSentences(count, true);
  }
  if (abbr === 'lorem_w' || /^lorem_w([0-9]+)?$/i.test(abbr)) {
    const wMatch = abbr.match(/^lorem_w([0-9]+)?$/i);
    const count = wMatch && wMatch[1] ? parseInt(wMatch[1], 10) : 5;
    return generateWords(count, true);
  }

  if (syntax === 'css') {
    return expandCssAbbreviation(abbr);
  }

  // HTML or JSX
  const htmlRes = expandHtmlAbbreviation(abbr, indentSpaces, syntax === 'jsx');
  if (htmlRes) return htmlRes;

  // Fallback to CSS check if in HTML (e.g. inside style attributes)
  return expandCssAbbreviation(abbr);
}

/**
 * CodeMirror command to expand Emmet abbreviation at cursor.
 * Returns true if an abbreviation was expanded, false otherwise.
 */
export function expandEmmetCommand(
  view: EditorView,
  syntax: EmmetSyntax = 'none',
  allowCustomTags = true
): boolean {
  if (syntax === 'none') return false;
  const state = view.state;
  const sel = state.selection.main;
  if (!sel.empty) return false;

  const line = state.doc.lineAt(sel.head);
  const colInLine = sel.head - line.from;

  if (!allowCustomTags && (syntax === 'html' || syntax === 'jsx') && isInsideHtmlTagOrComment(line.text, colInLine)) {
    return false;
  }

  const found = getAbbreviationAtCursor(line.text, colInLine);

  if (!found) return false;

  if (!allowCustomTags && (syntax === 'html' || syntax === 'jsx') && !isPlausibleHtmlAbbreviation(found.abbr)) {
    return false;
  }

  const expanded = expandEmmet(found.abbr, syntax);
  if (!expanded) return false;

  const from = line.from + found.fromCol;
  const to = line.from + found.toCol;

  // Apply snippet expansion via CodeMirror native snippet engine
  try {
    snippet(expanded)(view, null, from, to);
    return true;
  } catch (err) {
    // Fallback to simple replace
    view.dispatch({
      changes: { from, to, insert: expanded.replace(/\$\{[0-9]+(:[^}]*)?\}/g, '') },
    });
    return true;
  }
}

const KNOWN_HTML_TAGS = new Set([
  'a', 'abbr', 'address', 'area', 'article', 'aside', 'audio', 'b', 'base', 'bdi', 'bdo',
  'blockquote', 'body', 'br', 'button', 'canvas', 'caption', 'cite', 'code', 'col', 'colgroup',
  'data', 'datalist', 'dd', 'del', 'details', 'dfn', 'dialog', 'div', 'dl', 'dt', 'em', 'embed',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'head', 'header', 'hgroup', 'hr', 'html', 'i', 'iframe', 'img', 'input', 'ins', 'kbd', 'label',
  'legend', 'li', 'link', 'main', 'map', 'mark', 'menu', 'meta', 'meter', 'nav', 'noscript',
  'object', 'ol', 'optgroup', 'option', 'output', 'p', 'param', 'picture', 'pre', 'progress',
  'q', 'rp', 'rt', 'ruby', 's', 'samp', 'script', 'search', 'section', 'select', 'slot', 'small',
  'source', 'span', 'strong', 'style', 'sub', 'summary', 'sup', 'svg', 'table', 'tbody', 'td',
  'template', 'textarea', 'tfoot', 'th', 'thead', 'time', 'title', 'tr', 'track', 'u', 'ul',
  'var', 'video', 'wbr', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs',
  // Common Emmet HTML aliases
  'btn', 'opt', 'hdr', 'ftr', 'mn', 'sect', 'art', 'fig', 'figc', 'bq', 'dlg',
]);

function isInsideHtmlTagOrComment(lineText: string, col: number): boolean {
  const before = lineText.slice(0, col);
  const lastCommentOpen = before.lastIndexOf('<!--');
  const lastCommentClose = before.lastIndexOf('-->');
  if (lastCommentOpen > lastCommentClose) return true;

  const lastLt = before.lastIndexOf('<');
  const lastGt = before.lastIndexOf('>');
  if (lastLt > lastGt) return true;

  return false;
}

function isPlausibleHtmlAbbreviation(abbr: string): boolean {
  if (!abbr) return false;
  if (abbr === '!' || abbr.startsWith('lorem') || abbr.startsWith('lipsum')) return true;
  // Contains Emmet operator or custom web-component hyphen
  if (/[.#>+*^[\]{}:!-]/.test(abbr)) return true;
  return KNOWN_HTML_TAGS.has(abbr.toLowerCase());
}

/**
 * Autocompletion source that offers live Emmet suggestions as the user types.
 */
export function createEmmetCompletionSource(
  getSyntax: (context: CompletionContext) => EmmetSyntax
) {
  return (context: CompletionContext): CompletionResult | null => {
    const syntax = getSyntax(context);
    if (syntax === 'none') return null;

    const line = context.state.doc.lineAt(context.pos);
    const colInLine = context.pos - line.from;

    // Never offer HTML Emmet inside an opening tag attribute list (<div class="foo|) or HTML comment (<!-- todo|)
    if ((syntax === 'html' || syntax === 'jsx') && isInsideHtmlTagOrComment(line.text, colInLine)) {
      return null;
    }

    const found = getAbbreviationAtCursor(line.text, colInLine);

    if (!found || found.abbr.length < 1) return null;

    // Avoid triggering on simple numbers or PHP variables
    if (/^[0-9]+$/.test(found.abbr) || found.abbr.startsWith('$')) return null;

    // In HTML/JSX autocomplete, avoid turning arbitrary plain text words (like "welcome") into <welcome></welcome>
    if ((syntax === 'html' || syntax === 'jsx') && !isPlausibleHtmlAbbreviation(found.abbr)) {
      return null;
    }

    const expanded = expandEmmet(found.abbr, syntax);
    if (!expanded) return null;

    const cleanPreview = expanded.replace(/\$\{[0-9]+(:([^}]*))?\}/g, '$2');

    return {
      from: line.from + found.fromCol,
      to: line.from + found.toCol,
      options: [
        {
          label: found.abbr,
          type: 'snippet',
          detail: '⚡ Emmet Abbreviation',
          info: () => {
            const dom = document.createElement('pre');
            dom.style.fontSize = '11.5px';
            dom.style.margin = '0';
            dom.style.padding = '8px';
            dom.style.fontFamily = 'var(--xivig-font-mono)';
            dom.style.color = 'var(--xivig-text)';
            dom.style.backgroundColor = 'var(--xivig-surface)';
            dom.style.borderRadius = '4px';
            dom.style.maxHeight = '200px';
            dom.style.overflow = 'auto';
            dom.textContent = cleanPreview;
            return dom;
          },
          apply: (view, completion, from, to) => {
            snippet(expanded)(view, completion, from, to);
          },
          boost: syntax === 'jsx' ? -1 : 99,
        },
      ],
    };
  };
}

/**
 * Wraps selected lines with an Emmet abbreviation.
 */
export function wrapSelectionWithEmmet(
  view: EditorView,
  abbr: string,
  syntax: EmmetSyntax = 'html'
): boolean {
  const state = view.state;
  const sel = state.selection.main;
  if (sel.empty || syntax === 'none') return false;

  const selectedText = state.sliceDoc(sel.from, sel.to);
  const expanded = expandEmmet(abbr, syntax);
  if (!expanded) return false;

  // Insert the selected text into the deepest placeholder or between tags
  let wrapped: string;
  if (expanded.includes('${1}')) {
    wrapped = expanded.replace('${1}', selectedText);
  } else {
    // If multiline selection and wrapper is e.g. ul>li, indent the content
    const indented = selectedText
      .split('\n')
      .map((l) => '  ' + l)
      .join('\n');
    wrapped = expanded.replace(/><\//, `>\n${indented}\n</`);
  }

  // Remove any remaining snippet placeholders
  const cleanWrapped = wrapped.replace(/\$\{[0-9]+(:([^}]*))?\}/g, '$2');

  view.dispatch({
    changes: { from: sel.from, to: sel.to, insert: cleanWrapped },
  });

  return true;
}
