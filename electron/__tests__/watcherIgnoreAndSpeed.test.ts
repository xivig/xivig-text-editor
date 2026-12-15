import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('chokidar', () => ({
  default: {
    watch: vi.fn(() => {
      const listeners: Record<string, Function[]> = {};
      const watcher = {
        on(event: string, cb: Function) {
          listeners[event] = listeners[event] || [];
          listeners[event].push(cb);
          return watcher;
        },
        close: vi.fn(async () => {}),
      };
      return watcher;
    }),
  },
}));

vi.mock('electron', () => ({
  BrowserWindow: {
    fromWebContents: vi.fn(),
  },
  app: {
    getPath: vi.fn(() => 'C:\\temp'),
  },
}));

import chokidar from 'chokidar';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { shouldIgnoreWatchPath, watchWorkspace, addWorkspaceWatch, stopWatching } from '../main/watcher';
import { addApprovedWorkspace, clearWindowPermissions } from '../main/security';

describe('Watcher: Chokidar v5 segment ignore predicate & non-blocking startup', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xivig-watch-test-'));
  const secondDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xivig-watch-test2-'));

  beforeEach(() => {
    vi.clearAllMocks();
    clearWindowPermissions(777);
    stopWatching(777);
  });

  afterEach(() => {
    stopWatching(777);
    clearWindowPermissions(777);
  });

  it('ignores node_modules, .git, dist, and build directories across POSIX and Windows paths', () => {
    expect(shouldIgnoreWatchPath('/proj/node_modules/react/index.js')).toBe(true);
    expect(shouldIgnoreWatchPath('C:\\proj\\node_modules\\@types\\node\\index.d.ts')).toBe(true);
    expect(shouldIgnoreWatchPath('C:\\proj\\.git\\objects\\ab\\cdef')).toBe(true);
    expect(shouldIgnoreWatchPath('/proj/dist/bundle.js')).toBe(true);
    expect(shouldIgnoreWatchPath('/proj/dist-electron/main/index.js')).toBe(true);
    expect(shouldIgnoreWatchPath('/proj/.venv/lib/python3.11/site.py')).toBe(true);
    expect(shouldIgnoreWatchPath('/proj/target/debug/app')).toBe(true);
    expect(shouldIgnoreWatchPath('/proj/.DS_Store')).toBe(true);
  });

  it('does not ignore normal project source files or similarly named files', () => {
    expect(shouldIgnoreWatchPath('/proj/src/index.ts')).toBe(false);
    expect(shouldIgnoreWatchPath('C:\\proj\\src\\components\\Sidebar.tsx')).toBe(false);
    expect(shouldIgnoreWatchPath('/proj/src/node_modules_helper.ts')).toBe(false);
    expect(shouldIgnoreWatchPath('/proj/package.json')).toBe(false);
  });

  it('defers chokidar watch creation off the synchronous call and supports multi-root watches', async () => {
    addApprovedWorkspace(777, tempDir);
    addApprovedWorkspace(777, secondDir);

    const mockWin = {
      id: 777,
      isDestroyed: () => false,
      webContents: { send: vi.fn() },
    } as any;

    watchWorkspace(tempDir, mockWin);
    // Should return immediately without blocking on chokidar.watch synchronously
    expect(chokidar.watch).not.toHaveBeenCalled();

    addWorkspaceWatch(secondDir, mockWin);

    await new Promise((resolve) => setImmediate(resolve));
    expect(chokidar.watch).toHaveBeenCalledTimes(2);
    expect(chokidar.watch).toHaveBeenCalledWith(
      tempDir,
      expect.objectContaining({
        ignored: shouldIgnoreWatchPath,
        ignoreInitial: true,
        ignorePermissionErrors: true,
      })
    );
  });
});
