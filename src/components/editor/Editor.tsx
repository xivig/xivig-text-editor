import React, { useEffect, useRef, useState, Suspense, lazy } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  EditorView,
  lineNumbers,
  highlightActiveLineGutter,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
  highlightActiveLine,
  highlightWhitespace,
  highlightTrailingWhitespace,
  keymap,
} from '@codemirror/view';
import { EditorState, Compartment } from '@codemirror/state';
import {
  foldGutter,
  foldKeymap,
  codeFolding,
  indentOnInput,
  bracketMatching,
} from '@codemirror/language';
import {
  history,
  defaultKeymap,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import {
  autocompletion,
  completionKeymap,
  completeAnyWord,
  closeBrackets,
  closeBracketsKeymap,
  acceptCompletion,
} from '@codemirror/autocomplete';

import { useEditorStore } from '../../stores/editorStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { getEditorTheme } from './editorThemes';
import { getLanguageExtension, containsPhpCode } from './languageSupport';
import { setActiveEditorView } from './editorViewRegistry';
import { sublimeKeybindings } from './sublimeKeymap';
import { bookmarkField, bookmarkGutter } from './bookmarks';
import { autoRenameTagExtension } from './autoRenameTag';
import { cssColorHighlighterExtension } from './colorHighlighter';
import { getCustomSnippetSource } from './snippets';
import { createLanguageCompletionSource } from './completions';
import { expandEmmetCommand, createEmmetCompletionSource, detectEmmetSyntax, resolveEmmetSyntaxAtPosition } from './emmet';
import { htmlLinkedFilesTooltip } from './htmlLinkedFiles';
import { createDiagnosticsLinter } from './diagnosticsLinter';
import { hoverDocsExtension, parameterHintsExtension, codeIntelligenceKeymap } from './codeIntelligence';
import { createPathCompletionSource } from '../../extensions/builtin/productivity';
import {
  createTailwindCompletionSource,
  createBootstrapCompletionSource,
  createHtmlCssCompletionSource,
} from '../../extensions/builtin/web';
import {
  createJsSnippetsCompletionSource,
  createNpmIntellisenseCompletionSource,
} from '../../extensions/builtin/javascript';
import {
  createEs7ReactReduxCompletionSource,
  createSimpleReactCompletionSource,
} from '../../extensions/builtin/react';
import {
  createBladeDirectivesCompletionSource,
  createLaravelExtraCompletionSource,
  createPhpTypeHintsExtension,
} from '../../extensions/builtin/laravel-php';
import {
  createMySqlCompletionSource,
} from '../../extensions/builtin/database';
import {
  createRestClientCompletionSource,
  createOpenApiCompletionSource,
} from '../../extensions/builtin/api-dev';
import {
  createDockerfileCompletionSource,
  createK8sCompletionSource,
  createTerraformCompletionSource,
  createYamlCompletionSource,
} from '../../extensions/builtin/devops';
import {
  createPythonCompletionSource,
  createPythonTypeHintsExtension,
} from '../../extensions/builtin/python';
import {
  createJavaCompletionSource,
  createSpringBootCompletionSource,
  createMavenCompletionSource,
} from '../../extensions/builtin/java';
import {
  createCppCompletionSource,
  createCMakeCompletionSource,
} from '../../extensions/builtin/cpp';
import {
  createRustCompletionSource,
  createTomlCompletionSource,
  createRustTypeHintsExtension,
} from '../../extensions/builtin/rust';
import {
  createKotlinCompletionSource,
  createGradleCompletionSource,
} from '../../extensions/builtin/android-kotlin';
import { createSwiftCompletionSource } from '../../extensions/builtin/swift';
import {
  createMarkdownCompletionSource,
  createPlantUmlCompletionSource,
} from '../../extensions/builtin/markdown';
import {
  createLspSyncExtension,
  createLspCompletionSource,
  createLspHoverExtension,
  createLspSignatureHelpExtension,
  createLspDiagnosticsLinter,
  createLspInlayHintsExtension,
  createLspCodeLensExtension,
  createLspSemanticTokensExtension,
  useLspStore,
  normalizeLanguageId,
} from '../../lsp';
import { formatDocument, runOrganizeImports, runFixAllProblems } from '../../formatting/formatService';
import { createGitDiffGutterExtension } from './gitDiffGutter';
import { createDebugGutterExtension } from './debugGutter';
import { extensionManager } from '../../extensions/runtime/extensionManager';
import { Minimap } from './Minimap';
import { StickyScroll } from './StickyScroll';
import { WelcomeView } from '../welcome/WelcomeView';
import { FileContextMenu } from '../common/FileContextMenu';
import { navigationHistory } from '../../utils/navigationHistory';
import { FileIcon } from '../common/FileIcon';
import { useFileStore } from '../../stores/fileStore';
import { useUIStore } from '../../stores/uiStore';
import { AlertTriangle, Zap, FolderOpen, Eye } from 'lucide-react';
import logoUrl from '../../assets/logo.png';
import { rainbowBracketsPlugin, rainbowBracketsTheme } from '../../extensions/builtin/rainbow-brackets/rainbowBrackets';
import { createIndentGuidesPlugin } from '../../extensions/builtin/rainbow-brackets/indentGuides';
import { isImageFile, isSvgFile } from '../../utils/imageUtils';

const SettingsView = lazy(() => import('../settings/SettingsView').then((m) => ({ default: m.SettingsView })));
const ImageViewer = lazy(() => import('./ImageViewer').then((m) => ({ default: m.ImageViewer })));

// ============================================================================
// Per-pane LRU EditorState cache for instant (sub-ms) tab switching
// Preserves syntax trees, undo/redo history, fold state, and scroll positions
// ============================================================================
interface CachedEditorEntry {
  state: EditorState;
  scrollTop: number;
  scrollLeft: number;
  lastSyncedContent: string;
  lastAccess: number;
  theme: string;
  lineNumbers: boolean;
  wordWrap: boolean;
  tabSize: number;
  renderWhitespace: string;
  rainbowBrackets: boolean;
  rainbowIndentGuides: boolean;
  isReadOnly: boolean;
  language: string;
  name: string;
  docHasPhp: boolean;
}

const MAX_CACHED_STATES = 20;
const editorStateCache = new Map<string, CachedEditorEntry>();

function pruneEditorStateCache() {
  const openIds = new Set(useEditorStore.getState().documents.map((d) => d.id));
  for (const key of editorStateCache.keys()) {
    const docId = key.slice(key.indexOf(':') + 1);
    if (!openIds.has(docId)) {
      editorStateCache.delete(key);
    }
  }
  if (editorStateCache.size > MAX_CACHED_STATES) {
    const entries = Array.from(editorStateCache.entries()).sort((a, b) => a[1].lastAccess - b[1].lastAccess);
    const excess = entries.length - MAX_CACHED_STATES;
    for (let i = 0; i < excess; i++) {
      editorStateCache.delete(entries[i][0]);
    }
  }
}

/**
 * Returns only completion sources relevant to the given file/language so typing
 * in e.g. a JS file never runs Rust, Java, C++, SQL, K8s, or Blade completers.
 */
function buildCompletionSourcesForDoc(
  docPath: string,
  docName: string,
  docLanguage: string,
  rawLanguage: string,
  isVeryLargeForWordScan: boolean
) {
  const lowerName = (docName || '').toLowerCase();
  const lowerLang = (docLanguage || rawLanguage || '').toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.split('.').pop() || '' : '';

  const isJsTs = ['javascript', 'typescript', 'javascriptreact', 'typescriptreact', 'js', 'ts', 'jsx', 'tsx'].includes(lowerLang) ||
    /^(js|mjs|cjs|jsx|ts|mts|cts|tsx)$/.test(ext);
  const isReact = ['javascriptreact', 'typescriptreact', 'jsx', 'tsx'].includes(lowerLang) || /^(jsx|tsx)$/.test(ext) || isJsTs;
  const isWeb = ['html', 'htm', 'css', 'scss', 'sass', 'less', 'vue', 'svelte', 'astro', 'xml', 'svg'].includes(lowerLang) ||
    /^(html?|xhtml|css|scss|sass|less|vue|svelte|astro|xml|svg)$/.test(ext);
  const isPhp = lowerLang === 'php' || lowerLang === 'blade' || lowerName.endsWith('.blade.php') || /^(php|phtml|blade)$/.test(ext);
  const isPython = lowerLang === 'python' || ext === 'py';
  const isJava = lowerLang === 'java' || ext === 'java' || lowerName === 'pom.xml';
  const isKotlin = lowerLang === 'kotlin' || /^(kt|kts|gradle)$/.test(ext);
  const isCpp = ['c', 'cpp', 'c++', 'h', 'hpp'].includes(lowerLang) || /^(c|cc|cpp|cxx|h|hh|hpp|hxx)$/.test(ext) || lowerName === 'cmakelists.txt' || ext === 'cmake';
  const isRust = lowerLang === 'rust' || lowerLang === 'rs' || ext === 'rs';
  const isToml = lowerLang === 'toml' || ext === 'toml';
  const isSwift = lowerLang === 'swift' || ext === 'swift';
  const isSql = lowerLang === 'sql' || ext === 'sql';
  const isYaml = lowerLang === 'yaml' || lowerLang === 'yml' || /^(ya?ml)$/.test(ext);
  const isDocker = lowerName.includes('dockerfile') || lowerName.includes('docker-compose') || lowerLang === 'dockerfile';
  const isTerraform = /^(tf|tfvars|hcl)$/.test(ext) || lowerLang === 'terraform';
  const isMarkdown = lowerLang === 'markdown' || /^(md|markdown)$/.test(ext);
  const isPlantUml = /^(puml|plantuml|iuml)$/.test(ext) || isMarkdown;
  const isHttp = /^(http|rest)$/.test(ext) || lowerLang === 'http';
  const isJson = lowerLang === 'json' || ext === 'json';

  const sources: any[] = [
    createLspCompletionSource(docPath, docLanguage),
    createPathCompletionSource(),
  ];

  if (isJsTs || isJson) {
    sources.push(createNpmIntellisenseCompletionSource());
  }
  if (isJsTs) {
    sources.push(createJsSnippetsCompletionSource());
  }
  if (isReact) {
    sources.push(createEs7ReactReduxCompletionSource(), createSimpleReactCompletionSource());
  }
  if (isPhp || (isWeb && (lowerLang === 'html' || /^(html?|phtml)$/.test(ext)))) {
    sources.push(createBladeDirectivesCompletionSource(), createLaravelExtraCompletionSource());
  }
  if (isSql) sources.push(createMySqlCompletionSource());
  if (isHttp) sources.push(createRestClientCompletionSource());
  if (isYaml || isJson) sources.push(createOpenApiCompletionSource());
  if (isDocker) sources.push(createDockerfileCompletionSource());
  if (isYaml) sources.push(createK8sCompletionSource(), createYamlCompletionSource());
  if (isTerraform) sources.push(createTerraformCompletionSource());
  if (isPython) sources.push(createPythonCompletionSource());
  if (isJava) sources.push(createJavaCompletionSource(), createSpringBootCompletionSource(), createMavenCompletionSource());
  if (isCpp) sources.push(createCppCompletionSource(), createCMakeCompletionSource());
  if (isRust) sources.push(createRustCompletionSource(() => true));
  if (isToml) sources.push(createTomlCompletionSource(() => true));
  if (isKotlin) sources.push(createKotlinCompletionSource(), createGradleCompletionSource());
  if (isSwift) sources.push(createSwiftCompletionSource());
  if (isMarkdown) sources.push(createMarkdownCompletionSource());
  if (isPlantUml) sources.push(createPlantUmlCompletionSource());
  if (isWeb || isPhp || isReact) {
    sources.push(
      createTailwindCompletionSource(),
      createBootstrapCompletionSource(),
      createHtmlCssCompletionSource()
    );
  }
  if (isWeb || isPhp || isReact) {
    sources.push(
      createEmmetCompletionSource((ctx) => {
        const baseSyntax = detectEmmetSyntax(rawLanguage, docName);
        if (baseSyntax !== 'html') return baseSyntax;
        const sliceStart = Math.max(0, ctx.pos - 16_000);
        return resolveEmmetSyntaxAtPosition(
          rawLanguage,
          docName,
          ctx.state.doc.sliceString(sliceStart, ctx.pos),
          ctx.pos - sliceStart
        );
      })
    );
  }

  sources.push(
    createLanguageCompletionSource(() => docName || rawLanguage),
    getCustomSnippetSource(rawLanguage || docName)
  );
  if (!isVeryLargeForWordScan) {
    sources.push(completeAnyWord);
  }

  return sources;
}

function getWhitespaceExtension(renderWhitespace: string) {
  return renderWhitespace === 'all' || renderWhitespace === 'boundary'
    ? highlightWhitespace()
    : renderWhitespace === 'trailing'
    ? highlightTrailingWhitespace()
    : [];
}

function getRainbowExtension(rainbowBrackets: boolean, rainbowIndentGuides: boolean, tabSize: number) {
  return rainbowBrackets
    ? [rainbowBracketsPlugin, rainbowBracketsTheme, ...(rainbowIndentGuides ? [createIndentGuidesPlugin(tabSize)] : [])]
    : [];
}

interface EditorProps {
  pane?: 'primary' | 'secondary';
}

export const Editor: React.FC<EditorProps> = ({ pane = 'primary' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const theme = useSettingsStore((state) => state.settings.theme);
  const lineNumbersEnabled = useSettingsStore((state) => state.settings.lineNumbers);
  const wordWrapEnabled = useSettingsStore((state) => state.settings.wordWrap);
  const tabSize = useSettingsStore((state) => state.settings.tabSize);
  const renderWhitespace = useSettingsStore((state) => state.settings.renderWhitespace || 'selection');
  const rainbowBrackets = useSettingsStore((state) => state.settings.rainbowBrackets !== false);
  const rainbowIndentGuides = useSettingsStore((state) => Boolean(state.settings.rainbowIndentGuides));

  const [svgViewModes, setSvgViewModes] = useState<Record<string, 'preview' | 'code'>>({});

  const themeCompartmentRef = useRef<Compartment>(new Compartment());
  const lineNumbersCompartmentRef = useRef<Compartment>(new Compartment());
  const wordWrapCompartmentRef = useRef<Compartment>(new Compartment());
  const tabSizeCompartmentRef = useRef<Compartment>(new Compartment());
  const languageCompartmentRef = useRef<Compartment>(new Compartment());
  const extensionCompartmentRef = useRef<Compartment>(new Compartment());
  const readOnlyCompartmentRef = useRef<Compartment>(new Compartment());
  const whitespaceCompartmentRef = useRef<Compartment>(new Compartment());
  const rainbowCompartmentRef = useRef<Compartment>(new Compartment());

  // Subscribe ONLY to document metadata (excludes content & cursor!) so typing and arrow keys never re-render Editor
  const activeDocMeta = useEditorStore(
    useShallow((state) => {
      const doc = pane === 'secondary' ? state.getSecondaryDocument() : state.getActiveDocument();
      if (!doc) return null;
      const contentLen = doc.content?.length || 0;
      const normLang = normalizeLanguageId(doc.path || doc.name, doc.language);
      const isHtmlLike = normLang === 'html' || /\.(html?|phtml)$/i.test(doc.name || doc.path || '');
      return {
        id: doc.id,
        path: doc.path,
        name: doc.name,
        language: doc.language,
        isReadOnly: Boolean(doc.isReadOnly),
        isLargeFile: contentLen > 1_500_000,
        isVeryLargeForWordScan: contentLen > 250_000,
        docLanguage: normLang,
        docHasPhp: isHtmlLike ? containsPhpCode(doc.content) : false,
      };
    })
  );
  const activeDocumentId = activeDocMeta?.id || null;
  const updateDocumentContent = useEditorStore((state) => state.updateDocumentContent);
  const markDocumentDirty = useEditorStore((state) => state.markDocumentDirty);
  const updateCursor = useEditorStore((state) => state.updateCursor);
  const setActivePane = useEditorStore((state) => state.setActivePane);
  const conflictDocId = useEditorStore((state) => state.externalConflictDocId);
  const reloadDocumentFromDisk = useEditorStore((state) => state.reloadDocumentFromDisk);
  const dismissConflict = useEditorStore((state) => state.dismissConflict);

  const currentFolderPath = useFileStore((state) => state.currentFolderPath);
  const fileTree = useFileStore((state) => state.fileTree);
  const currentFolderName = currentFolderPath
    ? currentFolderPath.split(/[/\\]/).filter(Boolean).pop() || currentFolderPath
    : null;

  const isConflict = conflictDocId === activeDocMeta?.id;
  const isLargeFile = activeDocMeta?.isLargeFile || false;
  const isVeryLargeForWordScan = activeDocMeta?.isVeryLargeForWordScan || false;
  const docLanguage = activeDocMeta?.docLanguage || '';
  const docHasPhp = activeDocMeta?.docHasPhp || false;

  const [docVersion, setDocVersion] = useState(0);
  const lastSyncedContentRef = useRef<string | null>(null);
  const pendingSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navHistoryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorRafRef = useRef<number>(0);
  const lastCursorRef = useRef<{ docId: string; line: number; col: number }>({ docId: '', line: 0, col: 0 });
  const mountedDocIdRef = useRef<string | null>(null);

  useEffect(() => {
    useLspStore.getState().updateActiveServerForDoc(activeDocMeta?.path || undefined, docLanguage);
  }, [activeDocMeta?.path, docLanguage]);

  // Maintain active document refs so cached EditorState closures always read latest metadata
  const docIdRef = useRef(activeDocumentId);
  docIdRef.current = activeDocumentId;
  const docMetaRef = useRef(activeDocMeta);
  docMetaRef.current = activeDocMeta;

  const isImage = Boolean(activeDocMeta && isImageFile(activeDocMeta.name || activeDocMeta.path));
  const isSvg = Boolean(activeDocMeta && isSvgFile(activeDocMeta.name || activeDocMeta.path));
  const currentSvgMode = activeDocMeta ? (svgViewModes[activeDocMeta.id] || 'preview') : 'preview';
  const isSpecialView =
    !activeDocMeta ||
    activeDocMeta.id === 'settings' ||
    activeDocMeta.id === 'welcome-tab' ||
    (isImage && (!isSvg || currentSvgMode === 'preview'));

  // Helper to flush any pending debounced doc.toString() sync and snapshot EditorState into LRU cache
  const saveCurrentViewToCache = () => {
    const v = viewRef.current;
    const prevId = mountedDocIdRef.current;
    if (!v || !prevId) return;

    if (pendingSyncTimerRef.current) {
      clearTimeout(pendingSyncTimerRef.current);
      pendingSyncTimerRef.current = null;
      const text = v.state.doc.toString();
      lastSyncedContentRef.current = text;
      updateDocumentContent(prevId, text);
    }

    const prevMeta = useEditorStore.getState().documents.find((d) => d.id === prevId);
    const prevLen = v.state.doc.length;
    if (prevMeta && prevLen <= 1_500_000) {
      const prevNormLang = normalizeLanguageId(prevMeta.path || prevMeta.name, prevMeta.language);
      const prevIsHtmlLike = prevNormLang === 'html' || /\.(html?|phtml)$/i.test(prevMeta.name || prevMeta.path || '');
      editorStateCache.set(`${pane}:${prevId}`, {
        state: v.state,
        scrollTop: v.scrollDOM.scrollTop,
        scrollLeft: v.scrollDOM.scrollLeft,
        lastSyncedContent: lastSyncedContentRef.current ?? prevMeta.content,
        lastAccess: Date.now(),
        theme,
        lineNumbers: lineNumbersEnabled,
        wordWrap: wordWrapEnabled,
        tabSize,
        renderWhitespace,
        rainbowBrackets,
        rainbowIndentGuides,
        isReadOnly: Boolean(prevMeta.isReadOnly),
        language: prevMeta.language,
        name: prevMeta.name,
        docHasPhp: prevIsHtmlLike ? containsPhpCode(prevMeta.content) : false,
      });
      pruneEditorStateCache();
    }
  };

  // Helper to build a fresh CodeMirror EditorState for a document
  const createStateForDoc = (doc: {
    id: string;
    path: string | null;
    name: string;
    content: string;
    language: string;
    isReadOnly?: boolean;
    cursor?: { line: number; col: number };
  }) => {
    const langExtension = getLanguageExtension(doc.language, doc.name, doc.content);
    const localNormLang = normalizeLanguageId(doc.path || doc.name, doc.language);
    const localIsLarge = (doc.content?.length || 0) > 1_500_000;
    const localVeryLarge = (doc.content?.length || 0) > 250_000;

    let initialSelection: { anchor: number } | undefined = undefined;
    if (doc.cursor && (doc.cursor.line > 1 || doc.cursor.col > 1)) {
      try {
        const text = doc.content;
        const targetLine = doc.cursor.line;
        let lineStart = 0;
        let currentLine = 1;
        while (currentLine < targetLine && lineStart < text.length) {
          const nextNl = text.indexOf('\n', lineStart);
          if (nextNl === -1) break;
          lineStart = nextNl + 1;
          currentLine++;
        }
        const lineEnd = text.indexOf('\n', lineStart);
        const lineLen = (lineEnd === -1 ? text.length : lineEnd) - lineStart;
        const colOffset = Math.max(0, Math.min(doc.cursor.col - 1, lineLen));
        const pos = lineStart + colOffset;
        if (pos <= text.length) {
          initialSelection = { anchor: pos };
        }
      } catch {}
    }

    return EditorState.create({
      doc: doc.content,
      selection: initialSelection,
      extensions: [
        readOnlyCompartmentRef.current.of(EditorState.readOnly.of(Boolean(doc.isReadOnly))),
        whitespaceCompartmentRef.current.of(getWhitespaceExtension(renderWhitespace)),
        themeCompartmentRef.current.of(getEditorTheme(theme)),
        lineNumbersCompartmentRef.current.of(
          lineNumbersEnabled ? [lineNumbers(), highlightActiveLineGutter()] : []
        ),
        wordWrapCompartmentRef.current.of(wordWrapEnabled ? EditorView.lineWrapping : []),
        tabSizeCompartmentRef.current.of(EditorState.tabSize.of(tabSize)),
        highlightSpecialChars(),
        history(),
        codeFolding(),
        foldGutter(),
        bookmarkField,
        bookmarkGutter,
        ...(!localIsLarge ? [
          autoRenameTagExtension,
          cssColorHighlighterExtension,
          createLspSyncExtension(doc.path || '', localNormLang),
          createLspHoverExtension(doc.path || '', localNormLang),
          createLspSignatureHelpExtension(doc.path || '', localNormLang),
          createLspDiagnosticsLinter(doc.path || ''),
          createLspInlayHintsExtension(doc.path || '', localNormLang),
          createRustTypeHintsExtension(() => {
            const m = docMetaRef.current;
            const l = (m?.language || '').toLowerCase();
            const n = (m?.name || '').toLowerCase();
            return m?.docLanguage === 'rust' || l === 'rust' || l === 'rs' || n.endsWith('.rs') || l.endsWith('.rs');
          }),
          createPythonTypeHintsExtension(() => {
            const m = docMetaRef.current;
            const l = (m?.language || '').toLowerCase();
            const n = (m?.name || '').toLowerCase();
            return (
              m?.docLanguage === 'python' ||
              l === 'python' ||
              l === 'py' ||
              /\.(py|pyi)$/i.test(n) ||
              /\.(py|pyi)$/i.test(l)
            );
          }),
          createPhpTypeHintsExtension(() => {
            const m = docMetaRef.current;
            const l = (m?.language || '').toLowerCase();
            const n = (m?.name || '').toLowerCase();
            const isBlade =
              m?.docLanguage === 'blade' ||
              l === 'blade' ||
              n.endsWith('.blade.php') ||
              l.endsWith('.blade.php') ||
              n.endsWith('.blade');
            const isPhp =
              isBlade ||
              m?.docLanguage === 'php' ||
              l === 'php' ||
              /\.(php|phtml)$/i.test(n) ||
              /\.(php|phtml)$/i.test(l) ||
              Boolean(m?.docHasPhp);
            return { enabled: isPhp, isBlade };
          }),
          createLspCodeLensExtension(doc.path || '', localNormLang),
          createLspSemanticTokensExtension(doc.path || '', localNormLang),
          createDebugGutterExtension(doc.path || undefined),
          createGitDiffGutterExtension(),
        ] : []),
        ...(!localIsLarge ? createDiagnosticsLinter(doc.id, doc.path, doc.name, localNormLang) : []),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({
          override: buildCompletionSourcesForDoc(
            doc.path || '',
            doc.name,
            localNormLang,
            doc.language,
            localVeryLarge
          ),
          defaultKeymap: true,
        }),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        htmlLinkedFilesTooltip,
        hoverDocsExtension,
        parameterHintsExtension,
        codeIntelligenceKeymap,
        languageCompartmentRef.current.of(langExtension),
        extensionCompartmentRef.current.of(
          extensionManager
            .getActiveCodeMirrorExtensions()
            .filter((e) => e !== rainbowBracketsPlugin && e !== rainbowBracketsTheme)
        ),
        rainbowCompartmentRef.current.of(
          getRainbowExtension(rainbowBrackets, rainbowIndentGuides, tabSize)
        ),
        keymap.of([
          {
            key: 'Tab',
            run: (v) => {
              if (acceptCompletion(v)) return true;
              const m = docMetaRef.current;
              const baseSyntax = detectEmmetSyntax(m?.language || '', m?.name || '');
              if (baseSyntax === 'none') return false;
              const head = v.state.selection.main.head;
              const sliceStart = Math.max(0, head - 16_000);
              const syntax =
                baseSyntax === 'html'
                  ? resolveEmmetSyntaxAtPosition(
                      m?.language || '',
                      m?.name || '',
                      v.state.doc.sliceString(sliceStart, head),
                      head - sliceStart
                    )
                  : baseSyntax;
              return expandEmmetCommand(v, syntax, false);
            },
          },
          {
            key: 'Ctrl-e',
            run: (v) => {
              const m = docMetaRef.current;
              const baseSyntax = detectEmmetSyntax(m?.language || '', m?.name || '');
              if (baseSyntax === 'none') return false;
              const head = v.state.selection.main.head;
              const sliceStart = Math.max(0, head - 16_000);
              const syntax =
                baseSyntax === 'html'
                  ? resolveEmmetSyntaxAtPosition(
                      m?.language || '',
                      m?.name || '',
                      v.state.doc.sliceString(sliceStart, head),
                      head - sliceStart
                    )
                  : baseSyntax;
              return expandEmmetCommand(v, syntax, true);
            },
          },
          {
            key: 'Ctrl-Alt-b',
            run: (v) => {
              const m = docMetaRef.current;
              formatDocument(v, m?.path || undefined, m?.language);
              return true;
            },
          },
          {
            key: 'Alt-Shift-f',
            run: (v) => {
              const m = docMetaRef.current;
              formatDocument(v, m?.path || undefined, m?.language);
              return true;
            },
          },
          {
            key: 'Alt-Shift-o',
            run: (v) => {
              const m = docMetaRef.current;
              runOrganizeImports(v, m?.path || undefined, m?.language);
              return true;
            },
          },
          {
            key: 'Ctrl-Alt-f',
            run: (v) => {
              const m = docMetaRef.current;
              runFixAllProblems(v, m?.path || undefined, m?.language);
              return true;
            },
          },
          {
            key: 'Ctrl-Shift-h',
            run: (v) => {
              import('../../utils/beautify').then((m) => m.beautifyActiveEditor(v));
              return true;
            },
          },
          ...sublimeKeybindings,
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          ...completionKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          const currentDocId = docIdRef.current;
          if (!currentDocId) return;

          if (update.selectionSet || update.docChanged) {
            if (!cursorRafRef.current) {
              cursorRafRef.current = requestAnimationFrame(() => {
                cursorRafRef.current = 0;
                const v = viewRef.current;
                const id = docIdRef.current;
                if (!v || !id) return;
                const head = v.state.selection.main.head;
                const line = v.state.doc.lineAt(head);
                const lineNum = line.number;
                const colNum = head - line.from + 1;
                const prev = lastCursorRef.current;
                if (prev.docId !== id || prev.line !== lineNum || prev.col !== colNum) {
                  lastCursorRef.current = { docId: id, line: lineNum, col: colNum };
                  updateCursor(id, lineNum, colNum);
                  if (navHistoryTimerRef.current) clearTimeout(navHistoryTimerRef.current);
                  navHistoryTimerRef.current = setTimeout(() => {
                    navigationHistory.pushLocation({
                      docId: id,
                      path: docMetaRef.current?.path || undefined,
                      line: lineNum,
                      col: colNum,
                    });
                  }, 150);
                }
              });
            }
          }

          if (update.docChanged) {
            markDocumentDirty(currentDocId);
            if (pendingSyncTimerRef.current) {
              clearTimeout(pendingSyncTimerRef.current);
            }
            pendingSyncTimerRef.current = setTimeout(() => {
              pendingSyncTimerRef.current = null;
              const v = viewRef.current;
              const id = docIdRef.current;
              if (!v || !id) return;
              const newContent = v.state.doc.toString();
              lastSyncedContentRef.current = newContent;
              updateDocumentContent(id, newContent);
              // Notify Minimap directly via DOM event — ZERO React re-render of Editor!
              v.dom.dispatchEvent(new CustomEvent('xivig:doc-change'));
            }, 120);
          }
        }),
      ],
    });
  };

  // Switch documents by reusing the live EditorView + LRU EditorState cache (instant ~1ms tab switches!)
  useEffect(() => {
    if (isSpecialView || !activeDocumentId || !containerRef.current) {
      if (viewRef.current) {
        saveCurrentViewToCache();
        viewRef.current.destroy();
        viewRef.current = null;
        mountedDocIdRef.current = null;
        setActiveEditorView(null, pane);
      }
      return;
    }

    const activeDoc = useEditorStore.getState().documents.find((d) => d.id === activeDocumentId);
    if (!activeDoc) return;

    // Save previous doc state before switching
    if (viewRef.current && mountedDocIdRef.current && mountedDocIdRef.current !== activeDocumentId) {
      saveCurrentViewToCache();
    }

    const cacheKey = `${pane}:${activeDocumentId}`;
    const cached = editorStateCache.get(cacheKey);
    let nextState: EditorState;
    let restoreScroll: { top: number; left: number } | null = null;
    let needsInitialScrollIntoView = false;

    if (cached && cached.lastSyncedContent === activeDoc.content) {
      cached.lastAccess = Date.now();
      nextState = cached.state;
      restoreScroll = { top: cached.scrollTop, left: cached.scrollLeft };
      lastSyncedContentRef.current = activeDoc.content;
    } else {
      nextState = createStateForDoc(activeDoc);
      lastSyncedContentRef.current = activeDoc.content;
      needsInitialScrollIntoView = Boolean(
        activeDoc.cursor && (activeDoc.cursor.line > 1 || activeDoc.cursor.col > 1)
      );
    }

    lastCursorRef.current = {
      docId: activeDoc.id,
      line: activeDoc.cursor?.line || 1,
      col: activeDoc.cursor?.col || 1,
    };

    let view = viewRef.current;
    if (view && view.dom.parentElement === containerRef.current) {
      // FAST PATH: Reuse existing EditorView DOM and swap EditorState in ~1ms!
      view.setState(nextState);
    } else {
      if (view) view.destroy();
      view = new EditorView({
        state: nextState,
        parent: containerRef.current,
      });
      viewRef.current = view;
    }

    mountedDocIdRef.current = activeDocumentId;

    // Sync any compartments that changed while this tab was inactive in the cache
    if (cached && cached.lastSyncedContent === activeDoc.content) {
      const effects: any[] = [];
      if (cached.theme !== theme) effects.push(themeCompartmentRef.current.reconfigure(getEditorTheme(theme)));
      if (cached.lineNumbers !== lineNumbersEnabled) {
        effects.push(
          lineNumbersCompartmentRef.current.reconfigure(
            lineNumbersEnabled ? [lineNumbers(), highlightActiveLineGutter()] : []
          )
        );
      }
      if (cached.wordWrap !== wordWrapEnabled) {
        effects.push(wordWrapCompartmentRef.current.reconfigure(wordWrapEnabled ? EditorView.lineWrapping : []));
      }
      if (cached.tabSize !== tabSize) {
        effects.push(tabSizeCompartmentRef.current.reconfigure(EditorState.tabSize.of(tabSize)));
      }
      if (cached.renderWhitespace !== renderWhitespace) {
        effects.push(whitespaceCompartmentRef.current.reconfigure(getWhitespaceExtension(renderWhitespace)));
      }
      if (
        cached.rainbowBrackets !== rainbowBrackets ||
        cached.rainbowIndentGuides !== rainbowIndentGuides ||
        cached.tabSize !== tabSize
      ) {
        effects.push(
          rainbowCompartmentRef.current.reconfigure(
            getRainbowExtension(rainbowBrackets, rainbowIndentGuides, tabSize)
          )
        );
      }
      if (cached.isReadOnly !== Boolean(activeDoc.isReadOnly)) {
        effects.push(readOnlyCompartmentRef.current.reconfigure(EditorState.readOnly.of(Boolean(activeDoc.isReadOnly))));
      }
      if (
        cached.language !== activeDoc.language ||
        cached.name !== activeDoc.name ||
        cached.docHasPhp !== docHasPhp
      ) {
        effects.push(
          languageCompartmentRef.current.reconfigure(
            getLanguageExtension(activeDoc.language, activeDoc.name, activeDoc.content)
          )
        );
      }
      if (effects.length > 0) {
        view.dispatch({ effects });
      }
    }

    if (restoreScroll) {
      view.scrollDOM.scrollTop = restoreScroll.top;
      view.scrollDOM.scrollLeft = restoreScroll.left;
    } else if (needsInitialScrollIntoView) {
      try {
        view.dispatch({ scrollIntoView: true });
      } catch {}
    }

    setActiveEditorView(view, pane);
    prevAppliedRef.current = {
      theme,
      isReadOnly: Boolean(activeDoc.isReadOnly),
      renderWhitespace,
      lineNumbersEnabled,
      wordWrapEnabled,
      tabSize,
      language: activeDoc.language || '',
      name: activeDoc.name || '',
      docHasPhp,
      rainbowBrackets,
      rainbowIndentGuides,
      rainbowTabSize: tabSize,
    };
    setDocVersion((n) => n + 1);
  }, [activeDocumentId, isSpecialView, pane]);

  // Flush pending content on blur / unload and clean up on Editor unmount
  useEffect(() => {
    const flushPendingContent = () => {
      if (pendingSyncTimerRef.current) {
        clearTimeout(pendingSyncTimerRef.current);
        pendingSyncTimerRef.current = null;
        if (viewRef.current && docIdRef.current) {
          const text = viewRef.current.state.doc.toString();
          lastSyncedContentRef.current = text;
          updateDocumentContent(docIdRef.current, text);
        }
      }
    };

    window.addEventListener('blur', flushPendingContent);
    window.addEventListener('beforeunload', flushPendingContent);

    return () => {
      window.removeEventListener('blur', flushPendingContent);
      window.removeEventListener('beforeunload', flushPendingContent);
      if (cursorRafRef.current) {
        cancelAnimationFrame(cursorRafRef.current);
        cursorRafRef.current = 0;
      }
      if (navHistoryTimerRef.current) {
        clearTimeout(navHistoryTimerRef.current);
        navHistoryTimerRef.current = null;
      }
      saveCurrentViewToCache();
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
        mountedDocIdRef.current = null;
        setActiveEditorView(null, pane);
      }
    };
  }, [pane]);

  // Sync external document content updates directly via Zustand subscribe (zero React re-renders during typing!)
  useEffect(() => {
    return useEditorStore.subscribe((state) => {
      const view = viewRef.current;
      const id = docIdRef.current;
      if (!view || !id || pendingSyncTimerRef.current) return;
      const doc = state.documents.find((d) => d.id === id);
      if (!doc) return;
      if (lastSyncedContentRef.current === doc.content) return;
      const currentText = view.state.doc.toString();
      if (currentText !== doc.content) {
        lastSyncedContentRef.current = doc.content;
        view.dispatch({
          changes: { from: 0, to: currentText.length, insert: doc.content },
        });
        view.dom.dispatchEvent(new CustomEvent('xivig:doc-change'));
      }
    });
  }, []);

    const prevAppliedRef = useRef({
      theme,
      isReadOnly: Boolean(activeDocMeta?.isReadOnly),
      renderWhitespace,
      lineNumbersEnabled,
      wordWrapEnabled,
      tabSize,
      language: activeDocMeta?.language || '',
      name: activeDocMeta?.name || '',
      docHasPhp,
      rainbowBrackets,
      rainbowIndentGuides,
      rainbowTabSize: tabSize,
    });

    // Dynamically reconfigure theme when user switches themes in Settings
    useEffect(() => {
      if (prevAppliedRef.current.theme === theme) return;
      prevAppliedRef.current.theme = theme;
      if (viewRef.current) {
        viewRef.current.dispatch({
          effects: themeCompartmentRef.current.reconfigure(getEditorTheme(theme)),
        });
      }
    }, [theme]);

    // Dynamically reconfigure read-only mode
    useEffect(() => {
      const nextRo = Boolean(activeDocMeta?.isReadOnly);
      if (prevAppliedRef.current.isReadOnly === nextRo) return;
      prevAppliedRef.current.isReadOnly = nextRo;
      if (viewRef.current && activeDocMeta) {
        viewRef.current.dispatch({
          effects: readOnlyCompartmentRef.current.reconfigure(EditorState.readOnly.of(nextRo)),
        });
      }
    }, [activeDocMeta?.isReadOnly]);

    // Dynamically reconfigure whitespace highlighting
    useEffect(() => {
      if (prevAppliedRef.current.renderWhitespace === renderWhitespace) return;
      prevAppliedRef.current.renderWhitespace = renderWhitespace;
      if (viewRef.current) {
        viewRef.current.dispatch({
          effects: whitespaceCompartmentRef.current.reconfigure(getWhitespaceExtension(renderWhitespace)),
        });
      }
    }, [renderWhitespace]);

    // Dynamically reconfigure line numbers
    useEffect(() => {
      if (prevAppliedRef.current.lineNumbersEnabled === lineNumbersEnabled) return;
      prevAppliedRef.current.lineNumbersEnabled = lineNumbersEnabled;
      if (viewRef.current) {
        viewRef.current.dispatch({
          effects: lineNumbersCompartmentRef.current.reconfigure(
            lineNumbersEnabled ? [lineNumbers(), highlightActiveLineGutter()] : []
          ),
        });
      }
    }, [lineNumbersEnabled]);

    // Dynamically reconfigure word wrap
    useEffect(() => {
      if (prevAppliedRef.current.wordWrapEnabled === wordWrapEnabled) return;
      prevAppliedRef.current.wordWrapEnabled = wordWrapEnabled;
      if (viewRef.current) {
        viewRef.current.dispatch({
          effects: wordWrapCompartmentRef.current.reconfigure(
            wordWrapEnabled ? EditorView.lineWrapping : []
          ),
        });
      }
    }, [wordWrapEnabled]);

    // Dynamically reconfigure tab size
    useEffect(() => {
      if (prevAppliedRef.current.tabSize === tabSize) return;
      prevAppliedRef.current.tabSize = tabSize;
      if (viewRef.current) {
        viewRef.current.dispatch({
          effects: tabSizeCompartmentRef.current.reconfigure(EditorState.tabSize.of(tabSize)),
        });
      }
    }, [tabSize]);

    // Dynamically reconfigure language parser and syntax highlighting when document language, file name, or embedded PHP presence changes
    useEffect(() => {
      const nextLang = activeDocMeta?.language || '';
      const nextName = activeDocMeta?.name || '';
      if (
        prevAppliedRef.current.language === nextLang &&
        prevAppliedRef.current.name === nextName &&
        prevAppliedRef.current.docHasPhp === docHasPhp
      ) {
        return;
      }
      prevAppliedRef.current.language = nextLang;
      prevAppliedRef.current.name = nextName;
      prevAppliedRef.current.docHasPhp = docHasPhp;
      if (viewRef.current && activeDocMeta) {
        const fullDoc = useEditorStore.getState().documents.find((d) => d.id === activeDocMeta.id);
        viewRef.current.dispatch({
          effects: languageCompartmentRef.current.reconfigure(
            getLanguageExtension(activeDocMeta.language, activeDocMeta.name, fullDoc?.content)
          ),
        });
      }
    }, [activeDocMeta?.language, activeDocMeta?.name, docHasPhp]);

    // Dynamically reconfigure runtime extensions (e.g. rainbow brackets toggled)
    useEffect(() => {
      const unsubscribe = extensionManager.subscribe(() => {
        if (viewRef.current) {
          viewRef.current.dispatch({
            effects: extensionCompartmentRef.current.reconfigure(
              extensionManager
                .getActiveCodeMirrorExtensions()
                .filter((e) => e !== rainbowBracketsPlugin && e !== rainbowBracketsTheme)
            ),
          });
        }
      });
      return unsubscribe;
    }, []);

    // Sync tab size setting with rainbow extension
    useEffect(() => {
      extensionManager.setSetting('rainbow.tabSize', tabSize);
    }, [tabSize]);

    // Reconfigure rainbow brackets and indent guides compartment
    useEffect(() => {
      if (
        prevAppliedRef.current.rainbowBrackets === rainbowBrackets &&
        prevAppliedRef.current.rainbowIndentGuides === rainbowIndentGuides &&
        prevAppliedRef.current.rainbowTabSize === tabSize
      ) {
        return;
      }
      prevAppliedRef.current.rainbowBrackets = rainbowBrackets;
      prevAppliedRef.current.rainbowIndentGuides = rainbowIndentGuides;
      prevAppliedRef.current.rainbowTabSize = tabSize;
      if (viewRef.current) {
        viewRef.current.dispatch({
          effects: rainbowCompartmentRef.current.reconfigure(
            getRainbowExtension(rainbowBrackets, rainbowIndentGuides, tabSize)
          ),
        });
      }
    }, [rainbowBrackets, rainbowIndentGuides, tabSize]);

  // Emit onEditorCreated activation event once on editor mount
  useEffect(() => {
    const timer = setTimeout(() => {
      extensionManager.triggerActivationEvent('onEditorCreated');
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const activeDoc = activeDocMeta;

  if (activeDoc && isImage) {
    if (!isSvg || currentSvgMode === 'preview') {
      const fullImageDoc = useEditorStore.getState().documents.find((d) => d.id === activeDoc.id);
      if (!fullImageDoc) return null;
      return (
        <Suspense fallback={null}>
          <ImageViewer
            document={fullImageDoc}
            onSwitchToCode={
              isSvg
                ? () => setSvgViewModes((prev) => ({ ...prev, [activeDoc.id]: 'code' }))
                : undefined
            }
          />
        </Suspense>
      );
    }
  }

  if (activeDoc?.id === 'settings') {
    return (
      <Suspense fallback={null}>
        <SettingsView />
      </Suspense>
    );
  }

  if (activeDoc?.id === 'welcome-tab') {
    return <WelcomeView />;
  }

  const handleOpenProjectFile = async (filePath: string, fileName: string) => {
    if (window.xivig?.readFile) {
      const res = await window.xivig.readFile(filePath);
      if (res.success && res.content !== undefined) {
        const currentDocs = useEditorStore.getState().documents;
        if (currentDocs.length === 1 && currentDocs[0].id === 'welcome-tab') {
          useEditorStore.getState().closeDocument('welcome-tab');
        }
        useEditorStore.getState().openDocument({
          path: filePath,
          name: fileName,
          content: res.content,
          language: fileName,
        });
      }
    }
  };

  const handleOpenFolder = async () => {
    if (window.xivig?.openFolderDialog) {
      const res = await window.xivig.openFolderDialog();
      if (!res.canceled && res.folderPath && res.files) {
        useFileStore.getState().setCurrentFolder(res.folderPath, res.files, { resetMultiRoot: true });
      }
    }
  };

  const handleOpenWelcome = () => {
    useEditorStore.getState().openDocument({
      id: 'welcome-tab',
      name: 'Welcome',
      path: '',
      content: '',
      language: 'markdown',
    });
  };

  if (!activeDoc) {
    if (currentFolderPath) {
      const projectFiles = fileTree.filter((f) => !f.isDirectory).slice(0, 10);
      return (
        <div style={emptyContainerStyle}>
          <div style={{ ...emptyContentStyle, maxWidth: '520px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 14px',
                borderRadius: '20px',
                backgroundColor: 'var(--xivig-sidebar)',
                border: '1px solid var(--xivig-border)',
                marginBottom: '16px',
              }}
            >
              <FolderOpen size={16} color="var(--xivig-accent)" />
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--xivig-text)' }}>
                {currentFolderName}
              </span>
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--xivig-text)', marginBottom: '8px' }}>
              Workspace Active
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--xivig-text-muted)', marginBottom: '20px', lineHeight: 1.5 }}>
              Choose a file from your project below or select one from the explorer sidebar to begin editing.
            </p>

            {projectFiles.length > 0 && (
              <div style={{ marginBottom: '24px' }}>
                <div
                  style={{
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--xivig-text-muted)',
                    marginBottom: '10px',
                  }}
                >
                  Project Files
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                  {projectFiles.map((file) => (
                    <button
                      key={file.path}
                      onClick={() => handleOpenProjectFile(file.path, file.name)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--xivig-sidebar)',
                        border: '1px solid var(--xivig-border)',
                        color: 'var(--xivig-text)',
                        fontSize: '12px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--xivig-accent)';
                        e.currentTarget.style.backgroundColor = 'var(--xivig-activity-bar)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'var(--xivig-border)';
                        e.currentTarget.style.backgroundColor = 'var(--xivig-sidebar)';
                      }}
                    >
                      <FileIcon filename={file.name} size={14} />
                      <span>{file.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => useUIStore.getState().openQuickOpen()}
                style={actionButtonStyle}
              >
                Quick Open (Ctrl+P)
              </button>
              <button
                onClick={() => useEditorStore.getState().createNewDocument()}
                style={{
                  ...actionButtonStyle,
                  backgroundColor: 'transparent',
                  border: '1px solid var(--xivig-border)',
                  color: 'var(--xivig-text)',
                }}
              >
                New File (Ctrl+N)
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={emptyContainerStyle}>
        <div style={emptyContentStyle}>
          <img
            src={logoUrl}
            alt="XivCode Logo"
            style={{ width: '56px', height: '56px', marginBottom: '16px', objectFit: 'contain' }}
          />
          <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--xivig-text)', marginBottom: '8px' }}>
            No Open Documents
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--xivig-text-muted)', marginBottom: '20px' }}>
            Open a file, folder, or create a new file to start editing.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => useEditorStore.getState().createNewDocument()}
              style={actionButtonStyle}
            >
              New File (Ctrl+N)
            </button>
            <button
              onClick={handleOpenFolder}
              style={{
                ...actionButtonStyle,
                backgroundColor: 'transparent',
                border: '1px solid var(--xivig-border)',
                color: 'var(--xivig-text)',
              }}
            >
              Open Folder
            </button>
            <button
              onClick={handleOpenWelcome}
              style={{
                ...actionButtonStyle,
                backgroundColor: 'transparent',
                border: '1px solid var(--xivig-border)',
                color: 'var(--xivig-text-muted)',
              }}
            >
              Welcome Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onMouseDown={() => {
        setActivePane(pane);
        if (viewRef.current) setActiveEditorView(viewRef.current, pane);
      }}
      onContextMenu={(e) => {
        if (activeDoc) {
          e.preventDefault();
          const view = viewRef.current;
          if (view) {
            const pos = view.posAtCoords({ x: e.clientX, y: e.clientY });
            if (pos !== null) {
              const { from, to } = view.state.selection.main;
              const isInsideSelection = from !== to && pos >= from && pos <= to;
              if (!isInsideSelection) {
                view.dispatch({ selection: { anchor: pos } });
              }
            }
          }
          setContextMenu({ x: e.clientX, y: e.clientY });
        }
      }}
      style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      {/* External Modification Conflict Banner */}
      {isConflict && (
        <div style={conflictBannerStyle}>
          <AlertTriangle size={14} color="#e6ad45" style={{ marginRight: '8px', flexShrink: 0 }} />
          <span style={{ fontSize: '11px', color: '#e5e7eb', flex: 1 }}>
            This document was modified externally on disk. What would you like to do?
          </span>
          <button
            onClick={() => reloadDocumentFromDisk(activeDoc.id)}
            style={conflictActionBtnStyle}
            title="Discard unsaved local changes and reload from disk"
          >
            Reload from Disk
          </button>
          <button
            onClick={() => dismissConflict(activeDoc.id)}
            style={{ ...conflictActionBtnStyle, backgroundColor: 'transparent', color: '#9ca3af', border: '1px solid #444' }}
            title="Keep in-memory edits and dismiss conflict warning"
          >
            Keep Local Edits
          </button>
        </div>
      )}

      {/* Large File Performance Mode Indicator */}
      {isLargeFile && (
        <div style={largeFileBannerStyle}>
          <Zap size={12} color="#4ec9b0" style={{ marginRight: '6px' }} />
          <span>Large File Velocity Mode: Heavy extensions are paused to preserve ultra-fast 120 FPS typing.</span>
        </div>
      )}

      {/* SVG Code Mode Switcher Banner */}
      {isSvg && currentSvgMode === 'code' && (
        <div style={svgCodeBannerStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: '#f1f5f9' }}>SVG Source Code</span>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>Editing XML markup directly</span>
          </div>
          <button
            onClick={() => setSvgViewModes((prev) => ({ ...prev, [activeDoc.id]: 'preview' }))}
            style={svgPreviewSwitchBtnStyle}
            title="Switch back to visual SVG preview"
          >
            <Eye size={12} style={{ marginRight: '5px' }} />
            Switch to Visual Preview
          </button>
        </div>
      )}

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        <StickyScroll view={viewRef.current} docVersion={docVersion} />
        <div
          ref={containerRef}
          style={{
            flex: 1,
            height: '100%',
            overflow: 'hidden',
            position: 'relative',
          }}
        />
        <Minimap view={viewRef.current} docVersion={docVersion} />
      </div>

      {contextMenu && activeDoc && (
        <FileContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          source="editor"
          target={{
            name: activeDoc.name,
            path: activeDoc.path || activeDoc.name,
            isDirectory: false,
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
};

const emptyContainerStyle: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'var(--xivig-editor)',
};

const emptyContentStyle: React.CSSProperties = {
  textAlign: 'center',
  maxWidth: '400px',
  padding: '32px',
};

const actionButtonStyle: React.CSSProperties = {
  backgroundColor: 'var(--xivig-accent)',
  color: '#ffffff',
  padding: '8px 16px',
  borderRadius: '4px',
  fontWeight: 500,
  fontSize: '13px',
};

const conflictBannerStyle: React.CSSProperties = {
  backgroundColor: '#2d2416',
  borderBottom: '1px solid #735118',
  padding: '6px 12px',
  display: 'flex',
  alignItems: 'center',
  userSelect: 'none',
  zIndex: 10,
};

const conflictActionBtnStyle: React.CSSProperties = {
  backgroundColor: '#e6ad45',
  color: '#111',
  fontWeight: 600,
  fontSize: '11px',
  padding: '3px 8px',
  borderRadius: '3px',
  marginLeft: '8px',
  cursor: 'pointer',
};

const largeFileBannerStyle: React.CSSProperties = {
  backgroundColor: '#1b2a2e',
  borderBottom: '1px solid #234b52',
  padding: '4px 12px',
  display: 'flex',
  alignItems: 'center',
  fontSize: '11px',
  color: '#a7f3d0',
  userSelect: 'none',
  zIndex: 9,
};

const svgCodeBannerStyle: React.CSSProperties = {
  backgroundColor: '#1a1f2c',
  borderBottom: '1px solid #2d3748',
  padding: '6px 14px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  userSelect: 'none',
  zIndex: 10,
};

const svgPreviewSwitchBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  backgroundColor: 'var(--xivig-accent, #3b82f6)',
  color: '#ffffff',
  border: 'none',
  borderRadius: '4px',
  padding: '4px 10px',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
};
