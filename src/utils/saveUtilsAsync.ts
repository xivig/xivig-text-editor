import { EditorView } from '@codemirror/view';
import { trimTrailingWhitespace, ensureFinalNewline } from './textTransformations';
import { useSettingsStore } from '../stores/settingsStore';

/**
 * Async version of prepareContentForSave that lazy-loads js-beautify only when
 * saving with autoIndentOnSave enabled, keeping js-beautify out of the startup bundle.
 */
export async function prepareContentForSaveAsync(
  rawContent: string,
  docName: string,
  docLanguage: string,
  view?: EditorView | null
): Promise<string> {
  const settings = useSettingsStore.getState().settings;
  let content = rawContent;

  if (settings.autoIndentOnSave !== false && view) {
    try {
      const { autoIndentAndFormatEditor } = await import('./beautify');
      content = autoIndentAndFormatEditor(view, docName, docLanguage);
    } catch {
      content = view.state.doc.toString();
    }
  } else if (view) {
    content = view.state.doc.toString();
  }

  if (settings.trimTrailingWhitespace) {
    content = trimTrailingWhitespace(content);
  }

  if (settings.insertFinalNewline !== false) {
    content = ensureFinalNewline(content);
  }

  if (view && view.state.doc.toString() !== content) {
    try {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: content },
      });
    } catch {}
  }

  return content;
}
