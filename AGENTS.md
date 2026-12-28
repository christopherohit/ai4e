# Content and visualization conventions

- Article sources live only in `blog/src/content/posts/<category>/<topic>/<article-slug>.mdx`.
- Visualization implementation lives in `tools/`, not in blog integration components.
- Every new knowledge visualization uses `tools/kien-thuc/<tool-slug>-explainer/`; its tool ID and article `viz` field end in `-explainer`.
- Project visualizations use `tools/du-an/<project-slug>/`; they do not require an `-explainer` suffix.
- Article URL slugs are independent of tool IDs. Preserve existing article URLs during source reorganizations.
- Blog integration components are thin mounting adapters; tool-specific rendering, controls and source datasets belong to tools. Shared visualization code may live in `tools/_shared/`.
- Register Astro-native tools in `tools/native-tools.mjs`; `blog/src/integrations/LocalTool.astro` finds `Tool.astro` by itself. A tool with `companionOf` is shown above an external tool, which then folds into one line. External-source tools use the existing build recipes.
- Existing legacy tool names are not renamed automatically. Apply the naming convention to new tools and explicitly requested migrations.
- Educational simulations must be distinguished from pretrained model inference. Do not publish identifiable dataset media without an explicit decision.

# Three reading modes

- An article is one MDX file with `<Beginner>`, `<Engineer>` and `<Expert>` blocks. Never split a topic into three articles.
- Beginner text must not drop knowledge that the engineer text has; it only says it more simply. Read `docs/development/writing-articles.md` before writing.
- Numbers in the text, the code comments and the figure must agree. Run every code block before quoting its output.
- Expert claims need a real citation or a measurement from this site. Do not imitate or quote a living person.
- Decimal comma, dot for thousands (`0,95`, `50.257`) in Vietnamese text and figures.

# Look and feel

- Light theme is ruled notebook paper, dark theme is a green chalkboard. Colours are roles, defined once in `blog/src/styles/global.css` (`--q`, `--k`, `--v`, `--w`, `--out`, `--pen`). Do not hard-code hex values in labs.
- `--pen` follows the reading mode. Handwriting (`--font-hand`) is for beginner headings only.
- No nested rounded cards, no uppercase labels, no arrows appended to links.
- New figures: use `tools/_shared/o-ly/`. A reader must be able to point at a number and see where it comes from.
