// @vitest-environment jsdom
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { useEditorStore } from '../stores/editorStore';
import { useFileStore } from '../stores/fileStore';
import {
  extractDroppedPaths,
  handleDropTransfer,
  XIVIG_FILE_MIME,
  XIVIG_TAB_MIME,
} from '../utils/dropHandler';
import { Sidebar } from '../components/sidebar/Sidebar';

function createMockDataTransfer(overrides: {
  files?: any[];
  data?: Record<string, string>;
  types?: string[];
}): DataTransfer {
  const data = overrides.data || {};
  const files = overrides.files || [];
  return {
    files: files as any,
    items: [] as any,
    types: overrides.types || (files.length > 0 ? ['Files'] : Object.keys(data)),
    dropEffect: 'none',
    effectAllowed: 'all',
    getData: (mime: string) => data[mime] || '',
    setData: vi.fn(),
  } as unknown as DataTransfer;
}

describe('Drag & Drop (Sidebar + Side Split) and Multi-Root Folder Loading', () => {
  beforeEach(() => {
    useEditorStore.setState({
      documents: [
        {
          id: 'doc-1',
          path: '/proj/main.ts',
          name: 'main.ts',
          content: 'const a = 1;',
          language: 'typescript',
          isDirty: false,
          cursor: { line: 1, col: 1 },
        },
      ],
      activeDocumentId: 'doc-1',
      secondaryDocumentId: null,
      splitLayout: 'single',
      activePane: 'primary',
    });

    useFileStore.setState({
      currentFolderPath: null,
      currentFolderName: null,
      fileTree: [],
      workspaceFolders: [],
      workspaceTrees: {},
      isSidebarOpen: true,
      activeSidebarView: 'explorer',
      gitChanges: [],
      recentFiles: [],
      recentWorkspaces: [],
    });

    (window as any).xivig = {
      getPathForFile: vi.fn((file: any) => file._electronRealPath || ''),
      openDroppedPaths: vi.fn(async (paths: string[]) => ({
        success: true,
        items: paths.map((p) => {
          if (p.endsWith('project-a') || p.endsWith('project-b')) {
            const name = p.split(/[/\\]/).pop()!;
            return {
              success: true,
              type: 'folder' as const,
              path: p,
              name,
              files: [
                { path: `${p}/index.ts`, name: 'index.ts', isDirectory: false },
                { path: `${p}/src`, name: 'src', isDirectory: true },
              ],
            };
          }
          const name = p.split(/[/\\]/).pop() || 'file.ts';
          return {
            success: true,
            type: 'file' as const,
            path: p,
            name,
            content: `// content of ${name}`,
            isBinary: false,
          };
        }),
      })),
      readFile: vi.fn(async (p: string) => ({
        success: true,
        content: `// readFile: ${p}`,
      })),
      readDir: vi.fn(async () => ({ success: true, items: [] })),
      getRecentHistory: vi.fn(async () => ({ files: [], workspaces: [] })),
      getGitStatus: vi.fn(async () => ({ isRepo: false, branch: '', changes: [] })),
      closeWorkspace: vi.fn(async () => true),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extractDroppedPaths resolves paths via Electron preload getPathForFile even when File.path is undefined', () => {
    const dt = createMockDataTransfer({
      files: [
        { name: 'app.ts', _electronRealPath: 'C:\\repo\\app.ts' }, // File.path intentionally missing (Electron 32+)
        { name: 'folder', _electronRealPath: 'C:\\repo\\folder' },
      ],
    });

    const paths = extractDroppedPaths(dt);
    expect(paths).toEqual(['C:\\repo\\app.ts', 'C:\\repo\\folder']);
    expect((window as any).xivig.getPathForFile).toHaveBeenCalledTimes(2);
  });

  it('opens dropped folder on sidebar and adds subsequent dropped folders as multi-root in a single IPC call', async () => {
    const dt1 = createMockDataTransfer({
      files: [{ name: 'project-a', _electronRealPath: '/work/project-a' }],
    });
    const handled1 = await handleDropTransfer(dt1, 'sidebar');
    expect(handled1).toBe(true);

    let state = useFileStore.getState();
    expect(state.currentFolderPath).toBe('/work/project-a');
    expect(state.workspaceFolders).toHaveLength(1);
    expect(state.fileTree.some((f) => f.name === 'index.ts')).toBe(true);

    // Drop second folder onto sidebar -> multi-root without wiping first
    const dt2 = createMockDataTransfer({
      files: [{ name: 'project-b', _electronRealPath: '/work/project-b' }],
    });
    const handled2 = await handleDropTransfer(dt2, 'sidebar');
    expect(handled2).toBe(true);

    state = useFileStore.getState();
    expect(state.workspaceFolders).toHaveLength(2);
    expect(state.workspaceFolders[0].path).toBe('/work/project-a');
    expect(state.workspaceFolders[1].path).toBe('/work/project-b');
    expect(state.workspaceTrees['/work/project-b']).toBeDefined();
    expect(state.workspaceTrees['/work/project-b'].some((f) => f.name === 'index.ts')).toBe(true);
  });

  it('opens external file dropped to the side in two-columns split view', async () => {
    const dt = createMockDataTransfer({
      files: [{ name: 'helper.ts', _electronRealPath: '/work/helper.ts' }],
    });

    const handled = await handleDropTransfer(dt, 'editor-side');
    expect(handled).toBe(true);

    const ed = useEditorStore.getState();
    expect(ed.splitLayout).toBe('two-columns');
    expect(ed.activePane).toBe('secondary');
    const secondary = ed.getSecondaryDocument();
    expect(secondary?.path).toBe('/work/helper.ts');
    expect(secondary?.content).toBe('// content of helper.ts');
  });

  it('opens internal sidebar file or dragged tab dropped to the side in split view', async () => {
    const dtSidebar = createMockDataTransfer({
      data: {
        [XIVIG_FILE_MIME]: JSON.stringify({ path: '/work/utils.ts', name: 'utils.ts', isDirectory: false }),
      },
    });
    await handleDropTransfer(dtSidebar, 'editor-side');

    let ed = useEditorStore.getState();
    expect(ed.splitLayout).toBe('two-columns');
    expect(ed.getSecondaryDocument()?.path).toBe('/work/utils.ts');

    // Drag primary tab to side
    const dtTab = createMockDataTransfer({
      data: {
        [XIVIG_TAB_MIME]: 'doc-1',
      },
    });
    await handleDropTransfer(dtTab, 'editor-side');
    ed = useEditorStore.getState();
    expect(ed.secondaryDocumentId).toBe('doc-1');
  });

  it('renders multi-root workspace folders in Sidebar and handles drop on sidebar-dropzone', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(React.createElement(Sidebar));
    });

    const dropzone = container.querySelector('[data-testid="sidebar-dropzone"]') as HTMLElement;
    expect(dropzone).not.toBeNull();

    // Add two workspace folders and verify both render in Sidebar Explorer
    await act(async () => {
      await useFileStore.getState().addWorkspaceFolder('/work/project-a', [
        { path: '/work/project-a/alpha.ts', name: 'alpha.ts', isDirectory: false },
      ]);
      await useFileStore.getState().addWorkspaceFolder('/work/project-b', [
        { path: '/work/project-b/beta.ts', name: 'beta.ts', isDirectory: false },
      ]);
    });

    const text = container.textContent || '';
    expect(text).toContain('project-a');
    expect(text).toContain('project-b');
    expect(text).toContain('alpha.ts');
    expect(text).toContain('beta.ts');

    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });
});
