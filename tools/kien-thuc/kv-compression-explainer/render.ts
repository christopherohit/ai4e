import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart, categoryChart } from '../../_shared/glass-lab/views';
import { HEALING_PROFILES, blockCompressionRatio, estimatedSlowdown, kvMemoryGb } from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.72 + 0.28 * seg(t, a, b);

const state = { ctxK: 256, blockLayers: 16, latentDim: 768 };

const ratioNow = () => blockCompressionRatio(state.blockLayers, state.latentDim);

const chapter1: Scene = {
  title: 'Vì sao KV Cache làm tràn VRAM ở ngữ cảnh 1 triệu token?',
  duration: 10,
  beats: () => [
    { at: 0, text: `Trên Llama-3.1-8B (32 lớp, FP16), mỗi token tốn 128 KB KV cache. Với ${state.ctxK}K token, chỉ riêng KV cache cho 1 người dùng đã chiếm ${vn(kvMemoryGb(state.ctxK * 1000, 1), 1)} GB.` },
    { at: 3.5, text: 'Nếu tăng lên 1M token, Full KV Cache phình lên ~131 GB — vượt hẳn một GPU 80 GB ngay cả khi trọng số chỉ 16 GB.' },
    { at: 7, text: `Nén ${vn(ratioNow(), 1)}× kiểu Healing kéo ${vn(state.ctxK)}K token từ ${vn(kvMemoryGb(state.ctxK * 1000, 1), 1)} GB xuống còn ${vn(kvMemoryGb(state.ctxK * 1000, ratioNow()), 2)} GB.` },
  ],
  formula: () => `KV(Full) = ${state.ctxK}K × 128 KB ≈ ${vn(kvMemoryGb(state.ctxK * 1000, 1), 1)} GB  |  Healing (${vn(ratioNow(), 1)}×) ≈ ${vn(kvMemoryGb(state.ctxK * 1000, ratioNow()), 2)} GB`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.15, 1], narrow);
    const ratios = [1, 20, 27, 47];
    const labels = ['Full 1×', 'Prior 20×', 'Heal 27×', 'Heal 47×'];
    const vals = ratios.map(r => kvMemoryGb(state.ctxK * 1000, r));
    barChart(f, left, `VRAM KV Cache tại ${state.ctxK}K token (GB)`, labels, vals, {
      reveal: vis(t, 0.2, 3),
      format: v => `${vn(v, 1)}G`,
      colors: [C.red, C.amber, C.cyan, C.lime],
      highlight: 3,
    });
    g.panel(right.x, right.y, right.w, right.h, 'Đường cong VRAM theo ngữ cảnh (GB)', C.cyan);
    const plot = new Plot(g, right, [32, 1024], [0, 140], { l: 48, r: 16, t: 42, b: 32 });
    plot.axes({ xTicks: [128, 256, 512, 1024], yTicks: [0, 40, 80, 120], fx: v => `${v}K`, fy: v => `${v}G` });
    plot.line([[32, 80], [1024, 80]], alpha(C.red, 0.5), { width: 1.5, dash: [4, 4] });
    g.text('Giới hạn 1 GPU 80 GB', plot.px(680), plot.py(85), { size: 10.5, color: C.red });
    const k = vis(t, 3, 7);
    const xs = [32, 128, 256, 512, 768, 1024].filter(x => x <= 32 + (1024 - 32) * k + 1);
    plot.line(xs.map(x => [x, kvMemoryGb(x * 1000, 1)] as const), C.red, { width: 2.4, glow: 8 });
    plot.line(xs.map(x => [x, kvMemoryGb(x * 1000, 27)] as const), C.cyan, { width: 2.4, glow: 8 });
    plot.line(xs.map(x => [x, kvMemoryGb(x * 1000, 47)] as const), C.lime, { width: 2.6, glow: 10 });
  },
  metrics: () => [
    { label: 'Full KV', value: `${vn(kvMemoryGb(state.ctxK * 1000, 1), 1)} GB`, tone: 'red' },
    { label: `Nén ${vn(ratioNow(), 1)}×`, value: `${vn(kvMemoryGb(state.ctxK * 1000, ratioNow()), 2)} GB`, tone: 'lime' },
  ],
};

const chapter2: Scene = {
  title: 'Kiến trúc Healing: 16 lớp chia sẻ 1 vector tiềm ẩn',
  duration: 10,
  beats: () => [
    { at: 0, text: `Thay vì lưu riêng lẻ K và V cho từng lớp trong ${state.blockLayers} lớp liên tiếp, Encoder tuyến tính nén tất cả xuống 1 vector ${state.latentDim} chiều.` },
    { at: 3.5, text: `Khi model chạy qua từng lớp, Decoder nhẹ tái tạo lại K, V on-the-fly — không bao giờ giữ full cache trên VRAM (${vn(ratioNow(), 1)}× nén).` },
    { at: 7, text: 'Bộ Encoder/Decoder được train offline bằng cách distill logits & hidden state từ exact cache trong khi weights gốc giữ nguyên ("healing").' },
  ],
  formula: () => `Tỉ lệ nén = (${state.blockLayers} lớp × 2.048 chiều KV) / ${state.latentDim} chiều latent ≈ ${vn(ratioNow(), 1)}×`,
  render(f) {
    const { g, t } = f;
    const { x, y, w, h } = f.safe;
    g.panel(x, y, w, h, `Sơ đồ khối nén chéo: ${state.blockLayers} lớp → 1 Latent (${vn(ratioNow(), 1)}×)`, C.violet);
    const nShow = Math.min(state.blockLayers, 16);
    const leftX = x + 36, midX = x + w * 0.48, rightX = x + w - 180;
    const slotH = Math.min(20, (h - 90) / nShow);
    const startY = y + 54;
    const flow = vis(t, 1, 6);
    for (let i = 0; i < nShow; i++) {
      const ly = startY + i * slotH;
      g.ctx.fillStyle = alpha(C.cyan, 0.45);
      g.ctx.fillRect(leftX, ly, 92, slotH - 3);
      g.text(`L${i + 1}`, leftX + 6, ly + (slotH - 3) / 2, { size: 9.5, color: C.ink });
      if (flow > 0.05) {
        g.line([[leftX + 94, ly + (slotH - 3) / 2], [midX - 24, y + h / 2]], alpha(C.cyan, 0.25 * flow), { width: 1 });
      }
      g.ctx.fillStyle = alpha(C.amber, 0.45 * flow);
      g.ctx.fillRect(rightX, ly, 125, slotH - 3);
      if (flow > 0.35) {
        g.line([[midX + 24, y + h / 2], [rightX - 4, ly + (slotH - 3) / 2]], alpha(C.amber, 0.28 * flow), { width: 1, dash: [3, 3] });
      }
    }
    const latH = Math.max(46, Math.min(180, (state.latentDim / 4096) * 200));
    g.ctx.fillStyle = alpha(C.lime, 0.28);
    g.ctx.strokeStyle = C.lime;
    g.ctx.lineWidth = 2;
    g.ctx.beginPath(); g.ctx.roundRect(midX - 22, y + h / 2 - latH / 2, 44, latH, 10); g.ctx.fill(); g.ctx.stroke();
    g.text('Latent', midX, y + h / 2 - 8, { size: 11, color: C.lime, align: 'center', weight: 700 });
    g.text(`${state.latentDim}d`, midX, y + h / 2 + 10, { size: 10.5, color: C.ink, align: 'center', mono: true });
    g.text('Encoder nhẹ', leftX + 108, startY - 12, { size: 10.5, color: C.cyan });
    g.text('Decoder on-the-fly', rightX, startY - 12, { size: 10.5, color: C.amber });
  },
  metrics: () => [
    { label: 'Block size', value: `${state.blockLayers} lớp`, tone: 'cyan' },
    { label: 'Tỉ lệ nén', value: `${vn(ratioNow(), 1)}×`, tone: 'lime' },
  ],
};

const chapter3: Scene = {
  title: 'LongBench giữ 96,9% ở 47× — nhưng đổi lấy gì?',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Trên LongBench, Healing giữ 97,7% điểm trung bình ở 27× và 96,9% ở 47× — mức mà phương pháp cũ chỉ chạm tới ở 20×.' },
    { at: 4, text: 'Tuy nhiên cái giá phải trả là thời gian giải mã chậm đi 1,6–2,3× vì mỗi token phải chạy Decoder tái tạo K, V.' },
    { at: 7.5, text: 'Đặc biệt trên 30×, tác vụ tìm kiếm đa tài liệu (multi-document search) rớt 3–14 điểm — không nên nén quá tay cho RAG đa nguồn.' },
  ],
  formula: () => `47× Healing: 96,9% LongBench | Decode chậm lại ~${vn(estimatedSlowdown(47), 1)}× | Multi-doc: −3 đến −14 điểm`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.05, 1], narrow);
    const cats = HEALING_PROFILES.map(p => `${p.ratio}×`);
    categoryChart(
      f, left, 'Điểm LongBench trung bình (%)', cats,
      [{ label: 'LongBench %', values: HEALING_PROFILES.map(p => p.longBenchPct), color: C.lime, format: v => `${vn(v, 1)}%` }],
      [88, 101], 3, vis(t, 0.2, 5), v => `${v}%`,
    );
    barChart(
      f, right, 'Chi phí đánh đổi: Độ trễ decode (×) & Rớt multi-doc',
      ['Full 1×', '20× cũ', 'Heal 27×', 'Heal 47×'],
      HEALING_PROFILES.map(p => p.slowdownMax),
      { reveal: vis(t, 3, 7), format: v => `${vn(v, 1)}×`, colors: [C.cyan, C.amber, C.amber, C.magenta], highlight: 3 },
    );
  },
  metrics: () => [
    { label: '27× LongBench', value: '97,7%', tone: 'lime' },
    { label: '47× LongBench', value: '96,9%', tone: 'cyan' },
    { label: 'Decode chậm', value: '1,6–2,3×', tone: 'magenta' },
  ],
};

const chapter4: Scene = {
  title: 'Senior Decision Matrix: Nén 27× hay dừng ở PagedAttention?',
  duration: 8,
  beats: () => [
    { at: 0, text: 'Nếu hệ thống đang rảnh VRAM và người dùng nhạy độ trễ (chat live / voice): giữ Full KV + PagedAttention.' },
    { at: 4, text: 'Nếu phục vụ context 1–2M token hoặc kẹt cứng VRAM trên 1 GPU (RAG một tài liệu lớn, code review): bật Healing 20–27× + per-context correction.' },
  ],
  formula: 'Latency-bound → Full KV / FP8 KV  |  VRAM-bound 1–2M token → Healing 27×',
  render(f) {
    const { t } = f;
    const sw = estimatedSlowdown(ratioNow());
    const labels = ['VRAM cần (256K)', 'Độ trễ tương đối (×)', 'An toàn Multi-doc'];
    const safeScore = ratioNow() > 30 ? 60 : ratioNow() > 20 ? 85 : 98;
    barChart(f, f.safe, `Cấu hình hiện tại: nén ${vn(ratioNow(), 1)}×`, labels, [
      Math.max(1, kvMemoryGb(256000, ratioNow())), sw * 10, safeScore,
    ], { reveal: seg(t, 0.2, 3), format: v => vn(v, 1), colors: [C.cyan, C.magenta, C.lime] });
  },
  metrics: () => [
    { label: 'Nén đang chọn', value: `${vn(ratioNow(), 1)}×`, tone: 'cyan' },
    { label: 'Slowdown ước tính', value: `${vn(estimatedSlowdown(ratioNow()), 2)}×`, tone: 'amber' },
  ],
};

export function initKvCompressionLab() {
  glassLab('kv-compression', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('ctx', v => `${v}K token`, v => { state.ctxK = v; });
    lab.range('block', v => `${v} lớp`, v => { state.blockLayers = v; });
    lab.range('latent', v => `${v} chiều`, v => { state.latentDim = v; });
  });
}
