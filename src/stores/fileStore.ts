import { create } from 'zustand';
import { ActiveSidebarView, FileItem } from '../types/editor';
import { RecentItem, GitFileChange } from '../types/electron';
import { useEditorStore } from './editorStore';

export interface RawDirEntry {
  path: string;
  name: string;
  isDirectory: boolean;
}

const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const NON_PREVIEWABLE_BINARY_EXT = /\.(exe|dll|so|dylib|bin|zip|tar|gz|7z|rar|pdf|mp4|mov|avi|mp3|wav|db|sqlite|woff|woff2|ttf|eot|pyc|class|o|obj|pdb|lock)$/i;

function normPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '');
}

function compareFileItems(a: FileItem, b: FileItem): number {
  if (a.isDirectory && !b.isDirectory) return -1;
  if (!a.isDirectory && b.isDirectory) return 1;
  return nameCollator.compare(a.name, b.name);
}

export function mapRawEntriesToFileItems(rawItems: RawDirEntry[]): FileItem[] {
  return rawItems
    .map((item) => ({
      id: item.path,
      name: item.name,
      path: item.path,
      isDirectory: item.isDirectory,
      extension: item.name.includes('.') ? item.name.split('.').pop() : undefined,
      isExpanded: false,
      children: item.isDirectory ? [] : undefined,
    }))
    .sort(compareFileItems);
}

function updateTreeNode(
  items: FileItem[],
  targetPath: string,
  updater: (item: FileItem) => FileItem
): { items: FileItem[]; changed: boolean } {
  let changed = false;
  const next = items.map((item) => {
    if (item.path === targetPath) {
      changed = true;
      return updater(item);
    }
    if (item.children && item.children.length > 0) {
      const childRes = updateTreeNode(item.children, targetPath, updater);
      if (childRes.changed) {
        changed = true;
        return { ...item, children: childRes.items };
      }
    }
    return item;
  });
  return { items: changed ? next : items, changed };
}

function collapseTreeRec(items: FileItem[]): FileItem[] {
  return items.map((item) => ({
    ...item,
    isExpanded: false,
    children: item.children ? collapseTreeRec(item.children) : undefined,
  }));
}

let refreshInFlight: Promise<void> | null = null;
let pendingRefreshTarget: string | undefined = undefined;

export interface FileClipboardItem {
  action: 'cut' | 'copy';
  path: string;
  name: string;
  isDirectory?: boolean;
}

interface FileState {
  currentFolderPath: string | null;
  currentFolderName: string | null;
  fileTree: FileItem[];
  activeSidebarView: ActiveSidebarView;
  isSidebarOpen: boolean;
  recentFiles: RecentItem[];
  recentWorkspaces: RecentItem[];
  workspaceFolders: Array<{ path: string; name: string }>;
  workspaceTrees: Record<string, FileItem[]>;
  trustedWorkspaces: Record<string, boolean>;
  currentWorkspaceFile: string | null;
  isWorkspaceUntitled: boolean;
  fileClipboard: FileClipboardItem | null;
  searchFolderFilter: string | null;
  workspaceSearchQuery: string;
  fileFilterQuery: string;

  // Actions
  openWorkspaceFromFile: (workspacePath: string, rawContent?: string) => Promise<{ success: boolean; error?: string; workspaceName?: string }>;
  addWorkspaceFolder: (folderPath: string, preloadedItems?: RawDirEntry[]) => Promise<{ success: boolean; error?: string }>;
  removeWorkspaceFolder: (folderPath: string) => void;
  saveWorkspaceAs: (savePath: string) => Promise<{ success: boolean; error?: string }>;
  duplicateWorkspace: () => { success: boolean; message: string };
  clearRecentHistory: () => Promise<void>;
  setWorkspaceTrust: (folderPath: string, trusted: boolean) => void;
  isWorkspaceTrusted: (folderPath?: string) => boolean;
  collapseAllFolders: () => void;
  setFileFilterQuery: (query: string) => void;

  // Git state
  gitBranch: string;
  gitChanges: GitFileChange[];
  isGitRepo: boolean;

  setSearchFolderFilter: (folder: string | null) => void;
  setWorkspaceSearchQuery: (query: string) => void;

  setCurrentFolder: (folderPath: string, items: RawDirEntry[], options?: { resetMultiRoot?: boolean }) => void;
  closeCurrentFolder: () => void;
  refreshCurrentFolder: (targetPathToExpand?: string) => Promise<void>;
  toggleFolderExpanded: (itemPath: string) => void;
  setFolderChildren: (folderPath: string, children: FileItem[]) => void;
  setActiveSidebarView: (view: ActiveSidebarView) => void;
  toggleSidebar: () => void;
  setInitialSession: (folderPath: string | null, isSidebarOpen: boolean, view: ActiveSidebarView) => void;
  setFileClipboard: (item: FileClipboardItem | null) => void;
  pasteFileClipboard: (destinationDir: string) => Promise<{ success: boolean; error?: string }>;
  loadRecentHistory: () => Promise<void>;
  loadGitStatus: () => Promise<void>;
  stageGitFile: (filePath: string) => Promise<void>;
  unstageGitFile: (filePath: string) => Promise<void>;
  stageAllGit: () => Promise<void>;
  unstageAllGit: () => Promise<void>;
  discardGitFile: (filePath: string) => Promise<void>;
  commitGitChanges: (msg: string, amend?: boolean) => Promise<{ success: boolean; error?: string }>;
}

export const useFileStore = create<FileState>((set, get) => ({
  currentFolderPath: null,
  currentFolderName: null,
  fileTree: [],
  activeSidebarView: 'explorer',
  isSidebarOpen: true,
  recentFiles: [],
  recentWorkspaces: [],
  workspaceFolders: [],
  workspaceTrees: {},
  trustedWorkspaces: {},
  currentWorkspaceFile: null,
  isWorkspaceUntitled: false,
  fileClipboard: null,
  searchFolderFilter: null,
  workspaceSearchQuery: '',
  fileFilterQuery: '',
  gitBranch: 'main',
  gitChanges: [],
  isGitRepo: false,

  openWorkspaceFromFile: async (workspacePath: string, rawContent?: string) => {
    try {
      let content = rawContent;
      if (content === undefined && window.xivig?.readFile) {
        const res = await window.xivig.readFile(workspacePath);
        if (!res.success || res.content === undefined) {
          return { success: false, error: res.error || 'Failed to read workspace file' };
        }
        content = res.content;
      }

      if (!content) {
        return { success: false, error: 'Empty workspace file' };
      }

      const parsed = JSON.parse(content);
      const rawFolders: Array<{ path: string; name?: string }> = Array.isArray(parsed.folders)
        ? parsed.folders
        : Array.isArray(parsed)
          ? parsed
          : [];

      if (rawFolders.length === 0) {
        return { success: false, error: 'No folders found in workspace file' };
      }

      // Compute workspace directory for resolving relative paths
      const workspaceDir = workspacePath.replace(/[/\\][^/\\]+$/, '');
      const normalizePath = (raw: string): string => {
        const isLeadingSlash = raw.startsWith('/');
        const isWindowsDrive = /^[A-Za-z]:/.test(raw);
        const drivePrefix = isWindowsDrive ? raw.slice(0, 2) : '';
        const withoutDrive = isWindowsDrive ? raw.slice(2) : raw;

        const parts = withoutDrive.replace(/\\/g, '/').split('/').filter(Boolean);
        const stack: string[] = [];
        for (const p of parts) {
          if (p === '.') continue;
          if (p === '..') {
            if (stack.length > 0 && stack[stack.length - 1] !== '..') {
              stack.pop();
            } else {
              stack.push('..');
            }
          } else {
            stack.push(p);
          }
        }
        const joined = stack.join('/');
        if (isWindowsDrive) {
          return `${drivePrefix}/${joined}`;
        }
        return isLeadingSlash ? `/${joined}` : joined;
      };

      const resolvedFolders = rawFolders.map((f) => {
        const p = typeof f === 'string' ? f : f.path;
        const isAbsolute = /^[/\\]|^[A-Za-z]:[/\\]/.test(p);
        const combined = isAbsolute ? p : `${workspaceDir}/${p}`;
        const resolved = normalizePath(combined);
        const name = (typeof f === 'object' && f.name) || resolved.split(/[/\\]/).filter(Boolean).pop() || resolved;
        return { path: resolved, name };
      });

      const primaryFolder = resolvedFolders[0];
      const wsFileName = workspacePath.split(/[/\\]/).filter(Boolean).pop() || 'workspace';
      const workspaceName = wsFileName.replace(/\.(code-workspace|xivig-workspace|json)$/i, '');

      // Load all workspace folder trees concurrently
      const readDirFn = window.xivig?.readDir;
      const folderEntries = readDirFn
        ? await Promise.all(
            resolvedFolders.map(async (rf) => {
              try {
                const dirRes = await readDirFn(rf.path);
                return {
                  path: rf.path,
                  items: dirRes.success && dirRes.items ? dirRes.items : [],
                };
              } catch {
                return { path: rf.path, items: [] as RawDirEntry[] };
              }
            })
          )
        : resolvedFolders.map((rf) => ({ path: rf.path, items: [] as RawDirEntry[] }));

      const primaryEntry = folderEntries[0];
      get().setCurrentFolder(primaryFolder.path, primaryEntry?.items || []);

      const nextTrees: Record<string, FileItem[]> = {};
      for (const entry of folderEntries) {
        nextTrees[entry.path] = mapRawEntriesToFileItems(entry.items);
      }

      set({
        workspaceFolders: resolvedFolders,
        workspaceTrees: nextTrees,
        currentWorkspaceFile: workspacePath,
        isWorkspaceUntitled: false,
        recentWorkspaces: [
          {
            id: `ws-${Buffer.from(workspacePath).toString('base64').slice(0, 24)}`,
            name: `${workspaceName} (Workspace)`,
            path: workspacePath,
            lastOpened: new Date().toISOString(),
          },
          ...get().recentWorkspaces.filter((w) => w.path !== workspacePath),
        ].slice(0, 15),
      });
      useEditorStore.getState().persistSessionNow?.();

      return { success: true, workspaceName };
    } catch (err: any) {
      return { success: false, error: err.message || 'Malformed workspace JSON' };
    }
  },

  addWorkspaceFolder: async (folderPath: string, preloadedItems?: RawDirEntry[]) => {
    const name = folderPath.split(/[/\\]/).filter(Boolean).pop() || folderPath;
    const { workspaceFolders, workspaceTrees, currentFolderPath, currentFolderName, fileTree } = get();
    const targetNorm = normPath(folderPath);

    const resolveFolderItems = async (): Promise<RawDirEntry[]> => {
      if (preloadedItems) return preloadedItems;
      if (window.xivig?.readDir) {
        try {
          const res = await window.xivig.readDir(folderPath);
          if (res.success && res.items) return res.items;
        } catch {}
      }
      return [];
    };

    // If no folder currently open, set as main folder
    if (!currentFolderPath) {
      const rawItems = await resolveFolderItems();
      get().setCurrentFolder(folderPath, rawItems);
      set((state) => ({
        workspaceFolders: [{ path: folderPath, name }],
        workspaceTrees: {
          ...state.workspaceTrees,
          [folderPath]: mapRawEntriesToFileItems(rawItems),
        },
      }));
      return { success: true };
    }

    // Ensure the current folder is part of workspaceFolders
    const newFolders = [...workspaceFolders];
    const nextTrees: Record<string, FileItem[]> = { ...workspaceTrees };
    if (currentFolderPath && !newFolders.some((f) => normPath(f.path) === normPath(currentFolderPath))) {
      newFolders.unshift({ path: currentFolderPath, name: currentFolderName || 'Root' });
    }
    if (currentFolderPath && !nextTrees[currentFolderPath]) {
      nextTrees[currentFolderPath] = fileTree;
    }

    const alreadyExists = newFolders.some((f) => normPath(f.path) === targetNorm);
    if (!alreadyExists) {
      newFolders.push({ path: folderPath, name });
    }

    const rawItems = await resolveFolderItems();
    nextTrees[folderPath] = mapRawEntriesToFileItems(rawItems);

    set({
      workspaceFolders: newFolders,
      workspaceTrees: nextTrees,
      isWorkspaceUntitled: get().currentWorkspaceFile === null,
      activeSidebarView: 'explorer',
      isSidebarOpen: true,
    });
    useEditorStore.getState().persistSessionNow?.();

    return { success: true };
  },

  removeWorkspaceFolder: (folderPath: string) => {
    const targetNorm = normPath(folderPath);
    set((state) => {
      const remaining = state.workspaceFolders.filter((f) => normPath(f.path) !== targetNorm);
      const nextTrees = { ...state.workspaceTrees };
      for (const key of Object.keys(nextTrees)) {
        if (normPath(key) === targetNorm) {
          delete nextTrees[key];
        }
      }

      if (state.currentFolderPath && normPath(state.currentFolderPath) === targetNorm) {
        if (remaining.length > 0) {
          const nextPrimary = remaining[0];
          const nextTree = nextTrees[nextPrimary.path] || [];
          return {
            workspaceFolders: remaining,
            workspaceTrees: nextTrees,
            currentFolderPath: nextPrimary.path,
            currentFolderName: nextPrimary.name,
            fileTree: nextTree,
          };
        }
        return {
          workspaceFolders: remaining,
          workspaceTrees: nextTrees,
          currentFolderPath: null,
          currentFolderName: null,
          fileTree: [],
        };
      }

      return {
        workspaceFolders: remaining,
        workspaceTrees: nextTrees,
      };
    });
    window.xivig?.closeWorkspace?.(folderPath)?.catch?.(() => {});
    useEditorStore.getState().persistSessionNow?.();
  },

  saveWorkspaceAs: async (savePath: string) => {
    const { workspaceFolders, currentFolderPath, currentFolderName } = get();
    const foldersToSave =
      workspaceFolders.length > 0
        ? workspaceFolders
        : currentFolderPath
          ? [{ path: currentFolderPath, name: currentFolderName || 'Root' }]
          : [];

    if (foldersToSave.length === 0) {
      return { success: false, error: 'No folders to save in workspace' };
    }

    const wsContent = JSON.stringify(
      {
        folders: foldersToSave.map((f) => ({ path: f.path, name: f.name })),
        settings: {},
      },
      null,
      2
    );

    if (window.xivig?.saveFile) {
      const res = await window.xivig.saveFile(savePath, wsContent);
      if (!res.success) {
        return { success: false, error: res.error || 'Failed to write workspace file' };
      }
    }

    const wsName = savePath.split(/[/\\]/).filter(Boolean).pop() || 'workspace';
    const workspaceName = wsName.replace(/\.(code-workspace|xivig-workspace|json)$/i, '');

    set({
      currentWorkspaceFile: savePath,
      isWorkspaceUntitled: false,
      recentWorkspaces: [
        {
          id: `ws-${Buffer.from(savePath).toString('base64').slice(0, 24)}`,
          name: `${workspaceName} (Workspace)`,
          path: savePath,
          lastOpened: new Date().toISOString(),
        },
        ...get().recentWorkspaces.filter((w) => w.path !== savePath),
      ].slice(0, 15),
    });
    useEditorStore.getState().persistSessionNow?.();

    return { success: true };
  },

  duplicateWorkspace: () => {
    const { workspaceFolders, currentFolderPath, currentFolderName } = get();
    const duplicatedFolders =
      workspaceFolders.length > 0
        ? [...workspaceFolders]
        : currentFolderPath
          ? [{ path: currentFolderPath, name: currentFolderName || 'Root' }]
          : [];

    set({
      workspaceFolders: duplicatedFolders,
      currentWorkspaceFile: null,
      isWorkspaceUntitled: true,
    });

    return { success: true, message: 'Duplicated workspace (Untitled Workspace)' };
  },

  clearRecentHistory: async () => {
    set({ recentFiles: [], recentWorkspaces: [] });
    if (window.xivig?.clearRecentHistory) {
      await window.xivig.clearRecentHistory();
    }
  },

  setWorkspaceTrust: (folderPath: string, trusted: boolean) => {
    set((state) => ({
      trustedWorkspaces: { ...state.trustedWorkspaces, [folderPath]: trusted },
    }));
  },

  isWorkspaceTrusted: (folderPath?: string) => {
    const target = folderPath || get().currentFolderPath;
    if (!target) return true;
    return get().trustedWorkspaces[target] ?? true;
  },

  collapseAllFolders: () => {
    set((state) => {
      const nextTrees: Record<string, FileItem[]> = {};
      for (const [k, tree] of Object.entries(state.workspaceTrees)) {
        nextTrees[k] = collapseTreeRec(tree);
      }
      return {
        fileTree: collapseTreeRec(state.fileTree),
        workspaceTrees: nextTrees,
      };
    });
  },

  setFileFilterQuery: (query: string) => set({ fileFilterQuery: query }),

  setSearchFolderFilter: (folder) => set({ searchFolderFilter: folder }),
  setWorkspaceSearchQuery: (query) => set({ workspaceSearchQuery: query, activeSidebarView: 'search', isSidebarOpen: true }),

  setFileClipboard: (item) => set({ fileClipboard: item }),

  pasteFileClipboard: async (destinationDir: string) => {
    const { fileClipboard, refreshCurrentFolder } = get();
    if (!fileClipboard) return { success: false, error: 'Clipboard is empty' };

    const cleanDest = destinationDir.replace(/[/\\]+$/, '');
    const cleanSource = fileClipboard.path.replace(/[/\\]+$/, '');

    if (cleanDest === cleanSource) {
      return { success: false, error: 'Cannot paste item into itself' };
    }

    let targetPath = `${cleanDest}/${fileClipboard.name}`;

    try {
      if (fileClipboard.action === 'cut') {
        if (!window.xivig?.renameFileOrFolder) {
          return { success: false, error: 'Rename/Move API not available' };
        }
        const res = await window.xivig.renameFileOrFolder(cleanSource, targetPath);
        if (res.success) {
          set({ fileClipboard: null });
          await refreshCurrentFolder();
          return { success: true };
        }
        return res;
      } else {
        if (!window.xivig?.duplicateFile) {
          return { success: false, error: 'Duplicate API not available' };
        }
        if (cleanDest === cleanSource.replace(/[/\\][^/\\]+$/, '')) {
          const parts = fileClipboard.name.split('.');
          if (parts.length > 1 && !fileClipboard.isDirectory) {
            const ext = parts.pop();
            targetPath = `${cleanDest}/${parts.join('.')}-copy.${ext}`;
          } else {
            targetPath = `${cleanDest}/${fileClipboard.name}-copy`;
          }
        }
        const res = await window.xivig.duplicateFile(cleanSource, targetPath);
        if (res.success) {
          await refreshCurrentFolder();
          return { success: true };
        }
        return res;
      }
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to paste file' };
    }
  },

  loadGitStatus: async () => {
    const { currentFolderPath } = get();
    if (!currentFolderPath || !window.xivig?.getGitStatus) return;

    try {
      const res = await window.xivig.getGitStatus(currentFolderPath);
      set({
        isGitRepo: res.isRepo,
        gitBranch: res.branch || 'main',
        gitChanges: res.changes || [],
      });
    } catch {
      set({ isGitRepo: false, gitChanges: [] });
    }
  },

  stageGitFile: async (filePath: string) => {
    const { currentFolderPath, loadGitStatus } = get();
    if (!currentFolderPath || !window.xivig?.stageGitFile) return;
    await window.xivig.stageGitFile(currentFolderPath, filePath);
    await loadGitStatus();
  },

  unstageGitFile: async (filePath: string) => {
    const { currentFolderPath, loadGitStatus } = get();
    if (!currentFolderPath || !window.xivig?.unstageGitFile) return;
    await window.xivig.unstageGitFile(currentFolderPath, filePath);
    await loadGitStatus();
  },

  stageAllGit: async () => {
    const { currentFolderPath, loadGitStatus } = get();
    if (!currentFolderPath || !window.xivig?.stageAllGit) return;
    await window.xivig.stageAllGit(currentFolderPath);
    await loadGitStatus();
  },

  unstageAllGit: async () => {
    const { currentFolderPath, loadGitStatus } = get();
    if (!currentFolderPath || !window.xivig?.unstageAllGit) return;
    await window.xivig.unstageAllGit(currentFolderPath);
    await loadGitStatus();
  },

  discardGitFile: async (filePath: string) => {
    const { currentFolderPath, loadGitStatus, refreshCurrentFolder } = get();
    if (!currentFolderPath || !window.xivig?.discardGitChanges) return;
    await window.xivig.discardGitChanges(currentFolderPath, filePath);
    await loadGitStatus();
    await refreshCurrentFolder();
  },

  commitGitChanges: async (msg: string, amend?: boolean) => {
    const { currentFolderPath, loadGitStatus, refreshCurrentFolder } = get();
    if (!currentFolderPath || !window.xivig?.commitGit) {
      return { success: false, error: 'No workspace open' };
    }

    const res = await window.xivig.commitGit(currentFolderPath, msg, amend);
    if (res.success) {
      await loadGitStatus();
      await refreshCurrentFolder();
    }
    return res;
  },

  loadRecentHistory: async () => {
    if (window.xivig?.getRecentHistory) {
      const res = await window.xivig.getRecentHistory();
      set({
        recentFiles: res.files || [],
        recentWorkspaces: res.workspaces || [],
      });
    }
  },

  setInitialSession: (folderPath, isSidebarOpen, view) => {
    set({
      currentFolderPath: folderPath,
      currentFolderName: folderPath ? folderPath.split(/[/\\]/).filter(Boolean).pop() || folderPath : null,
      isSidebarOpen,
      activeSidebarView: view,
    });
  },

  closeCurrentFolder: () => {
    set({
      currentFolderPath: null,
      currentFolderName: null,
      fileTree: [],
      workspaceFolders: [],
      workspaceTrees: {},
      currentWorkspaceFile: null,
      isWorkspaceUntitled: false,
    });
    useEditorStore.getState().persistSessionNow?.();
  },

  refreshCurrentFolder: async (targetPathToExpand?: string) => {
    if (refreshInFlight) {
      if (targetPathToExpand) pendingRefreshTarget = targetPathToExpand;
      return refreshInFlight;
    }

    const runRefresh = async (expandTarget?: string): Promise<void> => {
      const { currentFolderPath, fileTree, workspaceFolders, workspaceTrees } = get();
      if (!currentFolderPath || !window.xivig?.readDir) return;

      const norm = (p: string) => p.replace(/\\/g, '/');

      // 1. Collect all expanded paths across primary and multi-root trees
      const expandedPaths = new Set<string>();
      const walkCollect = (items: FileItem[]) => {
        for (const item of items) {
          if (item.isDirectory && item.isExpanded) {
            expandedPaths.add(norm(item.path));
            if (item.children) {
              walkCollect(item.children);
            }
          }
        }
      };
      walkCollect(fileTree);
      for (const tree of Object.values(workspaceTrees)) {
        walkCollect(tree);
      }

      // 2. Automatically expand ancestor directories leading to expandTarget
      if (expandTarget) {
        const rootsToCheck = workspaceFolders.length > 0
          ? workspaceFolders.map((w) => w.path)
          : [currentFolderPath];
        const normTarget = norm(expandTarget).replace(/\/+$/, '');
        for (const rootPath of rootsToCheck) {
          const normCurrent = norm(rootPath).replace(/\/+$/, '');
          if (normTarget.startsWith(normCurrent)) {
            const relative = normTarget.slice(normCurrent.length).replace(/^\/+/, '');
            const segments = relative.split('/').filter(Boolean);
            let curr = normCurrent;
            for (let i = 0; i < segments.length; i++) {
              curr = `${curr}/${segments[i]}`;
              expandedPaths.add(curr);
            }
          }
        }
      }

      // 3. Concurrently load file tree preserving expanded state
      const loadDirectoryChildren = async (dirPath: string): Promise<FileItem[]> => {
        if (!window.xivig?.readDir) return [];
        const res = await window.xivig.readDir(dirPath);
        if (!res.success || !res.items) return [];

        const items = await Promise.all(
          res.items.map(async (entry): Promise<FileItem> => {
            const entryNorm = norm(entry.path);
            const isExpanded = entry.isDirectory && expandedPaths.has(entryNorm);
            let children: FileItem[] | undefined = undefined;

            if (entry.isDirectory) {
              children = isExpanded ? await loadDirectoryChildren(entry.path) : [];
            }

            return {
              id: entry.path,
              name: entry.name,
              path: entry.path,
              isDirectory: entry.isDirectory,
              extension: entry.name.includes('.') ? entry.name.split('.').pop() : undefined,
              isExpanded,
              children,
            };
          })
        );

        items.sort(compareFileItems);
        return items;
      };

      const extraRoots = workspaceFolders
        .map((w) => w.path)
        .filter((p) => normPath(p) !== normPath(currentFolderPath));

      const [updatedTree, ...extraTrees] = await Promise.all([
        loadDirectoryChildren(currentFolderPath),
        ...extraRoots.map((root) => loadDirectoryChildren(root)),
      ]);

      const nextTrees: Record<string, FileItem[]> = {
        [currentFolderPath]: updatedTree,
      };
      extraRoots.forEach((root, idx) => {
        nextTrees[root] = extraTrees[idx];
      });

      set({ fileTree: updatedTree, workspaceTrees: nextTrees });
      get().loadGitStatus();
    };

    refreshInFlight = runRefresh(targetPathToExpand).finally(() => {
      refreshInFlight = null;
      if (pendingRefreshTarget) {
        const nextTarget = pendingRefreshTarget;
        pendingRefreshTarget = undefined;
        get().refreshCurrentFolder(nextTarget);
      }
    });

    return refreshInFlight;
  },

  setCurrentFolder: (folderPath, rawItems, options) => {
    const folderName = folderPath.split(/[/\\]/).filter(Boolean).pop() || folderPath;
    const items = mapRawEntriesToFileItems(rawItems);

    set((state) => ({
      currentFolderPath: folderPath,
      currentFolderName: folderName,
      fileTree: items,
      workspaceTrees: options?.resetMultiRoot
        ? { [folderPath]: items }
        : { ...state.workspaceTrees, [folderPath]: items },
      ...(options?.resetMultiRoot
        ? {
            workspaceFolders: [{ path: folderPath, name: folderName }],
            currentWorkspaceFile: null,
            isWorkspaceUntitled: false,
          }
        : {}),
      activeSidebarView: 'explorer',
      isSidebarOpen: true,
    }));

    get().loadRecentHistory();
    get().loadGitStatus();
    useEditorStore.getState().persistSessionNow?.();

    // Automatically open primary entrypoint file if no project document is currently open
    try {
      const editorStore = useEditorStore.getState();
      const currentDocs = editorStore.documents;
      const hasProjectDoc = currentDocs.some((d) => d.path && (d.path.startsWith(folderPath) || d.path.includes(folderName)));

      if (!hasProjectDoc) {
        const filesOnly = items.filter((i) => !i.isDirectory && !NON_PREVIEWABLE_BINARY_EXT.test(i.name));
        if (filesOnly.length > 0) {
          const preferredNames = [
            'index.html',
            'index.htm',
            'index.js',
            'index.ts',
            'main.js',
            'main.ts',
            'app.js',
            'app.ts',
            'main.py',
            'app.py',
            'README.md',
            'readme.md',
            'package.json',
          ];

          let targetFile = filesOnly.find((f) => preferredNames.includes(f.name.toLowerCase()));
          if (!targetFile) {
            targetFile = filesOnly[0];
          }

          if (targetFile && window.xivig?.readFile) {
            window.xivig.readFile(targetFile.path).then((res) => {
              if (res.success && res.content !== undefined) {
                // If only welcome-tab was open, close it
                const docsNow = useEditorStore.getState().documents;
                if (docsNow.length === 1 && docsNow[0].id === 'welcome-tab') {
                  useEditorStore.getState().closeDocument('welcome-tab');
                }
                useEditorStore.getState().openDocument({
                  path: targetFile.path,
                  name: targetFile.name,
                  content: res.content,
                  language: targetFile.name,
                });
              }
            }).catch(() => {});
          }
        }
      }
    } catch {}
  },

  toggleFolderExpanded: (itemPath) => {
    set((state) => {
      const toggleFn = (item: FileItem): FileItem => ({ ...item, isExpanded: !item.isExpanded });
      const primaryRes = updateTreeNode(state.fileTree, itemPath, toggleFn);

      let treesChanged = false;
      const nextTrees: Record<string, FileItem[]> = {};
      for (const [k, tree] of Object.entries(state.workspaceTrees)) {
        const res = updateTreeNode(tree, itemPath, toggleFn);
        if (res.changed) treesChanged = true;
        nextTrees[k] = res.items;
      }

      return {
        fileTree: primaryRes.items,
        workspaceTrees: treesChanged ? nextTrees : state.workspaceTrees,
      };
    });
  },

  setFolderChildren: (folderPath, children) => {
    set((state) => {
      const setChildrenFn = (item: FileItem): FileItem => ({ ...item, children, isExpanded: true });
      const primaryRes = updateTreeNode(state.fileTree, folderPath, setChildrenFn);

      let treesChanged = false;
      const nextTrees: Record<string, FileItem[]> = {};
      for (const [k, tree] of Object.entries(state.workspaceTrees)) {
        const res = updateTreeNode(tree, folderPath, setChildrenFn);
        if (res.changed) treesChanged = true;
        nextTrees[k] = res.items;
      }

      return {
        fileTree: primaryRes.items,
        workspaceTrees: treesChanged ? nextTrees : state.workspaceTrees,
      };
    });
  },

  setActiveSidebarView: (view) => {
    const { activeSidebarView, isSidebarOpen } = get();
    if (activeSidebarView === view && isSidebarOpen) {
      set({ isSidebarOpen: false });
    } else {
      set({ activeSidebarView: view, isSidebarOpen: true });
    }
  },

  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
}));
