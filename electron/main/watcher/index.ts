import chokidar, { FSWatcher } from 'chokidar';
import path from 'node:path';
import { BrowserWindow } from 'electron';
import { assertPathAuthorized } from '../security';

interface WindowWatcherEntry {
  watcher: FSWatcher;
  debounceTimeout: NodeJS.Timeout | null;
  folderPath: string;
}

const watchersByWindow = new Map<number, Map<string, WindowWatcherEntry>>();
const pendingStartsByWindow = new Map<number, Map<string, NodeJS.Immediate>>();

const IGNORED_SEGMENT_NAMES = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'dist-electron',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.output',
  '.venv',
  'venv',
  '__pycache__',
  'target',
  '.cache',
  '.turbo',
  '.parcel-cache',
  'coverage',
  '.DS_Store',
  'Thumbs.db',
]);

/**
 * Fast segment-based ignore predicate compatible with Chokidar v4/v5 (which removed glob support).
 * Prevents recursive scanning/watching of heavy build, dependency, and VCS directories.
 */
export function shouldIgnoreWatchPath(targetPath: string): boolean {
  const parts = targetPath.split(/[/\\]/);
  for (let i = 0; i < parts.length; i++) {
    if (IGNORED_SEGMENT_NAMES.has(parts[i])) {
      return true;
    }
  }
  return false;
}

function normalizeWatchKey(folderPath: string): string {
  const resolved = path.resolve(folderPath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function startWatcherAsync(folderPath: string, win: BrowserWindow): void {
  if (!folderPath || !win || win.isDestroyed()) return;

  const winId = win.id;
  const key = normalizeWatchKey(folderPath);

  let pendingMap = pendingStartsByWindow.get(winId);
  if (!pendingMap) {
    pendingMap = new Map();
    pendingStartsByWindow.set(winId, pendingMap);
  }
  const existingImmediate = pendingMap.get(key);
  if (existingImmediate) {
    clearImmediate(existingImmediate);
  }

  // Defer chokidar initialization off the synchronous IPC return path so folder open/add returns instantly.
  const handle = setImmediate(() => {
    pendingMap?.delete(key);
    if (!win || win.isDestroyed()) return;

    try {
      assertPathAuthorized(winId, folderPath, 'workspace:watch');

      let winWatchers = watchersByWindow.get(winId);
      if (!winWatchers) {
        winWatchers = new Map();
        watchersByWindow.set(winId, winWatchers);
      }

      if (winWatchers.has(key)) {
        return;
      }

      const watcher = chokidar.watch(folderPath, {
        ignored: shouldIgnoreWatchPath,
        ignoreInitial: true,
        persistent: true,
        ignorePermissionErrors: true,
        awaitWriteFinish: false,
        depth: 4,
      });

      const entry: WindowWatcherEntry = {
        watcher,
        debounceTimeout: null,
        folderPath,
      };

      const triggerRefresh = (event: string, filePath: string) => {
        if (entry.debounceTimeout) clearTimeout(entry.debounceTimeout);
        entry.debounceTimeout = setTimeout(() => {
          entry.debounceTimeout = null;
          if (!win || win.isDestroyed()) return;
          win.webContents.send('workspace:files-changed', {
            event,
            path: filePath,
            folderPath,
          });
        }, 300);
      };

      watcher
        .on('add', (p) => triggerRefresh('add', p))
        .on('change', (p) => triggerRefresh('change', p))
        .on('unlink', (p) => triggerRefresh('unlink', p))
        .on('addDir', (p) => triggerRefresh('addDir', p))
        .on('unlinkDir', (p) => triggerRefresh('unlinkDir', p))
        .on('error', (err) => console.error(`[Xivig Watcher Win-${winId}] Error:`, err));

      winWatchers.set(key, entry);
      console.log(`[Xivig Watcher Win-${winId}] Watching workspace:`, folderPath);
    } catch (err: any) {
      console.error(`[Xivig Watcher Win-${winId}] Failed to watch:`, err.message);
    }
  });

  pendingMap.set(key, handle);
}

export function watchWorkspace(folderPath: string, win: BrowserWindow | null): void {
  if (!folderPath || !win || win.isDestroyed()) return;
  stopWatching(win.id);
  startWatcherAsync(folderPath, win);
}

export function addWorkspaceWatch(folderPath: string, win: BrowserWindow | null): void {
  if (!folderPath || !win || win.isDestroyed()) return;
  startWatcherAsync(folderPath, win);
}

export function stopWatching(winId?: number, folderPath?: string): void {
  if (winId !== undefined && folderPath !== undefined) {
    const key = normalizeWatchKey(folderPath);
    const pendingMap = pendingStartsByWindow.get(winId);
    const pending = pendingMap?.get(key);
    if (pending) {
      clearImmediate(pending);
      pendingMap?.delete(key);
    }
    const winWatchers = watchersByWindow.get(winId);
    const entry = winWatchers?.get(key);
    if (entry) {
      if (entry.debounceTimeout) clearTimeout(entry.debounceTimeout);
      entry.watcher.close().catch(() => {});
      winWatchers?.delete(key);
      console.log(`[Xivig Watcher Win-${winId}] Stopped watching:`, folderPath);
    }
    return;
  }

  if (winId !== undefined) {
    const pendingMap = pendingStartsByWindow.get(winId);
    if (pendingMap) {
      for (const handle of pendingMap.values()) {
        clearImmediate(handle);
      }
      pendingStartsByWindow.delete(winId);
    }
    const winWatchers = watchersByWindow.get(winId);
    if (winWatchers) {
      for (const entry of winWatchers.values()) {
        if (entry.debounceTimeout) clearTimeout(entry.debounceTimeout);
        entry.watcher.close().catch(() => {});
      }
      watchersByWindow.delete(winId);
      console.log(`[Xivig Watcher Win-${winId}] Stopped watching.`);
    }
  } else {
    for (const pendingMap of pendingStartsByWindow.values()) {
      for (const handle of pendingMap.values()) {
        clearImmediate(handle);
      }
    }
    pendingStartsByWindow.clear();
    for (const [id, winWatchers] of watchersByWindow) {
      for (const entry of winWatchers.values()) {
        if (entry.debounceTimeout) clearTimeout(entry.debounceTimeout);
        entry.watcher.close().catch(() => {});
      }
      console.log(`[Xivig Watcher Win-${id}] Stopped watching.`);
    }
    watchersByWindow.clear();
  }
}
