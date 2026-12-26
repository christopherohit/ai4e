import { contributors, nearestRay, type ContributorSample, type GaussianPixel } from '../../_shared/radiance/trained';
import { asset, pad, rayInspector, say, type Explanations, type LabView, type Root, type ViewContext } from '../../_shared/radiance/lab-core';
import type { SplatRig, SplatView } from '../../_shared/radiance/splat-view';

export const explanations: Explanations = [
  { level: 3, formula: 'Σ = R·diag(s)²·Rᵀ',
    name: { beginner: 'Hạt màu', engineer: 'Gaussian 3D' }, title: { beginner: 'Hơn một triệu hạt màu', engineer: 'Cảnh là một danh sách Gaussian', expert: 'Biểu diễn tường minh' },
    text: { beginner: 'Cảnh này là 1,25 triệu hạt màu, mỗi hạt có chỗ đứng, hình dáng và màu riêng. Hình đang vẽ hạt nhỏ lại để bạn thấy từng hạt.', engineer: 'Mỗi Gaussian có tâm μ, hình dạng Σ, độ đục và màu theo hướng nhìn (hàm cầu bậc 3).', expert: 'Đổi bộ nhớ lấy tốc độ: không phải hỏi mạng nữa, nhưng phải cất 59 số cho mỗi hạt, và không có gì nối các hạt thành vật thể.' } },
  { level: 3, formula: 'Σ₂ = J·W·Σ·Wᵀ·Jᵀ',
    name: { beginner: 'In lên ảnh', engineer: 'Chiếu' }, title: { beginner: 'In mỗi hạt lên ảnh', engineer: 'Chiếu thành ellipse', expert: 'Một phép xấp xỉ tuyến tính' },
    text: { beginner: 'Mỗi hạt in xuống ảnh một vệt bầu dục. Kéo thanh “Cỡ vệt của mỗi hạt” để thấy các vệt lớn dần rồi phủ kín cảnh.', engineer: 'Mỗi Gaussian phủ một ellipse điểm ảnh, nên GPU vẽ song song rất nhanh.', expert: 'Phép chiếu được tuyến tính hoá quanh tâm hạt. Hạt to ở sát mép ảnh bị méo, và đổi tiêu cự nhiều thì răng cưa lộ ra.' } },
  { level: 3, formula: 'z₁ < z₂ < … < zₙ',
    name: { beginner: 'Xếp hàng', engineer: 'Sắp theo độ sâu' }, title: { beginner: 'Xếp hàng từ gần tới xa', engineer: 'Sắp theo độ sâu', expert: 'Sắp theo tâm hạt, không theo giao điểm' },
    text: { beginner: 'Bấm vào một điểm ảnh. Những hạt phủ lên nó đứng thành hàng, hạt gần đứng trước. Hạt nào màu gì, chắn bao nhiêu, xem ở bên dưới.', engineer: 'Các Gaussian phủ lên điểm ảnh được sắp gần tới xa trước khi trộn.', expert: 'Thứ tự dựa vào tâm chứ không phải chỗ tia đi qua, nên khi xoay máy ảnh, hai hạt có thể đổi chỗ đột ngột và hình nhảy.' } },
  { level: 4, formula: 'C = Σ cᵢ·αᵢ·Π(1 − αⱼ)',
    name: { beginner: 'Gom màu', engineer: 'Trộn alpha' }, title: { beginner: 'Hạt trước che hạt sau', engineer: 'Trộn theo thứ tự', expert: 'Cùng phép trộn, khác cách tối ưu' },
    text: { beginner: 'Mỗi hạt lấy bớt ánh sáng rồi góp màu của mình. Gom hết lại là màu của điểm ảnh. Bấm “Đi dọc tia” để xem màu hiện dần.', engineer: 'Cùng công thức w = T·α với NeRF, nhưng các hạt đã có sẵn nên không phải dò dọc tia.', expert: 'Công thức giống NeRF. Khác biệt nằm ở việc tách và nhân hạt theo gradient, bước mang tính thủ công nhất của phương pháp.' } },
];

// ---------- 3D Gaussian Splatting: live WebGL ----------
export async function createView(root: Root, context: ViewContext): Promise<LabView> {
  const { SplatView: View } = await import('../../_shared/radiance/splat-view');
  const rig = await context.fetchJson<SplatRig>('gaussian/cameras.json');
  const meta = await context.fetchJson<{ grid: [number, number]; views: { index: number; name: string; width: number; height: number; maxAbsDiffVsCuda: number }[] }>('gaussian/meta.json');
  const view: SplatView = new View(context.canvas, rig);
  await view.load(asset('drone-3dgs.spz'), context.onProgress);
  let viewIndex = -1; const pixels = new Map<number, GaussianPixel[]>();
  const tuning = { stdDev: Math.sqrt(8), stage: 3 };
  const apply = () => view.setFootprint(tuning.stage === 0 ? 0.6 : tuning.stage === 1 ? tuning.stdDev : Math.sqrt(8));
  return {
    // WebGL draws on its own animation frame; the inspector does not wait for it (software GL can take seconds).
    async render() { view.useView(viewIndex >= 0 ? rig.views[viewIndex] : undefined); apply(); view.request(); },
    async inspect(state) {
      const panel = root.element.querySelector<HTMLElement>('[data-walk]')!.closest<HTMLElement>('.rl-part')!, numbers = root.element.querySelector<HTMLElement>('.rl-numbers')!;
      panel.hidden = numbers.hidden = viewIndex < 0;
      if (viewIndex < 0) return;
      const info = meta.views[viewIndex];
      if (!pixels.has(info.index)) pixels.set(info.index, await context.fetchJson<GaussianPixel[]>(`gaussian/pixels-${pad(info.index, 2)}.json`));
      const ray = nearestRay({ columns: meta.grid[0], rows: meta.grid[1] }, state.selected);
      state.selected = ray.centre;
      const pixel = pixels.get(info.index)![ray.index];
      const samples: ContributorSample[] = contributors(pixel);
      rayInspector(root, context.walk!, samples.map(sample => ({ ...sample, density: sample.opacity })), {
        level: explanations[state.stage].level, densityLabel: 'độ đục', selection: `Điểm ảnh (${pixel.x}, ${pixel.y}), ${say({ beginner: `${pixel.n} hạt phủ lên nó`, engineer: `${pixel.n} Gaussian, ảnh ${info.name}` })}`,
        caption: `${pixel.n} Gaussian phủ lên điểm ảnh này, hình vẽ ${samples.length} Gaussian góp nhiều nhất. Độ đục và w chia cho đỉnh của chính nó. Màu tính lại khớp bản vẽ CUDA, lệch nhiều nhất ${info.maxAbsDiffVsCuda.toExponential(1).replace('.', ',')}.`,
        extraRows: [['Màu CUDA', pixel.cudaRgb.map(value => value.toFixed(3).replace('.', ',')).join(' ; ')], ['Tổng số hạt', String(pixel.n)]],
      });
    },
    onInput(name, value) { if (name === 'position') { view.orbit = value; viewIndex = -1; const select = root.element.querySelector<HTMLSelectElement>('[data-view]'); if (select) select.selectedIndex = 0; } if (name === 'detail') tuning.stdDev = value; },
    onStage(stage) {
      tuning.stage = stage;
      // Hai bước cuối mổ xẻ một điểm ảnh, mà danh sách hạt chỉ có ở các góc chụp thật.
      if (stage >= 2 && viewIndex < 0) { viewIndex = 2; const select = root.element.querySelector<HTMLSelectElement>('[data-view]'); if (select) select.selectedIndex = 3; }
      // Cỡ vệt chỉ có tác dụng ở bước chiếu hạt lên ảnh.
      root.element.querySelector<HTMLElement>('input[name=detail]')!.closest<HTMLElement>('.rl-field')!.hidden = stage !== 1;
    },
    onView(index) { viewIndex = index; if (index >= 0) { const grid = meta.grid; root.element.dataset.inspectGrid = `${grid[0]}x${grid[1]}`; } },
    drag(dx, dy) { viewIndex = -1; const select = root.element.querySelector<HTMLSelectElement>('[data-view]'); if (select) select.selectedIndex = 0; view.orbit = ((view.orbit + dx * 0.4 + 540) % 360) - 180; view.elevation = Math.max(-30, Math.min(50, view.elevation - dy * 0.25)); const input = root.element.querySelector<HTMLInputElement>('input[name=position]'); if (input) { input.value = String(Math.round(view.orbit)); input.dispatchEvent(new Event('change')); root.element.querySelector('[data-value="position"]')!.textContent = input.value + ' °'; } },
    zoom(factor) { view.distance = Math.max(0.35, Math.min(2.5, view.distance * factor)); },
    resetCamera() { view.orbit = 0; view.elevation = 0; view.distance = 1; },
    picking: () => viewIndex >= 0,
    dispose() { view.dispose(); },
  };
}

