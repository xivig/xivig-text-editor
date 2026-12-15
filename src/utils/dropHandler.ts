import { useEditorStore } from '../stores/editorStore';
import { useFileStore } from '../stores/fileStore';
import { isImageFile, isSvgFile } from './imageUtils';

export type DropTargetZone = 'sidebar' | 'editor' | 'editor-side';

export const XIVIG_FILE_MIME = 'application/x-xivig-file';
export const XIVIG_TAB_MIME = 'application/x-xivig-tab';

export interface InternalDraggedFile {
  path: string;
  name: string;
  isDirectory?: boolean;
}

/**
 * Checks whether a DragEvent contains external OS files/folders or internal XivCode file/tab drags.
 */
export function isSupportedDragPayload(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  const types = Array.from(dataTransfer.types || []);
  return (
    types.includes('Files') ||
    types.includes(XIVIG_FILE_MIME) ||
    types.includes(XIVIG_TAB_MIME)
  );
}

/**
 * Extracts real filesystem paths for dropped OS files/folders.
 * Uses Electron's `webUtils.getPathForFile` exposed via preload (required in Electron 32+).
 */
export function extractDroppedPaths(dataTransfer: DataTransfer | null): string[] {
  if (!dataTransfer?.files || dataTransfer.files.length === 0) return [];
  const paths: string[] = [];
  const getPathFn = typeof window !== 'undefined' ? window.xivig?.getPathForFile : undefined;

  for (let i = 0; i < dataTransfer.files.length; i++) {
    const file = dataTransfer.files[i];
    const resolvedPath = (getPathFn ? getPathFn(file) : '') || (file as any).path || '';
    if (resolvedPath) {
      paths.push(resolvedPath);
    }
  }
  return paths;
}

function openFileInTargetZone(
  docPayload: { path: string | null; name: string; content: string; language: string },
  target: DropTargetZone
): void {
  const editorStore = useEditorStore.getState();

  if (editorStore.documents.length === 1 && editorStore.documents[0].id === 'welcome-tab') {
    editorStore.closeDocument('welcome-tab');
  }

  if (target === 'editor-side') {
    if (editorStore.splitLayout === 'single') {
      editorStore.setSplitLayout('two-columns');
    }
    editorStore.setActivePane('secondary');
  } else if (target === 'editor' && editorStore.splitLayout !== 'single' && editorStore.activePane === 'secondary') {
    editorStore.setActivePane('primary');
  }

  editorStore.openDocument(docPayload);
}

/**
 * Processes dropped OS files/folders, internal sidebar items, or dragged tabs.
 * Uses a single batched IPC call (`openDroppedPaths`) for maximum throughput.
 */
export async function handleDropTransfer(
  dataTransfer: DataTransfer | null,
  target: DropTargetZone
): Promise<boolean> {
  if (!dataTransfer) return false;

  // 1. Internal Tab dropped onto the side split zone
  const draggedTabId = dataTransfer.getData(XIVIG_TAB_MIME);
  if (draggedTabId) {
    if (target === 'editor-side') {
      const editorStore = useEditorStore.getState();
      if (editorStore.splitLayout === 'single') {
        editorStore.setSplitLayout('two-columns');
      }
      editorStore.setSecondaryDocument(draggedTabId);
      editorStore.setActivePane('secondary');
    }
    return true;
  }

  // 2. Internal Sidebar file/folder drag
  const rawInternalFile = dataTransfer.getData(XIVIG_FILE_MIME);
  if (rawInternalFile) {
    try {
      const parsed = JSON.parse(rawInternalFile) as InternalDraggedFile;
      if (parsed.isDirectory) {
        await useFileStore.getState().addWorkspaceFolder(parsed.path);
        return true;
      }
      if (parsed.path && window.xivig?.readFile) {
        const res = await window.xivig.readFile(parsed.path);
        if (res.success && res.content !== undefined) {
          openFileInTargetZone(
            {
              path: parsed.path,
              name: parsed.name,
              content: res.content,
              language: parsed.name,
            },
            target
          );
          return true;
        }
      }
    } catch {
      return false;
    }
  }

  // 3. External OS files and folders
  const droppedPaths = extractDroppedPaths(dataTransfer);
  if (droppedPaths.length > 0 && window.xivig?.openDroppedPaths) {
    try {
      const res = await window.xivig.openDroppedPaths(droppedPaths);
      if (res?.success && Array.isArray(res.items) && res.items.length > 0) {
        const folders = res.items.filter((item) => item.success && item.type === 'folder');
        const files = res.items.filter((item) => item.success && item.type === 'file');

        const fileStore = useFileStore.getState();
        for (const folder of folders) {
          await fileStore.addWorkspaceFolder(folder.path, folder.files || []);
        }

        for (const file of files) {
          openFileInTargetZone(
            {
              path: file.path,
              name: file.name || file.path.split(/[/\\]/).pop() || 'File',
              content: file.content ?? '',
              language: file.name || 'text',
            },
            target
          );
        }

        return folders.length > 0 || files.length > 0;
      }
    } catch {
      // Fall through to per-file fallback
    }
  }

  // Legacy / browser preview fallback (no Electron IPC)
  const dtFiles = dataTransfer.files;
  if (!dtFiles || dtFiles.length === 0) return false;

  const fallbackPaths = extractDroppedPaths(dataTransfer);
  for (let i = 0; i < dtFiles.length; i++) {
    const file = dtFiles[i];
    const entry = (dataTransfer.items?.[i] as any)?.webkitGetAsEntry?.();
    if (entry?.isDirectory) {
      const folderPath = fallbackPaths[i];
      if (folderPath) {
        await useFileStore.getState().addWorkspaceFolder(folderPath);
      }
      continue;
    }

    const filePath = fallbackPaths[i] || file.name;
    if (window.xivig?.readFile && fallbackPaths[i]) {
      try {
        const res = await window.xivig.readFile(filePath);
        if (res.success && res.content !== undefined) {
          openFileInTargetZone(
            {
              path: filePath,
              name: file.name,
              content: res.content,
              language: file.name,
            },
            target
          );
          continue;
        }
      } catch {}
    }

    await new Promise<void>((resolve) => {
      const reader = new FileReader();
      const isImg = isImageFile(file.name);
      reader.onload = () => {
        openFileInTargetZone(
          {
            path: null,
            name: file.name,
            content: (reader.result as string) || '',
            language: file.name,
          },
          target
        );
        resolve();
      };
      reader.onerror = () => resolve();
      if (isImg && !isSvgFile(file.name)) {
        reader.readAsDataURL(file);
      } else {
        reader.readAsText(file);
      }
    });
  }

  return true;
}
