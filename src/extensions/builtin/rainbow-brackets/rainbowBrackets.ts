import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
} from '@codemirror/view';
import { Range } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';
import { RAINBOW_COLORS } from './settings';
import './styles.css';

const OPEN_TO_CLOSE: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
};

const CLOSE_TO_OPEN: Record<string, string> = {
  ')': '(',
  ']': '[',
  '}': '{',
};

interface BracketStackItem {
  char: string;
  from: number;
  to: number;
  depth: number;
}

/**
 * Checks if a syntax node is inside a comment, string, or regex literal.
 * Real syntax brackets (which Lezer classifies as '(', ')', '[', ']', '{', '}')
 * or brackets inside template string interpolations are not ignored.
 */
function isIgnoredSyntaxNode(node: any): boolean {
  if (!node) return false;
  const selfName = node.name || '';
  if (
    selfName === '(' ||
    selfName === ')' ||
    selfName === '[' ||
    selfName === ']' ||
    selfName === '{' ||
    selfName === '}' ||
    selfName === 'InterpolationStart' ||
    selfName === 'InterpolationEnd'
  ) {
    return false;
  }

  let curr = node;
  while (curr) {
    const currName = curr.name || '';
    if (
      currName === 'Interpolation' ||
      currName === 'ParenthesizedExpression' ||
      currName === 'ArrayExpression' ||
      currName === 'ObjectExpression' ||
      currName === 'Block'
    ) {
      return false;
    }
    if (
      currName.includes('Comment') ||
      currName === 'String' ||
      currName === 'StringContent' ||
      currName.includes('RegExp') ||
      currName === 'EscapeSequence'
    ) {
      return true;
    }
    curr = curr.parent;
  }
  return false;
}

/**
 * Collects sorted non-overlapping ignored ranges (strings, comments, regexes)
 * in a single linear tree.iterate() pass instead of calling tree.resolveInner()
 * on every bracket character.
 */
function collectIgnoredRanges(tree: any, scanFrom: number, scanTo: number): Array<[number, number]> {
  const spans: Array<[number, number]> = [];

  tree.iterate({
    from: scanFrom,
    to: scanTo,
    enter(node: any) {
      const name = node.name || '';
      if (
        name === '(' ||
        name === ')' ||
        name === '[' ||
        name === ']' ||
        name === '{' ||
        name === '}' ||
        name === 'InterpolationStart' ||
        name === 'InterpolationEnd' ||
        name === 'Interpolation' ||
        name === 'ParenthesizedExpression' ||
        name === 'ArrayExpression' ||
        name === 'ObjectExpression' ||
        name === 'Block'
      ) {
        return true;
      }
      if (
        name.includes('Comment') ||
        name === 'String' ||
        name === 'StringContent' ||
        name.includes('RegExp') ||
        name === 'EscapeSequence'
      ) {
        // For plain String nodes, skip the whole span unless it contains an Interpolation
        if (name === 'String') {
          let hasInterpolation = false;
          let ch = node.node?.firstChild;
          while (ch) {
            if (ch.name === 'Interpolation') {
              hasInterpolation = true;
              break;
            }
            ch = ch.nextSibling;
          }
          if (!hasInterpolation) {
            spans.push([node.from, node.to]);
            return false;
          }
          return true;
        }
        spans.push([node.from, node.to]);
        return false;
      }
      return true;
    },
  });

  if (spans.length <= 1) return spans;
  // Merge overlapping/adjacent spans for O(1) forward scan
  const merged: Array<[number, number]> = [spans[0]];
  for (let i = 1; i < spans.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = spans[i];
    if (curr[0] <= prev[1]) {
      if (curr[1] > prev[1]) prev[1] = curr[1];
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

/**
 * Creates rainbow bracket decorations for the current document.
 * Syntax-aware: resolves syntax tree to skip brackets inside strings and comments.
 * Falls back to lexical quote/comment scanning when syntax tree is absent.
 */
export function createRainbowDecorations(view: EditorView): DecorationSet {
  const doc = view.state.doc;
  if (doc.length === 0) {
    return Decoration.none;
  }

  const ranges: Range<Decoration>[] = [];
  const stack: BracketStackItem[] = [];

  // Windowed, non-blocking scan around the viewport so typing at the bottom of large files stays sub-millisecond
  const viewFrom = view.viewport.from;
  const viewTo = view.viewport.to;
  const scanFrom = doc.length > 40_000 ? Math.max(0, viewFrom - 4_000) : 0;
  const scanTo = Math.min(doc.length, viewTo + 2_000);
  const tree = syntaxTree(view.state);
  const hasTree = tree && tree.length >= scanTo;

  const text = doc.sliceString(scanFrom, scanTo);
  const ignoredSpans = hasTree ? collectIgnoredRanges(tree, scanFrom, scanTo) : [];
  let spanIdx = 0;

  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const absPos = scanFrom + i;

    // If syntax tree is available, check precomputed ignored spans in O(1) amortized time
    if (hasTree) {
      if (!OPEN_TO_CLOSE[ch] && !CLOSE_TO_OPEN[ch]) {
        continue;
      }

      while (spanIdx < ignoredSpans.length && ignoredSpans[spanIdx][1] <= absPos) {
        spanIdx++;
      }
      if (spanIdx < ignoredSpans.length && absPos >= ignoredSpans[spanIdx][0] && absPos < ignoredSpans[spanIdx][1]) {
        continue;
      }
    } else {
      // Fallback lexical scanning for strings/comments when syntax tree is absent
      const prev = i > 0 ? text[i - 1] : '';
      const next = i + 1 < text.length ? text[i + 1] : '';

      if (inLineComment) {
        if (ch === '\n') inLineComment = false;
        continue;
      }

      if (inBlockComment) {
        if (prev === '*' && ch === '/') inBlockComment = false;
        continue;
      }

      if (inSingleQuote) {
        if (ch === "'" && prev !== '\\') inSingleQuote = false;
        continue;
      }

      if (inDoubleQuote) {
        if (ch === '"' && prev !== '\\') inDoubleQuote = false;
        continue;
      }

      if (inBacktick) {
        if (ch === '`' && prev !== '\\') inBacktick = false;
        continue;
      }

      if (ch === '/' && next === '/') {
        inLineComment = true;
        i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === '#' && (i === 0 || text[i - 1] === ' ' || text[i - 1] === '\n')) {
        inLineComment = true;
        continue;
      }

      if (ch === "'") {
        inSingleQuote = true;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = true;
        continue;
      }
      if (ch === '`') {
        inBacktick = true;
        continue;
      }

      if (!OPEN_TO_CLOSE[ch] && !CLOSE_TO_OPEN[ch]) {
        continue;
      }
    }

    // Match brackets
    if (OPEN_TO_CLOSE[ch]) {
      stack.push({
        char: ch,
        from: absPos,
        to: absPos + 1,
        depth: stack.length % RAINBOW_COLORS.length,
      });
      continue;
    }

    if (CLOSE_TO_OPEN[ch]) {
      const expectedOpen = CLOSE_TO_OPEN[ch];
      let matchIdx = -1;
      for (let j = stack.length - 1; j >= 0; j--) {
        if (stack[j].char === expectedOpen) {
          matchIdx = j;
          break;
        }
      }

      if (matchIdx !== -1) {
        const opening = stack[matchIdx];
        const color = RAINBOW_COLORS[opening.depth];
        const openVisible = opening.to >= viewFrom && opening.from <= viewTo;
        const closeVisible = absPos + 1 >= viewFrom && absPos <= viewTo;

        if (openVisible || closeVisible) {
          const decoration = Decoration.mark({
            class: `xivig-rainbow-bracket-${color}`,
          });
          if (openVisible) ranges.push(decoration.range(opening.from, opening.to));
          if (closeVisible) ranges.push(decoration.range(absPos, absPos + 1));
        }

        stack.length = matchIdx;
      }
    }
  }

  if (ranges.length === 0) {
    return Decoration.none;
  }

  // Sort ranges in ascending document order for RangeSet
  ranges.sort((a, b) => a.from - b.from || a.to - b.to);

  return Decoration.set(ranges, true);
}

/**
 * CodeMirror theme for rainbow brackets.
 * High specificity selectors ensure the 6 depth colors override syntax highlighting.
 */
export const rainbowBracketsTheme = EditorView.theme({
  '& .xivig-rainbow-bracket-red, & span.xivig-rainbow-bracket-red': {
    color: '#ff5370 !important',
    fontWeight: '600 !important',
  },
  '& .xivig-rainbow-bracket-orange, & span.xivig-rainbow-bracket-orange': {
    color: '#ff9e64 !important',
    fontWeight: '600 !important',
  },
  '& .xivig-rainbow-bracket-yellow, & span.xivig-rainbow-bracket-yellow': {
    color: '#e6c07b !important',
    fontWeight: '600 !important',
  },
  '& .xivig-rainbow-bracket-green, & span.xivig-rainbow-bracket-green': {
    color: '#c3e88d !important',
    fontWeight: '600 !important',
  },
  '& .xivig-rainbow-bracket-cyan, & span.xivig-rainbow-bracket-cyan': {
    color: '#89ddff !important',
    fontWeight: '600 !important',
  },
  '& .xivig-rainbow-bracket-purple, & span.xivig-rainbow-bracket-purple': {
    color: '#c792ea !important',
    fontWeight: '600 !important',
  },
});

/**
 * CodeMirror ViewPlugin for rainbow bracket highlighting.
 */
export const rainbowBracketsPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = createRainbowDecorations(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState)
      ) {
        this.decorations = createRainbowDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);
