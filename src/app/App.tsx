import React, { useEffect, Suspense, lazy } from 'react';
import { Titlebar } from '../components/titlebar/Titlebar';
import { Menubar } from '../components/menubar/Menubar';
import { ActivityBar } from '../components/activitybar/ActivityBar';
import { Sidebar } from '../components/sidebar/Sidebar';
import { TabBar } from '../components/tabs/TabBar';
import { Editor } from '../components/editor/Editor';
import { LinkedFileBanner } from '../components/editor/LinkedFileBanner';
import { BreadcrumbBar } from '../components/editor/BreadcrumbBar';
import { StatusBar } from '../components/statusbar/StatusBar';
import { UpdateNotificationBanner } from '../components/common/UpdateNotificationBanner';

// Lazy-load heavy panels, previews, and closed modals so startup paints immediately
const CommandPalette = lazy(() => import('../components/modals/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const QuickOpen = lazy(() => import('../components/modals/QuickOpen').then((m) => ({ default: m.QuickOpen })));
const BottomPanel = lazy(() => import('../components/terminal/BottomPanel').then((m) => ({ default: m.BottomPanel })));
const LivePreviewPane = lazy(() => import('../components/editor/LivePreviewPane').then((m) => ({ default: m.LivePreviewPane })));
const MarkdownPreviewPane = lazy(() => import('../components/editor/MarkdownPreviewPane').then((m) => ({ default: m.MarkdownPreviewPane })));
const LanguageSelectorModal = lazy(() => import('../components/modals/LanguageSelectorModal').then((m) => ({ default: m.LanguageSelectorModal })));
const ScratchFileModal = lazy(() => import('../components/modals/ScratchFileModal').then((m) => ({ default: m.ScratchFileModal })));
const KeymapModal = lazy(() => import('../components/modals/KeymapModal').then((m) => ({ default: m.KeymapModal })));
const WrapWithAbbreviationModal = lazy(() => import('../components/modals/WrapWithAbbreviationModal').then((m) => ({ default: m.WrapWithAbbreviationModal })));
const BuildSystemModal = lazy(() => import('../components/modals/BuildSystemModal').then((m) => ({ default: m.BuildSystemModal })));
const BracketsColorPickerModal = lazy(() => import('../components/modals/BracketsColorPickerModal').then((m) => ({ default: m.BracketsColorPickerModal })));
const LoremIpsumModal = lazy(() => import('../components/modals/LoremIpsumModal').then((m) => ({ default: m.LoremIpsumModal })));
const AboutModal = lazy(() => import('../components/modals/AboutModal').then((m) => ({ default: m.AboutModal })));
const DiffModal = lazy(() => import('../components/modals/DiffModal').then((m) => ({ default: m.DiffModal })));
const RenameSymbolModal = lazy(() => import('../components/modals/RenameSymbolModal').then((m) => ({ default: m.RenameSymbolModal })));
const PeekDefinitionModal = lazy(() => import('../components/modals/PeekDefinitionModal').then((m) => ({ default: m.PeekDefinitionModal })));
const IndexingStatusModal = lazy(() => import('../components/modals/IndexingStatusModal').then((m) => ({ default: m.IndexingStatusModal })));
const RemoveLicenseModal = lazy(() => import('../components/modals/RemoveLicenseModal').then((m) => ({ default: m.RemoveLicenseModal })));
const UpdateCheckModal = lazy(() => import('../components/modals/UpdateCheckModal').then((m) => ({ default: m.UpdateCheckModal })));
const ThemeEditorModal = lazy(() => import('../components/modals/ThemeEditorModal').then((m) => ({ default: m.ThemeEditorModal })));
const DevToolboxModal = lazy(() => import('../components/modals/DevToolboxModal').then((m) => ({ default: m.DevToolboxModal })));
const DiagnosticLogModal = lazy(() => import('../components/modals/DiagnosticLogModal').then((m) => ({ default: m.DiagnosticLogModal })));
const CssHelpersModal = lazy(() => import('../components/webToolkit/CssHelpersModal').then((m) => ({ default: m.CssHelpersModal })));
const MarkdownTableEditorModal = lazy(() => import('../components/modals/MarkdownTableEditorModal').then((m) => ({ default: m.MarkdownTableEditorModal })));
const LanguageServersModal = lazy(() => import('../components/modals/LanguageServersModal').then((m) => ({ default: m.LanguageServersModal })));
const FormattingSettingsModal = lazy(() => import('../components/modals/FormattingSettingsModal').then((m) => ({ default: m.FormattingSettingsModal })));
const ProjectSwitcherModal = lazy(() => import('../components/modals/ProjectSwitcherModal').then((m) => ({ default: m.ProjectSwitcherModal })));
const TasksModal = lazy(() => import('../components/modals/TasksModal').then((m) => ({ default: m.TasksModal })));
const DebugToolbar = lazy(() => import('../components/debug/DebugToolbar').then((m) => ({ default: m.DebugToolbar })));
import { SearchPanel } from '../components/search/SearchPanel';
import { useEditorStore } from '../stores/editorStore';
import { useFileStore } from '../stores/fileStore';
import { useUIStore } from '../stores/uiStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useBuildStore } from '../stores/buildStore';
import { useExtensionStore } from '../stores/extensionStore';
import { EditorDocument } from '../types/editor';
import { getActiveEditorView } from '../components/editor/editorViewRegistry';
import {
  transformToUppercase,
  transformToLowercase,
  centerCursor,
  duplicateLineOrSelection,
  setMark,
  selectToMark,
  deleteToMark,
  swapWithMark,
  yankMark,
  skipAndSelectNextOccurrence,
} from '../components/editor/sublimeKeymap';
import { switchSiblingFile } from '../utils/fileSwitcher';
import { deleteToLineEnd, deleteToLineStart } from '@codemirror/commands';
import { unfoldAll } from '@codemirror/language';
import { findNext, findPrevious } from '@codemirror/search';
import { prepareContentForSaveAsync } from '../utils/saveUtilsAsync';
import { navigationHistory } from '../utils/navigationHistory';
import { useDebugStore } from '../stores/debugStore';
import { useTaskStore } from '../stores/taskStore';
import { useFormatStore } from '../formatting/formatStore';
import {
  useLspStore,
  LspClient,
  formatDocumentWithLsp,
  requestLspCodeActions,
  executeLspCodeAction,
} from '../lsp';
import { handleDropTransfer, isSupportedDragPayload } from '../utils/dropHandler';

export const App: React.FC = () => {
  const createNewDocument = useEditorStore((state) => state.createNewDocument);
  const openDocument = useEditorStore((state) => state.openDocument);
  const closeDocument = useEditorStore((state) => state.closeDocument);
  const markDocumentSaved = useEditorStore((state) => state.markDocumentSaved);
  const setRestoredSession = useEditorStore((state) => state.setRestoredSession);
  const splitLayout = useEditorStore((state) => state.splitLayout);
  const setSplitLayout = useEditorStore((state) => state.setSplitLayout);
  const isPreviewOpen = useEditorStore((state) => state.isPreviewOpen);
  const previewMode = useEditorStore((state) => state.previewMode);

  const toggleSidebar = useFileStore((state) => state.toggleSidebar);
  const setInitialSession = useFileStore((state) => state.setInitialSession);
  const refreshCurrentFolder = useFileStore((state) => state.refreshCurrentFolder);
  const loadRecentHistory = useFileStore((state) => state.loadRecentHistory);
  const setCurrentFolder = useFileStore((state) => state.setCurrentFolder);
  const setActiveSidebarView = useFileStore((state) => state.setActiveSidebarView);

  const toggleCommandPalette = useUIStore((state) => state.toggleCommandPalette);
  const toggleQuickOpen = useUIStore((state) => state.toggleQuickOpen);
  const openQuickOpenWithMode = useUIStore((state) => state.openQuickOpenWithMode);
  const isDistractionFree = useUIStore((state) => state.isDistractionFree);
  const toggleDistractionFree = useUIStore((state) => state.toggleDistractionFree);
  const openSearchPanel = useUIStore((state) => state.openSearchPanel);
  const closeSearchPanel = useUIStore((state) => state.closeSearchPanel);
  const closeCommandPalette = useUIStore((state) => state.closeCommandPalette);
  const closeQuickOpen = useUIStore((state) => state.closeQuickOpen);
  const closeLanguageSelector = useUIStore((state) => state.closeLanguageSelector);
  const toggleBottomPanel = useUIStore((state) => state.toggleBottomPanel);
  const openKeymapModal = useUIStore((state) => state.openKeymapModal);
  const closeKeymapModal = useUIStore((state) => state.closeKeymapModal);
  const openBuildSystemModal = useUIStore((state) => state.openBuildSystemModal);
  const closeBuildSystemModal = useUIStore((state) => state.closeBuildSystemModal);
  const openWrapWithAbbreviation = useUIStore((state) => state.openWrapWithAbbreviation);
  const closeWrapWithAbbreviation = useUIStore((state) => state.closeWrapWithAbbreviation);

  const isThemeEditorOpen = useUIStore((state) => state.isThemeEditorOpen);
  const closeThemeEditor = useUIStore((state) => state.closeThemeEditor);
  const isDevToolboxOpen = useUIStore((state) => state.isDevToolboxOpen);
  const devToolboxInitialTab = useUIStore((state) => state.devToolboxInitialTab);
  const openDevToolbox = useUIStore((state) => state.openDevToolbox);
  const closeDevToolbox = useUIStore((state) => state.closeDevToolbox);
  const isDiagnosticLogOpen = useUIStore((state) => state.isDiagnosticLogOpen);
  const closeDiagnosticLog = useUIStore((state) => state.closeDiagnosticLog);
  const isCssHelpersOpen = useUIStore((state) => state.isCssHelpersOpen);
  const cssHelpersInitialTab = useUIStore((state) => state.cssHelpersInitialTab);
  const closeCssHelpers = useUIStore((state) => state.closeCssHelpers);
  const isMarkdownTableEditorOpen = useUIStore((state) => state.isMarkdownTableEditorOpen);
  const closeMarkdownTableEditor = useUIStore((state) => state.closeMarkdownTableEditor);

  const chordRef = React.useRef<string | null>(null);
  const chordTimeoutRef = React.useRef<any>(null);
  const [editorDropZone, setEditorDropZone] = React.useState<'primary' | 'side' | null>(null);
  const editorDragCounterRef = React.useRef(0);

  const isFormattingModalOpen = useUIStore((state) => state.isFormattingModalOpen);
  const closeFormattingModal = useUIStore((state) => state.closeFormattingModal);
  const isProjectSwitcherOpen = useUIStore((state) => state.isProjectSwitcherOpen);
  const closeProjectSwitcherModal = useUIStore((state) => state.closeProjectSwitcherModal);

  const isBottomPanelOpen = useUIStore((state) => state.isBottomPanelOpen);
  const isCommandPaletteOpen = useUIStore((state) => state.isCommandPaletteOpen);
  const isQuickOpenOpen = useUIStore((state) => state.isQuickOpenOpen);
  const [hasOpenedBottomPanel, setHasOpenedBottomPanel] = React.useState(isBottomPanelOpen);
  useEffect(() => {
    if (isBottomPanelOpen && !hasOpenedBottomPanel) {
      setHasOpenedBottomPanel(true);
    }
  }, [isBottomPanelOpen, hasOpenedBottomPanel]);

  const isLanguageSelectorOpen = useUIStore((state) => state.isLanguageSelectorOpen);
  const isScratchModalOpen = useUIStore((state) => state.isScratchModalOpen);
  const isKeymapModalOpen = useUIStore((state) => state.isKeymapModalOpen);
  const isWrapWithAbbreviationOpen = useUIStore((state) => state.isWrapWithAbbreviationOpen);
  const isBuildSystemModalOpen = useUIStore((state) => state.isBuildSystemModalOpen);
  const isColorPickerOpen = useUIStore((state) => state.isColorPickerOpen);
  const isLoremIpsumOpen = useUIStore((state) => state.isLoremIpsumOpen);
  const isAboutModalOpen = useUIStore((state) => state.isAboutModalOpen);
  const isDiffModalOpen = useUIStore((state) => state.isDiffModalOpen);
  const isRenameSymbolOpen = useUIStore((state) => state.isRenameSymbolOpen);
  const isPeekDefinitionOpen = useUIStore((state) => state.isPeekDefinitionOpen);
  const isIndexingStatusOpen = useUIStore((state) => state.isIndexingStatusOpen);
  const isRemoveLicenseOpen = useUIStore((state) => state.isRemoveLicenseOpen);
  const isUpdateCheckOpen = useUIStore((state) => state.isUpdateCheckOpen);
  const isLspModalOpen = useLspStore((state) => state.isModalOpen);
  const isTasksModalOpen = useTaskStore((state) => state.isModalOpen);
  const debugSessionState = useDebugStore((state) => state.sessionState);

  // Restore Session and Settings on Mount
  useEffect(() => {
    async function initSession() {
      // 1. Load persisted settings and restore session concurrently for faster startup
      const restorePromise = window.xivig?.restoreSession
        ? window.xivig.restoreSession().catch((err) => {
            console.error('Failed to restore session:', err);
            return null;
          })
        : Promise.resolve(null);

      const [, session] = await Promise.all([
        useSettingsStore.getState().loadSettings(),
        restorePromise,
      ]);

      const settings = useSettingsStore.getState().settings;

      // Defer non-critical background subsystem initialization until browser is idle after first paint
      const runDeferredInit = () => {
        useExtensionStore.getState().loadInstalledExtensions();
        useLspStore.getState().initialize();
        useDebugStore.getState().initialize();
        useTaskStore.getState().initialize();
        useFormatStore.getState().loadFormatters();
        loadRecentHistory();
      };
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        (window as any).requestIdleCallback(runDeferredInit, { timeout: 600 });
      } else {
        setTimeout(runDeferredInit, 150);
      }

      if (!window.xivig?.restoreSession) return;

      try {
        if (session) {
          // 1. Restore open documents if any
          if (session.documents && session.documents.length > 0) {
            let restoredDocs: EditorDocument[] = session.documents.map((d) => ({
              id: d.id,
              path: d.path,
              name: d.name,
              content: d.content,
              language: d.language,
              isDirty: d.isDirty,
              cursor: { line: d.cursorLine || 1, col: d.cursorCol || 1 },
            }));

            // If the user disabled showWelcomeOnStartup, remove the welcome tab
            if (settings.showWelcomeOnStartup === false) {
              restoredDocs = restoredDocs.filter((d) => d.id !== 'welcome-tab');
            }

            // Remove auto-created empty clean Untitled-*.txt placeholders on startup restore
            restoredDocs = restoredDocs.filter(
              (d) =>
                !(
                  !d.path &&
                  !d.isDirty &&
                  !d.content &&
                  /^untitled-\d+\.txt$/i.test(d.name)
                )
            );

            if (restoredDocs.length > 0) {
              const nextActiveId = restoredDocs.some((d) => d.id === session.activeDocId)
                ? session.activeDocId
                : restoredDocs[0].id;

              setRestoredSession(restoredDocs, nextActiveId);
            } else {
              setRestoredSession([], null);
            }
          } else if (settings.showWelcomeOnStartup === false) {
            setRestoredSession([], null);
          }

          // 2. Always restore the last open project/folder (single-root, multi-root, or workspace file),
          //    even if zero tabs were open when the editor was closed.
          setInitialSession(
            session.activeFolder,
            session.isSidebarOpen ?? true,
            (session.activeSidebarView as any) || 'explorer'
          );

          if (session.workspaceFolders && session.workspaceFolders.length > 0 && window.xivig?.readDir) {
            const readDir = window.xivig.readDir;
            const entries = await Promise.all(
              session.workspaceFolders.map(async (wf) => {
                try {
                  const res = await readDir(wf.path);
                  return { wf, items: res.success && res.items ? res.items : [] };
                } catch {
                  return { wf, items: [] as Array<{ path: string; name: string; isDirectory: boolean }> };
                }
              })
            );
            const primary =
              entries.find((e) => e.wf.path === session.activeFolder) || entries[0];
            if (primary) {
              const { mapRawEntriesToFileItems } = await import('../stores/fileStore');
              const nextTrees: Record<string, any[]> = {};
              for (const entry of entries) {
                nextTrees[entry.wf.path] = mapRawEntriesToFileItems(entry.items);
              }
              useFileStore.setState({
                currentFolderPath: primary.wf.path,
                currentFolderName: primary.wf.name,
                fileTree: nextTrees[primary.wf.path] || [],
                workspaceFolders: entries.map((e) => e.wf),
                workspaceTrees: nextTrees,
                currentWorkspaceFile: session.currentWorkspaceFile || null,
                isWorkspaceUntitled: Boolean(session.isWorkspaceUntitled),
                activeSidebarView: (session.activeSidebarView as any) || 'explorer',
                isSidebarOpen: session.isSidebarOpen ?? true,
              });
              useFileStore.getState().loadGitStatus();
            }
          } else if (session.activeFolder && window.xivig?.readDir) {
            const res = await window.xivig.readDir(session.activeFolder);
            if (res.success && res.items) {
              setCurrentFolder(session.activeFolder, res.items, { resetMultiRoot: true });
              if (session.currentWorkspaceFile) {
                useFileStore.setState({
                  currentWorkspaceFile: session.currentWorkspaceFile,
                  isWorkspaceUntitled: Boolean(session.isWorkspaceUntitled),
                });
              }
            }
          } else if (session.currentWorkspaceFile) {
            await useFileStore.getState().openWorkspaceFromFile(session.currentWorkspaceFile);
          }
        } else if (settings.showWelcomeOnStartup === false) {
          setRestoredSession([], null);
        }
      } catch (err) {
        console.error('Failed to restore session:', err);
      }
    }

    initSession();
  }, []);

  // Listen to Workspace file changes from chokidar (debounced to coalesce event bursts)
  useEffect(() => {
    if (window.xivig?.onWorkspaceFilesChanged) {
      let refreshTimer: ReturnType<typeof setTimeout> | null = null;
      const unsubscribe = window.xivig.onWorkspaceFilesChanged((data) => {
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          refreshTimer = null;
          refreshCurrentFolder();
        }, 250);
        if (data && data.path && (data.event === 'change' || data.event === 'unlink')) {
          useEditorStore.getState().handleExternalFileChange(data.path);
        }
      });
      return () => {
        if (refreshTimer) clearTimeout(refreshTimer);
        unsubscribe();
      };
    }
  }, []);

  // Listen for command-line and Windows Explorer "Open with" paths
  useEffect(() => {
    const handleOpenPath = (data: {
      type: 'file' | 'folder';
      path: string;
      name?: string;
      content?: string;
      files?: Array<{ path: string; name: string; isDirectory: boolean }>;
    }) => {
      if (!data) return;
      if (data.type === 'folder' && data.files) {
        setCurrentFolder(data.path, data.files);
      } else if (data.type === 'file') {
        openDocument({
          path: data.path,
          name: data.name || data.path.split(/[/\\]/).pop() || 'File',
          content: data.content || '',
          language: data.name || 'text',
        });
      }
    };

    if (window.xivig?.getStartupPath) {
      window.xivig.getStartupPath().then((startup) => {
        if (startup) {
          handleOpenPath(startup);
        }
      });
    }

    if (window.xivig?.onOpenPath) {
      const unsubscribe = window.xivig.onOpenPath(handleOpenPath);
      return unsubscribe;
    }
  }, [openDocument, setCurrentFolder]);

  // Global drag-and-drop file & folder opening support
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      editorDragCounterRef.current = 0;
      setEditorDropZone(null);
      if (!isSupportedDragPayload(e.dataTransfer)) return;
      await handleDropTransfer(e.dataTransfer, 'editor');
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  // Save session on window beforeunload
  useEffect(() => {
    const handleBeforeUnload = () => {
      const editorState = useEditorStore.getState();
      const fileState = useFileStore.getState();
      if (!window.xivig?.saveSession) return;

      window.xivig.saveSession({
        activeDocId: editorState.activeDocumentId,
        activeFolder: fileState.currentFolderPath,
        isSidebarOpen: fileState.isSidebarOpen,
        activeSidebarView: fileState.activeSidebarView || 'explorer',
        workspaceFolders: fileState.workspaceFolders,
        currentWorkspaceFile: fileState.currentWorkspaceFile,
        isWorkspaceUntitled: fileState.isWorkspaceUntitled,
        documents: editorState.documents.map((doc, idx) => ({
          id: doc.id,
          path: doc.path,
          name: doc.name,
          content: doc.content,
          language: doc.language,
          isDirty: doc.isDirty,
          cursorLine: doc.cursor.line,
          cursorCol: doc.cursor.col,
          orderIndex: idx,
        })),
      });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Ctrl + Mouse Wheel zoom in / zoom out
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (e.deltaY < 0) {
          useSettingsStore.getState().zoomIn();
        } else if (e.deltaY > 0) {
          useSettingsStore.getState().zoomOut();
        }
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;
      const activeDoc = useEditorStore.getState().getActiveDocument();

      // Escape key closes modals / search
      if (e.key === 'Escape') {
        closeCommandPalette();
        closeQuickOpen();
        closeSearchPanel();
        closeLanguageSelector();
        closeKeymapModal();
        closeBuildSystemModal();
        closeWrapWithAbbreviation();
        closeThemeEditor();
        closeDevToolbox();
        closeDiagnosticLog();
        closeCssHelpers();
        closeMarkdownTableEditor();
        closeFormattingModal();
        closeProjectSwitcherModal();
        chordRef.current = null;
        return;
      }

      // Multi-key chord handling (Sublime Text Ctrl+K ...)
      if (chordRef.current === 'k') {
        // Ignore standalone modifier key presses so chord is NOT cancelled when holding or pressing Ctrl/Shift/Alt/Meta
        if (e.key === 'Control' || e.key === 'Shift' || e.key === 'Alt' || e.key === 'Meta') {
          return;
        }

        const k = e.key.toLowerCase();
        chordRef.current = null;
        if (chordTimeoutRef.current) clearTimeout(chordTimeoutRef.current);

        if (k === 's') {
          e.preventDefault();
          e.stopPropagation();
          openKeymapModal();
          return;
        } else if (k === 'o') {
          e.preventDefault();
          e.stopPropagation();
          if (window.xivig?.openFolderDialog) {
            const res = await window.xivig.openFolderDialog();
            if (!res.canceled && res.folderPath && res.files) {
              setCurrentFolder(res.folderPath, res.files, { resetMultiRoot: true });
            }
          }
          return;
        } else if (k === 'u') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) transformToUppercase(view);
          return;
        } else if (k === 'l') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) transformToLowercase(view);
          return;
        } else if (k === 'k') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) deleteToLineEnd(view);
          return;
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) deleteToLineStart(view);
          return;
        } else if (k === 'c') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) centerCursor(view);
          return;
        } else if (k === 'w') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view && deleteToMark(view)) {
            return;
          }
          useEditorStore.getState().closeAllTabs();
          return;
        } else if (k === 'b') {
          e.preventDefault();
          e.stopPropagation();
          toggleSidebar();
          return;
        } else if (k === '0' || k === 'j') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) unfoldAll(view);
          return;
        } else if (k === 'd') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) skipAndSelectNextOccurrence(view);
          return;
        } else if (e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) setMark(view);
          return;
        } else if (k === 'a') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) selectToMark(view);
          return;
        } else if (k === 'x') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) swapWithMark(view);
          return;
        } else if (k === 'y') {
          e.preventDefault();
          e.stopPropagation();
          const view = getActiveEditorView();
          if (view) yankMark(view);
          return;
        } else if (k === 'v') {
          e.preventDefault();
          e.stopPropagation();
          useEditorStore.getState().togglePreview();
          return;
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          setSplitLayout('two-columns');
          return;
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          setSplitLayout('single');
          return;
        }
      }

      if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        chordRef.current = 'k';
        if (chordTimeoutRef.current) clearTimeout(chordTimeoutRef.current);
        chordTimeoutRef.current = setTimeout(() => {
          chordRef.current = null;
        }, 2500);
        return;
      }

      // New Window / Close Window (Ctrl+Shift+N / Ctrl+Shift+W)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (window.xivig?.openNewWindow) {
          window.xivig.openNewWindow();
        } else {
          window.open(window.location.href, '_blank');
        }
        return;
      } else if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        window.xivig?.closeWindow?.();
        return;
      }

      // Close Tab / File (Ctrl+F4)
      if (isCtrlOrMeta && e.key === 'F4') {
        e.preventDefault();
        if (activeDoc) closeDocument(activeDoc.id);
        return;
      }

      // Switch Header / Source Sibling File (Alt+O / Alt+Shift+O)
      if (e.altKey && !e.shiftKey && !isCtrlOrMeta && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        switchSiblingFile(false);
        return;
      } else if (e.altKey && e.shiftKey && !isCtrlOrMeta && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        switchSiblingFile(true);
        return;
      }

      // Slurp Find String (Ctrl+E)
      if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        const view = getActiveEditorView();
        if (view) {
          const sel = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to);
          if (sel) {
            openSearchPanel('find');
          }
        }
        return;
      }

      // Slurp Replace String (Ctrl+Shift+E)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        openSearchPanel('replace');
        return;
      }

      // Build / Toggle Console (F7)
      if (!isCtrlOrMeta && !e.shiftKey && e.key === 'F7') {
        e.preventDefault();
        toggleBottomPanel('terminal');
        return;
      }

      // Distraction Free Mode (Shift+F11)
      if (e.shiftKey && e.key === 'F11') {
        e.preventDefault();
        toggleDistractionFree();
        return;
      } else if (!e.shiftKey && e.key === 'F11') {
        e.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          document.documentElement.requestFullscreen().catch(() => {});
        }
        return;
      }

      // Toggle Word Wrap (Alt+Z)
      if (!isCtrlOrMeta && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        const cur = useSettingsStore.getState().settings.wordWrap;
        useSettingsStore.getState().updateSettings({ wordWrap: !cur });
        return;
      }

      // Find Next / Previous (F3 / Shift+F3)
      if (!isCtrlOrMeta && !e.shiftKey && e.key === 'F3') {
        e.preventDefault();
        const view = getActiveEditorView();
        if (view) findNext(view);
        return;
      } else if (!isCtrlOrMeta && e.shiftKey && e.key === 'F3') {
        e.preventDefault();
        const view = getActiveEditorView();
        if (view) findPrevious(view);
        return;
      }

      // Go to Line and Column (Ctrl+G)
      if (isCtrlOrMeta && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        useUIStore.getState().openQuickOpenWithMode(':');
        return;
      }

      // Reopen Closed Tab (Ctrl+Shift+T)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        useEditorStore.getState().reopenClosedTab();
        return;
      }

      // Toggle Preview (Ctrl+Shift+V)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        useEditorStore.getState().togglePreview();
        return;
      }

      // Tab Cycling (Ctrl+Tab / Ctrl+Shift+Tab, Ctrl+PageDown / Ctrl+PageUp)
      if (isCtrlOrMeta && !e.shiftKey && (e.key === 'Tab' || e.key === 'PageDown')) {
        e.preventDefault();
        useEditorStore.getState().nextTab();
        return;
      } else if (isCtrlOrMeta && e.shiftKey && (e.key === 'Tab' || e.key === 'PageUp')) {
        e.preventDefault();
        useEditorStore.getState().previousTab();
        return;
      }

      // Direct Tab Switching (Alt+1 through Alt+0)
      if (e.altKey && !e.shiftKey && !isCtrlOrMeta && ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].includes(e.key)) {
        e.preventDefault();
        const tabIndex = e.key === '0' ? 9 : parseInt(e.key, 10) - 1;
        useEditorStore.getState().switchToTab(tabIndex);
        return;
      }

      // Navigate Backward in Edit History (Alt+Left)
      if (e.altKey && !e.shiftKey && !isCtrlOrMeta && e.key === 'ArrowLeft') {
        e.preventDefault();
        navigationHistory.goBack();
        return;
      }

      // Navigate Forward in Edit History (Alt+Right)
      if (e.altKey && !e.shiftKey && !isCtrlOrMeta && e.key === 'ArrowRight') {
        e.preventDefault();
        navigationHistory.goForward();
        return;
      }

      // Go to Line (Ctrl+G)
      if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        openQuickOpenWithMode(':');
        return;
      }

      // Go to Symbol (Ctrl+R)
      if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        openQuickOpenWithMode('@');
        return;
      }

      // Go to Term in File (Ctrl+;)
      if (isCtrlOrMeta && !e.shiftKey && e.key === ';') {
        e.preventDefault();
        openQuickOpenWithMode('#');
        return;
      }

      // Focus Search in Sidebar (Ctrl+Shift+F)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setActiveSidebarView('search');
        return;
      }

      // Focus Explorer in Sidebar (Ctrl+Shift+E)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setActiveSidebarView('explorer');
        return;
      }

      // Focus Git in Sidebar (Ctrl+Shift+G)
      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setActiveSidebarView('git');
        return;
      }

      // Focus Sidebar (Ctrl+0)
      if (isCtrlOrMeta && (e.key === '0' || e.code === 'Digit0')) {
        e.preventDefault();
        toggleSidebar();
        return;
      }

      // Alt+Shift Layouts (1=single, 2=two columns, 3=two rows, 5=two columns, 8=two rows)
      if (e.altKey && e.shiftKey && e.key === '1') {
        e.preventDefault();
        setSplitLayout('single');
        return;
      } else if (e.altKey && e.shiftKey && (e.key === '2' || e.key === '5')) {
        e.preventDefault();
        setSplitLayout('two-columns');
        return;
      } else if (e.altKey && e.shiftKey && (e.key === '3' || e.key === '8' || e.key === '9')) {
        e.preventDefault();
        setSplitLayout('two-rows');
        return;
      }

      if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        toggleCommandPalette();
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        toggleQuickOpen();
      } else if (isCtrlOrMeta && !e.shiftKey && e.key === ',') {
        e.preventDefault();
        useEditorStore.getState().openSettings();
      } else if (isCtrlOrMeta && (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd')) {
        e.preventDefault();
        useSettingsStore.getState().zoomIn();
      } else if (isCtrlOrMeta && (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract')) {
        e.preventDefault();
        useSettingsStore.getState().zoomOut();
      } else if (isCtrlOrMeta && (e.key === '0' || e.code === 'Numpad0')) {
        e.preventDefault();
        useSettingsStore.getState().resetZoom();
      } else if (isCtrlOrMeta && (e.key === '`' || e.key === '~')) {
        e.preventDefault();
        toggleBottomPanel('terminal');
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openSearchPanel('find');
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        openSearchPanel('replace');
      } else if (isCtrlOrMeta && e.shiftKey && e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        useUIStore.getState().openScratchModal();
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewDocument();
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        if (window.xivig?.openFileDialog) {
          const res = await window.xivig.openFileDialog();
          if (!res.canceled && res.filePath && res.content !== undefined) {
            openDocument({
              path: res.filePath,
              name: res.name || 'File',
              content: res.content,
              language: res.name || 'text',
            });
          }
        }
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!activeDoc) return;
        const view = getActiveEditorView();
        const contentToSave = await prepareContentForSaveAsync(activeDoc.content, activeDoc.name, activeDoc.language, view);

        if (activeDoc.path && window.xivig?.saveFile) {
          const res = await window.xivig.saveFile(activeDoc.path, contentToSave, activeDoc.encoding);
          if (res.success) {
            markDocumentSaved(activeDoc.id, activeDoc.path);
          }
        } else if (window.xivig?.saveFileDialog) {
          const res = await window.xivig.saveFileDialog(activeDoc.name, contentToSave);
          if (!res.canceled && res.filePath) {
            markDocumentSaved(activeDoc.id, res.filePath);
          }
        }
      } else if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!activeDoc || !window.xivig?.saveFileDialog) return;
        const view = getActiveEditorView();
        const contentToSave = await prepareContentForSaveAsync(activeDoc.content, activeDoc.name, activeDoc.language, view);

        const res = await window.xivig.saveFileDialog(activeDoc.name, contentToSave);
        if (!res.canceled && res.filePath) {
          markDocumentSaved(activeDoc.id, res.filePath);
        }
      } else if (isCtrlOrMeta && e.altKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        openWrapWithAbbreviation();
      } else if (isCtrlOrMeta && e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const view = getActiveEditorView();
        if (view) {
          const settings = useSettingsStore.getState().settings;
          if (activeDoc?.path) {
            formatDocumentWithLsp(view, activeDoc.path, settings.tabSize || 2, true, activeDoc.language).then((formatted) => {
              if (!formatted) {
                import('../utils/beautify').then((m) => m.beautifyActiveEditor(view));
              }
            });
          } else {
            import('../utils/beautify').then((m) => m.beautifyActiveEditor(view));
          }
        }
      } else if (isCtrlOrMeta && e.key === '.') {
        e.preventDefault();
        const view = getActiveEditorView();
        if (view && activeDoc?.path) {
          requestLspCodeActions(view, activeDoc.path, activeDoc.language).then((actions) => {
            if (actions.length > 0) {
              executeLspCodeAction(view, actions[0]);
            }
          });
        }
      } else if (isCtrlOrMeta && e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const view = getActiveEditorView();
        let colorStr = '#6c8cff';
        let range: { from: number; to: number } | null = null;
        if (view) {
          const sel = view.state.selection.main;
          if (!sel.empty) {
            colorStr = view.state.sliceDoc(sel.from, sel.to).trim();
            range = { from: sel.from, to: sel.to };
          }
        }
        useUIStore.getState().openColorPicker(colorStr, range || undefined);
      } else if (isCtrlOrMeta && e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        useUIStore.getState().openLoremIpsumModal();
      } else if (isCtrlOrMeta && e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        useUIStore.getState().openDiffModal();
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        useUIStore.getState().openProjectSwitcherModal();
      } else if (isCtrlOrMeta && e.shiftKey && (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 't')) {
        e.preventDefault();
        useTaskStore.getState().openModal();
      } else if (isCtrlOrMeta && e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        openDevToolbox();
      } else if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'd') {
        const view = getActiveEditorView();
        if (view) {
          e.preventDefault();
          e.stopPropagation();
          duplicateLineOrSelection(view);
          view.focus();
        } else {
          e.preventDefault();
          useFileStore.getState().setActiveSidebarView('debug');
        }
      } else if (e.key === 'F5' && !isCtrlOrMeta && !e.shiftKey) {
        e.preventDefault();
        if (useDebugStore.getState().sessionState === 'paused') {
          useDebugStore.getState().continueExecution();
        } else if (useDebugStore.getState().sessionState === 'stopped') {
          useDebugStore.getState().startDebugging();
        }
      } else if (e.key === 'F5' && e.shiftKey && !isCtrlOrMeta) {
        e.preventDefault();
        useDebugStore.getState().stopDebugging();
      } else if (e.key === 'F5' && isCtrlOrMeta && e.shiftKey) {
        e.preventDefault();
        useDebugStore.getState().restartDebugging();
      } else if (e.key === 'F10' && !isCtrlOrMeta) {
        e.preventDefault();
        useDebugStore.getState().stepOver();
      } else if (e.key === 'F11' && !isCtrlOrMeta && !e.shiftKey) {
        e.preventDefault();
        useDebugStore.getState().stepInto();
      } else if (e.key === 'F11' && e.shiftKey && !isCtrlOrMeta) {
        e.preventDefault();
        useDebugStore.getState().stepOut();
      } else if (e.key === 'F9' && !isCtrlOrMeta) {
        e.preventDefault();
        const view = getActiveEditorView();
        if (view && activeDoc?.path) {
          const lineNo = view.state.doc.lineAt(view.state.selection.main.head).number;
          useDebugStore.getState().toggleBreakpoint(activeDoc.path, lineNo);
        }
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (activeDoc) {
          if (activeDoc.isDirty) {
            useUIStore.getState().openDirtyCloseModal(activeDoc.id);
          } else {
            closeDocument(activeDoc.id);
          }
        }
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        useBuildStore.getState().executeBuild();
      } else if (isCtrlOrMeta && !e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        toggleBottomPanel();
      } else if (e.key === 'F7') {
        e.preventDefault();
        useBuildStore.getState().executeBuild();
      } else if (isCtrlOrMeta && e.shiftKey && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        setActiveSidebarView('extensions');
      } else if (isCtrlOrMeta && e.key === '\\') {
        e.preventDefault();
        setSplitLayout(splitLayout === 'single' ? 'two-columns' : 'single');
      } else if (e.altKey && e.shiftKey && e.key === '1') {
        e.preventDefault();
        setSplitLayout('single');
      } else if (e.altKey && e.shiftKey && e.key === '2') {
        e.preventDefault();
        setSplitLayout('two-columns');
      } else if (e.altKey && e.shiftKey && e.key === '3') {
        e.preventDefault();
        setSplitLayout('two-rows');
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    createNewDocument,
    openDocument,
    closeDocument,
    markDocumentSaved,
    toggleSidebar,
    toggleCommandPalette,
    toggleQuickOpen,
    openSearchPanel,
    closeSearchPanel,
    closeCommandPalette,
    closeQuickOpen,
    splitLayout,
    setSplitLayout,
  ]);

  return (
    <div style={appContainerStyle}>
      <Titlebar />
      {!isDistractionFree && <Menubar />}
      <UpdateNotificationBanner />
      <div style={{ ...workbenchStyle, justifyContent: isDistractionFree ? 'center' : 'stretch' }}>
        {!isDistractionFree && <ActivityBar />}
        {!isDistractionFree && <Sidebar />}

        {/* Editor Area with Split Panes Support, Side Drop Zone & Distraction Free Mode */}
        {(() => {
          const computeDropZone = (e: React.DragEvent<HTMLElement>): 'primary' | 'side' => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (splitLayout === 'two-rows') {
              return e.clientY >= rect.top + rect.height * 0.5 ? 'side' : 'primary';
            }
            if (splitLayout === 'two-columns') {
              return e.clientX >= rect.left + rect.width * 0.5 ? 'side' : 'primary';
            }
            return e.clientX >= rect.left + rect.width * 0.68 ? 'side' : 'primary';
          };

          const handleEditorDragEnter = (e: React.DragEvent<HTMLElement>) => {
            if (!isSupportedDragPayload(e.dataTransfer)) return;
            e.preventDefault();
            editorDragCounterRef.current += 1;
            setEditorDropZone(computeDropZone(e));
          };

          const handleEditorDragOver = (e: React.DragEvent<HTMLElement>) => {
            if (!isSupportedDragPayload(e.dataTransfer)) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            const nextZone = computeDropZone(e);
            if (editorDropZone !== nextZone) {
              setEditorDropZone(nextZone);
            }
          };

          const handleEditorDragLeave = (e: React.DragEvent<HTMLElement>) => {
            if (!editorDropZone) return;
            e.preventDefault();
            editorDragCounterRef.current = Math.max(0, editorDragCounterRef.current - 1);
            if (editorDragCounterRef.current === 0) {
              setEditorDropZone(null);
            }
          };

          const handleEditorDrop = async (e: React.DragEvent<HTMLElement>) => {
            if (!isSupportedDragPayload(e.dataTransfer)) return;
            e.preventDefault();
            e.stopPropagation();
            const zone = computeDropZone(e);
            editorDragCounterRef.current = 0;
            setEditorDropZone(null);
            await handleDropTransfer(e.dataTransfer, zone === 'side' ? 'editor-side' : 'editor');
          };

          const dropOverlay = editorDropZone ? (
            <div
              style={{
                position: 'absolute',
                top: splitLayout === 'two-rows' && editorDropZone === 'side' ? '50%' : 0,
                bottom: 0,
                left:
                  editorDropZone === 'side'
                    ? splitLayout === 'single'
                      ? '68%'
                      : splitLayout === 'two-columns'
                      ? '50%'
                      : 0
                    : 0,
                right:
                  editorDropZone === 'primary' && splitLayout === 'two-columns' ? '50%' : 0,
                height:
                  splitLayout === 'two-rows' && editorDropZone === 'primary' ? '50%' : undefined,
                zIndex: 60,
                backgroundColor: 'rgba(108, 140, 255, 0.14)',
                border: '2px dashed var(--xivig-accent, #6c8cff)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  backgroundColor: 'rgba(20, 22, 29, 0.92)',
                  border: '1px solid var(--xivig-accent, #6c8cff)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '8px 14px',
                  borderRadius: '6px',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                }}
              >
                {editorDropZone === 'side' ? 'Open to the Side' : 'Drop to Open'}
              </div>
            </div>
          ) : null;

          if (splitLayout === 'single') {
            return (
              <main
                onDragEnter={handleEditorDragEnter}
                onDragOver={handleEditorDragOver}
                onDragLeave={handleEditorDragLeave}
                onDrop={handleEditorDrop}
                style={{
                  ...editorAreaStyle,
                  position: 'relative',
                  flexDirection: 'row',
                  maxWidth: isDistractionFree ? '1080px' : 'none',
                  margin: isDistractionFree ? '0 auto' : '0',
                }}
              >
                {dropOverlay}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                  <TabBar pane="primary" />
                  <LinkedFileBanner />
                  <BreadcrumbBar pane="primary" />
                  <div style={editorSurfaceStyle}>
                    <SearchPanel />
                    <Editor pane="primary" />
                  </div>
                </div>
                {isPreviewOpen && (
                  <div style={{ flex: 1, minWidth: '340px', height: '100%', overflow: 'hidden' }}>
                    <Suspense fallback={null}>
                      {previewMode === 'markdown' ? <MarkdownPreviewPane /> : <LivePreviewPane />}
                    </Suspense>
                  </div>
                )}
              </main>
            );
          }

          if (splitLayout === 'two-columns') {
            return (
              <main
                onDragEnter={handleEditorDragEnter}
                onDragOver={handleEditorDragOver}
                onDragLeave={handleEditorDragLeave}
                onDrop={handleEditorDrop}
                style={{ ...editorAreaStyle, position: 'relative', flexDirection: 'row' }}
              >
                {dropOverlay}
                {/* Primary Column */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', borderRight: '1px solid var(--xivig-border-subtle)', overflow: 'hidden' }}>
                  <TabBar pane="primary" />
                  <LinkedFileBanner />
                  <BreadcrumbBar pane="primary" />
                  <div style={editorSurfaceStyle}>
                    <SearchPanel />
                    <Editor pane="primary" />
                  </div>
                </div>
                {/* Secondary Column */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                  {isPreviewOpen ? (
                    <Suspense fallback={null}>
                      {previewMode === 'markdown' ? <MarkdownPreviewPane /> : <LivePreviewPane />}
                    </Suspense>
                  ) : (
                    <>
                      <TabBar pane="secondary" />
                      <BreadcrumbBar pane="secondary" />
                      <div style={editorSurfaceStyle}>
                        <Editor pane="secondary" />
                      </div>
                    </>
                  )}
                </div>
              </main>
            );
          }

          return (
            <main
              onDragEnter={handleEditorDragEnter}
              onDragOver={handleEditorDragOver}
              onDragLeave={handleEditorDragLeave}
              onDrop={handleEditorDrop}
              style={{ ...editorAreaStyle, position: 'relative', flexDirection: 'column' }}
            >
              {dropOverlay}
              {/* Top Row */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%', borderBottom: '1px solid var(--xivig-border-subtle)', overflow: 'hidden' }}>
                <TabBar pane="primary" />
                <LinkedFileBanner />
                <BreadcrumbBar pane="primary" />
                <div style={editorSurfaceStyle}>
                  <SearchPanel />
                  <Editor pane="primary" />
                </div>
              </div>
              {/* Bottom Row */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%', overflow: 'hidden' }}>
                {isPreviewOpen ? (
                  <Suspense fallback={null}>
                    {previewMode === 'markdown' ? <MarkdownPreviewPane /> : <LivePreviewPane />}
                  </Suspense>
                ) : (
                  <>
                    <TabBar pane="secondary" />
                    <BreadcrumbBar pane="secondary" />
                    <div style={editorSurfaceStyle}>
                      <Editor pane="secondary" />
                    </div>
                  </>
                )}
              </div>
            </main>
          );
        })()}
      </div>

      {/* Integrated Terminal & Bottom Panel (lazy-loaded on first open, kept mounted thereafter) */}
      {hasOpenedBottomPanel && (
        <Suspense fallback={null}>
          <BottomPanel />
        </Suspense>
      )}

      {!isDistractionFree && <StatusBar />}

      {/* Lazy-loaded Modals (mounted only when opened) */}
      <Suspense fallback={null}>
        {isCommandPaletteOpen && <CommandPalette />}
        {isQuickOpenOpen && <QuickOpen />}
        {isLanguageSelectorOpen && <LanguageSelectorModal />}
        {isScratchModalOpen && <ScratchFileModal />}
        {isKeymapModalOpen && <KeymapModal />}
        {isWrapWithAbbreviationOpen && <WrapWithAbbreviationModal />}
        {isBuildSystemModalOpen && <BuildSystemModal />}
        {isColorPickerOpen && <BracketsColorPickerModal />}
        {isLoremIpsumOpen && <LoremIpsumModal />}
        {isAboutModalOpen && <AboutModal />}
        {isDiffModalOpen && <DiffModal />}
        {isRenameSymbolOpen && <RenameSymbolModal />}
        {isPeekDefinitionOpen && <PeekDefinitionModal />}
        {isIndexingStatusOpen && <IndexingStatusModal />}
        {isRemoveLicenseOpen && <RemoveLicenseModal />}
        {isUpdateCheckOpen && <UpdateCheckModal />}
        {isLspModalOpen && <LanguageServersModal />}
        {isFormattingModalOpen && <FormattingSettingsModal isOpen={isFormattingModalOpen} onClose={closeFormattingModal} />}
        {isProjectSwitcherOpen && <ProjectSwitcherModal isOpen={isProjectSwitcherOpen} onClose={closeProjectSwitcherModal} />}
        {isTasksModalOpen && <TasksModal />}
        {debugSessionState !== 'stopped' && <DebugToolbar />}
        {isThemeEditorOpen && <ThemeEditorModal isOpen={isThemeEditorOpen} onClose={closeThemeEditor} />}
        {isDevToolboxOpen && <DevToolboxModal isOpen={isDevToolboxOpen} onClose={closeDevToolbox} initialTab={devToolboxInitialTab} />}
        {isDiagnosticLogOpen && <DiagnosticLogModal isOpen={isDiagnosticLogOpen} onClose={closeDiagnosticLog} />}
        {isCssHelpersOpen && <CssHelpersModal isOpen={isCssHelpersOpen} onClose={closeCssHelpers} initialTab={cssHelpersInitialTab} />}
        {isMarkdownTableEditorOpen && <MarkdownTableEditorModal isOpen={isMarkdownTableEditorOpen} onClose={closeMarkdownTableEditor} />}
      </Suspense>
    </div>
  );
};

const appContainerStyle: React.CSSProperties = {
  width: '100vw',
  height: '100vh',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  backgroundColor: 'var(--xivig-bg)',
};

const workbenchStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  overflow: 'hidden',
};

const editorAreaStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  backgroundColor: 'var(--xivig-editor)',
};

const editorSurfaceStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  position: 'relative',
  overflow: 'hidden',
};
