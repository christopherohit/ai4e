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
    { file: "src/routes/+page.svelte", from: "\t\tif (!$isMobile) {\n\t\t\tawait fetchModel();\n\t\t}", to: `		const loadModel = () => {
			let done = 0;
			const follow = (event) => { done = event.detail.done; };
			window.addEventListener('ai4e:model-progress', follow);
			fetchModel()
				.catch((error) => {
					console.error(error);
					window.dispatchEvent(new CustomEvent('ai4e:model-progress', { detail: { done: done === 63 ? -2 : -1, total: 63 } }));
				})
				.finally(() => window.removeEventListener('ai4e:model-progress', follow));
		};
		window.addEventListener('ai4e:load-model', loadModel);
		// Bấm nút trước khi bộ tách token tải xong thì chưa ai nghe lệnh: làm bù ở đây.
		if (window.ai4eWantsModel) loadModel();` },
    { file: "src/components/InputForm.svelte", from: "\t$: isLoading = $isFetchingModel || $isModelRunning;", to: "\tlet chunksDone = null;\n\tconst askForModel = () => { chunksDone = 0; window.ai4eWantsModel = true; window.dispatchEvent(new CustomEvent('ai4e:load-model')); };\n\tif (typeof window !== 'undefined') window.addEventListener('ai4e:model-progress', (event) => { chunksDone = event.detail.done; });\n\t$: isLoading = $isFetchingModel || $isModelRunning;" },
    { file: "src/components/InputForm.svelte", from: "\t\t\t\t\t<span class=\"helper-text\"\n\t\t\t\t\t\t>Try the examples while GPT-2 model is being downloaded (600MB)</span\n\t\t\t\t\t>", to: "\t\t\t\t\t<span class=\"helper-text\" data-no-locale>{#if chunksDone === null}Đang dùng câu mẫu tính sẵn. <button type=\"button\" class=\"ask-model\" on:click|stopPropagation={askForModel}>Tải GPT-2 (600 MB) để gõ câu của bạn</button>{:else if chunksDone === -2}Không mở được GPT-2, có thể vì máy thiếu bộ nhớ. Các câu mẫu vẫn dùng được. <button type=\"button\" class=\"ask-model\" on:click|stopPropagation={askForModel}>Thử lại</button>{:else if chunksDone < 0}Tải mô hình bị ngắt. <button type=\"button\" class=\"ask-model\" on:click|stopPropagation={askForModel}>Thử lại</button>{:else if chunksDone === 63}Đã tải xong, đang mở GPT-2…{:else}Đang tải GPT-2: {Math.round((chunksDone / 63) * 100)}%. Trong lúc chờ, thử các câu mẫu.{/if}</span>" },
    // Svelte 5 chỉ bắt đầu theo dõi $inputText ở lần đọc đầu tiên, sau chỗ đăng ký này: từ câu thứ hai trở đi nó đọc ra câu cũ, và hình chậm một nhịp. Dùng thẳng giá trị vừa nhận.
    { file: "src/routes/+page.svelte", from: "const runModelOrCache = () => {", to: "const runModelOrCache = (text) => {" },
    { file: "src/routes/+page.svelte", from: "input: $inputText.trim(),", to: "input: (text ?? '').trim()," },
    { file: "src/routes/+page.svelte", from: "inputText.subscribe((value) => {\n\t\t\trunModelOrCache();", to: "inputText.subscribe((value) => {\n\t\t\trunModelOrCache(value);" },
    // Khung của công cụ có transform, nên "position: fixed" tính từ góc khung chứ không phải góc màn hình: lời nhắc từng hiện cách con trỏ cả trăm điểm ảnh.
    { file: "src/components/WeightPopovers.svelte", from: "\t\tx = e.clientX + 10;\n\t\ty = e.clientY + 10;", to: "\t\tconst frame = document.getElementById('native-tool-root');\n\t\tconst corner = frame?.getBoundingClientRect() ?? { left: 0, top: 0 };\n\t\tx = e.clientX - corner.left + (frame?.scrollLeft ?? 0) + 10;\n\t\ty = e.clientY - corner.top + 10;" },
    // Chữ đoán cho câu cũ có thể tới muộn, lúc người đọc đã gõ câu mới: bản gốc dán nó vào đuôi câu mới. Đã sửa ô nhập thì bỏ qua lời đoán cũ cho tới lần sinh sau.
    { file: "src/components/InputForm.svelte", from: "\t$: predictedTokenTemp = $predictedToken?.token || '';", to: "\tlet edited = false;\n\t$: predictedTokenTemp = edited ? '' : $predictedToken?.token || '';" },
    { file: "src/components/InputForm.svelte", from: "\t\tinputTextTemp = inputRef.innerText;\n", to: "\t\tedited = true;\n\t\tinputTextTemp = inputRef.innerText;\n" },
    { file: "src/components/InputForm.svelte", from: "\t\t\tinputText.set(inputTextTemp);\n", to: "\t\t\tif (inputTextTemp !== $inputText) predictedToken.set(undefined);\n\t\t\tedited = false;\n\t\t\tinputText.set(inputTextTemp);\n" },
    { file: "src/components/InputForm.svelte", from: "\t\tselectedExampleIdx.set(i);\n\t\tpredictedTokenTemp = '';\n", to: "\t\tselectedExampleIdx.set(i);\n\t\tpredictedToken.set(undefined);\n\t\tedited = false;\n\t\tpredictedTokenTemp = '';\n" },
    // Bản gốc để bộ định tuyến của SvelteKit chặn việc gửi biểu mẫu. Ở đây không có bộ ấy: thiếu dòng này thì bấm “Sinh token” là tải lại cả trang, mất luôn mô hình.
    { file: "src/components/InputForm.svelte", from: '<form class="input-form" data-click="input-form">', to: '<form class="input-form" data-click="input-form" on:submit|preventDefault>' },
    { file: "src/components/InputForm.svelte", from: '<span class="helper-text">You can enter up to {wordLimit} words.</span>', to: '<span class="helper-text" data-no-locale>Câu chỉ được dài dưới {wordLimit} từ. Xoá bớt để đoán tiếp.</span>' },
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
	let stopped = false;
	// Mỗi mảnh khoảng 10 MB: mạng chập chờn thì thử lại mảnh ấy, tối đa ba lần, rồi mới bỏ cuộc.
	const fetchPiece = async (url) => {
		for (let left = 2; ; left--) {
			try {
				const response = await fetch(url);
				if (!response.ok) throw new Error(\`Failed to fetch \${url}\`);
				// Bộ nhớ đệm đầy (cửa sổ ẩn danh, ổ đĩa sắp hết chỗ) thì vẫn tải tiếp, chỉ là lần sau phải tải lại.
				const saved = cache.put(url, response.clone()).catch(() => {});
				const piece = await response.arrayBuffer();
				await saved;
				return piece;
			} catch (error) {
				if (!left || stopped) throw error;
				await new Promise((again) => setTimeout(again, 1500));
			}
		}
	};
	const fetchNext = async () => {
		while (!stopped && nextIndex < chunkUrls.length) {
			const index = nextIndex++;
			if (cachedResponses[index]) hasCache = true;
			try {
				modelBuffers[index] = cachedResponses[index] ? await cachedResponses[index].arrayBuffer() : await fetchPiece(chunkUrls[index]);
			} catch (error) {
				// Một mảnh hỏng thì dừng cả loạt, nếu không các mảnh khác tiếp tục báo phần trăm và che mất lời báo lỗi.
				stopped = true;
				throw error;
			}
			if (stopped) return;
			window.dispatchEvent(new CustomEvent('ai4e:model-progress', { detail: { done: ++done, total: chunkUrls.length } }));
		}
	};
	await Promise.all(Array.from({ length: Math.min(6, chunkUrls.length) }, fetchNext));`,
    },
    // Ghép mảnh ngay trong Blob: bản gốc chép cả 600 MB sang một mảng nữa rồi mới tạo Blob, máy ít bộ nhớ không mở nổi.
    {
      file: "src/utils/fetchChunks.js",
      from: `	const totalSize = chunks.reduce((acc, chunk) => acc + chunk.byteLength, 0);
	const mergedArray = new Uint8Array(totalSize);
	let offset = 0;
	for (const chunk of chunks) {
		mergedArray.set(new Uint8Array(chunk), offset);
		offset += chunk.byteLength;
	}
	return { hasCache, mergedArray: mergedArray.buffer };`,
      to: "	return { hasCache, chunks };",
    },
    { file: "src/routes/+page.svelte", from: "const { hasCache, mergedArray } = await fetchAndMergeChunks(chunkUrls);", to: "const { hasCache, chunks } = await fetchAndMergeChunks(chunkUrls);" },
    { file: "src/routes/+page.svelte", from: "new Blob([mergedArray], {", to: "new Blob(chunks, {" },
  ],
  install: "npm install --include=dev --ignore-scripts --no-audit --no-fund && npm install --no-save --include=dev --ignore-scripts --no-audit --no-fund gpt-3-encoder@1.1.4",
  build: "node ../../scripts/gpt2-tokenizer.mjs node_modules/gpt-3-encoder static/models/Xenova/gpt2 && mkdir -p static/onnxruntime && cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded*.mjs node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded*.wasm static/onnxruntime/ && npm run build",
  env: { NODE_ENV: "production" },
  out: "build",
  verified: true,
  notes: "SvelteKit/adapter-static. Build-copy fixes: Vite 6.3.6 matches the plugin peer dependency; Sass loadPaths includes the project root; Popovers imports match Linux case; browser-only SSR disabled; unused native sharp install skipped. GPT-2 tokenizer files are generated from the npm package gpt-3-encoder, ONNX WASM comes from npm. Model chunks: local static/model-v2 when present, else the original demo's public copy, fetched only after the reader asks. External Google Fonts remain."
};
