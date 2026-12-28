import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart, lossChart } from '../../_shared/glass-lab/views';
import { LORA, bestAccuracy, finalAccuracy, lowRankParams, smoothLosses, trainablePct } from './model';

export const explainerKind = 'measured-replay';
const vis = (t: number, a: number, b: number) => 0.72 + 0.28 * seg(t, a, b);

const state = { runIdx: 1, rank: 8 };
const runNow = () => LORA.results[state.runIdx]!;
const shortName = (n: string) => n.replace('QLoRA-style', 'QLoRA').replace(' α=16', ' α16');

const chapter1: Scene = {
  title: 'Ý tưởng Low-Rank: sửa một ma trận 4096×4096 bằng hai thanh mỏng',
  duration: 10,
  beats: () => {
    const p = lowRankParams(4096, 4096, state.rank);
    return [
      { at: 0, text: `Full fine-tuning cập nhật toàn bộ ma trận trọng số W (ví dụ 4096×4096 = ${vn(p.full / 1e6, 2)} triệu tham số mỗi lớp) cùng bộ optimizer AdamW gấp 3–4× VRAM.` },
      { at: 3.5, text: `LoRA đóng băng W gốc và tách phần thay đổi ΔW = B · A qua nút cổ chai rank r = ${state.rank}: chỉ còn ${vn(p.adapter, 0)} tham số (${vn(p.ratioPct, 2)}% của ma trận gốc).` },
      { at: 7, text: 'A khởi tạo ngẫu nhiên, B khởi tạo bằng 0 để ở bước 0 mô hình giữ nguyên hành vi gốc (ΔW = 0). Sau khi train xong, gộp thẳng W′ = W + (α/r)BA → 0 ms độ trễ inference!' },
    ];
  },
  formula: () => {
    const p = lowRankParams(4096, 4096, state.rank);
    return `W' = W₀ + (α / r) · B · A   |   d = k = 4096, r = ${state.rank}: ${vn(p.adapter, 0)} vs ${vn(p.full, 0)} tham số (${vn(p.ratioPct, 2)}%)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.25, 1], narrow);
    g.panel(left.x, left.y, left.w, left.h, 'Giải phẫu phép cộng Low-Rank: W₀ + (α/r) · B · A', C.violet);
    const cy = left.y + left.h * 0.54;
    const sq = Math.min(110, left.w * 0.25, left.h * 0.48);
    const x0 = left.x + 22;
    // Frozen W0
    g.ctx.fillStyle = alpha(C.cyan, 0.16);
    g.ctx.fillRect(x0, cy - sq / 2, sq, sq);
    g.ctx.strokeStyle = alpha(C.cyan, 0.85);
    g.ctx.strokeRect(x0, cy - sq / 2, sq, sq);
    g.text('W₀ (đóng băng)', x0 + sq / 2, cy - 8, { size: 11.5, color: C.ink, align: 'center', weight: 650 });
    g.text('4096 × 4096', x0 + sq / 2, cy + 12, { size: 10.5, color: C.cyan, align: 'center', mono: true });

    const reveal = vis(t, 2.5, 5.5);
    const xPlus = x0 + sq + 18;
    g.text('+', xPlus, cy, { size: 18, color: C.amber, align: 'center', weight: 700, alpha: reveal });

    const rW = Math.max(10, Math.min(34, 8 + state.rank * 0.4));
    const xB = xPlus + 20;
    g.ctx.fillStyle = alpha(C.amber, 0.26 * reveal);
    g.ctx.fillRect(xB, cy - sq / 2, rW, sq);
    g.ctx.strokeStyle = alpha(C.amber, 0.9 * reveal);
    g.ctx.strokeRect(xB, cy - sq / 2, rW, sq);
    g.text('B', xB + rW / 2, cy - sq / 2 - 12, { size: 12, color: C.amber, align: 'center', weight: 700, alpha: reveal });
    g.text(`d×${state.rank}`, xB + rW / 2, cy + sq / 2 + 16, { size: 10, color: C.muted, align: 'center', mono: true, alpha: reveal });

    const xMul = xB + rW + 14;
    g.text('×', xMul, cy, { size: 15, color: C.muted, align: 'center', alpha: reveal });

    const xA = xMul + 14;
    g.ctx.fillStyle = alpha(C.lime, 0.26 * reveal);
    g.ctx.fillRect(xA, cy - rW / 2, sq, rW);
    g.ctx.strokeStyle = alpha(C.lime, 0.9 * reveal);
    g.ctx.strokeRect(xA, cy - rW / 2, sq, rW);
    g.text('A', xA + sq / 2, cy - rW / 2 - 12, { size: 12, color: C.lime, align: 'center', weight: 700, alpha: reveal });
    g.text(`${state.rank}×k`, xA + sq / 2, cy + rW / 2 + 16, { size: 10, color: C.muted, align: 'center', mono: true, alpha: reveal });

    const ranks = [1, 4, 8, 16, 32, 64];
    const pcts = ranks.map(r => lowRankParams(4096, 4096, r).ratioPct);
    barChart(f, right, '% Tham số huấn luyện theo rank r (d = k = 4096)', ranks.map(r => `r=${r}`), pcts, {
      reveal: vis(t, 3.5, 6.5),
      format: v => `${vn(v, 2)}%`,
      highlight: ranks.reduce((best, r, i) => (Math.abs(r - state.rank) < Math.abs(ranks[best] - state.rank) ? i : best), 0),
      colors: ranks.map(r => (r === state.rank ? C.amber : C.cyan)),
    });
  },
  metrics: () => {
    const p = lowRankParams(4096, 4096, state.rank);
    return [
      { label: 'Rank r', value: String(state.rank), tone: 'amber' },
      { label: 'Tham số adapter', value: `${vn(p.adapter / 1000, 1)}K`, tone: 'lime' },
      { label: 'Tỉ lệ so với Full', value: `${vn(p.ratioPct, 2)}%`, tone: 'cyan' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Đường cong Training Loss (đo thật trên GPU NVIDIA L4)',
  duration: 11,
  idle: false,
  beats: () => {
    const r = runNow();
    return [
      { at: 0, text: `Huấn luyện thật ${LORA.model.split('/')[1]} trên ${LORA.steps} bước GLUE SST-2 (${LORA.device}). Đường xanh là ${r.name}, đường tím là QLoRA-style 4-bit.` },
      { at: 4, text: 'QLoRA-style bắt đầu với loss cao vọt (~2,79) do lượng tử hoá 4-bit làm lệch trọng số nền, nhưng chỉ sau 20–30 bước adapter LoRA đã "vá" gần sạch sai số!' },
      { at: 8, text: `${r.name} cần ${vn(r.trainable / 1e6, 2)}M tham số (${vn(trainablePct(r), 2)}%) và chạy xong 160 bước trong ${vn(r.seconds, 1)} giây trên NVIDIA L4.` },
    ];
  },
  formula: () => {
    const r = runNow();
    return `${r.name}: trainable = ${vn(r.trainable, 0)} (${vn(trainablePct(r), 3)}%) · thời gian 160 bước = ${vn(r.seconds, 2)} s (${LORA.device})`;
  },
  render(f) {
    const { t } = f;
    const r = runNow();
    const qlora = LORA.results.find(x => x.name.includes('QLoRA'))!;
    const cursor = Math.max(2, Math.floor(vis(t, 0.3, 9) * (LORA.steps - 1)));
    const sSel = smoothLosses(r.losses, 7);
    const sQ = smoothLosses(qlora.losses, 7);
    const series = r === qlora
      ? [{ values: sSel.slice(0, cursor + 1), color: C.violet }]
      : [{ values: sSel.slice(0, cursor + 1), color: C.lime }, { values: sQ.slice(0, cursor + 1), color: C.violet }];
    lossChart(f, f.safe, series, cursor, 3.0, null, `Loss làm mượt (7 bước): xanh = ${r.name}, tím = QLoRA-style r=8`, 'bước huấn luyện', LORA.steps);
  },
  metrics: () => {
    const r = runNow();
    return [
      { label: 'Phương pháp', value: shortName(r.name), tone: 'lime' },
      { label: 'Tham số train', value: `${vn(trainablePct(r), 3)}%`, tone: 'cyan' },
      { label: 'Thời gian L4', value: `${vn(r.seconds, 1)} s`, tone: 'amber' },
    ];
  },
};

const chapter3: Scene = {
  title: 'So sánh 10 cấu hình PEFT: Rank cao chưa chắc đã thắng!',
  duration: 11,
  idle: false,
  beats: () => [
    { at: 0, text: 'Cùng 160 bước và 400 câu kiểm thử SST-2 trên NVIDIA L4: mô hình gốc (bước 0) đạt 86,8%; QLoRA 4-bit tụt xuống 58,8% trước khi fine-tune rồi hồi phục lên 93,0%!' },
    { at: 4, text: 'Bất ngờ lớn: VeRA r=256 chỉ train 73.728 tham số (0,015% — ít hơn LoRA r=8 gần 15 lần!) nhưng đạt accuracy cuối cao nhất: 94,0% (đỉnh 95,0%).' },
    { at: 7.5, text: 'Cảnh báo Senior: LoRA r=64 (α mặc định cao) bị overfit tụt còn 88,3%; khi hạ α=16 (LoRA r=64 α=16), đỉnh bật lên 95,3%. Rank cao mà quên chỉnh α/lr sẽ phản tác dụng!' },
  ],
  formula: () => {
    const r = runNow();
    return `${r.name}: bước 0 = ${vn(r.evals[0]!.accuracy * 100, 1)}% → đỉnh = ${vn(bestAccuracy(r) * 100, 1)}% → bước 160 = ${vn(finalAccuracy(r) * 100, 1)}%`;
  },
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.3, 1], narrow);
    barChart(
      f,
      left,
      'Accuracy bước 160 trên 400 câu SST-2 (%) — đo thật trên NVIDIA L4',
      LORA.results.map(x => shortName(x.name)),
      LORA.results.map(x => finalAccuracy(x) * 100),
      {
        max: 100,
        highlight: state.runIdx,
        reveal: vis(t, 0.3, 3.5),
        format: v => `${vn(v, 1)}%`,
        colors: LORA.results.map((x, i) => (i === state.runIdx ? C.amber : finalAccuracy(x) >= 0.93 ? C.lime : finalAccuracy(x) >= 0.91 ? C.cyan : C.red)),
      },
    );
    barChart(
      f,
      right,
      'Thời gian train 160 bước trên L4 (giây)',
      LORA.results.map(x => shortName(x.name)),
      LORA.results.map(x => x.seconds),
      {
        max: 48,
        highlight: state.runIdx,
        reveal: vis(t, 3.5, 6.5),
        format: v => `${vn(v, 1)}s`,
        colors: LORA.results.map((x, i) => (i === state.runIdx ? C.amber : x.seconds > 38 ? C.red : C.violet)),
      },
    );
  },
  metrics: () => {
    const r = runNow();
    return [
      { label: 'Đỉnh Accuracy', value: `${vn(bestAccuracy(r) * 100, 1)}%`, tone: 'lime' },
      { label: 'Cuối (step 160)', value: `${vn(finalAccuracy(r) * 100, 1)}%`, tone: 'amber' },
      { label: 'Trainable', value: `${vn(r.trainable / 1000, 1)}K`, tone: 'cyan' },
    ];
  },
  table: () => ({
    headers: ['Phương pháp', 'Tham số train', '% tổng', 'Bước 0', 'Đỉnh', 'Bước 160', 'Thời gian L4'],
    rows: LORA.results.map(r => [
      r.name,
      vn(r.trainable, 0),
      `${vn(trainablePct(r), 3)}%`,
      `${vn(r.evals[0]!.accuracy * 100, 1)}%`,
      `${vn(bestAccuracy(r) * 100, 1)}%`,
      `${vn(finalAccuracy(r) * 100, 1)}%`,
      `${vn(r.seconds, 1)} s`,
    ]),
  }),
};

const chapter4: Scene = {
  title: 'Phổ giá trị kỳ dị (SVD): Vì sao PiSSA khác hoàn toàn LoRA & DoRA?',
  duration: 10,
  beats: () => [
    { at: 0, text: 'So sánh 8 giá trị kỳ dị đầu của ΔW đo thật sau khi train xong trên layer attention của Qwen2.5-0.5B.' },
    { at: 3.5, text: 'LoRA r=8 và DoRA r=8 khởi tạo từ 0 nên phổ ΔW rất nhỏ (0,016 → 0,135): chúng học phần điều chỉnh nhẹ trên nền trọng số đóng băng.' },
    { at: 7, text: 'PiSSA r=8 tách hẳn 8 thành phần SVD chính lớn nhất (2,01 → 2,39) của chính ma trận W gốc để fine-tune trực tiếp hướng chủ đạo của mô hình!' },
  ],
  formula: 'LoRA/DoRA: σ₁ ≈ 0,13 (phần dư tinh chỉnh)   |   PiSSA: σ₁ ≈ 2,39 (tinh chỉnh thẳng trục chính SVD của W₀)',
  render(f) {
    const { g, t, narrow } = f;
    const lora8 = LORA.results.find(x => x.name === 'LoRA r=8')!.spectrum!.slice(0, 8);
    const dora8 = LORA.results.find(x => x.name === 'DoRA r=8')!.spectrum!.slice(0, 8);
    const pissa8 = LORA.results.find(x => x.name === 'PiSSA r=8')!.spectrum!.slice(0, 8);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1], narrow);
    barChart(f, left, 'Phổ SVD của LoRA r=8 (σ₁..σ₈)', lora8.map((_, i) => `σ${i + 1}`), lora8, {
      max: 0.16,
      reveal: vis(t, 0.4, 3.5),
      format: v => vn(v, 3),
      colors: lora8.map(() => C.cyan),
    });
    g.panel(right.x, right.y, right.w, right.h, 'So sánh biên độ σ₁..σ₈: PiSSA vs LoRA vs DoRA', C.amber);
    const plot = new Plot(g, right, [1, 8], [0, 2.7], { l: 46, r: 16, t: 42, b: 32 });
    plot.axes({ xTicks: [1, 2, 4, 6, 8], yTicks: [0, 0.5, 1.0, 1.5, 2.0, 2.5], fx: v => `σ${v}`, fy: v => vn(v, 1) });
    const k = Math.max(1, Math.round(vis(t, 2, 7.5) * 8));
    plot.line(pissa8.slice(0, k).map((v, i) => [i + 1, v] as const), C.amber, { width: 2.8, glow: 10 });
    plot.line(lora8.slice(0, k).map((v, i) => [i + 1, v] as const), C.cyan, { width: 2.2, glow: 6 });
    plot.line(dora8.slice(0, k).map((v, i) => [i + 1, v] as const), C.lime, { width: 2.0, dash: [4, 3] });
    g.text('PiSSA (trục chính W₀)', plot.px(5.2), plot.py(2.42), { size: 11, color: C.amber });
    g.text('LoRA & DoRA (nhiễu chỉnh nhỏ)', plot.px(4.8), plot.py(0.32), { size: 11, color: C.cyan });
  },
  metrics: () => [
    { label: 'LoRA r=8 σ₁', value: '0,135', tone: 'cyan' },
    { label: 'DoRA r=8 σ₁', value: '0,124', tone: 'lime' },
    { label: 'PiSSA r=8 σ₁', value: '2,393', tone: 'amber' },
  ],
};

const chapter5: Scene = {
  title: 'Checklist Senior: Chọn biến thể PEFT nào cho dự án thật?',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Mặc định an toàn nhất: LoRA r=8..16 trên cả attention + MLP (q,k,v,o,gate,up,down) với α = 2r hoặc điều chỉnh lr.' },
    { at: 3.5, text: 'Thiếu VRAM nghiêm trọng (1 GPU 24GB train model 14B–32B): dùng QLoRA (nền NF4 4-bit + adapter BF16) — nhớ train đủ số bước để adapter bù sai số lượng tử hoá.' },
    { at: 7, text: 'Phục vụ hàng trăm khách hàng (multi-tenant adapter): VeRA chỉ tốn ~74K tham số/adapter (vài trăm KB trên đĩa). Cần chất lượng tiệm cận full FT và dư compute: thử DoRA (+48% thời gian train).' },
  ],
  formula: 'Mặc định: LoRA r=8..16  |  Hẹp VRAM: QLoRA (NF4)  |  Siêu nhẹ multi-tenant: VeRA  |  Chất lượng cao: DoRA',
  render(f) {
    const { g, t } = f;
    g.panel(f.safe.x, f.safe.y, f.safe.w, f.safe.h, 'Bản đồ chọn nhanh biến thể PEFT theo ràng buộc hệ thống', C.lime);
    const cards = [
      { title: 'LoRA (r=8..16)', desc: 'Cân bằng tốt nhất · 0 ms độ trễ khi merge W+BA · điểm khởi đầu chuẩn', col: C.cyan, stat: '1,08M · 28,7s' },
      { title: 'QLoRA (NF4 + LoRA)', desc: 'Giảm ~3–4× VRAM mô hình nền · bù được sai số 4-bit (58,8% → 93,0%)', col: C.violet, stat: '1,08M · 28,8s' },
      { title: 'VeRA (r=256)', desc: 'Chỉ học vector co giãn trên ma trận ngẫu nhiên đóng băng · nhẹ 15×', col: C.lime, stat: '73,7K · 94,0%' },
      { title: 'DoRA (r=8)', desc: 'Tách độ lớn (magnitude) & hướng · học giống Full FT hơn, chậm hơn ~48%', col: C.amber, stat: '1,13M · 42,3s' },
    ];
    const pad = 16, cw = (f.safe.w - pad * 3) / 2, ch = (f.safe.h - 66 - pad) / 2;
    cards.forEach((c, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = f.safe.x + pad + col * (cw + pad), y = f.safe.y + 46 + row * (ch + pad);
      const a = vis(t, i * 1.4, i * 1.4 + 1.5);
      g.ctx.fillStyle = alpha(c.col, 0.1 * a);
      g.ctx.fillRect(x, y, cw, ch);
      g.ctx.strokeStyle = alpha(c.col, 0.65 * a);
      g.ctx.strokeRect(x, y, cw, ch);
      g.text(c.title, x + 14, y + 24, { size: 13.5, color: c.col, weight: 700, alpha: a, max: cw - 20 });
      if (f.narrow) g.text(c.stat, x + 14, y + 46, { size: 11, color: C.ink, weight: 650, alpha: a });
      else g.text(c.stat, x + cw - 14, y + 24, { size: 11, color: C.ink, align: 'right', alpha: a });
      const words = c.desc.split(' ');
      let line = '', ly = y + (f.narrow ? 74 : 52);
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (g.measure(next, 11.5) > cw - 28) { g.text(line, x + 14, ly, { size: 11.5, color: C.ink, alpha: a }); line = w; ly += 18; }
        else line = next;
      }
      if (line) g.text(line, x + 14, ly, { size: 11.5, color: C.ink, alpha: a });
    });
  },
  metrics: () => [
    { label: 'Nhẹ nhất', value: 'VeRA (73,7K)', tone: 'lime' },
    { label: 'Đỉnh SST-2', value: '95,3% (r=64 α16)', tone: 'amber' },
    { label: 'GPU đo thật', value: 'NVIDIA L4', tone: 'cyan' },
  ],
};

export const initLoraLab = () => glassLab('lora', [chapter1, chapter2, chapter3, chapter4, chapter5], lab => {
  lab.range('rank', v => `r = ${v}`, v => { state.rank = v; });
  lab.on('[data-run]', 'click', el => {
    state.runIdx = Number(el.dataset.run);
    document.querySelectorAll<HTMLElement>('[data-run]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});
