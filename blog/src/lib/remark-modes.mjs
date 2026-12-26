// Records, for every markdown heading in document order, which reading mode it belongs to and its plain text.
// Astro's own `headings` list has neither: KaTeX headings repeat the formula three times, and modes are unknown to it.
const TAGS = { Beginner: 'beginner', Engineer: 'engineer', Expert: 'expert' };

const SYMBOLS = {
  '\\sqrt': '√', '\\times': '×', '\\cdot': '·', '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\lambda': 'λ', '\\eta': 'η',
  '\\theta': 'θ', '\\sigma': 'σ', '\\Sigma': 'Σ', '\\sum': 'Σ', '\\mu': 'μ', '\\epsilon': 'ε', '\\tau': 'τ', '\\pi': 'π', '\\infty': '∞',
  '\\approx': '≈', '\\le': '≤', '\\leq': '≤', '\\ge': '≥', '\\geq': '≥', '\\to': '→', '\\rightarrow': '→', '\\nabla': '∇', '\\partial': '∂', '\\Delta': 'Δ',
};

/** Readable text for simple inline math: `QK^T` → "QKᵀ", `\sqrt{d_k}` → "√d_k". */
export function mathText(source) {
  return source
    .replace(/\\(?:text|mathrm|mathbf|mathbb|operatorname)\{([^{}]*)\}/g, '$1')
    .replace(/\\[A-Za-z]+/g, (command) => SYMBOLS[command] ?? '')
    .replace(/\^\{?T\}?/g, 'ᵀ').replace(/\^\{?2\}?/g, '²')
    .replace(/[{}$\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function text(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  if (node.type === 'inlineMath') return mathText(node.value);
  return (node.children ?? []).map(text).join('');
}

export function remarkModes() {
  return (tree, file) => {
    const headings = [];
    const walk = (node, mode) => {
      const own = node.type === 'mdxJsxFlowElement' ? TAGS[node.name] ?? mode : mode;
      if (node.type === 'heading') headings.push({ mode: own, text: text(node).trim() });
      // MDX takes a line holding only <mark>…</mark> out of its paragraph; put it back, or it loses the paragraph spacing.
      if (node.children) node.children = node.children.map((child) => (child.type === 'mdxJsxFlowElement' && child.name === 'mark'
        ? { type: 'paragraph', children: [{ ...child, type: 'mdxJsxTextElement' }] }
        : child));
      for (const child of node.children ?? []) walk(child, own);
    };
    walk(tree, null);
    const astro = (file.data.astro ??= {});
    (astro.frontmatter ??= {}).modeHeadings = headings;
  };
}
