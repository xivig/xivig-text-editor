import beautify from 'js-beautify';
import { EditorView } from '@codemirror/view';
import { indentRange } from '@codemirror/language';
import { useEditorStore } from '../stores/editorStore';
import { useSettingsStore } from '../stores/settingsStore';

export interface BeautifyOptions {
  indent_size?: number;
  indent_char?: string;
  max_preserve_newlines?: number;
  preserve_newlines?: boolean;
  indent_inner_html?: boolean;
  end_with_newline?: boolean;
  wrap_line_length?: number;
  brace_style?: 'collapse' | 'expand' | 'end-expand' | 'none';
  space_before_conditional?: boolean;
  unescape_strings?: boolean;
}

export type FormatterLanguage = 'html' | 'css' | 'js' | 'php' | null;

/**
 * Normalizes and repairs PHP syntax that was corrupted by JS formatters or user edits,
 * such as "< ? php", "$this - >", split "public \n function", and broken concatenation.
 */
export function repairPhpCode(code: string): string {
  if (!code) return '';
  let repaired = code
    // Fix broken opening PHP tag "< ? php", "<? php", "< ?php" -> "<?php"
    .replace(/<\s*\?\s*php\b/gi, '<?php')
    // Fix broken closing PHP tag "? >" -> "?>"
    .replace(/\?\s*>/g, '?>')
    // Fix broken object operator "$this - > property", "$var - > prop", ") - > method" -> "$this->property"
    .replace(/([$a-zA-Z0-9_\x7f-\xff\)\]\}])\s*-\s*>\s*([a-zA-Z_\x7f-\xff$])/g, '$1->$2')
    // Fix broken static operator "::" -> "::"
    .replace(/([a-zA-Z0-9_\x7f-\xff\)\]\}])\s*:\s*:\s*([a-zA-Z_\x7f-\xff$])/g, '$1::$2')
    // Fix broken arrow array operator "=>" -> "=>"
    .replace(/=\s*>\s*/g, '=> ')
    // Fix broken string concatenation across newlines: "$class .\n"<br>";" or "$class.\n"<br>";" -> "$class . "<br>";"
    .replace(/([$a-zA-Z0-9_\x7f-\xff"'`\)\]\}])\s*\.\s*[\r\n]+\s*(['"`$a-zA-Z0-9_\(])/g, '$1 . $2');

  // Fix broken method/class modifier line breaks: "public \n function", "public \n\n function", "public \n static \n function"
  for (let pass = 0; pass < 3; pass++) {
    repaired = repaired.replace(
      /\b(public|private|protected|static|abstract|final|readonly|var)\s*[\r\n]+\s*(public|private|protected|static|abstract|final|readonly|var|function|class|\$)/gi,
      '$1 $2'
    );
  }

  return repaired;
}

/**
 * Normalizes and repairs CSS properties, vendor prefixes, units, hex colors, and pseudo-selectors corrupted by JS formatters,
 * such as "- webkit-transition", "padding - top", "3 px", "0.5 s", "table - cell", "# F45B69", "# 000000", and ": hover".
 */
export function repairCss(css: string): string {
  if (!css) return '';
  let repaired = css
    // Fix hex colors with space after # or between hex parts: "# F45B69" -> "#F45B69", "# 000000" -> "#000000", "# 94 a0b4" -> "#94a0b4"
    .replace(/#\s*([0-9a-fA-F]{1,4})\s+([0-9a-fA-F]{1,4})\b/g, '#$1$2')
    .replace(/#\s+([0-9a-fA-F]{3,8})\b/g, '#$1')
    // Fix vendor prefix leading dash: "- webkit" -> "-webkit", "- moz" -> "-moz", "- ms" -> "-ms", "- o" -> "-o"
    .replace(/(^|[\{\;\n\r])\s*-\s+([a-zA-Z])/g, '$1\n  -$2');

  // Fix hyphenated CSS words/properties/values: "table - cell" -> "table-cell", "list - style - type" -> "list-style-type"
  for (let pass = 0; pass < 5; pass++) {
    if (!/([a-zA-Z0-9_]+)(?:\s+-\s*|\s*-\s+)([a-zA-Z0-9_]+)/.test(repaired)) break;
    repaired = repaired.replace(/([a-zA-Z0-9_]+)(?:\s+-\s*|\s*-\s+)([a-zA-Z0-9_]+)/g, '$1-$2');
  }

  return repaired
    // Fix percentage values with spaces: "50 %" -> "50%", "100 %" -> "100%"
    .replace(/(\b\d+(?:\.\d+)?)\s*%(?!\w)/g, '$1%')
    // Fix CSS numbers and units: "3 px" -> "3px", "0.5 s" -> "0.5s", "20 px" -> "20px"
    .replace(/(\b\d+(?:\.\d+)?)\s+(px|em|rem|s|ms|pt|vh|vw|vmin|vmax|deg|rad|grad|turn|fr|ch|ex|cm|mm|in|dpi|dpcm|dppx|cqw|cqh|cqi|cqb|cqmin|cqmax|dvh|dvw|lvh|lvw|svh|svw)\b/gi, '$1$2')
    // Fix pseudo-elements and pseudo-classes: ":: before" -> "::before", ": hover" -> ":hover"
    .replace(/::\s+([a-zA-Z\-]+)/g, '::$1')
    .replace(/:\s+(hover|focus|active|visited|disabled|checked|first-child|last-child|nth-child|not|root)\b/gi, ':$1')
    // Fix function calls with spaces: "url (" -> "url(", "calc (" -> "calc("
    .replace(/\b(url|rgb|rgba|hsl|hsla|calc|var|min|max|clamp)\s+\(/gi, '$1(')
    // Fix ! important -> !important
    .replace(/!\s+important\b/gi, '!important');
}

function repairTagMarkupOutsideScripts(segment: string): string {
  return segment
    // Fix broken opening tags across newlines or with excessive spaces: "<\ndiv class = "..." >" -> "<div class = "..." >"
    .replace(/<\s*[\r\n]+\s*([a-zA-Z0-9_\-]+)/g, '<$1')
    .replace(/<\s+([a-zA-Z0-9_\-]+)(\s|>)/g, '<$1$2')
    // Fix broken closing tag after closing brace: "} <\n/style>" or "} </style>" -> "}\n</style>"
    .replace(/\}\s*<\s*[\r\n]*\s*\/\s*([a-zA-Z0-9_\-]+)\s*>/gi, '}\n</$1>')
    // Fix broken closing tags across newlines or spaces: "< /\ndiv >", "< / \ndiv >", "< /p>" -> "</div >" or "</p>"
    .replace(/<\s*[\r\n]*\s*\/\s*[\r\n]*\s*([a-zA-Z0-9_\-]+)\s*>/g, '</$1>')
    // Fix joined broken tags with newline: "div > <\n/div>" or "/div> <\ndiv" -> "div >\n</div >"
    .replace(/>\s*<\s*[\r\n]+\s*/g, '>\n<')
    // Fix broken attributes: class = "..." -> class="..."
    .replace(/([a-zA-Z0-9_\-]+)\s*=\s*(".*?"|'.*?'|`.*?`)/g, '$1=$2')
    // Fix spaces before > in tags: <div ... > -> <div ...>
    .replace(/(<[a-zA-Z0-9_\-]+[^>]*?)\s+>/g, '$1>');
}

/**
 * Normalizes and repairs HTML and Blade markup corrupted by JS formatters,
 * such as "<\n div class = ...", "} <\n/style>", "< /p>", and "border - color".
 * Scopes CSS repair to style blocks (or orphan pre-</style> fragments) and skips <script> bodies
 * so long prose text and JavaScript are never corrupted.
 */
export function repairBrokenMarkup(code: string): string {
  if (!code) return '';

  // Mask <script>...</script> bodies so JS operators like `a < b` or `x = "y"` are untouched
  const scriptBlocks: string[] = [];
  let repaired = code.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (_m, open, body, close) => {
    const idx = scriptBlocks.length;
    scriptBlocks.push(body);
    return `${open}__XIVIG_SCRIPT_BLOCK_${idx}__${close}`;
  });

  repaired = repairTagMarkupOutsideScripts(repaired);

  // Repair CSS strictly inside <style>...</style> blocks
  repaired = repaired.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (_match, openTag, styleContent, closeTag) => {
    return openTag + repairCss(styleContent) + closeTag;
  });

  // Also apply CSS repair inside @push('css'/'styles') or @section('css'/'styles')
  repaired = repaired.replace(/(@(?:push|section)\s*\(\s*['"](?:css|styles|style)['"]\s*\))([\s\S]*?)(@end(?:push|section))/gi, (_match, openTag, styleContent, closeTag) => {
    return openTag + repairCss(styleContent) + closeTag;
  });

  // Handle orphan CSS fragment preceding a closing </style> tag with no matching opening <style>
  const firstCloseStyle = repaired.search(/<\/style>/i);
  if (firstCloseStyle !== -1) {
    const beforeClose = repaired.slice(0, firstCloseStyle);
    if (!/<style\b/i.test(beforeClose)) {
      repaired = repairCss(beforeClose) + repaired.slice(firstCloseStyle);
    }
  }

  // Restore <script> bodies verbatim
  repaired = repaired.replace(/__XIVIG_SCRIPT_BLOCK_(\d+)__/g, (_m, idx) => scriptBlocks[Number(idx)] ?? '');

  return repaired;
}

/**
 * Counts net `{` and `}` on a single PHP line while ignoring braces inside string literals and comments.
 */
function countPhpBracesOutsideStrings(line: string, state: { inBlockComment: boolean; inString: '"' | "'" | false }): {
  openBraces: number;
  closeBraces: number;
} {
  let openBraces = 0;
  let closeBraces = 0;
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    const next = line[i + 1];

    if (state.inBlockComment) {
      if (ch === '*' && next === '/') {
        state.inBlockComment = false;
        i += 2;
      } else {
        i++;
      }
      continue;
    }

    if (state.inString) {
      if (ch === '\\') {
        i += 2;
      } else if (ch === state.inString) {
        state.inString = false;
        i++;
      } else {
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      state.inBlockComment = true;
      i += 2;
      continue;
    }
    if ((ch === '/' && next === '/') || (ch === '#' && next !== '[')) {
      break;
    }
    if (ch === '"' || ch === "'") {
      state.inString = ch;
      i++;
      continue;
    }
    if (ch === '{') {
      openBraces++;
    } else if (ch === '}') {
      closeBraces++;
    }
    i++;
  }

  return { openBraces, closeBraces };
}

/**
 * Extracts PHP blocks (`<?php ... ?>`, `<?= ... ?>`, `<? ... ?>`) using a linear scanner that
 * respects strings, heredocs/nowdocs, and comments so `?>` inside PHP strings never ends a block early.
 */
function extractPhpBlocks(
  code: string,
  replacer: (block: string, isMultiline: boolean) => string
): string {
  const parts: string[] = [];
  let cursor = 0;
  const openTagRe = /<\?(?:php(?=\s|$|\(|\/|\*)|=|\s)/gi;

  while (cursor < code.length) {
    openTagRe.lastIndex = cursor;
    const match = openTagRe.exec(code);
    if (!match) {
      parts.push(code.slice(cursor));
      break;
    }

    const start = match.index;
    parts.push(code.slice(cursor, start));

    // Scan forward until matching `?>` outside strings/comments/heredocs (or EOF)
    let i = start + match[0].length;
    let inString: '"' | "'" | false = false;
    let inBlockComment = false;
    let inLineComment = false;
    let heredocTag: string | null = null;
    let end = code.length;

    while (i < code.length) {
      const ch = code[i];
      const next = code[i + 1];

      if (heredocTag) {
        if (ch === '\n') {
          const lineStart = i + 1;
          let lineEnd = code.indexOf('\n', lineStart);
          if (lineEnd === -1) lineEnd = code.length;
          const lineText = code.slice(lineStart, lineEnd);
          const hdClose = lineText.match(/^[ \t]*([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*)\b/);
          if (hdClose && hdClose[1] === heredocTag) {
            heredocTag = null;
          }
          i = lineEnd;
          continue;
        }
        i++;
        continue;
      }

      if (inLineComment) {
        if (ch === '\n') {
          inLineComment = false;
          i++;
          continue;
        }
        if (ch === '?' && next === '>') {
          inLineComment = false;
          end = i + 2;
          break;
        }
        i++;
        continue;
      }

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i += 2;
        } else {
          i++;
        }
        continue;
      }

      if (inString) {
        if (ch === '\\') {
          i += 2;
        } else if (ch === inString) {
          inString = false;
          i++;
        } else {
          i++;
        }
        continue;
      }

      if (ch === '?' && next === '>') {
        end = i + 2;
        break;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i += 2;
        continue;
      }
      if ((ch === '/' && next === '/') || (ch === '#' && next !== '[')) {
        inLineComment = true;
        i += ch === '/' ? 2 : 1;
        continue;
      }
      if (ch === '<' && next === '<' && code[i + 2] === '<') {
        const hdMatch = code.slice(i, i + 128).match(/^<<<[ \t]*(?:'([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*)'|"([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*)"|([a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*))/);
        if (hdMatch) {
          heredocTag = hdMatch[1] || hdMatch[2] || hdMatch[3] || null;
          i += hdMatch[0].length;
          continue;
        }
      }
      if (ch === '"' || ch === "'") {
        inString = ch;
        i++;
        continue;
      }
      i++;
    }

    const block = code.slice(start, end);
    parts.push(replacer(block, block.includes('\n')));
    cursor = end;
  }

  return parts.join('');
}

/**
 * Safely formats mixed HTML + PHP files by shielding PHP blocks before running HTML markup
 * repair and js-beautify, then restoring each PHP block cleanly indented.
 */
function formatMixedHtmlPhp(code: string, options: BeautifyOptions): string {
  const normalized = code
    .replace(/<\s*\?\s*php\b/gi, '<?php')
    .replace(/\?\s*>/g, '?>');

  const blocks: string[] = [];
  const masked = extractPhpBlocks(normalized, (block, isMultiline) => {
    const idx = blocks.length;
    blocks.push(repairPhpCode(block));
    return isMultiline
      ? `<!--__XIVIG_PHP_BLOCK_${idx}__-->`
      : `__XIVIG_PHP_INLINE_${idx}__`;
  });

  const repairedMarkup = repairBrokenMarkup(masked);
  const formattedHtml = beautify.html(repairedMarkup, {
    ...options,
    wrap_line_length: 0,
    unformatted: ['code', 'pre', 'textarea'],
  } as any);

  const tabSize = options.indent_size || 2;
  // Restore multi-line PHP blocks preserving the surrounding HTML indentation
  const withBlocks = formattedHtml.replace(
    /([ \t]*)<!--__XIVIG_PHP_BLOCK_(\d+)__-->/g,
    (_m, leadingIndent: string, rawIdx: string) => {
      const phpBlock = blocks[Number(rawIdx)] || '';
      const indented = indentPhpCode(phpBlock, tabSize);
      return indented
        .split('\n')
        .map((line) => (line.length > 0 ? leadingIndent + line : ''))
        .join('\n');
    }
  );

  // Restore inline/single-line PHP tags verbatim
  return withBlocks.replace(
    /__XIVIG_PHP_INLINE_(\d+)__/g,
    (_m, rawIdx: string) => blocks[Number(rawIdx)] || ''
  );
}

/**
 * Safe line-by-line indenter for pure PHP files that preserves PHP tokens, tags, and comments.
 */
export function indentPhpCode(code: string, tabSize = 2): string {
  const repaired = repairPhpCode(code);
  const lines = repaired.split('\n');
  let depth = 0;
  const unit = ' '.repeat(tabSize);
  const result: string[] = [];
  const scanState = { inBlockComment: false, inString: false as '"' | "'" | false };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      result.push('');
      continue;
    }

    // Preserve continuation lines inside multiline strings verbatim
    if (scanState.inString) {
      result.push(line);
      countPhpBracesOutsideStrings(trimmed, scanState);
      continue;
    }

    // Preserve comment lines starting with * inside docblocks
    if (trimmed.startsWith('*')) {
      result.push(unit.repeat(depth) + ' ' + trimmed);
      countPhpBracesOutsideStrings(trimmed, scanState);
      continue;
    }

    // Dedent if line starts with closing brace/bracket/paren
    const startsWithCloser = /^[}\])]/.test(trimmed);
    if (startsWithCloser) {
      depth = Math.max(0, depth - 1);
    }

    result.push(unit.repeat(depth) + trimmed);

    const { openBraces, closeBraces } = countPhpBracesOutsideStrings(trimmed, scanState);
    const net = startsWithCloser
      ? openBraces - Math.max(0, closeBraces - 1)
      : openBraces - closeBraces;

    depth = Math.max(0, depth + net);
  }
  return result.join('\n');
}

/**
 * Detects the proper formatter engine for a document without inappropriately falling back to JS.
 */
export function detectFormatterLanguage(docName: string, lang = ''): FormatterLanguage {
  const lowerName = (docName || '').toLowerCase().trim();
  const lowerLang = (lang || '').toLowerCase().trim();
  const ext = lowerName.split('.').pop() || '';

  // 1. Blade templates: must be checked before .php extension!
  if (
    lowerName.endsWith('.blade.php') ||
    lowerName.endsWith('.blade') ||
    lowerLang === 'blade' ||
    lowerLang.includes('blade')
  ) {
    return 'html';
  }

  // 2. HTML & Template languages
  if (
    ['html', 'htm', 'xhtml', 'vue', 'svelte', 'xml', 'svg', 'phtml'].includes(ext) ||
    ['html', 'htm', 'xhtml', 'vue', 'svelte', 'xml', 'svg'].includes(lowerLang)
  ) {
    return 'html';
  }

  // 3. CSS & Style languages
  if (
    ['css', 'scss', 'sass', 'less'].includes(ext) ||
    ['css', 'scss', 'sass', 'less'].includes(lowerLang)
  ) {
    return 'css';
  }

  // 4. PHP files (pure or mixed)
  if (ext === 'php' || lowerLang === 'php') {
    return 'php';
  }

  // 5. JavaScript / TypeScript / JSON & C-like syntax languages
  if (
    ['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'json', 'java', 'c', 'cpp', 'cc', 'cxx', 'h', 'hpp', 'cs'].includes(ext) ||
    ['javascript', 'js', 'jsx', 'typescript', 'ts', 'tsx', 'json', 'java', 'c', 'cpp', 'csharp'].includes(lowerLang)
  ) {
    return 'js';
  }

  // 6. Non-supported or strictly preserved formats (Python, YAML, Markdown, Bash, SQL, etc.)
  return null;
}

export function beautifyCode(
  code: string,
  languageOrFilename: string,
  customOptions?: BeautifyOptions,
  languageFallback = ''
): string {
  const tabSize = useSettingsStore.getState().settings.tabSize || 2;
  const lang = detectFormatterLanguage(languageOrFilename, languageFallback);

  if (lang === null) {
    return code;
  }

  const options: BeautifyOptions = {
    indent_size: tabSize,
    indent_char: ' ',
    max_preserve_newlines: 2,
    preserve_newlines: true,
    indent_inner_html: true,
    end_with_newline: false,
    wrap_line_length: 120,
    brace_style: 'collapse',
    space_before_conditional: true,
    unescape_strings: false,
    ...customOptions,
  };

  try {
    switch (lang) {
      case 'html': {
        if (/<\s*\?\s*(?:php\b|=|\s)/i.test(code)) {
          return formatMixedHtmlPhp(code, options);
        }
        const repaired = repairBrokenMarkup(code);
        return beautify.html(repaired, options as any);
      }
      case 'css': {
        const repaired = repairCss(code);
        return beautify.css(repaired, options as any);
      }
      case 'php': {
        const repaired = repairPhpCode(code);
        const hasHtmlTags = /<\s*(?:!DOCTYPE|html|body|div|p|span|header|footer|table|section|article|aside|nav|main|h[1-6]|ul|ol|li|script|style|form|input|button|a)\b/i.test(repaired);
        if (hasHtmlTags) {
          return formatMixedHtmlPhp(code, options);
        }
        return indentPhpCode(repaired, options.indent_size || 2);
      }
      case 'js':
      default:
        return beautify.js(code, options as any);
    }
  } catch (error) {
    console.warn('[Xivig Beautify] Format failed, returning raw code:', error);
    return code;
  }
}

export function beautifyActiveEditor(view: EditorView): boolean {
  const activeDoc = useEditorStore.getState().getActiveDocument();
  if (!activeDoc) return false;

  const selection = view.state.selection.main;
  const docName = activeDoc.name || activeDoc.language || 'code.js';
  const docLang = activeDoc.language || '';

  if (!selection.empty) {
    // Format only the selected range
    const selectedText = view.state.sliceDoc(selection.from, selection.to);
    const formatted = beautifyCode(selectedText, docName, undefined, docLang);

    if (formatted !== selectedText) {
      view.dispatch({
        changes: {
          from: selection.from,
          to: selection.to,
          insert: formatted,
        },
      });
      return true;
    }
  } else {
    // Format the entire document
    const fullText = view.state.doc.toString();
    const formatted = beautifyCode(fullText, docName, undefined, docLang);

    if (formatted !== fullText) {
      view.dispatch({
        changes: {
          from: 0,
          to: view.state.doc.length,
          insert: formatted,
        },
      });
    }

    // Apply CodeMirror's indentRange for precise language-aware block alignment
    // Skip for mixed HTML+PHP documents so structured PHP block indentation is preserved
    const hasEmbeddedPhp = /<\s*\?\s*(?:php\b|=|\s)/i.test(view.state.doc.toString());
    if (!hasEmbeddedPhp) {
      try {
        const indentChanges = indentRange(view.state, 0, view.state.doc.length);
        if (indentChanges && indentChanges.length > 0) {
          view.dispatch({ changes: indentChanges });
        }
      } catch {
        // Language may not have registered an indent context; ignore safely
      }
    }

    const finalContent = view.state.doc.toString();
    if (activeDoc && activeDoc.content !== finalContent) {
      useEditorStore.getState().updateDocumentContent(activeDoc.id, finalContent);
    }
    return true;
  }

  return true;
}

/**
 * Auto-indents and formats code on save according to file extension and language selection.
 * Handles Python without breaking indentation blocks, C-style languages, HTML/Blade, and PHP,
 * while safely preserving language-specific tokens and preventing syntax mangling.
 */
export function autoIndentAndFormatEditor(
  view?: EditorView | null,
  docName?: string,
  language?: string
): string {
  const activeDoc = useEditorStore.getState().getActiveDocument();
  const targetDocName = docName || activeDoc?.name || '';
  const targetLang = (language || activeDoc?.language || '').toLowerCase();
  const ext = (targetDocName.split('.').pop() || '').toLowerCase();

  const isPython = ext === 'py' || targetLang === 'python';
  const isBatch = ext === 'bat' || ext === 'cmd' || targetLang === 'bat' || targetLang === 'cmd' || targetLang === 'batch';
  const isPlainText = ext === 'txt' || targetLang === 'text' || targetLang === 'plain text';
  const isMarkdown = ext === 'md' || ext === 'markdown' || targetLang === 'markdown';
  const isYaml = ext === 'yaml' || ext === 'yml' || targetLang === 'yaml';

  // For plain text, markdown, or yaml, avoid disruptive reformatting on save
  if (isPlainText || isMarkdown || isYaml) {
    if (view) {
      return view.state.doc.toString();
    }
    return activeDoc?.content || '';
  }

  const effectiveLangOrFile = targetDocName || targetLang || 'code.js';

  if (view) {
    // 1. If not python or batch script, format structure with beautifyCode
    if (!isPython && !isBatch) {
      const currentDoc = view.state.doc.toString();
      const formatted = beautifyCode(currentDoc, effectiveLangOrFile, undefined, targetLang);
      if (formatted !== currentDoc) {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: formatted },
        });
      }
    }

    // 2. Apply CodeMirror's indentRange for precise language-aware block alignment
    // Skip for mixed HTML+PHP documents so structured PHP block indentation is preserved
    if (!/<\s*\?\s*(?:php\b|=|\s)/i.test(view.state.doc.toString())) {
      try {
        const indentChanges = indentRange(view.state, 0, view.state.doc.length);
        if (indentChanges && indentChanges.length > 0) {
          view.dispatch({ changes: indentChanges });
        }
      } catch {
        // Language may not have registered an indent context; ignore safely
      }
    }

    const finalContent = view.state.doc.toString();
    if (activeDoc && activeDoc.content !== finalContent) {
      useEditorStore.getState().updateDocumentContent(activeDoc.id, finalContent);
    }
    return finalContent;
  }

  // Fallback when view is not actively mounted
  if (!isPython && !isBatch && activeDoc) {
    const formatted = beautifyCode(activeDoc.content, effectiveLangOrFile, undefined, targetLang);
    if (formatted !== activeDoc.content) {
      useEditorStore.getState().updateDocumentContent(activeDoc.id, formatted);
    }
    return formatted;
  }

  return activeDoc?.content || '';
}
