// Build recipe for /viz/viscuit/ — field docs in ../viz-recipes.mjs.
/** @type {any} */
export default {
  slug: "viscuit",
  src: "tools/du-an/VisCUIT",
  replacements: [
    { file: "index.html", from: 'https://d3js.org/d3.v7.min.js', to: './vendor/d3.v7.min.js' }
  ],
  install: "npm install --prefix . --no-save --no-package-lock --no-audit --no-fund d3@7.9.0",
  build: "mkdir -p vendor && cp node_modules/d3/dist/d3.min.js vendor/d3.v7.min.js",
  out: ".",
  outExclude: [
    "README.md",
    "LICENSE",
    "assets/logo/thumbnail.png"
  ],
  verified: true,
  notes: "Static ES modules, all paths relative (see .handoff/survey.json). D3 v7 is downloaded into the build copy and served locally to prevent d3-is-not-defined runtime failures when the CDN is unavailable. Fonts remain external."
};
