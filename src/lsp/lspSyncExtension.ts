import { ViewPlugin, ViewUpdate, EditorView } from '@codemirror/view';
import { Extension } from '@codemirror/state';
import { LspClient } from './lspClient';
import { useLspStore } from './lspStore';

function hasRunningServerForLanguage(languageId: string): boolean {
  const servers = useLspStore.getState().servers || [];
  const norm = languageId.toLowerCase();
  return servers.some(
    (s) =>
      s.status === 'running' &&
      (s.languages?.some((l) => l.toLowerCase() === norm) ?? false)
  );
}

export function createLspSyncExtension(filePath: string, languageId: string): Extension {
  if (!filePath || filePath.startsWith('untitled')) {
    return [];
  }

  const uri = LspClient.pathToUri(filePath);

  return ViewPlugin.fromClass(
    class {
      private version = 1;
      private changeTimeout: NodeJS.Timeout | null = null;
      private openedInLsp = false;

      constructor(view: EditorView) {
        // Avoid serializing multi-MB documents when no LSP server is running for this language
        if (hasRunningServerForLanguage(languageId)) {
          this.openedInLsp = true;
          LspClient.openDocument(
            {
              uri,
              languageId,
              version: this.version,
              text: view.state.doc.toString(),
            },
            filePath
          );
        }
      }

      update(update: ViewUpdate) {
        if (update.docChanged) {
          this.version++;
          if (this.changeTimeout) {
            clearTimeout(this.changeTimeout);
          }

          // Debounce textDocument/didChange (250ms) and skip serialization when no LSP server is active
          this.changeTimeout = setTimeout(() => {
            if (!hasRunningServerForLanguage(languageId)) return;
            const currentText = update.view.state.doc.toString();
            if (!this.openedInLsp) {
              this.openedInLsp = true;
              LspClient.openDocument(
                { uri, languageId, version: this.version, text: currentText },
                filePath
              );
            } else {
              LspClient.changeDocument(uri, currentText, filePath, languageId);
            }
          }, 250);
        }
      }

      destroy() {
        if (this.changeTimeout) {
          clearTimeout(this.changeTimeout);
        }
        if (this.openedInLsp) {
          LspClient.closeDocument(uri, filePath, languageId);
        }
      }
    }
  );
}
