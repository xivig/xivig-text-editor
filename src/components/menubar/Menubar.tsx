import React, { useState, useRef, useEffect } from 'react';
import { ChevronRight, Check, Palette } from 'lucide-react';
import { useEditorStore } from '../../stores/editorStore';
import { useFileStore } from '../../stores/fileStore';
import { useUIStore } from '../../stores/uiStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { FEATURED_THEME_PILLS, themes, ThemeId } from '../../styles/themes';
import { useBuildStore } from '../../stores/buildStore';
import { useLiveServerStore } from '../../stores/liveServerStore';
import { getActiveEditorView } from '../editor/editorViewRegistry';
import { expandEmmetCommand, resolveEmmetSyntaxAtPosition } from '../editor/emmet';
import {
  useLspStore,
  formatDocumentWithLsp,
  organizeImports,
  requestLspCodeActions,
  executeLspCodeAction,
} from '../../lsp';
import { prepareContentForSaveAsync } from '../../utils/saveUtilsAsync';
import { smartToggleLineComment, smartToggleBlockComment } from '../../utils/commentUtils';
import {
  sortLines,
  duplicateLineOrSelection,
  removeDuplicateLinesCommand,
  reverseLinesCommand,
  trimTrailingWhitespaceCommand,
  incrementNumberCommand,
  decrementNumberCommand,
  transformToUppercase,
  transformToLowercase,
  transformToTitleCaseCommand,
  transformToCamelCaseCommand,
  transformToSnakeCaseCommand,
  transformToKebabCaseCommand,
  transposeWordsCommand,
} from '../editor/sublimeKeymap';
import {
  goToDefinition,
  goToDeclaration,
  goToTypeDefinition,
  findImplementations,
  peekDefinition,
  findReferences,
  renameSymbol,
} from '../editor/codeIntelligence';
import { navigationHistory } from '../../utils/navigationHistory';
import {
  transposeChars,
  selectParentSyntax,
  cursorMatchingBracket,
  selectMatchingBracket,
  moveLineDown,
  moveLineUp,
  undo,
  redo,
  selectLine,
  deleteLine,
} from '@codemirror/commands';
import { findNext, findPrevious, selectSelectionMatches, selectNextOccurrence } from '@codemirror/search';
import {
  cutEditorSelection,
  copyEditorSelection,
  pasteToEditor,
  selectAllEditor,
} from '../../utils/clipboard';

export interface MenuItem {
  label: React.ReactNode;
  shortcut?: string;
  action?: () => void;
  divider?: boolean;
  disabled?: boolean;
  children?: MenuItem[];
}

export const Menubar: React.FC = () => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [activeSubmenuIdx, setActiveSubmenuIdx] = useState<number | null>(null);
  const menubarRef = useRef<HTMLDivElement>(null);

  const createNewDocument = useEditorStore((state) => state.createNewDocument);
  const openDocument = useEditorStore((state) => state.openDocument);
  const activeDoc = useEditorStore((state) => state.getActiveDocument());
  const closeDocument = useEditorStore((state) => state.closeDocument);
  const closeOtherTabs = useEditorStore((state) => state.closeOtherTabs);
  const closeTabsToTheRight = useEditorStore((state) => state.closeTabsToTheRight);
  const closeSavedTabs = useEditorStore((state) => state.closeSavedTabs);
  const closeAllTabs = useEditorStore((state) => state.closeAllTabs);
  const reopenClosedTab = useEditorStore((state) => state.reopenClosedTab);
  const markDocumentSaved = useEditorStore((state) => state.markDocumentSaved);

  const setCurrentFolder = useFileStore((state) => state.setCurrentFolder);
  const toggleSidebar = useFileStore((state) => state.toggleSidebar);
  const setActiveSidebarView = useFileStore((state) => state.setActiveSidebarView);
  const recentFiles = useFileStore((state) => state.recentFiles);
  const recentWorkspaces = useFileStore((state) => state.recentWorkspaces);
  const openWorkspaceFromFile = useFileStore((state) => state.openWorkspaceFromFile);
  const addWorkspaceFolder = useFileStore((state) => state.addWorkspaceFolder);
  const saveWorkspaceAs = useFileStore((state) => state.saveWorkspaceAs);
  const duplicateWorkspace = useFileStore((state) => state.duplicateWorkspace);
  const clearRecentHistory = useFileStore((state) => state.clearRecentHistory);
  const currentFolderName = useFileStore((state) => state.currentFolderName);
  const currentFolderPath = useFileStore((state) => state.currentFolderPath);
  const currentWorkspaceFile = useFileStore((state) => state.currentWorkspaceFile);
  const workspaceFolders = useFileStore((state) => state.workspaceFolders);
  const closeCurrentFolder = useFileStore((state) => state.closeCurrentFolder);
  const refreshCurrentFolder = useFileStore((state) => state.refreshCurrentFolder);
  const setSplitLayout = useEditorStore((state) => state.setSplitLayout);

  const openSearchPanel = useUIStore((state) => state.openSearchPanel);
  const openCommandPalette = useUIStore((state) => state.openCommandPalette);
  const openScratchModal = useUIStore((state) => state.openScratchModal);
  const openQuickOpen = useUIStore((state) => state.openQuickOpen);
  const toggleMinimap = useUIStore((state) => state.toggleMinimap);
  const toggleBottomPanel = useUIStore((state) => state.toggleBottomPanel);
  const openKeymapModal = useUIStore((state) => state.openKeymapModal);
  const openBuildSystemModal = useUIStore((state) => state.openBuildSystemModal);
  const openAboutModal = useUIStore((state) => state.openAboutModal);
  const openIndexingStatusModal = useUIStore((state) => state.openIndexingStatusModal);
  const openRemoveLicenseModal = useUIStore((state) => state.openRemoveLicenseModal);
  const openUpdateCheckModal = useUIStore((state) => state.openUpdateCheckModal);

  // Close menus on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menubarRef.current && !menubarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const handleOpenFile = async () => {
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
  };

  const handleOpenFolder = async () => {
    if (window.xivig?.openFolderDialog) {
      const res = await window.xivig.openFolderDialog();
      if (!res.canceled && res.folderPath && res.files) {
        setCurrentFolder(res.folderPath, res.files, { resetMultiRoot: true });
      }
    }
  };

  const handleSaveFile = async () => {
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
  };

  const handleSaveAs = async () => {
    if (!activeDoc || !window.xivig?.saveFileDialog) return;
    const view = getActiveEditorView();
    const contentToSave = await prepareContentForSaveAsync(activeDoc.content, activeDoc.name, activeDoc.language, view);

    const res = await window.xivig.saveFileDialog(activeDoc.name, contentToSave);
    if (!res.canceled && res.filePath) {
      markDocumentSaved(activeDoc.id, res.filePath);
    }
  };

  const handleOpenRecentFile = async (filePath: string, name: string) => {
    if (window.xivig?.readFile) {
      const res = await window.xivig.readFile(filePath);
      if (res.success && res.content !== undefined) {
        openDocument({
          path: filePath,
          name,
          content: res.content,
          language: name,
        });
      }
    }
  };

  const handleOpenRecentWorkspace = async (folderPath: string) => {
    if (window.xivig?.readDir) {
      const res = await window.xivig.readDir(folderPath);
      if (res.success && res.items) {
        setCurrentFolder(folderPath, res.items);
      }
    }
  };

  const handleOpenWorkspaceFromFile = async () => {
    if (window.xivig?.openWorkspaceFileDialog) {
      const res = await window.xivig.openWorkspaceFileDialog();
      if (!res.canceled && res.filePath) {
        await openWorkspaceFromFile(res.filePath, res.content);
      }
    } else if (window.xivig?.openFileDialog) {
      const res = await window.xivig.openFileDialog();
      if (!res.canceled && res.filePath) {
        await openWorkspaceFromFile(res.filePath, res.content);
      }
    }
  };

  const handleAddFolderToWorkspace = async () => {
    if (window.xivig?.openFolderDialog) {
      const res = await window.xivig.openFolderDialog({ addToWorkspace: true });
      if (!res.canceled && res.folderPath) {
        await addWorkspaceFolder(res.folderPath, res.files);
      }
    }
  };

  const handleSaveWorkspaceAs = async () => {
    const defaultName = `${currentFolderName || 'workspace'}.code-workspace`;
    if (window.xivig?.saveWorkspaceFileDialog) {
      const res = await window.xivig.saveWorkspaceFileDialog(defaultName);
      if (!res.canceled && res.filePath) {
        await saveWorkspaceAs(res.filePath);
      }
    } else if (window.xivig?.saveFileDialog) {
      const res = await window.xivig.saveFileDialog(defaultName);
      if (!res.canceled && res.filePath) {
        await saveWorkspaceAs(res.filePath);
      }
    }
  };

  const handleDuplicateWorkspace = () => {
    duplicateWorkspace();
    if (window.xivig?.openNewWindow) {
      window.xivig.openNewWindow();
    }
  };

  const handleCloseProject = () => {
    const folders = useFileStore.getState().workspaceFolders;
    for (const f of folders) {
      window.xivig?.closeWorkspace?.(f.path)?.catch?.(() => {});
    }
    if (currentFolderPath) {
      window.xivig?.closeWorkspace?.(currentFolderPath)?.catch?.(() => {});
    }
    closeCurrentFolder();
  };

  const handleEditProject = async () => {
    if (!currentWorkspaceFile) return;
    if (window.xivig?.readFile) {
      const res = await window.xivig.readFile(currentWorkspaceFile);
      if (res.success && res.content !== undefined) {
        const name = currentWorkspaceFile.split(/[/\\]/).pop() || 'project.code-workspace';
        openDocument({
          path: currentWorkspaceFile,
          name,
          content: res.content,
          language: 'json',
        });
      }
    }
  };

  const handleRemoveAllFolders = () => {
    const folders = useFileStore.getState().workspaceFolders;
    if (folders.length === 0 && !currentFolderPath) return;
    const confirmed = confirm('Remove all folders from the current project?');
    if (!confirmed) return;
    for (const f of folders) {
      window.xivig?.closeWorkspace?.(f.path)?.catch?.(() => {});
    }
    if (currentFolderPath) {
      window.xivig?.closeWorkspace?.(currentFolderPath)?.catch?.(() => {});
    }
    useFileStore.setState({
      currentFolderPath: null,
      currentFolderName: null,
      fileTree: [],
      workspaceFolders: [],
      workspaceTrees: {},
    });
  };

  const hasOpenProject = Boolean(currentFolderPath || workspaceFolders.length > 0 || currentWorkspaceFile);
  const hasOpenFolders = Boolean(currentFolderPath || workspaceFolders.length > 0);

  const recentProjectsSubmenuItems: MenuItem[] =
    recentWorkspaces.length > 0
      ? [
          ...recentWorkspaces.slice(0, 10).map((w) => ({
            label: (
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ opacity: 0.85 }}>
                  {w.path.endsWith('.code-workspace') || w.path.endsWith('.xivig-workspace') || w.name.includes('(Workspace)')
                    ? '📂'
                    : '📁'}
                </span>
                <span>{w.name}</span>
              </span>
            ),
            action: () => {
              if (w.path.endsWith('.code-workspace') || w.path.endsWith('.xivig-workspace') || w.name.includes('(Workspace)')) {
                openWorkspaceFromFile(w.path);
              } else {
                handleOpenRecentWorkspace(w.path);
              }
            },
          })),
          { divider: true, label: '' },
          {
            label: 'Clear Recent Projects',
            action: () => clearRecentHistory(),
          },
        ]
      : [
          {
            label: <span style={{ color: 'var(--xivig-text-dim)', fontStyle: 'italic' }}>No Recent Projects</span>,
            disabled: true,
          },
        ];

  const recentSubmenuItems: MenuItem[] = [
    ...(recentWorkspaces.length > 0
      ? [
          ...recentWorkspaces.slice(0, 10).map((w) => ({
            label: (
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ opacity: 0.85 }}>{w.path.endsWith('.code-workspace') || w.path.endsWith('.xivig-workspace') || w.name.includes('(Workspace)') ? '📂' : '📁'}</span>
                <span>{w.name}</span>
              </span>
            ),
            action: () => {
              if (w.path.endsWith('.code-workspace') || w.path.endsWith('.xivig-workspace') || w.name.includes('(Workspace)')) {
                openWorkspaceFromFile(w.path);
              } else {
                handleOpenRecentWorkspace(w.path);
              }
            },
          })),
        ]
      : []),
    ...(recentFiles.length > 0
      ? [
          ...(recentWorkspaces.length > 0 ? [{ divider: true, label: '' }] : []),
          ...recentFiles.slice(0, 10).map((f) => ({
            label: (
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ opacity: 0.85 }}>📄</span>
                <span>{f.name}</span>
              </span>
            ),
            action: () => handleOpenRecentFile(f.path, f.name),
          })),
        ]
      : []),
    ...(recentWorkspaces.length === 0 && recentFiles.length === 0
      ? [
          {
            label: <span style={{ color: 'var(--xivig-text-dim)', fontStyle: 'italic' }}>No Recent Items</span>,
          },
        ]
      : [
          { divider: true, label: '' },
          {
            label: 'Clear Recently Opened',
            action: () => clearRecentHistory(),
          },
          {
            label: 'More...',
            shortcut: 'Ctrl+R',
            action: () => useUIStore.getState().openProjectSwitcherModal(),
          },
        ]),
  ];

  const currentTheme = useSettingsStore((state) => state.settings.theme);
  const wordWrap = useSettingsStore((state) => state.settings.wordWrap);
  const updateSettings = useSettingsStore((state) => state.updateSettings);

  const isThemeActive = (themeId: string) => {
    if (currentTheme === themeId) return true;
    if (themeId === 'monokai' && currentTheme === 'monokai-pro') return true;
    if (themeId === 'monokai-pro' && currentTheme === 'monokai') return true;
    if (themeId === 'nord' && currentTheme === 'nord-frost') return true;
    if (themeId === 'nord-frost' && currentTheme === 'nord') return true;
    return false;
  };

  const themeSubmenuItems: MenuItem[] = [
    ...FEATURED_THEME_PILLS.map((pill) => {
      const active = isThemeActive(pill.id);
      return {
        label: (
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                backgroundColor: pill.pillText,
                border: `1px solid ${pill.pillBorder}`,
                flexShrink: 0,
                display: 'inline-block',
              }}
            />
            <span style={{ fontWeight: active ? 600 : 400, color: active ? 'var(--xivig-accent)' : 'inherit' }}>
              {pill.name}
            </span>
            {active && (
              <span style={{ marginLeft: 'auto', color: 'var(--xivig-accent)', display: 'flex', alignItems: 'center' }}>
                <Check size={13} strokeWidth={2.5} />
              </span>
            )}
          </span>
        ),
        action: () => updateSettings({ theme: pill.id }),
      };
    }),
    { divider: true, label: '' },
    {
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#6c8cff',
              border: '1px solid #2c313d',
              flexShrink: 0,
              display: 'inline-block',
            }}
          />
          <span style={{ fontWeight: currentTheme === 'xivig-dark' ? 600 : 400, color: currentTheme === 'xivig-dark' ? 'var(--xivig-accent)' : 'inherit' }}>
            XivCode Dark (Default)
          </span>
          {currentTheme === 'xivig-dark' && (
            <span style={{ marginLeft: 'auto', color: 'var(--xivig-accent)', display: 'flex', alignItems: 'center' }}>
              <Check size={13} strokeWidth={2.5} />
            </span>
          )}
        </span>
      ),
      action: () => updateSettings({ theme: 'xivig-dark' }),
    },
    {
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#ff7edb',
              border: '1px solid #463f63',
              flexShrink: 0,
              display: 'inline-block',
            }}
          />
          <span style={{ fontWeight: currentTheme === 'synthwave' ? 600 : 400, color: currentTheme === 'synthwave' ? 'var(--xivig-accent)' : 'inherit' }}>
            SynthWave '84
          </span>
          {currentTheme === 'synthwave' && (
            <span style={{ marginLeft: 'auto', color: 'var(--xivig-accent)', display: 'flex', alignItems: 'center' }}>
              <Check size={13} strokeWidth={2.5} />
            </span>
          )}
        </span>
      ),
      action: () => updateSettings({ theme: 'synthwave' }),
    },
    {
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#58a6ff',
              border: '1px solid #30363d',
              flexShrink: 0,
              display: 'inline-block',
            }}
          />
          <span style={{ fontWeight: currentTheme === 'github-dark' ? 600 : 400, color: currentTheme === 'github-dark' ? 'var(--xivig-accent)' : 'inherit' }}>
            GitHub Dark
          </span>
          {currentTheme === 'github-dark' && (
            <span style={{ marginLeft: 'auto', color: 'var(--xivig-accent)', display: 'flex', alignItems: 'center' }}>
              <Check size={13} strokeWidth={2.5} />
            </span>
          )}
        </span>
      ),
      action: () => updateSettings({ theme: 'github-dark' }),
    },
    {
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#268bd2',
              border: '1px solid #d3cfc5',
              flexShrink: 0,
              display: 'inline-block',
            }}
          />
          <span style={{ fontWeight: currentTheme === 'solarized-light' ? 600 : 400, color: currentTheme === 'solarized-light' ? 'var(--xivig-accent)' : 'inherit' }}>
            Solarized Light
          </span>
          {currentTheme === 'solarized-light' && (
            <span style={{ marginLeft: 'auto', color: 'var(--xivig-accent)', display: 'flex', alignItems: 'center' }}>
              <Check size={13} strokeWidth={2.5} />
            </span>
          )}
        </span>
      ),
      action: () => updateSettings({ theme: 'solarized-light' }),
    },
    { divider: true, label: '' },
    {
      label: (
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Palette size={13} color="var(--xivig-accent)" />
          <span>Theme Studio & Customizer...</span>
        </span>
      ),
      action: () => useUIStore.getState().openThemeEditor(),
    },
    {
      label: 'More Themes in Settings...',
      action: () => useEditorStore.getState().openSettings(),
    },
  ];

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: 'New File', shortcut: 'Ctrl+N', action: () => createNewDocument() },
      { label: 'New Scratch File...', shortcut: 'Ctrl+Shift+Alt+N', action: () => openScratchModal() },
      { label: 'Open File...', shortcut: 'Ctrl+O', action: handleOpenFile },
      { label: 'Open Folder...', shortcut: 'Ctrl+K Ctrl+O', action: handleOpenFolder },
      { label: 'Open Workspace from File...', action: handleOpenWorkspaceFromFile },
      {
        label: 'Open Recent',
        children: recentSubmenuItems,
      },
      { divider: true, label: '' },
      { label: 'Add Folder to Workspace...', action: handleAddFolderToWorkspace },
      { label: 'Save Workspace As...', action: handleSaveWorkspaceAs },
      { label: 'Duplicate Workspace', action: handleDuplicateWorkspace },
      { divider: true, label: '' },
      { label: 'Save', shortcut: 'Ctrl+S', action: handleSaveFile },
      { label: 'Save As...', shortcut: 'Ctrl+Shift+S', action: handleSaveAs },
      { divider: true, label: '' },
      {
        label: 'Close Tab',
        shortcut: 'Ctrl+W',
        action: () => {
          if (activeDoc && activeDoc.isDirty) {
            useUIStore.getState().openDirtyCloseModal(activeDoc.id);
          } else {
            closeDocument(activeDoc?.id);
          }
        },
      },
      {
        label: 'Close Other Tabs',
        action: () => closeOtherTabs(activeDoc?.id),
      },
      {
        label: 'Close Tabs to the Right',
        action: () => closeTabsToTheRight(activeDoc?.id),
      },
      {
        label: 'Close Saved Tabs',
        action: () => closeSavedTabs(),
      },
      {
        label: 'Close All Tabs',
        action: () => closeAllTabs(),
      },
      {
        label: 'Reopen Closed Tab',
        shortcut: 'Ctrl+Shift+T',
        action: () => reopenClosedTab(),
      },
      {
        label: 'Compare File (Diff)...',
        shortcut: 'Ctrl+Alt+D',
        action: () => useUIStore.getState().openDiffModal(),
      },
      {
        label: activeDoc?.isReadOnly ? 'Make Editable' : 'Toggle Read-Only Mode',
        action: () => activeDoc && useEditorStore.getState().toggleReadOnly(activeDoc.id),
      },
      {
        label: activeDoc?.isPinned ? 'Unpin Tab' : 'Pin Tab',
        action: () => activeDoc && useEditorStore.getState().togglePinTab(activeDoc.id),
      },
      { divider: true, label: '' },
      {
        label: 'Preferences: Settings',
        shortcut: 'Ctrl+,',
        action: () => useEditorStore.getState().openSettings(),
      },
      {
        label: 'Preferences: Key Bindings',
        shortcut: 'Ctrl+K Ctrl+S',
        action: openKeymapModal,
      },
      { divider: true, label: '' },
      { label: 'Exit', action: () => window.xivig?.closeWindow?.() },
    ],
    Edit: [
      {
        label: 'Undo',
        shortcut: 'Ctrl+Z',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            undo(view);
            view.focus();
          }
        },
      },
      {
        label: 'Redo',
        shortcut: 'Ctrl+Y',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            redo(view);
            view.focus();
          }
        },
      },
      { divider: true, label: '' },
      {
        label: 'Cut',
        shortcut: 'Ctrl+X',
        action: () => {
          const view = getActiveEditorView();
          if (view) cutEditorSelection(view);
        },
      },
      {
        label: 'Copy',
        shortcut: 'Ctrl+C',
        action: () => {
          const view = getActiveEditorView();
          if (view) copyEditorSelection(view);
        },
      },
      {
        label: 'Paste',
        shortcut: 'Ctrl+V',
        action: () => {
          const view = getActiveEditorView();
          if (view) pasteToEditor(view);
        },
      },
      { divider: true, label: '' },
      {
        label: 'Emmet: Expand Abbreviation',
        shortcut: 'Tab / Ctrl+E',
        action: () => {
          const view = getActiveEditorView();
          if (view && activeDoc) {
            expandEmmetCommand(
              view,
              resolveEmmetSyntaxAtPosition(
                activeDoc.language,
                activeDoc.name,
                view.state.doc.toString(),
                view.state.selection.main.head
              )
            );
          }
        },
      },
      {
        label: 'Emmet: Wrap with Abbreviation...',
        shortcut: 'Ctrl+Alt+W',
        action: () => useUIStore.getState().openWrapWithAbbreviation(),
      },
      { divider: true, label: '' },
      {
        label: 'Format Document',
        shortcut: 'Ctrl+Alt+B',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            if (activeDoc?.path) {
              formatDocumentWithLsp(view, activeDoc.path, 2, true, activeDoc.language).then((done) => {
                if (!done) {
                  import('../../utils/beautify').then((m) => m.beautifyActiveEditor(view));
                }
              });
            } else {
              import('../../utils/beautify').then((m) => m.beautifyActiveEditor(view));
            }
          }
        },
      },
      {
        label: 'Toggle Line Comment',
        shortcut: 'Ctrl+/',
        action: () => {
          const view = getActiveEditorView();
          if (view) smartToggleLineComment(view);
        },
      },
      {
        label: 'Toggle Block Comment',
        shortcut: 'Ctrl+Shift+/',
        action: () => {
          const view = getActiveEditorView();
          if (view) smartToggleBlockComment(view);
        },
      },
      { divider: true, label: '' },
      {
        label: 'Color Picker',
        shortcut: 'Ctrl+Alt+C',
        action: () => {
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
        },
      },
      {
        label: 'Insert Lorem Ipsum...',
        shortcut: 'Ctrl+Alt+L',
        action: () => useUIStore.getState().openLoremIpsumModal(),
      },
      { divider: true, label: '' },
      {
        label: 'Transform: UPPERCASE',
        shortcut: 'Ctrl+K Ctrl+U',
        action: () => {
          const view = getActiveEditorView();
          if (view) transformToUppercase(view);
        },
      },
      {
        label: 'Transform: lowercase',
        shortcut: 'Ctrl+K Ctrl+L',
        action: () => {
          const view = getActiveEditorView();
          if (view) transformToLowercase(view);
        },
      },
      {
        label: 'Transform: Title Case',
        action: () => {
          const view = getActiveEditorView();
          if (view) transformToTitleCaseCommand(view);
        },
      },
      {
        label: 'Transform: camelCase',
        action: () => {
          const view = getActiveEditorView();
          if (view) transformToCamelCaseCommand(view);
        },
      },
      {
        label: 'Transform: snake_case',
        action: () => {
          const view = getActiveEditorView();
          if (view) transformToSnakeCaseCommand(view);
        },
      },
      {
        label: 'Transform: kebab-case',
        action: () => {
          const view = getActiveEditorView();
          if (view) transformToKebabCaseCommand(view);
        },
      },
      { divider: true, label: '' },
      {
        label: 'Transpose Characters',
        shortcut: 'Ctrl+T',
        action: () => {
          const view = getActiveEditorView();
          if (view) transposeChars(view);
        },
      },
      {
        label: 'Transpose Words',
        shortcut: 'Ctrl+Alt+T',
        action: () => {
          const view = getActiveEditorView();
          if (view) transposeWordsCommand(view);
        },
      },
    ],
    Selection: [
      {
        label: 'Select All',
        shortcut: 'Ctrl+A',
        action: () => {
          const view = getActiveEditorView();
          if (view) selectAllEditor(view);
        },
      },
      {
        label: 'Select Next Occurrence',
        shortcut: 'Ctrl+D',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            selectNextOccurrence(view);
            view.focus();
          }
        },
      },
      {
        label: 'Select Line',
        shortcut: 'Ctrl+L',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            selectLine(view);
            view.focus();
          }
        },
      },
      {
        label: 'Expand Selection to Parent Syntax',
        shortcut: 'Ctrl+Shift+Space',
        action: () => {
          const view = getActiveEditorView();
          if (view) selectParentSyntax(view);
        },
      },
      {
        label: 'Jump to Matching Bracket',
        shortcut: 'Ctrl+M',
        action: () => {
          const view = getActiveEditorView();
          if (view) cursorMatchingBracket(view);
        },
      },
      {
        label: 'Select to Matching Bracket',
        shortcut: 'Ctrl+Shift+M',
        action: () => {
          const view = getActiveEditorView();
          if (view) selectMatchingBracket(view);
        },
      },
      { divider: true, label: '' },
      {
        label: 'Duplicate Line Down',
        shortcut: 'Ctrl+Shift+D',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            duplicateLineOrSelection(view);
            view.focus();
          }
        },
      },
      {
        label: 'Move Line Down',
        shortcut: 'Alt+Down',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            moveLineDown(view);
            view.focus();
          }
        },
      },
      {
        label: 'Move Line Up',
        shortcut: 'Alt+Up',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            moveLineUp(view);
            view.focus();
          }
        },
      },
      { divider: true, label: '' },
      {
        label: 'Toggle Line Comment',
        shortcut: 'Ctrl+/',
        action: () => {
          const view = getActiveEditorView();
          if (view) smartToggleLineComment(view);
        },
      },
      {
        label: 'Toggle Block Comment',
        shortcut: 'Ctrl+Shift+/',
        action: () => {
          const view = getActiveEditorView();
          if (view) smartToggleBlockComment(view);
        },
      },
      {
        label: 'Delete Line',
        shortcut: 'Ctrl+Shift+K',
        action: () => {
          const view = getActiveEditorView();
          if (view) {
            deleteLine(view);
            view.focus();
          }
        },
      },
      { divider: true, label: '' },
      {
        label: 'Sort Lines',
        shortcut: 'F9',
        action: () => {
          const view = getActiveEditorView();
          if (view) sortLines(false)(view);
        },
      },
      {
        label: 'Sort Lines (Case Sensitive)',
        shortcut: 'Ctrl+F9',
        action: () => {
          const view = getActiveEditorView();
          if (view) sortLines(true)(view);
        },
      },
      {
        label: 'Remove Duplicate Lines',
        action: () => {
          const view = getActiveEditorView();
          if (view) removeDuplicateLinesCommand(view);
        },
      },
      {
        label: 'Reverse Selected Lines',
        action: () => {
          const view = getActiveEditorView();
          if (view) reverseLinesCommand(view);
        },
      },
      {
        label: 'Trim Trailing Whitespace',
        action: () => {
          const view = getActiveEditorView();
          if (view) trimTrailingWhitespaceCommand(view);
        },
      },
    ],
    Find: [
      { label: 'Find...', shortcut: 'Ctrl+F', action: () => openSearchPanel('find') },
      {
        label: 'Find Next',
        shortcut: 'F3',
        action: () => {
          const view = getActiveEditorView();
          if (!view || !findNext(view)) {
            openSearchPanel('find');
          }
        },
      },
      {
        label: 'Find Previous',
        shortcut: 'Shift+F3',
        action: () => {
          const view = getActiveEditorView();
          if (!view || !findPrevious(view)) {
            openSearchPanel('find');
          }
        },
      },
      {
        label: 'Find All / Select Matches',
        shortcut: 'Alt+Enter',
        action: () => {
          const view = getActiveEditorView();
          if (view) selectSelectionMatches(view);
        },
      },
      { divider: true, label: '' },
      { label: 'Replace...', shortcut: 'Ctrl+H', action: () => openSearchPanel('replace') },
      { divider: true, label: '' },
      {
        label: 'Find in Files...',
        shortcut: 'Ctrl+Shift+F',
        action: () => {
          useFileStore.setState({ searchFolderFilter: null, activeSidebarView: 'search', isSidebarOpen: true });
        },
      },
      {
        label: 'Find in Current Folder...',
        action: () => {
          const folderPath = useFileStore.getState().currentFolderPath;
          useFileStore.setState({ searchFolderFilter: folderPath || null, activeSidebarView: 'search', isSidebarOpen: true });
        },
      },
      { divider: true, label: '' },
      {
        label: 'Find References',
        shortcut: 'Shift+F12',
        action: () => {
          const view = getActiveEditorView();
          if (view) findReferences(view);
        },
      },
      {
        label: 'Find Implementations',
        action: () => {
          const view = getActiveEditorView();
          if (view) findImplementations(view);
        },
      },
    ],
    Go: [
      {
        label: 'Back',
        shortcut: 'Alt+Left',
        action: () => navigationHistory.goBack(),
      },
      {
        label: 'Forward',
        shortcut: 'Alt+Right',
        action: () => navigationHistory.goForward(),
      },
      { divider: true, label: '' },
      { label: 'Go to File...', shortcut: 'Ctrl+P', action: openQuickOpen },
      {
        label: 'Go to Symbol in Document...',
        shortcut: 'Ctrl+R',
        action: () => useUIStore.getState().openQuickOpenWithMode('@'),
      },
      {
        label: 'Go to Symbol in Workspace...',
        shortcut: 'Ctrl+;',
        action: () => useUIStore.getState().openQuickOpenWithMode('#'),
      },
      {
        label: 'Go to Line/Column...',
        shortcut: 'Ctrl+G',
        action: () => useUIStore.getState().openQuickOpenWithMode(':'),
      },
      { divider: true, label: '' },
      {
        label: 'Go to Definition',
        shortcut: 'F12',
        action: () => {
          const view = getActiveEditorView();
          if (view) goToDefinition(view);
        },
      },
      {
        label: 'Go to Declaration',
        shortcut: 'Ctrl+F12',
        action: () => {
          const view = getActiveEditorView();
          if (view) goToDeclaration(view);
        },
      },
      {
        label: 'Go to Type Definition',
        action: () => {
          const view = getActiveEditorView();
          if (view) goToTypeDefinition(view);
        },
      },
      {
        label: 'Peek Definition',
        shortcut: 'Alt+F12',
        action: () => {
          const view = getActiveEditorView();
          if (view) peekDefinition(view);
        },
      },
      { divider: true, label: '' },
      {
        label: 'Rename Symbol',
        shortcut: 'F2',
        action: () => {
          const view = getActiveEditorView();
          if (view) renameSymbol(view);
        },
      },
    ],
    View: [
      { label: 'Toggle Live Web Preview', shortcut: 'Ctrl+K V', action: () => useEditorStore.getState().togglePreview('live-web') },
      { label: 'Toggle Markdown Live Preview', shortcut: 'Ctrl+Shift+V', action: () => useEditorStore.getState().togglePreview('markdown') },
      { label: 'Live Server: Toggle (Go Live)', action: () => useLiveServerStore.getState().toggleServer() },
      { label: 'Live Server: Open in Browser', action: () => useLiveServerStore.getState().openInBrowser() },
      { divider: true, label: '' },
      { label: 'Toggle Sidebar', shortcut: 'Ctrl+B', action: toggleSidebar },
      { label: 'Toggle Bottom Panel', shortcut: 'Ctrl+J / Ctrl+`', action: () => toggleBottomPanel() },
      { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: () => toggleBottomPanel('terminal') },
      { label: 'Toggle Problems Panel', action: () => toggleBottomPanel('problems') },
      { label: 'Toggle Output Panel', action: () => toggleBottomPanel('output') },
      { label: 'Toggle Minimap', action: toggleMinimap },
      {
        label: (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span>Word Wrap</span>
            {wordWrap && <Check size={12} strokeWidth={2.5} style={{ color: 'var(--xivig-accent)' }} />}
          </span>
        ),
        shortcut: 'Alt+Z',
        action: () => updateSettings({ wordWrap: !wordWrap }),
      },
      { label: 'Toggle Distraction-Free / Zen Mode', shortcut: 'Shift+F11', action: () => useUIStore.getState().toggleDistractionFree() },
      { label: 'Toggle Whitespace Characters', action: () => { const cur = useSettingsStore.getState().settings.renderWhitespace; useSettingsStore.getState().updateSettings({ renderWhitespace: cur === 'all' ? 'selection' : 'all' }); } },
      { label: 'Toggle Indentation Guides', action: () => { const cur = useSettingsStore.getState().settings.rainbowIndentGuides; useSettingsStore.getState().updateSettings({ rainbowIndentGuides: !cur }); } },
      { label: 'Toggle Font Ligatures', action: () => useSettingsStore.getState().toggleFontLigatures() },
      { divider: true, label: '' },
      { label: 'Layout: Single', shortcut: 'Alt+Shift+1', action: () => setSplitLayout('single') },
      { label: 'Layout: 2 Columns', shortcut: 'Alt+Shift+2', action: () => setSplitLayout('two-columns') },
      { label: 'Layout: 2 Rows', shortcut: 'Alt+Shift+3', action: () => setSplitLayout('two-rows') },
      { divider: true, label: '' },
      { label: 'Zoom In', shortcut: 'Ctrl+=', action: () => useSettingsStore.getState().zoomIn() },
      { label: 'Zoom Out', shortcut: 'Ctrl+-', action: () => useSettingsStore.getState().zoomOut() },
      { label: 'Reset Zoom', shortcut: 'Ctrl+0', action: () => useSettingsStore.getState().resetZoom() },
      { divider: true, label: '' },
      {
        label: 'Toggle Full Screen',
        shortcut: 'F11',
        action: () => {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          } else {
            document.documentElement.requestFullscreen().catch(() => {});
          }
        },
      },
    ],
    Tools: [
      {
        label: 'Command Palette...',
        shortcut: 'Ctrl+Shift+P',
        action: openCommandPalette,
      },
      {
        label: 'Theme Selection',
        children: themeSubmenuItems,
      },
      { divider: true, label: '' },
      {
        label: 'Build',
        shortcut: 'Ctrl+Shift+B / F7',
        action: () => useBuildStore.getState().executeBuild(),
      },
      {
        label: 'Build With...',
        shortcut: 'Config',
        action: openBuildSystemModal,
      },
      {
        label: 'Cancel Build',
        action: () => useBuildStore.getState().stopBuild(),
      },
      { divider: true, label: '' },
      {
        label: 'Extensions',
        shortcut: 'Ctrl+Shift+X',
        action: () => setActiveSidebarView('extensions'),
      },
      {
        label: 'Developer Productivity Toolbox...',
        shortcut: 'Ctrl+Alt+T',
        action: () => useUIStore.getState().openDevToolbox(),
      },
      {
        label: 'Formatting & Code Quality...',
        action: () => useUIStore.getState().openFormattingModal(),
      },
      { divider: true, label: '' },
      {
        label: 'Language Servers (LSP)...',
        action: () => useLspStore.getState().openModal(),
      },
      {
        label: 'Restart Active Language Server',
        action: () => {
          const active = useLspStore.getState().activeServer;
          if (active) useLspStore.getState().restartServer(active.id);
        },
      },
      {
        label: 'Organize Imports',
        shortcut: 'Shift+Alt+O',
        action: () => {
          const view = getActiveEditorView();
          if (view && activeDoc?.path) {
            organizeImports(view, activeDoc.path, activeDoc.language);
          }
        },
      },
      {
        label: 'Code Actions / Quick Fix',
        shortcut: 'Ctrl+.',
        action: () => {
          const view = getActiveEditorView();
          if (view && activeDoc?.path) {
            requestLspCodeActions(view, activeDoc.path, activeDoc.language).then((actions) => {
              if (actions.length > 0) executeLspCodeAction(view, actions[0]);
            });
          }
        },
      },
    ],
    Project: [
      {
        label: 'Open Project...',
        action: handleOpenWorkspaceFromFile,
      },
      {
        label: 'Switch Project...',
        action: () => useUIStore.getState().openProjectSwitcherModal(),
      },
      {
        label: 'Quick Switch Project...',
        action: () => useUIStore.getState().openProjectSwitcherModal(),
      },
      {
        label: 'Open Recent',
        children: recentProjectsSubmenuItems,
      },
      { divider: true, label: '' },
      {
        label: 'Save Project As...',
        action: handleSaveWorkspaceAs,
      },
      {
        label: 'Close Project',
        disabled: !hasOpenProject,
        action: handleCloseProject,
      },
      {
        label: 'Edit Project',
        disabled: !currentWorkspaceFile,
        action: handleEditProject,
      },
      { divider: true, label: '' },
      {
        label: 'New Workspace for Project',
        disabled: !hasOpenProject,
        action: handleDuplicateWorkspace,
      },
      {
        label: 'Save Workspace As...',
        action: handleSaveWorkspaceAs,
      },
      { divider: true, label: '' },
      {
        label: 'Add Folder to Project...',
        action: handleAddFolderToWorkspace,
      },
      {
        label: 'Remove all Folders from Project',
        disabled: !hasOpenFolders,
        action: handleRemoveAllFolders,
      },
      {
        label: 'Refresh Folders',
        disabled: !hasOpenFolders,
        action: () => refreshCurrentFolder(),
      },
    ],
    Help: [
      {
        label: 'Welcome',
        action: () => useEditorStore.getState().openWelcomeDocument(),
      },
      {
        label: 'Documentation',
        action: () => window.open('https://github.com/xivig/xivig-text-editor#readme', '_blank'),
      },
      {
        label: 'Report a Bug',
        action: () => window.open('https://github.com/xivig/xivig-text-editor/issues/new/choose', '_blank'),
      },
      {
        label: 'X (formerly Twitter)',
        action: () => window.open('https://x.com', '_blank'),
      },
      { divider: true, label: '' },
      {
        label: 'Indexing Status...',
        action: openIndexingStatusModal,
      },
      { divider: true, label: '' },
      {
        label: 'Remove License',
        action: openRemoveLicenseModal,
      },
      { divider: true, label: '' },
      {
        label: 'Check for Updates...',
        action: openUpdateCheckModal,
      },
      {
        label: 'Changelog...',
        action: () => window.open('https://github.com/xivig/xivig-text-editor/releases', '_blank'),
      },
      {
        label: (
          <span>
            <u>A</u>bout XivCode
          </span>
        ),
        action: openAboutModal,
      },
    ],
  };

  return (
    <nav ref={menubarRef} style={menubarContainerStyle}>
      {Object.entries(menus).map(([menuName, items]) => {
        const isOpen = openMenu === menuName;
        return (
          <div key={menuName} style={{ position: 'relative' }}>
            <button
              onClick={() => setOpenMenu(isOpen ? null : menuName)}
              onMouseEnter={() => {
                if (openMenu !== null) setOpenMenu(menuName);
              }}
              style={{
                ...menuTriggerStyle,
                backgroundColor: isOpen ? 'var(--xivig-surface)' : 'transparent',
                color: isOpen ? 'var(--xivig-text)' : 'var(--xivig-text-muted)',
              }}
            >
              {menuName}
            </button>

            {isOpen && (
              <div style={dropdownStyle}>
                {items.map((item, idx) => {
                  if (item.divider) {
                    return <div key={idx} style={dividerStyle} />;
                  }

                  const hasChildren = Boolean(item.children && item.children.length > 0);
                  const isSubmenuOpen = activeSubmenuIdx === idx;

                  return (
                    <div
                      key={idx}
                      style={{ position: 'relative' }}
                      onMouseEnter={() => {
                        if (hasChildren) {
                          setActiveSubmenuIdx(idx);
                        } else {
                          setActiveSubmenuIdx(null);
                        }
                      }}
                    >
                      <button
                        disabled={item.disabled}
                        onClick={() => {
                          if (item.disabled) return;
                          if (hasChildren) {
                            setActiveSubmenuIdx(isSubmenuOpen ? null : idx);
                          } else {
                            setOpenMenu(null);
                            setActiveSubmenuIdx(null);
                            item.action?.();
                          }
                        }}
                        style={{
                          ...dropdownItemStyle,
                          backgroundColor: isSubmenuOpen ? '#383b42' : 'transparent',
                          color: item.disabled ? '#6b7280' : isSubmenuOpen ? '#ffffff' : '#c9ccd3',
                          cursor: item.disabled ? 'default' : 'pointer',
                          opacity: item.disabled ? 0.6 : 1,
                        }}
                        onMouseEnter={(e) => {
                          if (item.disabled) return;
                          e.currentTarget.style.backgroundColor = '#383b42';
                          e.currentTarget.style.color = '#ffffff';
                        }}
                        onMouseLeave={(e) => {
                          if (item.disabled) return;
                          if (!isSubmenuOpen) {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            e.currentTarget.style.color = '#c9ccd3';
                          }
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>{item.label}</span>
                        {hasChildren ? (
                          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', opacity: 0.7 }}>
                            <ChevronRight size={13} />
                          </span>
                        ) : item.shortcut ? (
                          <span style={shortcutStyle}>{item.shortcut}</span>
                        ) : null}
                      </button>

                      {/* Nested Flyout Submenu */}
                      {hasChildren && isSubmenuOpen && (
                        <div
                          style={submenuDropdownStyle}
                          onMouseLeave={() => setActiveSubmenuIdx(null)}
                        >
                          {item.children!.map((subItem, subIdx) => {
                            if (subItem.divider) {
                              return <div key={subIdx} style={dividerStyle} />;
                            }
                            return (
                              <button
                                key={subIdx}
                                disabled={subItem.disabled}
                                onClick={() => {
                                  if (subItem.disabled) return;
                                  setOpenMenu(null);
                                  setActiveSubmenuIdx(null);
                                  subItem.action?.();
                                }}
                                style={{
                                  ...dropdownItemStyle,
                                  cursor: subItem.disabled ? 'default' : 'pointer',
                                  opacity: subItem.disabled ? 0.6 : 1,
                                }}
                                onMouseEnter={(e) => {
                                  if (subItem.disabled) return;
                                  e.currentTarget.style.backgroundColor = '#383b42';
                                  e.currentTarget.style.color = '#ffffff';
                                }}
                                onMouseLeave={(e) => {
                                  if (subItem.disabled) return;
                                  e.currentTarget.style.backgroundColor = 'transparent';
                                  e.currentTarget.style.color = '#c9ccd3';
                                }}
                              >
                                <span>{subItem.label}</span>
                                {subItem.shortcut && (
                                  <span style={shortcutStyle}>{subItem.shortcut}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
};

const menubarContainerStyle: React.CSSProperties = {
  height: 'var(--xivig-menubar-height)',
  backgroundColor: 'var(--xivig-activity-bar)',
  display: 'flex',
  alignItems: 'center',
  paddingLeft: '8px',
  borderBottom: '1px solid var(--xivig-border-subtle)',
  position: 'relative',
  zIndex: 100,
};

const menuTriggerStyle: React.CSSProperties = {
  padding: '4px 8px',
  borderRadius: '3px',
  fontSize: '12px',
  fontWeight: 400,
  transition: 'background-color 0.1s ease',
};

const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: '100%',
  left: 0,
  minWidth: '260px',
  width: 'max-content',
  maxWidth: '450px',
  backgroundColor: '#212224',
  border: '1px solid #383a40',
  borderRadius: '4px',
  padding: '4px 0',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.6)',
  zIndex: 1000,
  whiteSpace: 'nowrap',
};

const dropdownItemStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '6px 14px',
  fontSize: '12px',
  textAlign: 'left',
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  color: '#c9ccd3',
  fontFamily: 'inherit',
  whiteSpace: 'nowrap',
  gap: '28px',
  boxSizing: 'border-box',
};

const shortcutStyle: React.CSSProperties = {
  fontSize: '11px',
  color: 'var(--xivig-text-dim)',
  marginLeft: 'auto',
  paddingLeft: '20px',
  flexShrink: 0,
  whiteSpace: 'nowrap',
};

const dividerStyle: React.CSSProperties = {
  height: '1px',
  backgroundColor: '#35373d',
  margin: '4px 0',
};

const submenuDropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: '-4px',
  left: 'calc(100% - 2px)',
  minWidth: '240px',
  width: 'max-content',
  maxWidth: '420px',
  backgroundColor: '#212224',
  border: '1px solid #383a40',
  borderRadius: '4px',
  padding: '4px 0',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.7)',
  zIndex: 1010,
  whiteSpace: 'nowrap',
};
