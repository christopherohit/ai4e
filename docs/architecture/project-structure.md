# Project Structure

## Content

`blog/src/content/posts/<category>/<topic>/<slug>.mdx` is the only article source.
The loader derives the public ID from the filename, not its directory. URLs stay
`/<category>/<slug>/`. Each filename must be unique across the collection.
The schema validates that each topic belongs to the selected category.

| Category | Topic |
| --- | --- |
| kien-thuc | nen-tang, thi-giac-may-tinh, xu-ly-ngon-ngu, mo-hinh-sinh, toi-uu-llm |
| du-an | giai-thich-mo-hinh, danh-gia-thien-lech, nang-luong-ai, nhan-vat-so, agent-ky-thuat, medlab |

The learning path on the home page (six chapters, 33 lessons) is defined in `blog/src/lib/path.ts`.
`tools/native-tools.mjs` lists every local tool with the article that uses it.

Topics organize articles; tags link related concepts across these groups.

New knowledge tools always use the `-explainer` suffix in their directory name,
tool ID and article `viz` field. Project tools do not require this suffix.
Article filenames and URLs are independent of tool IDs. Existing legacy names
are not renamed automatically. These conventions also apply to future articles.

## Code

- `tools/<category>/<tool>/`: editable tool sources and their local build workflows.
- `tools/_shared/`: shared visualization UI, math, lifecycle and source datasets.
- `tools/native-tools.mjs`: registry of local Astro-native visualization entries.
- `blog/src/lib/modes.ts`, `blog/src/lib/remark-modes.mjs`, `blog/src/components/ModeSwitch.astro`: the three reading modes. The chosen mode is `<html data-mode>`; figures listen to the `modechange` event.
- `blog/src/lib/path.ts`: chapters and lessons of the learning path.
- `blog/src/components/`: general UI, content callouts, cards and navigation.
- `blog/src/integrations/`: thin tool mounting adapters, including local Astro-native entries.
- `blog/src/integrations/runtime/`: mounting, localization and technical terms.
- `blog/scripts/viz-recipes/`: per-tool build and adaptation recipes.
- `blog/scripts/transformer-native/`: standalone Transformer entry and geometry adaptations.

## Generated Files

- `blog/.viz-build/`: patched build copies and cached dependencies.
- `blog/public/viz/`: standalone assets, model files and datasets.
- `blog/public/native/`: generated native adapters.
- `blog/dist/`: deployment output; never edit it directly.
- `blog/test-results/`: browser artifacts.

Do not move or delete these caches during a source-only reorganization. Rebuild
them from recipes when tool sources change. Live preview still uses `blog/dist`.
