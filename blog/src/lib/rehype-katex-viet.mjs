// KaTeX has no glyphs for most Vietnamese letters: it draws “ĩ” as a dotless “ı” with a loose tilde on top, so words in
// \text{…} fall apart, on screen and for screen readers. Runs after rehype-katex and puts the real letters back.
const MARKS = { '˜': '\u0303', '~': '\u0303', 'ˆ': '\u0302', '^': '\u0302', '´': '\u0301', 'ˊ': '\u0301', '`': '\u0300', 'ˋ': '\u0300', '˘': '\u0306' };
const DOTLESS = { ı: 'i', ȷ: 'j' };

const classes = (node) => (node.type === 'element' ? [].concat(node.properties?.className ?? []) : []);
const elements = (node) => (node.children ?? []).filter((child) => child.type === 'element');
const plain = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(plain).join('')).replace(/\u200b/g, '');
const letters = (value) => value.replace(/[ıȷ]/g, (c) => DOTLESS[c]);

/** The words drawn inside a KaTeX span, accents folded back into their letters. */
export function drawnText(node) {
  if (node.type === 'text') return letters(node.value.replace(/\u200b/g, ''));
  if (classes(node).includes('accent-body')) return [...plain(node)].map((c) => MARKS[c] ?? c).join('');
  return (node.children ?? []).map(drawnText).join('');
}

/** The words of a MathML `<mtext>` or of an accent stacked on one; null for anything that is not text. */
function spokenText(node) {
  if (node.type !== 'element') return null;
  if (node.tagName === 'mtext') return letters(plain(node));
  if (node.tagName !== 'mover') return null;
  const [base, accent] = elements(node), word = base && spokenText(base), mark = accent && MARKS[plain(accent)];
  return word == null || !mark ? null : word + mark;
}

function mend(node) {
  if (classes(node).includes('text') && classes(node).includes('mord')) {
    const words = drawnText(node).normalize('NFC');
    // Only spans that are words all through: \text{} may also hold a formula of its own.
    if (/[^\x00-\x7F\u00a0]/.test(words) && !hasMath(node)) node.children = [{ type: 'text', value: words }];
    return;
  }
  if (node.type === 'element' && elements(node).some((child) => child.tagName === 'mover' && spokenText(child) !== null)) {
    node.children = node.children.reduce((out, child) => {
      const words = spokenText(child), last = out.at(-1);
      if (words === null) return [...out, child];
      if (last?.tagName === 'mtext') { last.children = [{ type: 'text', value: (plain(last) + words).normalize('NFC') }]; return out; }
      return [...out, { type: 'element', tagName: 'mtext', properties: {}, children: [{ type: 'text', value: words.normalize('NFC') }] }];
    }, []);
  }
  for (const child of node.children ?? []) mend(child);
}

const hasMath = (node) => elements(node).some((child) => classes(child).some((name) => /^(math|mathnormal|mbin|mrel|mop|msupsub|mfrac|svg-align)/.test(name)) || hasMath(child));

export function rehypeKatexViet() {
  return (tree) => {
    const walk = (node) => (classes(node).includes('katex') ? mend(node) : (node.children ?? []).forEach(walk));
    walk(tree);
  };
}
