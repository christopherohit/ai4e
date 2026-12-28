# GitHub Pages

The site deploys to `https://christopherohit.github.io/ai4e/` from `.github/workflows/deploy.yml` on every push to
`main` (or manually: Actions → Deploy to GitHub Pages → Run workflow).

One-time setup: repository Settings → Pages → Build and deployment → Source: **GitHub Actions**.

How the sub-path works:

- `actions/configure-pages` provides `SITE_URL` and `BASE_PATH` (`/ai4e`); `astro.config.mjs` uses them as `site`/`base`.
- `npm run build:site` = `prepare-native.mjs --optional` (skips external tools that have not been built) → `astro build`
  → `scripts/rebase-dist.mjs`, which prefixes hand-written root-relative links (`href="/kien-thuc/…"`), the search index
  and external tool adapters with the base. Client code builds URLs with `withBase()` from `src/lib/base.ts`.
- Without `BASE_PATH` the same commands produce a site for `/` (local preview, custom domain).

External source tools (CNN/Transformer/Diffusion Explainer, GAN Lab, Dodrio, FairVis, EnergyVis, VisCUIT) are built by the
deploy workflow too: the step “Build interactive tools” runs `npm run build:tools` and caches `blog/public/viz` and
`blog/public/native`, keyed by the tool sources and the recipes. Before this step existed, both folders were git-ignored
*and* never built in CI, so every one of those pages asked for files that were not there. If a tool still fails to build,
its page shows `ToolMissing.astro` with a link to the original demo instead of an endless spinner.

Three large assets are not stored in this repository and are read from the authors' public pages at
`poloclub.github.io`: the GPT-2 weights (about 600 MB, only after the reader presses “Tải GPT-2”), the pre-rendered
pictures of Diffusion Explainer, and Dodrio's sentence data. Put local copies in `tools/<tool>/` before building to serve
them yourself.

The published site is about 480 MB, under the 1 GB limit of GitHub Pages.

`.github/workflows/ci.yml` runs on other branches and pull requests: tool registry check, `astro check`, unit tests and
`build:site`.
