import { linter, lintGutter, Diagnostic } from '@codemirror/lint';
import { EditorView } from '@codemirror/view';
import { syntaxTree } from '@codemirror/language';
import { Extension } from '@codemirror/state';
import { useDiagnosticsStore, DiagnosticItem } from '../../stores/diagnosticsStore';

import { validateCargoToml } from '../../extensions/builtin/rust';

export function createDiagnosticsLinter(
  docId: string,
  docPath: string | null,
  docName: string,
  docLanguage?: string
): Extension[] {
  let lastDiagnosticsSig = '';

  const customLinter = linter((view: EditorView) => {
    const doc = view.state.doc;
    const diagnostics: Diagnostic[] = [];
    const lowerName = (docName || '').toLowerCase();
    const rawExt = lowerName.includes('.') ? lowerName.split('.').pop() || '' : '';
    const langLower = (docLanguage || '').toLowerCase();
    const ext = rawExt || (langLower && langLower !== 'text' && langLower !== 'plaintext' ? langLower : '');

    // 0. Cargo.toml Manifest Validation
    if (lowerName === 'cargo.toml') {
      const result = validateCargoToml(doc.toString());
      if (!result.valid) {
        for (const msg of result.errors) {
          diagnostics.push({
            from: 0,
            to: Math.min(doc.length, Math.max(1, doc.line(1).to)),
            severity: 'error',
            source: 'cargo-toml',
            message: msg,
          });
        }
      }
    }

    // 1. JSON Parser validation (only serialize full doc for JSON files)
    if (ext === 'json') {
      try {
        JSON.parse(doc.toString());
      } catch (err: any) {
        let pos = 0;
        const msg: string = err.message || 'JSON Syntax Error';

        // Check for "at position X" in error message
        const posMatch = msg.match(/at position (\d+)/i);
        if (posMatch) {
          pos = Math.min(doc.length, parseInt(posMatch[1], 10));
        } else {
          // Check for line/col format
          const lineMatch = msg.match(/line (\d+) column (\d+)/i);
          if (lineMatch) {
            const lineNum = parseInt(lineMatch[1], 10);
            const colNum = parseInt(lineMatch[2], 10);
            if (lineNum <= doc.lines) {
              const line = doc.line(lineNum);
              pos = Math.min(doc.length, line.from + Math.max(0, colNum - 1));
            }
          }
        }

        const from = Math.max(0, Math.min(doc.length, pos));
        const to = Math.min(doc.length, from + 1);

        diagnostics.push({
          from,
          to,
          severity: 'error',
          source: 'json',
          message: msg,
        });
      }
    }

    // 2. Syntax Tree Error Node Analysis (Lezer error nodes; skipped on huge files for responsiveness)
    if (doc.length <= 250_000) {
      try {
        const tree = syntaxTree(view.state);
        tree.iterate({
          enter: (node) => {
            if (node.type.isError || node.name === '⚠') {
              const from = Math.max(0, node.from);
              const to = Math.max(from + 1, Math.min(doc.length, node.to));
              const badSlice = doc.sliceString(from, Math.min(to, from + 32)) || 'token';

              diagnostics.push({
                from,
                to,
                severity: 'error',
                source: ext || 'syntax',
                message: `Syntax error: Unexpected ${badSlice === '\n' ? 'newline' : `token '${badSlice}'`}`,
              });

              // Cap at 25 syntax tree errors to avoid overloading view
              if (diagnostics.length >= 25) return false;
            }
          },
        });
      } catch {
        // ignore syntax tree traversal errors
      }
    }

    // 3. Unclosed String / Template Literal Quick Check
    if (ext === 'js' || ext === 'ts' || ext === 'jsx' || ext === 'tsx') {
      for (let i = 1; i <= Math.min(doc.lines, 2000); i++) {
        const line = doc.line(i);
        const lineText = line.text;
        // Fast path: skip lines with no quotes or backticks before allocating regex matches
        if (lineText.indexOf('"') === -1 && lineText.indexOf("'") === -1) continue;

        // Ignore comment lines
        const trimmed = lineText.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
          continue;
        }

        // Check for unterminated single/double quotes (if odd number of unescaped quotes)
        const dqCount = lineText.indexOf('"') !== -1 ? (lineText.match(/(?<!\\)"/g) || []).length : 0;
        const sqCount = lineText.indexOf("'") !== -1 ? (lineText.match(/(?<!\\)'/g) || []).length : 0;

        if (dqCount % 2 !== 0 && !lineText.includes('`')) {
          diagnostics.push({
            from: line.from,
            to: line.to,
            severity: 'warning',
            source: 'syntax',
            message: `Possible unterminated string literal on line ${i}`,
          });
        } else if (sqCount % 2 !== 0 && !lineText.includes('`')) {
          diagnostics.push({
            from: line.from,
            to: line.to,
            severity: 'warning',
            source: 'syntax',
            message: `Possible unterminated single-quote string on line ${i}`,
          });
        }
      }
    }

    // Convert to centralized diagnostics store items
    const storeItems: DiagnosticItem[] = diagnostics.map((d, index) => {
      const lineObj = doc.lineAt(d.from);
      return {
        id: `${docId}-${index}-${d.from}`,
        docId,
        filePath: docPath || docName,
        fileName: docName,
        line: lineObj.number,
        col: d.from - lineObj.from + 1,
        from: d.from,
        to: d.to,
        message: d.message,
        severity: d.severity as 'error' | 'warning' | 'info',
        source: d.source || 'linter',
      };
    });

    // Skip redundant store update when diagnostics haven't changed (prevents unnecessary StatusBar re-renders)
    const sig = storeItems.length === 0
      ? ''
      : storeItems.map((it) => `${it.from}:${it.to}:${it.severity}:${it.message}`).join('|');
    if (sig !== lastDiagnosticsSig) {
      lastDiagnosticsSig = sig;
      setTimeout(() => {
        useDiagnosticsStore.getState().setDiagnostics(docId, storeItems);
      }, 10);
    }

    return diagnostics;
  }, { delay: 500 });

  return [lintGutter(), customLinter];
}
