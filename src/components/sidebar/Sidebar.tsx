import React, { useState, useMemo, useEffect, Suspense, lazy } from 'react';
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  ChevronRight,
  ChevronDown,
  FolderPlus,
  FilePlus,
  RefreshCw,
  Clock,
  Trash2,
  X,
  Plus,
  Minus,
  RotateCcw,
  FoldVertical,
  Filter,
  GitBranch,
  DownloadCloud,
  UploadCloud,
  Archive,
} from 'lucide-react';
import { useFileStore } from '../../stores/fileStore';
import { useGitStore } from '../../stores/gitStore';
import { useEditorStore } from '../../stores/editorStore';
import { useUIStore } from '../../stores/uiStore';
import { FileItem } from '../../types/editor';
import { FileIcon, FolderIcon } from '../common/FileIcon';
const ExtensionsView = lazy(() => import('../extensions/ExtensionsView').then((m) => ({ default: m.ExtensionsView })));
const ProjectSearchView = lazy(() => import('../search/ProjectSearchView').then((m) => ({ default: m.ProjectSearchView })));
const DebugPanel = lazy(() => import('../debug/DebugPanel').then((m) => ({ default: m.DebugPanel })));
const WebToolkitPanel = lazy(() => import('../webToolkit/WebToolkitPanel').then((m) => ({ default: m.WebToolkitPanel })));
const AiAssistantPanel = lazy(() => import('../ai/AiAssistantPanel').then((m) => ({ default: m.AiAssistantPanel })));
import { FileContextMenu, ContextMenuTarget } from '../common/FileContextMenu';
import {
  handleDropTransfer,
  isSupportedDragPayload,
  XIVIG_FILE_MIME,
} from '../../utils/dropHandler';

function filterFileTree(items: FileItem[], query: string): FileItem[] {
  if (!query.trim()) return items;
  const q = query.trim().toLowerCase();

  function itemMatches(item: FileItem): FileItem | null {
    if (item.isDirectory) {
      const filteredChildren = (item.children || [])
        .map(itemMatches)
        .filter((child): child is FileItem => child !== null);
      if (item.name.toLowerCase().includes(q) || filteredChildren.length > 0) {
        return {
          ...item,
          isExpanded: true,
          children: filteredChildren,
        };
      }
      return null;
    }
    if (item.name.toLowerCase().includes(q)) {
      return item;
    }
    return null;
  }

  return items.map(itemMatches).filter((item): item is FileItem => item !== null);
}

/**
 * Splits a filename into base name and extension, preserving compound extensions like `.blade.php`
 * and keeping dotfiles like `.env` or `.gitignore` intact without a separate extension.
 */
function splitFileNameForDuplicate(name: string): { baseName: string; ext: string } {
  const lower = name.toLowerCase();
  if (lower.endsWith('.blade.php') && name.length > '.blade.php'.length) {
    return {
      baseName: name.slice(0, -'.blade.php'.length),
      ext: name.slice(-'.blade.php'.length),
    };
  }
  const lastDotIndex = name.lastIndexOf('.');
  if (lastDotIndex > 0) {
    return {
      baseName: name.slice(0, lastDotIndex),
      ext: name.slice(lastDotIndex),
    };
  }
  return { baseName: name, ext: '' };
}

function normalizeTreePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '');
}

function getParentDir(p: string): string {
  const norm = normalizeTreePath(p);
  const idx = norm.lastIndexOf('/');
  if (idx <= 0) return norm;
  // Preserve Windows drive root e.g. C:/
  if (idx === 2 && /^[A-Za-z]:/.test(norm)) return norm.slice(0, 3);
  return norm.slice(0, idx);
}

function isInternalSidebarDrag(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  return Array.from(dataTransfer.types || []).includes(XIVIG_FILE_MIME);
}

export const Sidebar: React.FC = () => {
  const isSidebarOpen = useFileStore((state) => state.isSidebarOpen);
  const activeView = useFileStore((state) => state.activeSidebarView);
  const currentFolderName = useFileStore((state) => state.currentFolderName);
  const currentFolderPath = useFileStore((state) => state.currentFolderPath);
  const fileTree = useFileStore((state) => state.fileTree);
  const workspaceFolders = useFileStore((state) => state.workspaceFolders);
  const workspaceTrees = useFileStore((state) => state.workspaceTrees);
  const removeWorkspaceFolder = useFileStore((state) => state.removeWorkspaceFolder);
  const recentWorkspaces = useFileStore((state) => state.recentWorkspaces);
  const recentFiles = useFileStore((state) => state.recentFiles);
  const setCurrentFolder = useFileStore((state) => state.setCurrentFolder);
  const refreshCurrentFolder = useFileStore((state) => state.refreshCurrentFolder);
  const toggleFolderExpanded = useFileStore((state) => state.toggleFolderExpanded);
  const setFolderChildren = useFileStore((state) => state.setFolderChildren);
  const collapseAllFolders = useFileStore((state) => state.collapseAllFolders);
  const fileFilterQuery = useFileStore((state) => state.fileFilterQuery);
  const setFileFilterQuery = useFileStore((state) => state.setFileFilterQuery);
  const gitChanges = useFileStore((state) => state.gitChanges);
  const isGitRepo = useFileStore((state) => state.isGitRepo);
  const commitGitChanges = useFileStore((state) => state.commitGitChanges);
  const loadGitStatus = useFileStore((state) => state.loadGitStatus);
  const stageGitFile = useFileStore((state) => state.stageGitFile);
  const unstageGitFile = useFileStore((state) => state.unstageGitFile);
  const stageAllGit = useFileStore((state) => state.stageAllGit);
  const unstageAllGit = useFileStore((state) => state.unstageAllGit);
  const discardGitFile = useFileStore((state) => state.discardGitFile);

  // Extended Git store
  const branches = useGitStore((state) => state.branches);
  const currentBranch = useGitStore((state) => state.currentBranch);
  const loadBranches = useGitStore((state) => state.loadBranches);
  const switchBranch = useGitStore((state) => state.switchBranch);
  const createBranch = useGitStore((state) => state.createBranch);
  const remotePull = useGitStore((state) => state.remotePull);
  const remotePush = useGitStore((state) => state.remotePush);
  const saveStash = useGitStore((state) => state.saveStash);
  const isAmending = useGitStore((state) => state.isAmending);
  const setIsAmending = useGitStore((state) => state.setIsAmending);
  const cycleCommitHistory = useGitStore((state) => state.cycleCommitHistory);

  const openDocument = useEditorStore((state) => state.openDocument);
  const createNewDocument = useEditorStore((state) => state.createNewDocument);

  // New file / folder inline prompt modal state
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const [promptType, setPromptType] = useState<'file' | 'folder'>('file');
  const [promptTargetDir, setPromptTargetDir] = useState<string>('');
  const [promptInput, setPromptInput] = useState<string>('');
  const [commitMessage, setCommitMessage] = useState('');
  const [isCommitting, setIsCommitting] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    target: ContextMenuTarget;
    source?: 'sidebar' | 'sidebar-empty';
  } | null>(null);
  const [renameTarget, setRenameTarget] = useState<ContextMenuTarget | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [duplicateTarget, setDuplicateTarget] = useState<ContextMenuTarget | null>(null);
  const [duplicateBaseInput, setDuplicateBaseInput] = useState('');
  const [duplicateExt, setDuplicateExt] = useState('');
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [isDragOverSidebar, setIsDragOverSidebar] = useState(false);
  const [dragOverDirPath, setDragOverDirPath] = useState<string | null>(null);
  const [focusedPath, setFocusedPath] = useState<string | null>(null);
  const [collapsedRoots, setCollapsedRoots] = useState<Record<string, boolean>>({});
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('xivig-sidebar-width'));
      if (Number.isFinite(saved) && saved >= 160 && saved <= 600) return saved;
    } catch {}
    return 250;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const dragCounterRef = React.useRef(0);
  const draggedItemRef = React.useRef<{ path: string; name: string; isDirectory: boolean } | null>(null);
  const duplicateInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (duplicateTarget && duplicateInputRef.current) {
      duplicateInputRef.current.focus();
      duplicateInputRef.current.select();
    }
  }, [duplicateTarget]);

  useEffect(() => {
    if (activeView === 'git' && isGitRepo) {
      loadBranches();
    }
  }, [activeView, isGitRepo]);

  const visibleTree = useMemo(() => {
    return filterFileTree(fileTree, fileFilterQuery);
  }, [fileTree, fileFilterQuery]);

  // Flat list of currently visible Explorer rows for keyboard navigation (ArrowUp/Down/Left/Right, Enter, F2, Delete)
  const flattenedVisibleItems = useMemo(() => {
    const out: FileItem[] = [];
    const walk = (items: FileItem[]) => {
      for (const item of items) {
        out.push(item);
        if (item.isDirectory && item.isExpanded && item.children && item.children.length > 0) {
          walk(item.children);
        }
      }
    };
    if (workspaceFolders.length > 1) {
      for (const wf of workspaceFolders) {
        if (collapsedRoots[wf.path]) continue;
        const raw = currentFolderPath === wf.path ? fileTree : workspaceTrees[wf.path] || [];
        walk(filterFileTree(raw, fileFilterQuery));
      }
    } else {
      walk(visibleTree);
    }
    return out;
  }, [visibleTree, workspaceFolders, workspaceTrees, currentFolderPath, fileTree, fileFilterQuery, collapsedRoots]);

  // O(1) lookup map for Git status badges instead of O(N*M) scan per render
  const gitChangeByPath = useMemo(() => {
    const map = new Map<string, (typeof gitChanges)[number]>();
    if (!gitChanges.length) return map;
    const normRoot = currentFolderPath ? currentFolderPath.replace(/\\/g, '/').replace(/\/+$/, '') : '';
    for (const change of gitChanges) {
      const relNorm = change.path.replace(/\\/g, '/').replace(/^\/+/, '');
      if (normRoot) {
        map.set(`${normRoot}/${relNorm}`.toLowerCase(), change);
      }
      map.set(relNorm.toLowerCase(), change);
    }
    return map;
  }, [gitChanges, currentFolderPath]);

  if (!isSidebarOpen) return null;

  const handleOpenFolderDialog = async () => {
    if (window.xivig?.openFolderDialog) {
      const res = await window.xivig.openFolderDialog();
      if (!res.canceled && res.folderPath && res.files) {
        setCurrentFolder(res.folderPath, res.files, { resetMultiRoot: true });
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

  const handleCreatePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || !window.xivig?.createFileOrFolder) return;

    const baseDir = promptTargetDir || currentFolderPath;
    if (!baseDir) return;

    const cleanBase = baseDir.replace(/[/\\]+$/, '');
    const cleanInput = promptInput.trim().replace(/^[/\\]+/, '');
    const targetPath = `${cleanBase}/${cleanInput}`;
    const res = await window.xivig.createFileOrFolder(targetPath, promptType === 'folder');

    if (res.success) {
      setIsPromptOpen(false);
      setPromptInput('');
      const targetNameToOpen = cleanInput.split(/[/\\]/).pop() || cleanInput;
      await refreshCurrentFolder(targetPath);

      if (promptType === 'file') {
        openDocument({
          path: targetPath,
          name: targetNameToOpen,
          content: '',
          language: targetNameToOpen,
        });
      }
    } else {
      alert(`Failed to create ${promptType}: ${res.error}`);
    }
  };

  const handleDeleteItem = async (e: React.MouseEvent, item: FileItem) => {
    e.stopPropagation();
    const confirmed = confirm(`Are you sure you want to delete "${item.name}"?`);
    if (confirmed && window.xivig?.deleteFileOrFolder) {
      const res = await window.xivig.deleteFileOrFolder(item.path);
      if (res.success) {
        await refreshCurrentFolder();
      } else {
        alert(`Failed to delete: ${res.error}`);
      }
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !window.xivig?.renameFileOrFolder) return;

    const trimmed = renameInput.trim();
    if (!trimmed) {
      setRenameError('Please enter a name.');
      return;
    }
    if (trimmed === '.' || trimmed === '..' || /[/\\]/.test(trimmed)) {
      setRenameError('Enter a valid name without path separators.');
      return;
    }
    if (trimmed === renameTarget.name) {
      setRenameTarget(null);
      setRenameInput('');
      setRenameError(null);
      return;
    }

    const parentDir = getParentDir(renameTarget.path);
    const newPath = `${parentDir}/${trimmed}`;
    const res = await window.xivig.renameFileOrFolder(renameTarget.path, newPath);
    if (res.success) {
      useEditorStore.getState().updateMovedPaths(renameTarget.path, newPath, Boolean(renameTarget.isDirectory));
      setRenameTarget(null);
      setRenameInput('');
      setRenameError(null);
      await refreshCurrentFolder(newPath);
    } else {
      setRenameError(res.error || 'Rename failed.');
    }
  };

  const handleDuplicateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duplicateTarget || !window.xivig?.duplicateFile) return;

    let rawBase = duplicateBaseInput.trim();
    if (!rawBase) {
      setDuplicateError('Please enter a file name.');
      return;
    }

    // If user typed the extension themselves, strip it so we don't double it (e.g. foo.php.php)
    if (duplicateExt && rawBase.toLowerCase().endsWith(duplicateExt.toLowerCase())) {
      rawBase = rawBase.slice(0, -duplicateExt.length).trim();
    }

    if (!rawBase || /[/\\]/.test(rawBase)) {
      setDuplicateError('Enter a valid file name without path separators.');
      return;
    }

    const newFilename = `${rawBase}${duplicateExt}`;
    const parentDir = getParentDir(duplicateTarget.path);
    const newPath = `${parentDir}/${newFilename}`;

    const res = await window.xivig.duplicateFile(duplicateTarget.path, newPath);
    if (res.success) {
      setDuplicateTarget(null);
      setDuplicateBaseInput('');
      setDuplicateExt('');
      setDuplicateError(null);
      await refreshCurrentFolder(newPath);
      if (window.xivig?.readFile) {
        const readRes = await window.xivig.readFile(newPath);
        if (readRes.success && readRes.content !== undefined) {
          openDocument({
            path: newPath,
            name: newFilename,
            content: readRes.content,
            language: newFilename,
          });
        }
      }
    } else {
      setDuplicateError(res.error || 'Failed to duplicate file.');
    }
  };

  const canMoveItemToDir = (
    source: { path: string; isDirectory: boolean },
    targetDir: string
  ): boolean => {
    const srcNorm = normalizeTreePath(source.path);
    const destNorm = normalizeTreePath(targetDir);
    if (!srcNorm || !destNorm) return false;
    const srcParent = getParentDir(srcNorm);
    // Already in this directory
    if (srcParent.toLowerCase() === destNorm.toLowerCase()) return false;
    // Cannot move a folder into itself or one of its descendants
    if (source.isDirectory) {
      if (srcNorm.toLowerCase() === destNorm.toLowerCase()) return false;
      if (destNorm.toLowerCase().startsWith(`${srcNorm.toLowerCase()}/`)) return false;
    }
    return true;
  };

  const moveDraggedItemToDir = async (
    dataTransfer: DataTransfer,
    targetDir: string
  ): Promise<boolean> => {
    let source = draggedItemRef.current;
    if (!source) {
      const raw = dataTransfer.getData(XIVIG_FILE_MIME);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.path && parsed?.name) {
            source = {
              path: parsed.path,
              name: parsed.name,
              isDirectory: Boolean(parsed.isDirectory),
            };
          }
        } catch {}
      }
    }

    if (!source || !window.xivig?.renameFileOrFolder) return false;
    if (!canMoveItemToDir(source, targetDir)) return false;

    const cleanDestDir = normalizeTreePath(targetDir);
    const destPath = `${cleanDestDir}/${source.name}`;
    const res = await window.xivig.renameFileOrFolder(source.path, destPath);
    if (res.success) {
      useEditorStore.getState().updateMovedPaths(source.path, destPath, source.isDirectory);
      await refreshCurrentFolder(destPath);
      return true;
    }
    alert(`Failed to move "${source.name}": ${res.error || 'Unknown error'}`);
    return false;
  };

  const handleFileClick = async (item: FileItem) => {
    if (item.isDirectory) {
      toggleFolderExpanded(item.path);

      if (!item.isExpanded && (!item.children || item.children.length === 0)) {
        if (window.xivig?.readDir) {
          const res = await window.xivig.readDir(item.path);
          if (res.success && res.items) {
            const children: FileItem[] = res.items
              .map((c) => ({
                id: c.path,
                name: c.name,
                path: c.path,
                isDirectory: c.isDirectory,
                extension: c.name.includes('.') ? c.name.split('.').pop() : undefined,
                isExpanded: false,
                children: c.isDirectory ? [] : undefined,
              }))
              .sort((a, b) => {
                if (a.isDirectory && !b.isDirectory) return -1;
                if (!a.isDirectory && b.isDirectory) return 1;
                return a.name.localeCompare(b.name);
              });
            setFolderChildren(item.path, children);
          }
        }
      }
    } else {
      if (window.xivig?.readFile) {
        const res = await window.xivig.readFile(item.path);
        if (res.success && res.content !== undefined) {
          // If only welcome-tab was open, close it
          const currentDocs = useEditorStore.getState().documents;
          if (currentDocs.length === 1 && currentDocs[0].id === 'welcome-tab') {
            useEditorStore.getState().closeDocument('welcome-tab');
          }
          openDocument({
            path: item.path,
            name: item.name,
            content: res.content,
            language: item.name,
            encoding: res.encoding,
          });
        } else if (!res.success && res.error) {
          console.warn('[Sidebar] Failed to read file:', res.error);
        }
      }
    }
  };

  const renderTree = (items: FileItem[], depth = 0) => {
    return items.map((item) => {
      const paddingLeft = 14 + depth * 14;
      const isFocused = focusedPath === item.path;
      const targetDirForItem = item.isDirectory ? item.path : getParentDir(item.path);
      const isDropTarget =
        dragOverDirPath !== null &&
        normalizeTreePath(dragOverDirPath).toLowerCase() === normalizeTreePath(targetDirForItem).toLowerCase() &&
        item.isDirectory;

      return (
        <div
          key={item.path}
          className="tree-row-wrapper"
          style={{ position: 'relative' }}
          onDragOver={(e) => {
            if (!draggedItemRef.current && !isInternalSidebarDrag(e.dataTransfer)) return;
            const source = draggedItemRef.current;
            if (source && !canMoveItemToDir(source, targetDirForItem)) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'move';
            if (item.isDirectory) {
              setDragOverDirPath(item.path);
            } else {
              setDragOverDirPath(targetDirForItem);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              if (
                dragOverDirPath &&
                normalizeTreePath(dragOverDirPath).toLowerCase() === normalizeTreePath(targetDirForItem).toLowerCase()
              ) {
                setDragOverDirPath(null);
              }
            }
          }}
          onDrop={async (e) => {
            if (!draggedItemRef.current && !isInternalSidebarDrag(e.dataTransfer)) return;
            e.preventDefault();
            e.stopPropagation();
            setDragOverDirPath(null);
            setIsDragOverSidebar(false);
            dragCounterRef.current = 0;
            await moveDraggedItemToDir(e.dataTransfer, targetDirForItem);
            draggedItemRef.current = null;
          }}
        >
          <div
            data-tree-path={item.path}
            draggable
            onDragStart={(e) => {
              const payload = { path: item.path, name: item.name, isDirectory: item.isDirectory };
              draggedItemRef.current = payload;
              e.dataTransfer.setData(XIVIG_FILE_MIME, JSON.stringify(payload));
              e.dataTransfer.setData('text/plain', item.path);
              e.dataTransfer.effectAllowed = 'copyMove';
            }}
            onDragEnd={() => {
              draggedItemRef.current = null;
              setDragOverDirPath(null);
              setIsDragOverSidebar(false);
              dragCounterRef.current = 0;
            }}
            onClick={() => {
              setFocusedPath(item.path);
              handleFileClick(item);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setFocusedPath(item.path);
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                target: { name: item.name, path: item.path, isDirectory: item.isDirectory },
                source: 'sidebar',
              });
            }}
            style={{
              ...treeItemStyle,
              paddingLeft: `${paddingLeft}px`,
              backgroundColor: isDropTarget
                ? 'rgba(108, 140, 255, 0.22)'
                : isFocused
                ? 'var(--xivig-surface-hover)'
                : undefined,
              outline: isDropTarget
                ? '1px solid var(--xivig-accent, #6c8cff)'
                : isFocused
                ? '1px solid rgba(108, 140, 255, 0.45)'
                : undefined,
            }}
            onMouseEnter={(e) => {
              if (!isDropTarget && !isFocused) {
                e.currentTarget.style.backgroundColor = 'var(--xivig-surface-hover)';
              }
              const btns = e.currentTarget.querySelectorAll('.item-action-btn');
              btns.forEach((btn: any) => (btn.style.display = 'flex'));
            }}
            onMouseLeave={(e) => {
              if (!isDropTarget && !isFocused) {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
              const btns = e.currentTarget.querySelectorAll('.item-action-btn');
              btns.forEach((btn: any) => (btn.style.display = 'none'));
            }}
          >
            {item.isDirectory ? (
              <>
                <span style={chevronIconStyle}>
                  {item.isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </span>
                <span style={folderIconStyle}>
                  <FolderIcon folderName={item.name} isOpen={item.isExpanded} size={14} />
                </span>
              </>
            ) : (
              <>
                <span style={{ width: '13px' }} />
                <span style={fileIconStyle}>
                  <FileIcon filename={item.name} size={14} />
                </span>
              </>
            )}
            <span style={itemNameStyle}>{item.name}</span>

            {/* Git status badge (O(1) lookup) */}
            {!item.isDirectory && gitChangeByPath.size > 0 && (() => {
              const change = gitChangeByPath.get(item.path.replace(/\\/g, '/').toLowerCase());
              if (!change) return null;
              const color = change.status === 'M' ? '#e6ad45' : change.status === 'D' ? '#ef6464' : '#35b779';
              return (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    color,
                    marginRight: '6px',
                    padding: '1px 4px',
                  }}
                  title={`Git: ${change.status === 'M' ? 'Modified' : change.status === 'D' ? 'Deleted' : 'Untracked/Added'}`}
                >
                  {change.status === '?' ? 'U' : change.status}
                </span>
              );
            })()}

            {/* Tree item quick action buttons */}
            <div
              className="item-actions-group"
              style={{
                position: 'absolute',
                right: '6px',
                top: '3px',
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              {item.isDirectory && (
                <>
                  <button
                    className="item-action-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPromptType('file');
                      setPromptTargetDir(item.path);
                      setIsPromptOpen(true);
                    }}
                    title={`New File inside ${item.name}`}
                    style={treeActionBtnStyle}
                  >
                    <FilePlus size={12} />
                  </button>
                  <button
                    className="item-action-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPromptType('folder');
                      setPromptTargetDir(item.path);
                      setIsPromptOpen(true);
                    }}
                    title={`New Folder inside ${item.name}`}
                    style={treeActionBtnStyle}
                  >
                    <FolderPlus size={12} />
                  </button>
                </>
              )}
              <button
                className="item-action-btn item-action-delete"
                onClick={(e) => handleDeleteItem(e, item)}
                title={`Delete ${item.name}`}
                style={treeActionBtnStyle}
              >
                <Trash2 size={11} />
              </button>
            </div>
          </div>

          {item.isDirectory && item.isExpanded && item.children && (
            <div>{renderTree(item.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  const handleSidebarBlankContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeView !== 'explorer') return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      target: {
        name: currentFolderName || '',
        path: currentFolderPath || '',
        isDirectory: Boolean(currentFolderPath),
      },
      source: 'sidebar-empty',
    });
  };

  const handleSidebarDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (draggedItemRef.current || isInternalSidebarDrag(e.dataTransfer)) return;
    if (!isSupportedDragPayload(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    setIsDragOverSidebar(true);
  };

  const handleSidebarDragOver = (e: React.DragEvent<HTMLElement>) => {
    // Internal sidebar drag -> allow dropping onto workspace root empty area
    if (draggedItemRef.current || isInternalSidebarDrag(e.dataTransfer)) {
      if (currentFolderPath && (!draggedItemRef.current || canMoveItemToDir(draggedItemRef.current, currentFolderPath))) {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        setDragOverDirPath(currentFolderPath);
      }
      return;
    }
    if (!isSupportedDragPayload(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleSidebarDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverDirPath(null);
    }
    if (!isDragOverSidebar) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragOverSidebar(false);
    }
  };

  const handleSidebarDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragOverSidebar(false);
    setDragOverDirPath(null);

    if (draggedItemRef.current || isInternalSidebarDrag(e.dataTransfer)) {
      if (currentFolderPath) {
        await moveDraggedItemToDir(e.dataTransfer, currentFolderPath);
      }
      draggedItemRef.current = null;
      return;
    }

    await handleDropTransfer(e.dataTransfer, 'sidebar');
  };

  const handleResizeStart = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    setIsResizingSidebar(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const next = Math.max(160, Math.min(600, startWidth + (moveEvent.clientX - startX)));
      setSidebarWidth(next);
    };

    const onMouseUp = (upEvent: MouseEvent) => {
      setIsResizingSidebar(false);
      const finalWidth = Math.max(160, Math.min(600, startWidth + (upEvent.clientX - startX)));
      try {
        localStorage.setItem('xivig-sidebar-width', String(finalWidth));
      } catch {}
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const scrollFocusedIntoView = (targetPath: string) => {
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-tree-path="${targetPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`);
      el?.scrollIntoView?.({ block: 'nearest' });
    });
  };

  const handleExplorerKeyDown = async (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (activeView !== 'explorer') return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (flattenedVisibleItems.length === 0) return;

    const currentIdx = focusedPath
      ? flattenedVisibleItems.findIndex((i) => i.path === focusedPath)
      : -1;
    const currentItem = currentIdx >= 0 ? flattenedVisibleItems[currentIdx] : undefined;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = Math.min(flattenedVisibleItems.length - 1, currentIdx + 1);
      const nextPath = flattenedVisibleItems[nextIdx].path;
      setFocusedPath(nextPath);
      scrollFocusedIntoView(nextPath);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
      const prevPath = flattenedVisibleItems[prevIdx].path;
      setFocusedPath(prevPath);
      scrollFocusedIntoView(prevPath);
    } else if (e.key === 'ArrowRight' && currentItem) {
      e.preventDefault();
      if (currentItem.isDirectory) {
        if (!currentItem.isExpanded) {
          await handleFileClick(currentItem);
        } else if (currentItem.children && currentItem.children.length > 0) {
          const nextPath = flattenedVisibleItems[currentIdx + 1]?.path;
          if (nextPath) {
            setFocusedPath(nextPath);
            scrollFocusedIntoView(nextPath);
          }
        }
      }
    } else if (e.key === 'ArrowLeft' && currentItem) {
      e.preventDefault();
      if (currentItem.isDirectory && currentItem.isExpanded) {
        toggleFolderExpanded(currentItem.path);
      } else {
        const parentDir = getParentDir(currentItem.path);
        const parentItem = flattenedVisibleItems.find(
          (i) => normalizeTreePath(i.path).toLowerCase() === parentDir.toLowerCase()
        );
        if (parentItem) {
          setFocusedPath(parentItem.path);
          scrollFocusedIntoView(parentItem.path);
        }
      }
    } else if (e.key === 'Enter' && currentItem) {
      e.preventDefault();
      await handleFileClick(currentItem);
    } else if (e.key === 'F2' && currentItem) {
      e.preventDefault();
      setRenameTarget({
        name: currentItem.name,
        path: currentItem.path,
        isDirectory: currentItem.isDirectory,
      });
      setRenameInput(currentItem.name);
      setRenameError(null);
    } else if (e.key === 'Delete' && currentItem) {
      e.preventDefault();
      const confirmed = confirm(`Are you sure you want to delete "${currentItem.name}"?`);
      if (confirmed && window.xivig?.deleteFileOrFolder) {
        const res = await window.xivig.deleteFileOrFolder(currentItem.path);
        if (res.success) {
          setFocusedPath(null);
          await refreshCurrentFolder();
        } else {
          alert(`Failed to delete: ${res.error}`);
        }
      }
    }
  };

  return (
    <aside
      data-testid="sidebar-dropzone"
      onDragEnter={handleSidebarDragEnter}
      onDragOver={handleSidebarDragOver}
      onDragLeave={handleSidebarDragLeave}
      onDrop={handleSidebarDrop}
      style={{
        ...sidebarContainerStyle,
        width: `${sidebarWidth}px`,
        flexShrink: 0,
        position: 'relative',
      }}
    >
      {/* Right-edge resize handle (double-click to reset) */}
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize sidebar (Double-click to reset)"
        onMouseDown={handleResizeStart}
        onDoubleClick={() => {
          setSidebarWidth(250);
          try {
            localStorage.setItem('xivig-sidebar-width', '250');
          } catch {}
        }}
        style={{
          position: 'absolute',
          top: 0,
          right: -2,
          bottom: 0,
          width: '4px',
          cursor: 'col-resize',
          zIndex: 60,
          backgroundColor: isResizingSidebar ? 'var(--xivig-accent, #6c8cff)' : 'transparent',
          transition: 'background-color 0.12s ease',
        }}
        onMouseEnter={(e) => {
          if (!isResizingSidebar) e.currentTarget.style.backgroundColor = 'rgba(108, 140, 255, 0.45)';
        }}
        onMouseLeave={(e) => {
          if (!isResizingSidebar) e.currentTarget.style.backgroundColor = 'transparent';
        }}
      />
      {isDragOverSidebar && (
        <div style={sidebarDropOverlayStyle}>
          <div style={sidebarDropBadgeStyle}>
            Drop folder to add to workspace or file to open
          </div>
        </div>
      )}
      {/* Header */}
      <div style={sidebarHeaderStyle}>
        <span style={sidebarTitleStyle}>
          {activeView === 'explorer' && 'EXPLORER'}
          {activeView === 'search' && 'SEARCH'}
          {activeView === 'git' && 'SOURCE CONTROL'}
          {activeView === 'debug' && 'RUN & DEBUG'}
          {activeView === 'extensions' && 'EXTENSIONS'}
          {activeView === 'web' && 'WEB TOOLKIT'}
          {activeView === 'ai' && 'AI ASSISTANT'}
          {activeView === 'settings' && 'SETTINGS'}
        </span>

        {activeView === 'explorer' && currentFolderPath && (
          <div style={headerActionsStyle}>
            <button
              onClick={() => {
                setPromptType('file');
                setPromptTargetDir(currentFolderPath);
                setIsPromptOpen(true);
              }}
              style={actionBtnStyle}
              title="New File in Root"
            >
              <FilePlus size={14} />
            </button>
            <button
              onClick={() => {
                setPromptType('folder');
                setPromptTargetDir(currentFolderPath);
                setIsPromptOpen(true);
              }}
              style={actionBtnStyle}
              title="New Folder in Root"
            >
              <FolderPlus size={14} />
            </button>
            <button
              onClick={() => refreshCurrentFolder()}
              style={actionBtnStyle}
              title="Refresh Workspace"
            >
              <RefreshCw size={13} />
            </button>
            <button
              onClick={() => collapseAllFolders()}
              style={actionBtnStyle}
              title="Collapse All Folders"
            >
              <FoldVertical size={13} />
            </button>
            <button
              onClick={() => setIsFilterVisible(!isFilterVisible)}
              style={{
                ...actionBtnStyle,
                color: isFilterVisible || fileFilterQuery ? 'var(--xivig-accent)' : undefined,
              }}
              title="Filter Files"
            >
              <Filter size={13} />
            </button>
          </div>
        )}
      </div>

      {/* File Filter Input Bar */}
      {activeView === 'explorer' && currentFolderPath && (isFilterVisible || Boolean(fileFilterQuery)) && (
        <div style={{ padding: '4px 10px 8px 10px', display: 'flex', alignItems: 'center' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <input
              type="text"
              value={fileFilterQuery}
              onChange={(e) => setFileFilterQuery(e.target.value)}
              placeholder="Filter files (e.g. .ts, component)..."
              style={{
                width: '100%',
                padding: '4px 22px 4px 8px',
                fontSize: '11px',
                backgroundColor: 'var(--xivig-surface)',
                border: '1px solid var(--xivig-border)',
                borderRadius: '4px',
                color: 'var(--xivig-text)',
                outline: 'none',
              }}
            />
            {fileFilterQuery && (
              <button
                type="button"
                onClick={() => setFileFilterQuery('')}
                style={{
                  position: 'absolute',
                  right: '5px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--xivig-text-dim)',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'flex',
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline Create Prompt */}
      {isPromptOpen && (
        <form onSubmit={handleCreatePromptSubmit} style={promptContainerStyle}>
          <div style={promptHeaderStyle}>
            <span style={{ fontSize: '11px', fontWeight: 600 }}>
              New {promptType === 'file' ? 'File' : 'Folder'}
              {(() => {
                if (!promptTargetDir || !currentFolderPath || promptTargetDir === currentFolderPath) return '';
                const rel = promptTargetDir
                  .replace(/\\/g, '/')
                  .replace(currentFolderPath.replace(/\\/g, '/'), '')
                  .replace(/^\/+/, '');
                return rel ? ` in /${rel}` : '';
              })()}
            </span>
            <button
              type="button"
              onClick={() => setIsPromptOpen(false)}
              style={{ color: 'var(--xivig-text-dim)' }}
            >
              <X size={12} />
            </button>
          </div>
          <input
            autoFocus
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={promptType === 'file' ? 'e.g. filename.ts or dir/file.ts' : 'e.g. folder or dir/nested'}
            style={promptInputStyle}
          />
        </form>
      )}

      {/* Content */}
      <div
        data-testid="sidebar-content"
        tabIndex={activeView === 'explorer' ? 0 : undefined}
        onKeyDown={handleExplorerKeyDown}
        style={{ ...sidebarContentStyle, outline: 'none' }}
        onContextMenu={handleSidebarBlankContextMenu}
      >
        {activeView === 'explorer' && (
          <>
            {workspaceFolders.length > 1 ? (
              <div>
                {workspaceFolders.map((wf) => {
                  const isPrimary = currentFolderPath === wf.path;
                  const rawRootTree = isPrimary ? fileTree : workspaceTrees[wf.path] || [];
                  const filteredRootTree = filterFileTree(rawRootTree, fileFilterQuery);
                  const isCollapsed = Boolean(collapsedRoots[wf.path]);
                  const isRootDropTarget =
                    dragOverDirPath !== null &&
                    normalizeTreePath(dragOverDirPath).toLowerCase() === normalizeTreePath(wf.path).toLowerCase();
                  return (
                    <div
                      key={wf.path}
                      style={{ marginBottom: '4px' }}
                      onDragOver={(e) => {
                        if (!draggedItemRef.current && !isInternalSidebarDrag(e.dataTransfer)) return;
                        if (draggedItemRef.current && !canMoveItemToDir(draggedItemRef.current, wf.path)) return;
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = 'move';
                        setDragOverDirPath(wf.path);
                      }}
                      onDrop={async (e) => {
                        if (!draggedItemRef.current && !isInternalSidebarDrag(e.dataTransfer)) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverDirPath(null);
                        setIsDragOverSidebar(false);
                        dragCounterRef.current = 0;
                        await moveDraggedItemToDir(e.dataTransfer, wf.path);
                        draggedItemRef.current = null;
                      }}
                    >
                      <div
                        style={{
                          ...projectTitleSectionStyle,
                          justifyContent: 'space-between',
                          backgroundColor: isRootDropTarget ? 'rgba(108, 140, 255, 0.22)' : undefined,
                          outline: isRootDropTarget ? '1px solid var(--xivig-accent, #6c8cff)' : undefined,
                          borderRadius: '4px',
                        }}
                        onClick={() =>
                          setCollapsedRoots((prev) => ({ ...prev, [wf.path]: !prev[wf.path] }))
                        }
                        title={wf.path}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', minWidth: 0, flex: 1 }}>
                          {isCollapsed ? (
                            <ChevronRight size={13} style={{ marginRight: '4px', flexShrink: 0 }} />
                          ) : (
                            <ChevronDown size={13} style={{ marginRight: '4px', flexShrink: 0 }} />
                          )}
                          <span style={{ ...projectNameStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {wf.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeWorkspaceFolder(wf.path);
                          }}
                          title={`Remove ${wf.name} from workspace`}
                          style={{
                            ...actionBtnStyle,
                            padding: '2px',
                            opacity: 0.7,
                          }}
                        >
                          <X size={11} />
                        </button>
                      </div>
                      {!isCollapsed && (
                        <div style={{ marginTop: '2px' }}>
                          {filteredRootTree.length > 0 ? (
                            renderTree(filteredRootTree)
                          ) : (
                            <div style={emptyTreeNoticeStyle}>
                              {fileFilterQuery ? 'No matching files found' : 'Folder is empty'}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : currentFolderPath ? (
              <div>
                <div
                  style={{
                    ...projectTitleSectionStyle,
                    backgroundColor:
                      dragOverDirPath !== null &&
                      normalizeTreePath(dragOverDirPath).toLowerCase() === normalizeTreePath(currentFolderPath).toLowerCase()
                        ? 'rgba(108, 140, 255, 0.22)'
                        : undefined,
                    outline:
                      dragOverDirPath !== null &&
                      normalizeTreePath(dragOverDirPath).toLowerCase() === normalizeTreePath(currentFolderPath).toLowerCase()
                        ? '1px solid var(--xivig-accent, #6c8cff)'
                        : undefined,
                    borderRadius: '4px',
                  }}
                >
                  <ChevronDown size={13} style={{ marginRight: '4px' }} />
                  <span style={projectNameStyle}>{currentFolderName}</span>
                </div>
                <div style={{ marginTop: '2px' }}>
                  {visibleTree.length > 0 ? (
                    renderTree(visibleTree)
                  ) : (
                    <div style={emptyTreeNoticeStyle}>
                      {fileFilterQuery ? 'No matching files found' : 'Folder is empty'}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={emptyExplorerStyle}>
                <p style={emptyExplorerTextStyle}>No workspace folder open</p>
                <button onClick={handleOpenFolderDialog} style={openFolderBtnStyle}>
                  Open Folder
                </button>

                {/* Recent Workspaces section */}
                {recentWorkspaces.length > 0 && (
                  <div style={recentSectionStyle}>
                    <div style={recentHeaderStyle}>
                      <Clock size={12} style={{ marginRight: '6px' }} />
                      <span>Recent Workspaces</span>
                    </div>
                    {recentWorkspaces.slice(0, 5).map((ws) => (
                      <div
                        key={ws.id}
                        onClick={() => handleOpenRecentWorkspace(ws.path)}
                        style={recentItemStyle}
                        title={ws.path}
                      >
                        <FolderIcon folderName={ws.name} size={14} style={{ marginRight: '6px', flexShrink: 0 }} />
                        <span style={recentNameStyle}>{ws.name}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Recent Files section */}
                {recentFiles.length > 0 && (
                  <div style={recentSectionStyle}>
                    <div style={recentHeaderStyle}>
                      <Clock size={12} style={{ marginRight: '6px' }} />
                      <span>Recent Files</span>
                    </div>
                    {recentFiles.slice(0, 5).map((rf) => (
                      <div
                        key={rf.id}
                        onClick={() => handleOpenRecentFile(rf.path, rf.name)}
                        style={recentItemStyle}
                        title={rf.path}
                      >
                        <FileIcon filename={rf.name} size={14} style={{ marginRight: '6px', flexShrink: 0 }} />
                        <span style={recentNameStyle}>{rf.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {activeView === 'search' && (
          <Suspense fallback={null}>
            <ProjectSearchView />
          </Suspense>
        )}

        {activeView === 'git' && (
          <div style={{ padding: '12px' }}>
            {!isGitRepo ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <p style={{ fontSize: '12px', color: 'var(--xivig-text-muted)', marginBottom: '8px' }}>
                  No Git repository detected in this workspace.
                </p>
              </div>
            ) : (
              <div>
                {/* Branch Switcher & Remote Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '10px',
                    padding: '4px 8px',
                    backgroundColor: 'var(--xivig-surface)',
                    border: '1px solid var(--xivig-border)',
                    borderRadius: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                    <GitBranch size={13} style={{ color: 'var(--xivig-accent)', flexShrink: 0 }} />
                    <select
                      value={currentBranch}
                      onChange={async (e) => {
                        const target = e.target.value;
                        if (target === '__new__') {
                          const name = prompt('Enter new branch name:');
                          if (name && name.trim()) {
                            await createBranch(name.trim(), true);
                            await loadBranches();
                            await loadGitStatus();
                          }
                        } else {
                          await switchBranch(target);
                          await loadBranches();
                          await loadGitStatus();
                        }
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--xivig-text)',
                        fontSize: '11px',
                        fontWeight: 600,
                        outline: 'none',
                        cursor: 'pointer',
                        width: '100%',
                      }}
                    >
                      <option value={currentBranch}>{currentBranch}</option>
                      {branches
                        .filter((b) => b.name !== currentBranch && !b.isRemote)
                        .map((b) => (
                          <option key={b.name} value={b.name}>
                            {b.name}
                          </option>
                        ))}
                      <option value="__new__">+ New Branch...</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', marginLeft: '6px' }}>
                    <button
                      type="button"
                      onClick={async () => {
                        await remotePull();
                        await loadGitStatus();
                      }}
                      title="Pull from Remote"
                      style={actionBtnStyle}
                    >
                      <DownloadCloud size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await remotePush();
                        await loadGitStatus();
                      }}
                      title="Push to Remote"
                      style={actionBtnStyle}
                    >
                      <UploadCloud size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const msg = prompt('Enter stash message (optional):');
                        if (msg !== null) {
                          await saveStash(msg);
                          await loadGitStatus();
                        }
                      }}
                      title="Git Stash"
                      style={actionBtnStyle}
                    >
                      <Archive size={13} />
                    </button>
                  </div>
                </div>

                {/* Commit Box */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commitMessage.trim()) return;
                    setIsCommitting(true);
                    const res = await commitGitChanges(commitMessage, isAmending);
                    setIsCommitting(false);
                    if (res.success) {
                      setCommitMessage('');
                      setIsAmending(false);
                    } else {
                      alert(`Commit failed: ${res.error}`);
                    }
                  }}
                  style={{ marginBottom: '16px' }}
                >
                  <textarea
                    rows={3}
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        const stagedCount = gitChanges.filter((c) => c.staged).length;
                        if ((stagedCount > 0 || isAmending) && commitMessage.trim()) {
                          (e.currentTarget.form as HTMLFormElement)?.requestSubmit();
                        }
                      } else if (
                        e.key === 'ArrowUp' &&
                        e.currentTarget.selectionStart === 0 &&
                        e.currentTarget.selectionEnd === 0
                      ) {
                        e.preventDefault();
                        cycleCommitHistory('up');
                      } else if (
                        e.key === 'ArrowDown' &&
                        e.currentTarget.selectionStart === e.currentTarget.value.length
                      ) {
                        e.preventDefault();
                        cycleCommitHistory('down');
                      }
                    }}
                    placeholder="Message (Ctrl+Enter to commit, Up/Down for history)"
                    style={{
                      width: '100%',
                      resize: 'none',
                      fontSize: '12px',
                      marginBottom: '6px',
                    }}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--xivig-text-dim)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={isAmending}
                        onChange={(e) => setIsAmending(e.target.checked)}
                      />
                      Amend Commit
                    </label>
                  </div>
                  {(() => {
                    const stagedCount = gitChanges.filter((c) => c.staged).length;
                    const canCommit = (stagedCount > 0 || isAmending) && Boolean(commitMessage.trim());
                    return (
                      <button
                        type="submit"
                        disabled={isCommitting || !canCommit}
                        style={{
                          width: '100%',
                          padding: '6px 12px',
                          backgroundColor: canCommit ? 'var(--xivig-accent)' : 'rgba(108, 140, 255, 0.25)',
                          color: '#ffffff',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: canCommit ? 'pointer' : 'not-allowed',
                        }}
                      >
                        {isCommitting
                          ? 'Committing...'
                          : isAmending
                          ? 'Amend Last Commit'
                          : stagedCount > 0
                          ? `Commit Staged (${stagedCount})`
                          : 'Stage Changes to Commit'}
                      </button>
                    );
                  })()}
                </form>

                {/* Staged Changes Section */}
                {(() => {
                  const stagedFiles = gitChanges.filter((c) => c.staged);
                  if (stagedFiles.length === 0) return null;
                  return (
                    <div style={{ marginBottom: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#35b779', textTransform: 'uppercase' }}>
                          Staged Changes ({stagedFiles.length})
                        </span>
                        <button
                          onClick={() => unstageAllGit()}
                          style={{ color: 'var(--xivig-text-dim)', padding: '2px', fontSize: '10px' }}
                          title="Unstage All Changes"
                        >
                          <Minus size={12} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {stagedFiles.map((change) => {
                          const fileName = change.path.split(/[/\\]/).pop() || change.path;
                          const color = change.status === 'M' ? '#e6ad45' : change.status === 'D' ? '#ef6464' : '#35b779';
                          const fullPath = currentFolderPath ? `${currentFolderPath}/${change.path}` : change.path;

                          return (
                            <div
                              key={`staged-${change.path}`}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '4px 6px',
                                borderRadius: '3px',
                                fontSize: '12px',
                                transition: 'background-color 0.1s',
                              }}
                              className="group hover:bg-[#252528]"
                            >
                              <div
                                onClick={async () => {
                                  if (window.xivig?.readFile) {
                                    const res = await window.xivig.readFile(fullPath);
                                    if (res.success && res.content !== undefined) {
                                      openDocument({
                                        path: fullPath,
                                        name: fileName,
                                        content: res.content,
                                        language: fileName,
                                      });
                                    }
                                  }
                                }}
                                style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, cursor: 'pointer' }}
                                title={change.path}
                              >
                                <span style={{ color: 'var(--xivig-text)', marginRight: '6px' }}>{fileName}</span>
                                <span style={{ fontSize: '11px', color: 'var(--xivig-text-dim)' }}>{change.path}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    unstageGitFile(change.path);
                                  }}
                                  title="Unstage File"
                                  style={{ color: 'var(--xivig-text-dim)', padding: '2px' }}
                                >
                                  <Minus size={11} />
                                </button>
                                <span style={{ fontSize: '11px', fontWeight: 700, color }}>
                                  {change.status}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Unstaged Changes Section */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--xivig-text-muted)', textTransform: 'uppercase' }}>
                      Changes ({gitChanges.filter((c) => !c.staged).length})
                    </span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button onClick={() => stageAllGit()} style={{ color: 'var(--xivig-text-dim)', padding: '2px' }} title="Stage All Changes">
                        <Plus size={12} />
                      </button>
                      <button onClick={() => loadGitStatus()} style={{ color: 'var(--xivig-text-dim)', padding: '2px' }} title="Refresh Git Status">
                        <RefreshCw size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Changed Files */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {gitChanges.filter((c) => !c.staged).length > 0 ? (
                      gitChanges
                        .filter((c) => !c.staged)
                        .map((change) => {
                          const fileName = change.path.split(/[/\\]/).pop() || change.path;
                          const color = change.status === 'M' ? '#e6ad45' : change.status === 'D' ? '#ef6464' : '#35b779';
                          const fullPath = currentFolderPath ? `${currentFolderPath}/${change.path}` : change.path;

                          return (
                            <div
                              key={`unstaged-${change.path}`}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '4px 6px',
                                borderRadius: '3px',
                                fontSize: '12px',
                                transition: 'background-color 0.1s',
                              }}
                              className="group hover:bg-[#252528]"
                            >
                              <div
                                onClick={async () => {
                                  if (window.xivig?.readFile) {
                                    const res = await window.xivig.readFile(fullPath);
                                    if (res.success && res.content !== undefined) {
                                      openDocument({
                                        path: fullPath,
                                        name: fileName,
                                        content: res.content,
                                        language: fileName,
                                      });
                                    }
                                  }
                                }}
                                style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, cursor: 'pointer' }}
                                title={change.path}
                              >
                                <span style={{ color: 'var(--xivig-text)', marginRight: '6px' }}>{fileName}</span>
                                <span style={{ fontSize: '11px', color: 'var(--xivig-text-dim)' }}>{change.path}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    discardGitFile(change.path);
                                  }}
                                  title="Discard Changes"
                                  style={{ color: '#ef6464', padding: '2px' }}
                                >
                                  <RotateCcw size={11} />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    stageGitFile(change.path);
                                  }}
                                  title="Stage File"
                                  style={{ color: 'var(--xivig-accent)', padding: '2px' }}
                                >
                                  <Plus size={12} />
                                </button>
                                <span style={{ fontSize: '11px', fontWeight: 700, color }}>
                                  {change.status === '?' ? 'U' : change.status}
                                </span>
                              </div>
                            </div>
                          );
                        })
                    ) : (
                      <p style={{ fontSize: '12px', color: 'var(--xivig-text-dim)', fontStyle: 'italic', padding: '8px 0' }}>
                        {gitChanges.length > 0 ? 'All changes staged' : 'Working tree clean'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeView === 'extensions' && (
          <Suspense fallback={null}>
            <ExtensionsView />
          </Suspense>
        )}

        {activeView === 'settings' && (
          <div style={{ padding: '16px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--xivig-text)', marginBottom: '8px' }}>
              Preferences & Themes
            </p>
            <p style={{ fontSize: '12px', color: 'var(--xivig-text-muted)', marginBottom: '16px' }}>
              Customize font sizes, line height, tab spacing, and themes.
            </p>
            <button
              onClick={() => {
                useEditorStore.getState().openSettings();
              }}
              style={openFolderBtnStyle}
            >
              Open Settings (Ctrl+,)
            </button>
          </div>
        )}

        {activeView === 'debug' && (
          <Suspense fallback={null}>
            <DebugPanel />
          </Suspense>
        )}
        {activeView === 'web' && (
          <Suspense fallback={null}>
            <WebToolkitPanel onOpenCssHelpers={(tab) => useUIStore.getState().openCssHelpers(tab)} />
          </Suspense>
        )}
        {activeView === 'ai' && (
          <Suspense fallback={null}>
            <AiAssistantPanel />
          </Suspense>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <FileContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          target={contextMenu.target}
          source={contextMenu.source || 'sidebar'}
          onClose={() => setContextMenu(null)}
          onOpenFolder={handleOpenFolderDialog}
          onRename={(target) => {
            setRenameTarget(target);
            setRenameInput(target.name);
            setRenameError(null);
          }}
          onDuplicate={(target) => {
            const { baseName, ext } = splitFileNameForDuplicate(target.name);
            setDuplicateTarget(target);
            setDuplicateBaseInput(`${baseName} copy`);
            setDuplicateExt(ext);
            setDuplicateError(null);
          }}
          onNewFile={(dir) => {
            setPromptType('file');
            setPromptTargetDir(dir);
            setIsPromptOpen(true);
          }}
          onNewFolder={(dir) => {
            setPromptType('folder');
            setPromptTargetDir(dir);
            setIsPromptOpen(true);
          }}
        />
      )}

      {/* Rename Prompt Modal */}
      {renameTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onClick={() => {
            setRenameTarget(null);
            setRenameError(null);
          }}
        >
          <form
            onSubmit={handleRenameSubmit}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setRenameTarget(null);
                setRenameError(null);
              }
            }}
            style={{
              backgroundColor: '#202228',
              border: '1px solid #363945',
              borderRadius: '6px',
              padding: '16px',
              width: '320px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>
                {renameTarget.isDirectory ? 'Rename Folder' : 'Rename File'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setRenameTarget(null);
                  setRenameError(null);
                }}
                style={{ color: '#888' }}
              >
                <X size={14} />
              </button>
            </div>
            <input
              autoFocus
              type="text"
              value={renameInput}
              onFocus={(e) => {
                // Select base name for normal files, or full name for dotfiles (e.g. .env) and folders
                if (renameTarget.isDirectory) {
                  e.target.select();
                } else {
                  const { baseName } = splitFileNameForDuplicate(renameTarget.name);
                  e.target.setSelectionRange(0, baseName.length);
                }
              }}
              onChange={(e) => {
                setRenameInput(e.target.value);
                if (renameError) setRenameError(null);
              }}
              style={{
                width: '100%',
                backgroundColor: '#17191f',
                border: renameError ? '1px solid #ef6464' : '1px solid #3c404d',
                borderRadius: '4px',
                padding: '6px 10px',
                color: '#fff',
                fontSize: '12px',
                marginBottom: renameError ? '6px' : '12px',
                outline: 'none',
              }}
            />
            {renameError && (
              <div style={{ fontSize: '11px', color: '#ef6464', marginBottom: '10px' }}>
                {renameError}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setRenameTarget(null);
                  setRenameError(null);
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '4px',
                  backgroundColor: 'transparent',
                  color: '#aaa',
                  fontSize: '12px',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: '5px 14px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--xivig-accent)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                Rename
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Duplicate File Prompt Modal (retains original extension) */}
      {duplicateTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onClick={() => {
            setDuplicateTarget(null);
            setDuplicateError(null);
          }}
        >
          <form
            onSubmit={handleDuplicateSubmit}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDuplicateTarget(null);
                setDuplicateError(null);
              }
            }}
            style={{
              backgroundColor: '#202228',
              border: '1px solid #363945',
              borderRadius: '6px',
              padding: '16px',
              width: '340px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>Duplicate File</span>
              <button
                type="button"
                onClick={() => {
                  setDuplicateTarget(null);
                  setDuplicateError(null);
                }}
                style={{ color: '#888' }}
              >
                <X size={14} />
              </button>
            </div>
            <div style={{ fontSize: '11px', color: '#9ca3af', marginBottom: '8px' }}>
              Enter a new name for the copy of <strong>{duplicateTarget.name}</strong>
              {duplicateExt ? ` (extension ${duplicateExt} will be retained)` : ''}:
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                marginBottom: duplicateError ? '6px' : '12px',
              }}
            >
              <input
                ref={duplicateInputRef}
                autoFocus
                type="text"
                value={duplicateBaseInput}
                onChange={(e) => {
                  setDuplicateBaseInput(e.target.value);
                  if (duplicateError) setDuplicateError(null);
                }}
                aria-label="Duplicate file name"
                style={{
                  flex: 1,
                  minWidth: 0,
                  backgroundColor: '#17191f',
                  border: '1px solid #3c404d',
                  borderRight: duplicateExt ? 'none' : '1px solid #3c404d',
                  borderRadius: duplicateExt ? '4px 0 0 4px' : '4px',
                  padding: '6px 10px',
                  color: '#fff',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
              {duplicateExt && (
                <span
                  data-testid="duplicate-file-extension"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0 8px',
                    backgroundColor: '#2a2d37',
                    border: '1px solid #3c404d',
                    borderRadius: '0 4px 4px 0',
                    color: '#a5b4fc',
                    fontSize: '12px',
                    fontFamily: 'var(--xivig-font-mono)',
                    userSelect: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {duplicateExt}
                </span>
              )}
            </div>
            {duplicateError && (
              <div style={{ fontSize: '11px', color: '#ef6464', marginBottom: '10px' }}>
                {duplicateError}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setDuplicateTarget(null);
                  setDuplicateError(null);
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '4px',
                  backgroundColor: 'transparent',
                  color: '#aaa',
                  fontSize: '12px',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: '5px 14px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--xivig-accent)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                Duplicate
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
};

const sidebarContainerStyle: React.CSSProperties = {
  width: 'var(--xivig-sidebar-width)',
  backgroundColor: 'var(--xivig-sidebar)',
  borderRight: '1px solid var(--xivig-border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  userSelect: 'none',
  overflow: 'hidden',
};

const sidebarDropOverlayStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: 50,
  backgroundColor: 'rgba(108, 140, 255, 0.12)',
  border: '2px dashed var(--xivig-accent, #6c8cff)',
  borderRadius: '4px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '16px',
  pointerEvents: 'none',
};

const sidebarDropBadgeStyle: React.CSSProperties = {
  backgroundColor: 'rgba(20, 22, 29, 0.92)',
  border: '1px solid var(--xivig-accent, #6c8cff)',
  color: '#ffffff',
  fontSize: '12px',
  fontWeight: 600,
  padding: '8px 12px',
  borderRadius: '6px',
  textAlign: 'center',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
};

const sidebarHeaderStyle: React.CSSProperties = {
  height: '38px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '0 14px',
  borderBottom: '1px solid var(--xivig-border-subtle)',
  backgroundColor: 'var(--xivig-activity-bar)',
};

const sidebarTitleStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.9px',
  color: '#e2e8f0',
};

const headerActionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: '4px',
};

const actionBtnStyle: React.CSSProperties = {
  color: 'var(--xivig-text-muted)',
  padding: '3px 4px',
  borderRadius: '4px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 0.12s ease',
  cursor: 'pointer',
};

const promptContainerStyle: React.CSSProperties = {
  padding: '8px 12px',
  backgroundColor: 'var(--xivig-surface)',
  borderBottom: '1px solid var(--xivig-border)',
};

const promptHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '6px',
};

const promptInputStyle: React.CSSProperties = {
  width: '100%',
  fontSize: '12px',
  padding: '4px 6px',
};

const sidebarContentStyle: React.CSSProperties = {
  flex: 1,
  overflowY: 'auto',
};

const projectTitleSectionStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '6px 10px',
  fontSize: '11px',
  fontWeight: 700,
  color: 'var(--xivig-text)',
  textTransform: 'uppercase',
  cursor: 'pointer',
};

const projectNameStyle: React.CSSProperties = {
  letterSpacing: '0.5px',
};

const treeItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  height: '25px',
  cursor: 'pointer',
  fontSize: '12.5px',
  color: 'var(--xivig-text)',
  transition: 'background-color 0.1s ease',
  position: 'relative',
  borderRadius: '5px',
  margin: '1px 6px',
};

const treeActionBtnStyle: React.CSSProperties = {
  display: 'none',
  color: 'var(--xivig-text-dim)',
  padding: '2px 4px',
  borderRadius: '3px',
  backgroundColor: 'var(--xivig-surface)',
  border: '1px solid var(--xivig-border-subtle)',
  cursor: 'pointer',
  alignItems: 'center',
  justifyContent: 'center',
};

const deleteItemBtnStyle = treeActionBtnStyle;

const chevronIconStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: '4px',
  color: 'var(--xivig-text-dim)',
};

const folderIconStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  marginRight: '6px',
};

const fileIconStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  marginRight: '6px',
};

const itemNameStyle: React.CSSProperties = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  flex: 1,
  paddingRight: '20px',
};

const emptyTreeNoticeStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: '12px',
  color: 'var(--xivig-text-dim)',
  fontStyle: 'italic',
};

const emptyExplorerStyle: React.CSSProperties = {
  padding: '20px 14px',
  textAlign: 'center',
};

const emptyExplorerTextStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--xivig-text-muted)',
  marginBottom: '10px',
};

const openFolderBtnStyle: React.CSSProperties = {
  backgroundColor: 'var(--xivig-surface)',
  border: '1px solid var(--xivig-border)',
  color: 'var(--xivig-text)',
  padding: '6px 14px',
  borderRadius: '4px',
  fontSize: '12px',
  fontWeight: 500,
  cursor: 'pointer',
  marginBottom: '20px',
};

const recentSectionStyle: React.CSSProperties = {
  textAlign: 'left',
  marginTop: '16px',
  borderTop: '1px solid var(--xivig-border-subtle)',
  paddingTop: '12px',
};

const recentHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  fontSize: '11px',
  fontWeight: 600,
  color: 'var(--xivig-text-dim)',
  marginBottom: '8px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const recentItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '5px 6px',
  borderRadius: '3px',
  cursor: 'pointer',
  fontSize: '12px',
  color: 'var(--xivig-text)',
  transition: 'background-color 0.1s ease',
};

const recentNameStyle: React.CSSProperties = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
