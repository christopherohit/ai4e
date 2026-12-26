// Build recipe for /viz/transformer-explainer/ — field docs in ../viz-recipes.mjs.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The GPT-2 weights are 600 MB, too big for this repository and for GitHub Pages. Use the local copy when there is one,
// otherwise the public one of the original demo. Either way the page only downloads them after the reader asks to type.
const local = existsSync(fileURLToPath(new URL('../../../tools/kien-thuc/transformer-explainer/static/model-v2/gpt2.onnx.part0', import.meta.url)));
const model = local ? '${base}/model-v2' : 'https://poloclub.github.io/transformer-explainer/model-v2';

/** @type {any} */
export default {
  slug: "transformer-explainer",
  src: "tools/kien-thuc/transformer-explainer",
  replacements: [
    { file: "svelte.config.js", from: "'/transformer-explainer'", to: "'/viz/transformer-explainer'" },
    { file: "package.json", from: '"vite": "^5.4.21"', to: '"vite": "6.3.6"' },
    { file: "vite.config.ts", from: 'scss: {', to: 'scss: {\n                loadPaths: [process.cwd()],' },
    { file: "src/components/WeightPopovers.svelte", from: "./popovers/", to: "./Popovers/", all: true },
    { file: "src/components/LinearSoftmax.svelte", from: "./popovers/", to: "./Popovers/", all: true },
    { file: "src/components/OperationGroup.svelte", from: "./popovers/", to: "./Popovers/", all: true },
    { file: "src/routes/+page.ts", from: 'export const prerender = true;', to: 'export const prerender = true;\nexport const ssr = false;' },
    { file: "src/routes/+page.svelte", from: "import { AutoTokenizer } from '@xenova/transformers';", to: "import { AutoTokenizer, env } from '@xenova/transformers';\n\tenv.localModelPath = `${base}/models/`;\n\tenv.allowRemoteModels = false;" },
    { file: "src/routes/+page.svelte", from: "${base}/model-v2/gpt2.onnx.part${i}", to: `${model}/gpt2.onnx.part\${i}` },
    // Precomputed examples work without the model, so wait for a click before fetching 600 MB.
    { file: "src/routes/+page.svelte", from: "\t\tif (!$isMobile) {\n\t\t\tawait fetchModel();\n\t\t}", to: "\t\twindow.addEventListener('ai4e:load-model', () => fetchModel().catch((error) => { console.error(error); window.dispatchEvent(new CustomEvent('ai4e:model-progress', { detail: { done: -1, total: 63 } })); }), { once: false });" },
    { file: "src/components/InputForm.svelte", from: "\t$: isLoading = $isFetchingModel || $isModelRunning;", to: "\tlet chunksDone = null;\n\tconst askForModel = () => { chunksDone = 0; window.dispatchEvent(new CustomEvent('ai4e:load-model')); };\n\tif (typeof window !== 'undefined') window.addEventListener('ai4e:model-progress', (event) => { chunksDone = event.detail.done; });\n\t$: isLoading = $isFetchingModel || $isModelRunning;" },
    { file: "src/components/InputForm.svelte", from: "\t\t\t\t\t<span class=\"helper-text\"\n\t\t\t\t\t\t>Try the examples while GPT-2 model is being downloaded (600MB)</span\n\t\t\t\t\t>", to: "\t\t\t\t\t<span class=\"helper-text\" data-no-locale>{#if chunksDone === null}Đang dùng câu mẫu tính sẵn. <button type=\"button\" class=\"ask-model\" on:click|stopPropagation={askForModel}>Tải GPT-2 (600 MB) để gõ câu của bạn</button>{:else if chunksDone < 0}Tải mô hình bị ngắt. <button type=\"button\" class=\"ask-model\" on:click|stopPropagation={askForModel}>Thử lại</button>{:else}Đang tải GPT-2: {Math.round((chunksDone / 63) * 100)}%. Trong lúc chờ, thử các câu mẫu.{/if}</span>" },
    { file: "src/routes/+page.svelte", from: "'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/'", to: "`${base}/onnxruntime/`" },
    {
      file: "src/utils/fetchChunks.js",
      from: `const fetchPromises = chunkUrls.map((url, index) => {
		if (!cachedResponses[index]) {
			// console.log(\`Fetching and caching: \${url}\`);
			return fetch(url).then((response) => {
				if (response.ok) {
					cache.put(url, response.clone());
					return response.arrayBuffer();
				} else {
					throw new Error(\`Failed to fetch \${url}\`);
				}
			});
		} else {
			hasCache = true;
			// console.log(\`Using cached version: \${url}\`);
			return cachedResponses[index].arrayBuffer();
		}
	});

	const modelBuffers = await Promise.all(fetchPromises);`,
      to: `const modelBuffers = new Array(chunkUrls.length);
	let nextIndex = 0;
	let done = 0;
	const fetchNext = async () => {
		while (nextIndex < chunkUrls.length) {
			const index = nextIndex++;
			const url = chunkUrls[index];
			if (cachedResponses[index]) {
				hasCache = true;
				modelBuffers[index] = await cachedResponses[index].arrayBuffer();
				window.dispatchEvent(new CustomEvent('ai4e:model-progress', { detail: { done: ++done, total: chunkUrls.length } }));
				continue;
			}
			const response = await fetch(url);
			if (!response.ok) throw new Error(\`Failed to fetch \${url}\`);
			await cache.put(url, response.clone());
			modelBuffers[index] = await response.arrayBuffer();
			window.dispatchEvent(new CustomEvent('ai4e:model-progress', { detail: { done: ++done, total: chunkUrls.length } }));
		}
	};
	await Promise.all(Array.from({ length: Math.min(6, chunkUrls.length) }, fetchNext));`,
    },
  ],
  install: "npm install --include=dev --ignore-scripts --no-audit --no-fund && npm install --no-save --include=dev --ignore-scripts --no-audit --no-fund gpt-3-encoder@1.1.4",
  build: "node ../../scripts/gpt2-tokenizer.mjs node_modules/gpt-3-encoder static/models/Xenova/gpt2 && mkdir -p static/onnxruntime && cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded*.mjs node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded*.wasm static/onnxruntime/ && npm run build",
  env: { NODE_ENV: "production" },
  out: "build",
  verified: true,
  notes: "SvelteKit/adapter-static. Build-copy fixes: Vite 6.3.6 matches the plugin peer dependency; Sass loadPaths includes the project root; Popovers imports match Linux case; browser-only SSR disabled; unused native sharp install skipped. GPT-2 tokenizer files are generated from the npm package gpt-3-encoder, ONNX WASM comes from npm. Model chunks: local static/model-v2 when present, else the original demo's public copy, fetched only after the reader asks. External Google Fonts remain."
};
