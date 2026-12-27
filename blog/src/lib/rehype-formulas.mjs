// Two repairs on what rehype-katex draws.
// 1. KaTeX has no glyphs for most Vietnamese letters: it draws “ĩ” as a dotless “ı” with a loose tilde on top, so words in
//    \text{…} fall apart, on screen and for screen readers. The real letters go back in.
// 2. A long display formula wraps as a maths book would: first between independent clauses, then before “=”, then before “+”,
//    and never inside brackets. KaTeX alone breaks after any sign, wherever the line happens to end.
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

/** Width in em of a space atom, 0 for anything else. */
const space = (node) => (classes(node).includes('mspace') ? parseFloat(/margin-right:\s*([\d.]+)em/.exec(String(node.properties.style ?? ''))?.[1] ?? '0') : 0);
/** KaTeX draws neighbours such as “)]” as one atom. */
const brackets = (node) => Math.max(1, plain(node).trim().length);
const span = (className, children) => ({ type: 'element', tagName: 'span', properties: { className: [className] }, children });

/** Regroups the drawn half of a display formula: clause › part (starts at a relation) › base (starts at an operator). */
function wrap(html) {
  const bases = html.children.filter((child) => child.type === 'element');
  if (!bases.length || bases.some((base) => !classes(base).includes('base'))) return; // numbered or hand-broken: leave alone
  const clauses = [{ gap: 0, parts: [[[]]] }];
  let depth = 0;
  for (const base of bases) {
    const struts = base.children.filter((child) => classes(child).includes('strut'));
    for (const node of base.children) {
      if (struts.includes(node)) continue;
      const names = classes(node), parts = clauses.at(-1).parts, wide = space(node);
      if (names.includes('mclose')) depth = Math.max(0, depth - brackets(node));
      if (depth === 0 && wide >= 0.9) { clauses.push({ gap: wide, parts: [[[]]] }); continue; }
      const empty = !parts.at(-1).at(-1).length;
      if (depth === 0 && !empty && names.includes('mrel')) parts.push([[]]);
      else if (depth === 0 && !empty && names.includes('mbin')) parts.at(-1).push([]);
      parts.at(-1).at(-1).push({ node, struts });
      if (names.includes('mopen')) depth += brackets(node);
    }
  }
  html.children = clauses.filter(({ parts }) => parts[0][0].length).flatMap(({ gap, parts }, i) => [
    ...(i ? [span(gap > 1.5 ? 'gap-wide' : 'gap', [{ type: 'text', value: ' ' }])] : []),
    span('clause', parts.map((runs) => span('part', runs.map((atoms) => span('base', [...new Set(atoms.flatMap(({ struts }) => struts))].map((strut) => structuredClone(strut)).concat(atoms.map(({ node }) => node))))))),
  ]);
}

export function rehypeFormulas() {
  return (tree) => {
    const walk = (node, display) => {
      const names = classes(node);
      if (!names.includes('katex')) { for (const child of node.children ?? []) walk(child, names.includes('katex-display')); return; }
      mend(node);
      if (display) for (const child of elements(node)) if (classes(child).includes('katex-html')) wrap(child);
    };
    walk(tree, false);
  };
}
