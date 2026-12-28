import { decodeTraces, nearestRay, type TraceGrid } from '../../_shared/radiance/trained';
import { asset, drawImageCover, loadImage, pad, rayInspector, traceSamples, type Explanations, type LabView, type Root, type ViewContext } from '../../_shared/radiance/lab-core';

export const explanations: Explanations = [
  { level: 1, formula: 'r(t) = o + t·d',
    name: { beginner: 'Kéo sợi chỉ', engineer: 'Tia nhìn' }, title: { beginner: 'Từ máy ảnh, kéo một sợi chỉ', engineer: 'Mỗi điểm ảnh là một tia', expert: 'Tư thế máy ảnh là giả định ngầm' },
    text: { beginner: 'Máy đã xem 175 bức ảnh chụp khu phố này từ trên cao. Bấm vào một điểm trên ảnh: từ máy ảnh, một sợi chỉ được kéo thẳng qua điểm ấy.', engineer: 'Biết vị trí o và hướng d của máy ảnh, mỗi điểm ảnh cho một tia đi vào cảnh.', expert: 'Mọi thứ phía sau tin rằng tư thế máy ảnh là đúng. Sai lệch nhỏ biến thành bề mặt nhoè, và loss không cho biết lỗi nằm ở đâu.' } },
  { level: 2, formula: 't₁ < t₂ < … < t₄₈',
    name: { beginner: 'Chọn chỗ dừng', engineer: 'Lấy mẫu' }, title: { beginner: 'Dừng ở những chỗ đáng xem', engineer: 'Lấy mẫu có chọn lọc', expert: 'Số lần hỏi mạng là chi phí chính' },
    text: { beginner: 'Đi dọc sợi chỉ, thỉnh thoảng dừng lại hỏi. Chỗ trống thì lướt qua, gần vật thì dừng thật dày.', engineer: 'Một mạng đề xuất nhỏ đoán nơi có vật, rồi dồn 48 mẫu vào đó thay vì chia đều.', expert: 'Phần lớn không gian là không khí. Mọi bản tăng tốc của NeRF đều bắt đầu từ việc hỏi ít đi.' } },
  { level: 3, formula: 'F(x, d) → (σ, c), α = 1 − e<sup>−σδ</sup>',
    name: { beginner: 'Đặc hay trống?', engineer: 'Mật độ và màu' }, title: { beginner: 'Hỏi: chỗ này đặc hay trống?', engineer: 'Mạng trả về mật độ và màu', expert: 'Mật độ không phải là bề mặt' },
    text: { beginner: 'Ở mỗi chỗ dừng, máy trả lời hai câu: hạt ở đây chắn bao nhiêu ánh sáng, và nó màu gì. Cột cao là chắn nhiều.', engineer: 'σ chỉ phụ thuộc vị trí, c phụ thuộc cả hướng nhìn. Đoạn dài δ với mật độ σ chắn một phần α ánh sáng.', expert: 'σ chỉ cần làm ảnh huấn luyện khớp. Không có gì ép nó thành một mặt mỏng, nên muốn lấy lưới tam giác từ NeRF phải thêm ràng buộc.' } },
  { level: 4, formula: 'C = Σ Tᵢ·αᵢ·cᵢ',
    name: { beginner: 'Gom màu', engineer: 'Dựng màu' }, title: { beginner: 'Gom màu dọc đường', engineer: 'Kết xuất thể tích', expert: 'Phép cộng khiến việc dựng hình học được' },
    text: { beginner: 'Mỗi hạt lấy bớt ánh sáng, nên hạt phía trước che hạt phía sau. Gom hết lại là màu của điểm ảnh. Bấm “Đi dọc tia” để xem màu hiện dần.', engineer: 'w = T·α. Phép này khả vi, nên sai số màu ở một điểm ảnh sửa được cả mật độ lẫn màu dọc tia.', expert: 'Nhiều cách xếp mật độ cho cùng một màu, nên sương có thể sống sót. Thử bấm vào vệt mờ thẳng đứng giữa ảnh: ngoài đời đó là một cột ăng-ten khung sắt mảnh, mô hình dựng thành sương.' } },
];

// ---------- NeRF: baked orbit + real per-sample traces ----------
export async function createView(root: Root, context: ViewContext): Promise<LabView> {
  const meta = await context.fetchJson<{ grid: [number, number]; frames: { index: number; azimuth: number; depthRange: [number, number] }[] }>('nerf/meta.json');
  const images = new Map<string, HTMLImageElement>(); const traces = new Map<number, TraceGrid>();
  let frame = 0;
  const image = async (kind: string, index: number) => { const key = kind + index; if (!images.has(key)) images.set(key, await loadImage(asset(`nerf/${kind}-${pad(index, 2)}.webp`))); return images.get(key)!; };
  const preload = async () => { for (let index = 0; index < meta.frames.length; index++) { if (root.signal.aborted) return; await image('frame', index).catch(() => {}); context.onProgress((index + 1) / meta.frames.length); } };
  await image('frame', 0); void preload();
  return {
    async render(state) { drawImageCover(context.canvas, await image(state.layer === 'depth' ? 'depth' : 'frame', frame)); },
    overlay(draw, width, height, state) {
      if (state.stage === 1 || state.stage === 2) {
        draw.fillStyle = 'rgb(255 255 255 / 0.55)';
        for (let row = 0; row < meta.grid[1]; row++) for (let column = 0; column < meta.grid[0]; column++) { draw.beginPath(); draw.arc((column + 0.5) / meta.grid[0] * width, (row + 0.5) / meta.grid[1] * height, 1.6, 0, Math.PI * 2); draw.fill(); }
      }
    },
    async inspect(state) {
      // Pin the frame: the slider can move while this frame's traces are downloading.
      const current = frame;
      if (!traces.has(current)) traces.set(current, decodeTraces(await context.fetchBytes(`nerf/traces-${pad(current, 2)}.bin`), meta.grid[0], meta.grid[1]));
      const grid = traces.get(current)!; const ray = nearestRay(grid, state.selected); state.selected = ray.centre;
      const samples = traceSamples(grid.rays[ray.index]);
      rayInspector(root, context.walk!, samples, { level: explanations[state.stage].level, densityLabel: 'mật độ σ', selection: `Tia ${ray.index + 1} trong ${grid.rays.length}, góc ${meta.frames[current].azimuth.toFixed(0)}°`, caption: 'σ và w chia cho đỉnh của chính nó để so hình dạng, T giữ thang 0 tới 1. Bảng có giá trị gốc.' });
    },
    onInput(name, value) { if (name === 'position') frame = value; },
    drag(dx) { frame = (frame + (dx > 0 ? 1 : -1) + meta.frames.length) % meta.frames.length; const input = root.element.querySelector<HTMLInputElement>('input[name=position]')!; input.value = String(frame); root.element.querySelector('[data-value="position"]')!.textContent = `${frame} × 10°`; },
    resetCamera() { frame = 0; const input = root.element.querySelector<HTMLInputElement>('input[name=position]')!; input.value = '0'; root.element.querySelector('[data-value="position"]')!.textContent = '0 × 10°'; },
    dispose() { images.clear(); traces.clear(); },
  };
}

