// Build recipe for /viz/diffusion-explainer/ — field docs in ../viz-recipes.mjs.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 18 000 generated pictures (about 550 MB) are not in this repository: show the original demo's public copies instead.
const local = existsSync(fileURLToPath(new URL('../../../tools/kien-thuc/diffusion-explainer/assets/img', import.meta.url)));
const pictures = local ? [] : ['js/architecture.js', 'js/function.js', 'js/compare.js'].map((file) => ({ file, from: './assets/img/', to: 'https://poloclub.github.io/diffusion-explainer/assets/img/', all: true }));

/** @type {any} */
export default {
  slug: "diffusion-explainer",
  src: "tools/kien-thuc/diffusion-explainer",
  exclude: [
    "python"
  ],
  out: ".",
  outExclude: [
    "README.md",
    "LICENSE"
  ],
  replacements: [
    ...pictures,
    { file: "index.html", from: 'https://d3js.org/d3.v7.min.js', to: './vendor/d3.v7.min.js' },
    {
      // Drop Google Analytics: the blog has no analytics (spec non-goal).
      file: "index.html",
      from:
        "    <!-- Google tag (gtag.js) -->\n" +
        "    <script async src=\"https://www.googletagmanager.com/gtag/js?id=G-V5ZFD2995C\"></script>\n" +
        "    <script>\n" +
        "        window.dataLayer = window.dataLayer || [];\n" +
        "        function gtag(){dataLayer.push(arguments);}\n" +
        "        gtag('js', new Date());\n" +
        "        \n" +
        "        gtag('config', 'G-V5ZFD2995C');\n" +
        "    </script>\n",
      to: ""
    }
  ],
  install: "npm install --prefix . --no-save --no-package-lock --no-audit --no-fund d3@7.9.0",
  build: "mkdir -p vendor && cp node_modules/d3/dist/d3.min.js vendor/d3.v7.min.js",
  verified: true,
  notes:
    "Static HTML + ES modules; python/ (data generation) excluded. D3 v7 is downloaded into the build copy " +
    "and served locally to prevent an empty architecture when its CDN is unavailable. All asset paths are relative " +
    "(./assets, ./icons), so it works under /viz/diffusion-explainer/. The Google " +
    "Analytics gtag snippet is removed from index.html. Remaining external deps: Font " +
    "Awesome kit (kit.fontawesome.com), Google Fonts (Roboto, Roboto Condensed). Output ~640MB (precomputed latent " +
    "images under assets/)."
};
