// Build recipe for /viz/viscuit/ — field docs in ../viz-recipes.mjs.
/** @type {any} */
export default {
  slug: "viscuit",
  src: "tools/du-an/VisCUIT",
  replacements: [
    { file: "index.html", from: 'https://d3js.org/d3.v7.min.js', to: './vendor/d3.v7.min.js' },
    // Bản gốc nằm ở đầu trang nên lấy thẳng toạ độ con trỏ trên trang. Ở đây công cụ nằm giữa bài: cửa sổ rơi xuống dưới khung, bấm vào mà tưởng không có gì.
    {
      file: "js/functions.js",
      from: 'function displayNeuronConcept(',
      to: `// Đặt cửa sổ cạnh con trỏ, tính theo khung chứa nó, và giữ cho nằm trọn trong khung.
function placeNear(win, event) {
    const host = win.offsetParent, box = host.getBoundingClientRect();
    const fit = (want, size, room) => Math.max(6, Math.min(want, room - size - 6)) + "px";
    win.style.left = fit(event.clientX - box.left + host.scrollLeft + 10, win.offsetWidth, host.scrollWidth);
    // Ảnh và chữ được thêm vào sau lúc này: tính theo chiều cao khi cửa sổ đã đầy, chừng 195 điểm ảnh.
    win.style.top = fit(event.clientY - box.top + host.scrollTop + 10, Math.max(win.offsetHeight, 200), host.scrollHeight);
}

function displayNeuronConcept(`,
    },
    {
      file: "js/functions.js",
      from: `            neuronConceptWindow.style.top = String(cursorY-Number(neuronsDivStyle["top"].replace("px",""))) + "px";
            neuronConceptWindow.style.left = String(cursorX) + "px";
            neuronsDiv.appendChild(neuronConceptWindow);`,
      to: `            neuronsDiv.appendChild(neuronConceptWindow);
            placeNear(neuronConceptWindow, e);`,
    },
    {
      file: "js/functions.js",
      from: `        selectedImageHoveredWindowDiv.style.top = String(cursorY) + "px";
        selectedImageHoveredWindowDiv.style.left = String(cursorX) + "px";
        selectedImageHoveredWindowDiv.style["z-index"] = 10;
        if (biased) biasedSubgroupsListsDiv.appendChild(selectedImageHoveredWindowDiv);
        else unbiasedSubgroupsListsDiv.appendChild(selectedImageHoveredWindowDiv);`,
      to: `        selectedImageHoveredWindowDiv.style["z-index"] = 10;
        if (biased) biasedSubgroupsListsDiv.appendChild(selectedImageHoveredWindowDiv);
        else unbiasedSubgroupsListsDiv.appendChild(selectedImageHoveredWindowDiv);
        placeNear(selectedImageHoveredWindowDiv, e);`,
    },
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
