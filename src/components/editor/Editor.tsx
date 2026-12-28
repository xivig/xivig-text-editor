import React, { useEffect, useRef, useState } from 'react';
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
import { beautifyActiveEditor } from '../../utils/beautify';
import { formatDocument, formatSelection, runOrganizeImports, runFixAllProblems } from '../../formatting/formatService';
import { createGitDiffGutterExtension } from './gitDiffGutter';
import { createDebugGutterExtension } from './debugGutter';
import { extensionManager } from '../../extensions/runtime/extensionManager';
import { Minimap } from './Minimap';
import { StickyScroll } from './StickyScroll';
import { SettingsView } from '../settings/SettingsView';
import { WelcomeView } from '../welcome/WelcomeView';
import { FileContextMenu } from '../common/FileContextMenu';
import { navigationHistory } from '../../utils/navigationHistory';
import { FileIcon } from '../common/FileIcon';
import { useFileStore } from '../../stores/fileStore';
import { useUIStore } from '../../stores/uiStore';
import { AlertTriangle, Zap, FolderOpen, Search, Sparkles, Eye } from 'lucide-react';
import logoUrl from '../../assets/logo.png';
import { rainbowBracketsPlugin, rainbowBracketsTheme } from '../../extensions/builtin/rainbow-brackets/rainbowBrackets';
import { createIndentGuidesPlugin } from '../../extensions/builtin/rainbow-brackets/indentGuides';
import { ImageViewer } from './ImageViewer';
import { isImageFile, isSvgFile } from '../../utils/imageUtils';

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

  const activeDoc = useEditorStore((state) =>
    pane === 'secondary' ? state.getSecondaryDocument() : state.getActiveDocument()
  );
  const activeDocumentId = activeDoc?.id || null;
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

  const isConflict = conflictDocId === activeDoc?.id;
  const contentLength = activeDoc?.content?.length || 0;
  const isLargeFile = contentLength > 1_500_000;
  const isVeryLargeForWordScan = contentLength > 250_000;

  const docLanguage = activeDoc ? normalizeLanguageId(activeDoc.path || activeDoc.name, activeDoc.language) : '';
  const isHtmlLike = Boolean(
    activeDoc && (docLanguage === 'html' || /\.(html?|phtml)$/i.test(activeDoc.name || activeDoc.path || ''))
  );
  const docHasPhp = React.useMemo(
    () => (isHtmlLike ? containsPhpCode(activeDoc?.content) : false),
    [isHtmlLike, activeDoc?.content]
  );

  const [docVersion, setDocVersion] = useState(0);
  const lastSyncedContentRef = useRef<string | null>(null);
  const pendingSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navHistoryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorRafRef = useRef<number>(0);
  const lastCursorRef = useRef<{ docId: string; line: number; col: number }>({ docId: '', line: 0, col: 0 });

  useEffect(() => {
    useLspStore.getState().updateActiveServerForDoc(activeDoc?.path || undefined, docLanguage);
  }, [activeDoc?.path, docLanguage]);

  // Maintain active document ID in ref for updateListener
  const docIdRef = useRef(activeDocumentId);
  docIdRef.current = activeDocumentId;

  // Initialize or recreate Editor when active document changes
  useEffect(() => {
    if (!containerRef.current || !activeDoc) {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
      return;
    }

    // Destroy existing view
    if (viewRef.current) {
      viewRef.current.destroy();
    }

    const langExtension = getLanguageExtension(activeDoc.language, activeDoc.name, activeDoc.content);

    let initialSelection: { anchor: number } | undefined = undefined;
    if (activeDoc.cursor && (activeDoc.cursor.line > 1 || activeDoc.cursor.col > 1)) {
      try {
        // Zero-allocation line scan instead of splitting the entire document into an array
        const text = activeDoc.content;
        const targetLine = activeDoc.cursor.line;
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
        const colOffset = Math.max(0, Math.min(activeDoc.cursor.col - 1, lineLen));
        const pos = lineStart + colOffset;
        if (pos <= text.length) {
          initialSelection = { anchor: pos };
        }
      } catch (e) {}
    }

    lastSyncedContentRef.current = activeDoc.content;
    lastCursorRef.current = {
      docId: activeDoc.id,
      line: activeDoc.cursor?.line || 1,
      col: activeDoc.cursor?.col || 1,
    };

    const whitespaceExt =
      renderWhitespace === 'all' || renderWhitespace === 'boundary'
        ? highlightWhitespace()
        : renderWhitespace === 'trailing'
        ? highlightTrailingWhitespace()
        : [];

    const startState = EditorState.create({
      doc: activeDoc.content,
      selection: initialSelection,
      extensions: [
        readOnlyCompartmentRef.current.of(EditorState.readOnly.of(Boolean(activeDoc.isReadOnly))),
        whitespaceCompartmentRef.current.of(whitespaceExt),
        themeCompartmentRef.current.of(getEditorTheme(theme)),
        lineNumbersCompartmentRef.current.of(
          lineNumbersEnabled ? [lineNumbers(), highlightActiveLineGutter()] : []
        ),
        wordWrapCompartmentRef.current.of(
          wordWrapEnabled ? EditorView.lineWrapping : []
        ),
        tabSizeCompartmentRef.current.of(
          EditorState.tabSize.of(tabSize)
        ),
        highlightSpecialChars(),
        history(),
        codeFolding(),
        foldGutter(),
        bookmarkField,
        bookmarkGutter,
        ...(!isLargeFile ? [
          autoRenameTagExtension,
          cssColorHighlighterExtension,
          createLspSyncExtension(activeDoc.path || '', docLanguage),
          createLspHoverExtension(activeDoc.path || '', docLanguage),
          createLspSignatureHelpExtension(activeDoc.path || '', docLanguage),
          createLspDiagnosticsLinter(activeDoc.path || ''),
          createLspInlayHintsExtension(activeDoc.path || '', docLanguage),
          createLspCodeLensExtension(activeDoc.path || '', docLanguage),
          createLspSemanticTokensExtension(activeDoc.path || '', docLanguage),
          createDebugGutterExtension(activeDoc.path || undefined),
          createGitDiffGutterExtension(),
        ] : []),
        ...(!isLargeFile ? createDiagnosticsLinter(activeDoc.id, activeDoc.path, activeDoc.name, docLanguage) : []),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({
          override: [
            createLspCompletionSource(activeDoc.path || '', docLanguage),
            createPathCompletionSource(),
            createNpmIntellisenseCompletionSource(),
            createJsSnippetsCompletionSource(),
            createEs7ReactReduxCompletionSource(),
            createSimpleReactCompletionSource(),
            createBladeDirectivesCompletionSource(),
            createLaravelExtraCompletionSource(),
            createMySqlCompletionSource(),
            createRestClientCompletionSource(),
            createOpenApiCompletionSource(),
            createDockerfileCompletionSource(),
            createK8sCompletionSource(),
            createTerraformCompletionSource(),
            createYamlCompletionSource(),
            createPythonCompletionSource(),
            createJavaCompletionSource(),
            createSpringBootCompletionSource(),
            createMavenCompletionSource(),
            createCppCompletionSource(),
            createCMakeCompletionSource(),
            createRustCompletionSource(() => {
              const lang = (activeDoc.language || '').toLowerCase();
              const name = (activeDoc.name || '').toLowerCase();
              return lang === 'rust' || lang === 'rs' || name.endsWith('.rs') || lang.endsWith('.rs');
            }),
            createTomlCompletionSource(() => {
              const lang = (activeDoc.language || '').toLowerCase();
              const name = (activeDoc.name || '').toLowerCase();
              return lang === 'toml' || name.endsWith('.toml') || lang.endsWith('.toml');
            }),
            createKotlinCompletionSource(),
            createGradleCompletionSource(),
            createSwiftCompletionSource(),
            createMarkdownCompletionSource(),
            createPlantUmlCompletionSource(),
            createTailwindCompletionSource(),
            createBootstrapCompletionSource(),
            createHtmlCssCompletionSource(),
            createEmmetCompletionSource((ctx) => {
              const baseSyntax = detectEmmetSyntax(activeDoc.language, activeDoc.name);
              if (baseSyntax !== 'html') return baseSyntax;
              return resolveEmmetSyntaxAtPosition(
                activeDoc.language,
                activeDoc.name,
                ctx.state.doc.toString(),
                ctx.pos
              );
            }),
            createLanguageCompletionSource(() => activeDoc.name || activeDoc.language),
            getCustomSnippetSource(activeDoc.language || activeDoc.name),
            ...(isVeryLargeForWordScan ? [] : [completeAnyWord]),
          ],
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
          rainbowBrackets
            ? [rainbowBracketsPlugin, rainbowBracketsTheme, ...(rainbowIndentGuides ? [createIndentGuidesPlugin(tabSize)] : [])]
            : []
        ),
        keymap.of([
          {
            key: 'Tab',
            run: (v) => {
              if (acceptCompletion(v)) return true;
              const baseSyntax = detectEmmetSyntax(activeDoc.language, activeDoc.name);
              if (baseSyntax === 'none') return false;
              const syntax =
                baseSyntax === 'html'
                  ? resolveEmmetSyntaxAtPosition(
                      activeDoc.language,
                      activeDoc.name,
                      v.state.doc.toString(),
                      v.state.selection.main.head
                    )
                  : baseSyntax;
              return expandEmmetCommand(v, syntax, false);
            },
          },
          {
            key: 'Ctrl-e',
            run: (v) => {
              const baseSyntax = detectEmmetSyntax(activeDoc.language, activeDoc.name);
              if (baseSyntax === 'none') return false;
              const syntax =
                baseSyntax === 'html'
                  ? resolveEmmetSyntaxAtPosition(
                      activeDoc.language,
                      activeDoc.name,
                      v.state.doc.toString(),
                      v.state.selection.main.head
                    )
                  : baseSyntax;
              return expandEmmetCommand(v, syntax, true);
            },
          },
          {
            key: 'Ctrl-Alt-b',
            run: (v) => {
              formatDocument(v, activeDoc.path || undefined, activeDoc.language);
              return true;
            },
          },
          {
            key: 'Alt-Shift-f',
            run: (v) => {
              formatDocument(v, activeDoc.path || undefined, activeDoc.language);
              return true;
            },
          },
          {
            key: 'Alt-Shift-o',
            run: (v) => {
              runOrganizeImports(v, activeDoc.path || undefined, activeDoc.language);
              return true;
            },
          },
          {
            key: 'Ctrl-Alt-f',
            run: (v) => {
              runFixAllProblems(v, activeDoc.path || undefined, activeDoc.language);
              return true;
            },
          },
          {
            key: 'Ctrl-Shift-h',
            run: beautifyActiveEditor,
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

          // Throttle cursor updates via rAF and skip identical positions (zero wasted React renders)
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
                      path: activeDoc.path || undefined,
                      line: lineNum,
                      col: colNum,
                    });
                  }, 150);
                }
              });
            }
          }

          // Mark dirty immediately (O(1), no-op after first edit), debounce full doc.toString() + store sync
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
              setDocVersion((n) => n + 1);
            }, 120);
          }
        }),
      ],
    });

    const view = new EditorView({
      state: startState,
      parent: containerRef.current,
    });

    viewRef.current = view;
    if (initialSelection) {
      try {
        view.dispatch({ scrollIntoView: true });
      } catch (e) {}
    }
    setActiveEditorView(view, pane);
    setDocVersion((n) => n + 1);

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

    // Defer extension activation so initial file render paints immediately
    const activateTimer = setTimeout(() => {
      extensionManager.triggerActivationEvent('onEditorCreated');
    }, 0);

    return () => {
      clearTimeout(activateTimer);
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
      flushPendingContent();
      view.destroy();
      viewRef.current = null;
      setActiveEditorView(null, pane);
    };
  }, [activeDocumentId]);

  // Keep editor view in sync if document content is updated externally (skip local typing echoes!)
  useEffect(() => {
    if (!viewRef.current || !activeDoc) return;
    if (pendingSyncTimerRef.current) return;
    if (lastSyncedContentRef.current === activeDoc.content) return;
    const currentText = viewRef.current.state.doc.toString();
    if (currentText !== activeDoc.content) {
      lastSyncedContentRef.current = activeDoc.content;
      viewRef.current.dispatch({
        changes: { from: 0, to: currentText.length, insert: activeDoc.content },
      });
      setDocVersion((n) => n + 1);
    }
  }, [activeDoc?.content]);

  // Dynamically reconfigure theme when user switches themes in Settings
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: themeCompartmentRef.current.reconfigure(getEditorTheme(theme)),
      });
    }
  }, [theme]);

  // Dynamically reconfigure read-only mode
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: readOnlyCompartmentRef.current.reconfigure(
          EditorState.readOnly.of(Boolean(activeDoc?.isReadOnly))
        ),
      });
    }
  }, [activeDoc?.isReadOnly]);

  // Dynamically reconfigure whitespace highlighting
  useEffect(() => {
    if (viewRef.current) {
      const whitespaceExt =
        renderWhitespace === 'all' || renderWhitespace === 'boundary'
          ? highlightWhitespace()
          : renderWhitespace === 'trailing'
          ? highlightTrailingWhitespace()
          : [];
      viewRef.current.dispatch({
        effects: whitespaceCompartmentRef.current.reconfigure(whitespaceExt),
      });
    }
  }, [renderWhitespace]);

  // Dynamically reconfigure line numbers
  useEffect(() => {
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
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: tabSizeCompartmentRef.current.reconfigure(
          EditorState.tabSize.of(tabSize)
        ),
      });
    }
  }, [tabSize]);

  // Dynamically reconfigure language parser and syntax highlighting when document language, file name, or embedded PHP presence changes
  useEffect(() => {
    if (viewRef.current && activeDoc) {
      viewRef.current.dispatch({
        effects: languageCompartmentRef.current.reconfigure(
          getLanguageExtension(activeDoc.language, activeDoc.name, activeDoc.content)
        ),
      });
    }
  }, [activeDoc?.language, activeDoc?.name, docHasPhp]);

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
    if (viewRef.current) {
      const exts = rainbowBrackets
        ? [rainbowBracketsPlugin, rainbowBracketsTheme, ...(rainbowIndentGuides ? [createIndentGuidesPlugin(tabSize)] : [])]
        : [];
      viewRef.current.dispatch({
        effects: rainbowCompartmentRef.current.reconfigure(exts),
      });
    }
  }, [rainbowBrackets, rainbowIndentGuides, tabSize]);

  // Emit onEditorCreated activation event on editor mount
  useEffect(() => {
    extensionManager.triggerActivationEvent('onEditorCreated');
  }, []);

  const isImage = Boolean(activeDoc && isImageFile(activeDoc.name || activeDoc.path));
  const isSvg = Boolean(activeDoc && isSvgFile(activeDoc.name || activeDoc.path));
  const currentSvgMode = activeDoc ? (svgViewModes[activeDoc.id] || 'preview') : 'preview';

  if (activeDoc && isImage) {
    if (!isSvg || currentSvgMode === 'preview') {
      return (
        <ImageViewer
          document={activeDoc}
          onSwitchToCode={
            isSvg
              ? () => setSvgViewModes((prev) => ({ ...prev, [activeDoc.id]: 'code' }))
              : undefined
          }
        />
      );
    }
  }

  if (activeDoc?.id === 'settings') {
    return <SettingsView />;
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
