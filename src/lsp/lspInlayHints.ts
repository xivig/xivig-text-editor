import { ViewPlugin, ViewUpdate, EditorView, Decoration, DecorationSet, WidgetType } from '@codemirror/view';
import { Extension, RangeSetBuilder, StateEffect } from '@codemirror/state';
import { LspClient } from './lspClient';
import { useLspStore } from './lspStore';
import { positionToOffset, offsetToPosition } from './lspUtils';
import { InlayHintKind } from './types';

const setLspInlayHintsEffect = StateEffect.define<DecorationSet>();

function hasRunningLspForLanguage(languageId: string): boolean {
  const servers = useLspStore.getState().servers || [];
  const norm = (languageId || '').toLowerCase();
  return servers.some(
    (s) => s.status === 'running' && (s.languages?.some((l) => l.toLowerCase() === norm) ?? false)
  );
}

class InlayHintWidget extends WidgetType {
  constructor(private label: string, private kind?: InlayHintKind) {
    super();
  }

  eq(other: InlayHintWidget): boolean {
    return other.label === this.label && other.kind === this.kind;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-lsp-inlay-hint';
    span.style.fontSize = '0.85em';
    span.style.opacity = '0.65';
    span.style.color = 'var(--xivig-text-dim, #646b7a)';
    span.style.userSelect = 'none';
    span.style.pointerEvents = 'none';
    span.style.fontStyle = 'italic';
    span.style.padding = '0 2px';

    const raw = this.label.trim();
    if (this.kind === InlayHintKind.Parameter) {
      span.textContent = raw.endsWith(':') ? raw : `${raw}:`;
    } else if (this.kind === InlayHintKind.Type) {
      span.textContent = raw.startsWith(':') ? raw : `: ${raw}`;
    } else {
      span.textContent = raw;
    }

    return span;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

export function createLspInlayHintsExtension(filePath: string, languageId: string): Extension {
  if (!filePath || filePath.startsWith('untitled')) return [];

  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet = Decoration.none;
      private timer: NodeJS.Timeout | null = null;
      private destroyed = false;

      constructor(view: EditorView) {
        if (hasRunningLspForLanguage(languageId)) {
          this.fetchHints(view);
        }
      }

      update(update: ViewUpdate) {
        for (const tr of update.transactions) {
          for (const eff of tr.effects) {
            if (eff.is(setLspInlayHintsEffect)) {
              this.decorations = eff.value;
              return;
            }
          }
        }
        if (update.docChanged) {
          this.decorations = this.decorations.map(update.changes);
        }
        if (update.docChanged || update.viewportChanged) {
          if (this.timer) clearTimeout(this.timer);
          if (!hasRunningLspForLanguage(languageId)) {
            this.decorations = Decoration.none;
            return;
          }
          this.timer = setTimeout(() => this.fetchHints(update.view), 300);
        }
      }

      async fetchHints(view: EditorView) {
        if (!hasRunningLspForLanguage(languageId)) return;
        const startPos = offsetToPosition(view.state.doc, view.viewport.from);
        const endPos = offsetToPosition(view.state.doc, view.viewport.to);

        const hints = await LspClient.getInlayHints(
          filePath,
          { start: startPos, end: endPos },
          languageId
        );

        if (this.destroyed) return;

        if (!hints || hints.length === 0) {
          view.dispatch({ effects: setLspInlayHintsEffect.of(Decoration.none) });
          return;
        }

        const builder = new RangeSetBuilder<Decoration>();
        const sorted = [...hints].sort((a, b) => {
          if (a.position.line !== b.position.line) return a.position.line - b.position.line;
          return a.position.character - b.position.character;
        });

        for (const hint of sorted) {
          const offset = positionToOffset(view.state.doc, hint.position);
          if (offset >= 0 && offset <= view.state.doc.length) {
            builder.add(
              offset,
              offset,
              Decoration.widget({
                widget: new InlayHintWidget(hint.label, hint.kind),
                side: 1,
              })
            );
          }
        }

        view.dispatch({ effects: setLspInlayHintsEffect.of(builder.finish()) });
      }

      destroy() {
        this.destroyed = true;
        if (this.timer) clearTimeout(this.timer);
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );
}
