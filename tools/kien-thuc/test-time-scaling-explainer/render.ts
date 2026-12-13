import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, seg, split, vn, type Point } from '../../_shared/glass-lab/gfx';
import {
  PRM_SEARCH_TREE,
  getDifficulty,
  grpoGroupStats,
  prmComputeEfficiencyFactor,
  testTimeAccuracy,
  thinkingTokenAccuracy,
  type Difficulty,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  budgetN: 16,
  difficulty: 'medium' as Difficulty,
  treeMode: 'prm' as 'prm' | 'orm',
  groupSize: 8,
  thinkTokens: 2048,
};

const chapter1: Scene = {
  title: 'Đường biên Compute-Optimal: Majority Voting, ORM Best-of-N & PRM Beam Search',
  duration: 11,
  idle: false,
  beats: () => {
    const d = getDifficulty(state.difficulty);
    const maj = testTimeAccuracy('majority', state.budgetN, state.difficulty);
    const orm = testTimeAccuracy('orm', state.budgetN, state.difficulty);
    const prm = testTimeAccuracy('prm', state.budgetN, state.difficulty);
    const eff = prmComputeEfficiencyFactor(state.budgetN, state.difficulty);
    return [
      {
        at: 0,
        text: `Snell và cộng sự (arXiv:2408.03314) chứng minh phân bổ compute suy luận theo độ khó câu hỏi cho hiệu quả cao hơn >4× so với Best-of-N cố định — thậm chí giúp mô hình nhỏ thắng mô hình lớn gấp 14× ở cùng ngân sách FLOPs.`,
      },
      {
        at: 3.8,
        text: `Độ khó "${d.label}" tại ngân sách N = ${state.budgetN} mẫu: Majority Voting đạt ${vn(maj, 1)}%, Best-of-N (ORM) đạt ${vn(orm, 1)}%, còn PRM Beam Search đạt ${vn(prm, 1)}%.`,
      },
      {
        at: 7.4,
        text:
          state.difficulty === 'easy'
            ? 'Với bài dễ, Best-of-N đã sớm bão hòa gần trần ~94% — dồn chi phí vào cây tìm kiếm PRM phức tạp không mang lại lợi ích tương xứng.'
            : `Trên bài ${d.label.toLowerCase()}, PRM Beam Search đạt hiệu suất compute gấp ~${vn(eff, 1)}× so với Best-of-N thuần: cắt sớm nhánh sai để dồn FLOPs vào nhánh đúng.`,
      },
    ];
  },
  formula: () =>
    `N = ${state.budgetN} (${getDifficulty(state.difficulty).label})  |  PRM = ${vn(testTimeAccuracy('prm', state.budgetN, state.difficulty), 1)}%  vs  ORM = ${vn(testTimeAccuracy('orm', state.budgetN, state.difficulty), 1)}%  |  Hiệu quả compute ≈ ${vn(prmComputeEfficiencyFactor(state.budgetN, state.difficulty), 1)}×`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.45, 1], narrow);
    const d = getDifficulty(state.difficulty);

    // Left: Log-scale Test-Time Compute Frontier Plot
    g.panel(left.x, left.y, left.w, left.h, `Đường biên mở rộng Test-Time Compute (${d.label})`, C.cyan);
    const plot = new Plot(g, left, [0, 6], [10, 100], { l: 46, r: 18, t: 44, b: 38 });
    plot.axes({
      xTicks: [0, 1, 2, 3, 4, 5, 6],
      yTicks: [20, 40, 60, 80, 100],
      fx: v => `${Math.round(2 ** v)}`,
      fy: v => `${v}%`,
      xLabel: 'Ngân sách mẫu suy luận N (thang log₂ FLOPs)',
    });

    const prog = fast(t, 1.0);
    const steps = 42;
    const nShow = Math.max(2, Math.round(steps * prog));
    const buildCurve = (method: 'majority' | 'orm' | 'prm'): Point[] =>
      Array.from({ length: nShow }, (_, i) => {
        const logN = (i / (steps - 1)) * 6;
        return [logN, testTimeAccuracy(method, 2 ** logN, state.difficulty)] as const;
      });

    const majPts = buildCurve('majority');
    const ormPts = buildCurve('orm');
    const prmPts = buildCurve('prm');

    plot.clip(() => {
      plot.line(majPts, C.muted, { width: 2.0, dash: [5, 4] });
      plot.line(ormPts, C.amber, { width: 2.5, glow: 6 });
      plot.line(prmPts, C.lime, { width: 3.1, glow: 10 });
    });

    // Cursor at selected log2(budgetN)
    const curX = Math.log2(state.budgetN);
    const px = plot.px(curX);
    g.line([[px, plot.box.y + 4], [px, plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });

    const yMaj = testTimeAccuracy('majority', state.budgetN, state.difficulty);
    const yOrm = testTimeAccuracy('orm', state.budgetN, state.difficulty);
    const yPrm = testTimeAccuracy('prm', state.budgetN, state.difficulty);

    g.circle(px, plot.py(yMaj), 4, C.muted, { stroke: C.white, width: 1 });
    g.circle(px, plot.py(yOrm), 5, C.amber, { glow: 10 });
    g.circle(px, plot.py(yPrm), 6, C.lime, { glow: 14, stroke: C.white, width: 1.4 });

    // Legend inside plot top-left
    const lx = plot.box.x + 10;
    const ly = plot.box.y + 12;
    g.text('── PRM Beam Search', lx, ly, { size: 10.5, color: C.lime, weight: 700 });
    g.text('── Best-of-N (ORM)', lx, ly + 15, { size: 10.5, color: C.amber, weight: 650 });
    g.text('- - Majority Voting', lx, ly + 30, { size: 10.5, color: C.muted, weight: 600 });

    // Right: Adaptive Allocation Regime Card + Horizontal Comparison Gauges
    g.panel(right.x, right.y, right.w, right.h, `So sánh tại N = ${state.budgetN} mẫu & Chiến lược tối ưu`, C.lime);
    const rows = [
      { name: 'PRM Beam Search', val: yPrm, col: C.lime, note: 'Chấm điểm từng bước, cắt nhánh sai sớm' },
      { name: 'Best-of-N (ORM)', val: yOrm, col: C.amber, note: 'Sinh trọn vẹn N chuỗi rồi chọn lá cao nhất' },
      { name: 'Majority Voting', val: yMaj, col: C.cyan, note: 'Bỏ phiếu đáp án cuối — không dùng verifier' },
    ];
    const pad = 16;
    const barW = right.w - pad * 2;
    const rowH = Math.min(62, (right.h - 134) / 3);
    rows.forEach((row, i) => {
      const ry = right.y + 44 + i * (rowH + 8);
      const a = vis(t, 0.8 + i * 1.1, 2.2 + i * 1.1);
      g.text(row.name, right.x + pad, ry + 8, { size: 11.5, color: row.col, weight: 700, alpha: a });
      g.text(`${vn(row.val, 1)}%`, right.x + right.w - pad, ry + 8, { size: 12, color: C.ink, align: 'right', mono: true, weight: 700, alpha: a });
      // Track
      g.ctx.fillStyle = 'rgba(140,165,215,0.14)';
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, ry + 20, barW, 12, 6);
      g.ctx.fill();
      // Fill
      const fw = Math.max(4, barW * (row.val / 100) * prog);
      g.ctx.save();
      g.ctx.fillStyle = alpha(row.col, 0.88 * a);
      g.ctx.shadowColor = row.col;
      g.ctx.shadowBlur = i === 0 ? 10 : 4;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, ry + 20, fw, 12, 6);
      g.ctx.fill();
      g.ctx.restore();
      g.text(row.note, right.x + pad, ry + 42, { size: 9.8, color: C.muted, alpha: a });
    });

    // Bottom Compute-Optimal Policy Box
    const boxY = right.y + right.h - 68;
    g.ctx.fillStyle = alpha(C.violet, 0.14);
    g.ctx.strokeStyle = alpha(C.violet, 0.65);
    g.ctx.lineWidth = 1.2;
    g.ctx.beginPath();
    g.ctx.roundRect(right.x + pad, boxY, barW, 54, 10);
    g.ctx.fill();
    g.ctx.stroke();
    g.text('Khuyến nghị Compute-Optimal (Snell et al., 2024):', right.x + pad + 10, boxY + 17, { size: 10.5, color: C.violet, weight: 700 });
    g.text(d.optimalMethod, right.x + pad + 10, boxY + 37, { size: 11, color: C.ink, weight: 650 });
  },
  metrics: () => [
    { label: 'PRM Beam Search', value: `${vn(testTimeAccuracy('prm', state.budgetN, state.difficulty), 1)}%`, tone: 'lime' },
    { label: 'Best-of-N (ORM)', value: `${vn(testTimeAccuracy('orm', state.budgetN, state.difficulty), 1)}%`, tone: 'amber' },
    { label: 'Hiệu quả FLOPs', value: `${vn(prmComputeEfficiencyFactor(state.budgetN, state.difficulty), 1)}×`, tone: 'cyan' },
  ],
  table: () => ({
    caption: `So sánh độ chính xác (%) trên độ khó ${getDifficulty(state.difficulty).label}`,
    headers: ['Ngân sách N', 'Majority Voting', 'Best-of-N (ORM)', 'PRM Beam Search'],
    rows: [1, 4, 16, 64].map(n => [
      `N = ${n}`,
      `${vn(testTimeAccuracy('majority', n, state.difficulty), 1)}%`,
      `${vn(testTimeAccuracy('orm', n, state.difficulty), 1)}%`,
      `${vn(testTimeAccuracy('prm', n, state.difficulty), 1)}%`,
    ]),
  }),
};

const chapter2: Scene = {
  title: 'Cây tìm kiếm PRM (Chấm từng bước) vs ORM (Chỉ chấm ở lá cuối)',
  duration: 11,
  idle: false,
  beats: () => [
    {
      at: 0,
      text: 'Lightman và cộng sự (PRM800K, arXiv:2305.20050) chỉ ra sự khác biệt cốt lõi: ORM chỉ chấm 1 điểm duy nhất khi chuỗi suy luận đã viết xong, đạt 72,4% trên MATH; PRM chấm từng bước trung gian và đẩy lên 78,2%.',
    },
    {
      at: 3.8,
      text:
        state.treeMode === 'prm'
          ? 'Ở chế độ PRM: ngay khi nhánh trái mắc lỗi dấu ở Bước 1 (score = 0,21) và nhánh giữa nhầm hằng đẳng thức ở Bước 2 (score = 0,18), bộ tìm kiếm CẮT TỈA ngay — tiết kiệm 60% token sinh thừa.'
          : 'Ở chế độ ORM: vì không có điểm trung gian, mô hình buộc phải tiêu tốn FLOPs chạy trọn vẹn cả 6 nhánh đến tận lá cuối mới biết 4 nhánh đã hỏng ngay từ Bước 1–2.',
    },
    {
      at: 7.4,
      text: 'Trong hệ thống thực tế, PRM giải quyết bài toán "false positive" (suy luận sai nhưng vô tình đoán đúng số) — nguyên nhân chính khiến ORM dễ bị reward hacking khi tăng N lớn.',
    },
  ],
  formula: () =>
    state.treeMode === 'prm'
      ? 'PRM(s₁..s_K) = ∏_{k=1..K} P(bước k đúng | tiền tố)  |  Cắt sớm 8/15 nút sai → tiết kiệm ~53% token'
      : 'ORM(y) = P(đáp án cuối đúng | toàn chuỗi)  |  Phải mở rộng toàn bộ 15/15 nút tới tận lá mới chấm được',
  render(f) {
    const { g, t, narrow } = f;
    const isPrm = state.treeMode === 'prm';
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.62, 1], narrow);

    g.panel(
      left.x,
      left.y,
      left.w,
      left.h,
      isPrm ? 'PRM Tree Search: Cắt tỉa nhánh lỗi ngay tại Bước 1–2' : 'ORM Sampling: Phải chạy đủ 100% nút tới tận lá mới biết sai',
      isPrm ? C.lime : C.amber,
    );

    const padX = 24;
    const topY = left.y + 52;
    const usableW = left.w - padX * 2;
    const usableH = left.h - 80;
    const levelH = usableH / 3;

    const posOf = (id: string): Point => {
      const node = PRM_SEARCH_TREE.find(n => n.id === id)!;
      return [left.x + padX + node.xFrac * usableW, topY + node.depth * levelH];
    };

    const depthReveal = (depth: number) => vis(t, depth * 1.4, depth * 1.4 + 1.4);

    // Draw edges first
    for (const node of PRM_SEARCH_TREE) {
      if (!node.parent) continue;
      const [x1, y1] = posOf(node.parent);
      const [x2, y2] = posOf(node.id);
      const a = depthReveal(node.depth);
      const pruned = isPrm && node.prunedByPrm;
      const win = node.onWinningPath;
      const col = pruned ? C.red : win ? C.lime : C.cyan;
      g.line(
        [
          [x1, y1 + 12],
          [x2, y2 - 12],
        ],
        pruned ? alpha(C.red, 0.32 * a) : alpha(col, (win ? 0.92 : 0.55) * a),
        {
          width: win ? 2.6 : pruned ? 1.2 : 1.7,
          dash: pruned ? [4, 4] : undefined,
          glow: win ? 8 : 0,
        },
      );
      if (pruned && node.depth <= 2) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        g.text('✕', mx, my, { size: 12, color: C.red, align: 'center', weight: 700, alpha: a });
      }
    }

    // Draw nodes
    for (const node of PRM_SEARCH_TREE) {
      const [nx, ny] = posOf(node.id);
      const a = depthReveal(node.depth);
      const pruned = isPrm && node.prunedByPrm;
      const win = node.onWinningPath;
      const isLeaf = node.depth === 3;
      const showScore = isPrm ? true : isLeaf;
      const score = isPrm ? node.prmScore : node.ormLeafScore ?? 0;

      const r = node.depth === 0 ? 14 : isLeaf ? 12 : 11;
      const fill = pruned ? 'rgba(255,107,107,0.16)' : win ? alpha(C.lime, 0.28) : alpha(C.cyan, 0.18);
      const stroke = pruned ? alpha(C.red, 0.55) : win ? C.lime : C.cyan;

      g.circle(nx, ny, r, fill, { stroke, width: win ? 2 : 1.3, alpha: a, glow: win ? 10 : 0 });
      const badge = showScore ? vn(score, 2) : '?';
      g.text(badge, nx, ny, {
        size: 9.2,
        color: pruned ? C.red : showScore ? C.white : C.muted,
        align: 'center',
        mono: true,
        weight: 700,
        alpha: a,
      });

      if (node.depth === 0 || isLeaf || !narrow) {
        const labelY = node.depth === 0 ? ny - 21 : isLeaf ? ny + 21 : ny + 18;
        const shortLabel = isLeaf ? node.label.replace('Đáp án: ', '') : node.label;
        g.text(shortLabel, nx, labelY, {
          size: isLeaf ? 9.4 : 8.8,
          color: pruned ? alpha(C.red, 0.72) : win ? C.lime : C.muted,
          align: 'center',
          weight: win ? 700 : 500,
          alpha: a,
        });
      }
    }

    // Right: Cost & Reliability Breakdown
    g.panel(right.x, right.y, right.w, right.h, 'Đối chiếu PRM800K & Chi phí duyệt cây', C.cyan);
    const cards = [
      {
        title: 'Số nút phải sinh (15 nút tối đa)',
        val: isPrm ? '7 nút hoạt động · 8 nút bị cắt' : '15 / 15 nút chạy tới tận lá',
        sub: isPrm ? 'Tiết kiệm ~53% token suy luận vô ích' : 'Lãng phí compute trên 4 nhánh đã sai từ Bước 1',
        col: isPrm ? C.lime : C.amber,
      },
      {
        title: 'Kết quả gốc MATH (Lightman et al., 2023)',
        val: 'PRM: 78,2%  vs  ORM: 72,4%',
        sub: 'Huấn luyện trên PRM800K (800.000 nhãn cấp bước)',
        col: C.cyan,
      },
      {
        title: 'Rủi ro kỹ thuật thực chiến',
        val: isPrm ? 'Chi phí gán nhãn PRM đắt → cần Monte Carlo' : 'Dễ bị False Positive & Reward Hacking',
        sub: isPrm ? 'Math-Shepherd / OmegaPRM tự sinh nhãn bằng rollout' : 'Đáp án trùng ngẫu nhiên vẫn ăn điểm 1,0 dù sai logic',
        col: C.violet,
      },
    ];
    const pad = 14;
    const ch = Math.max(54, (right.h - 76) / 3);
    cards.forEach((c, i) => {
      const cy = right.y + 44 + i * (ch + 8);
      const a = vis(t, 1.0 + i * 1.2, 2.4 + i * 1.2);
      g.ctx.fillStyle = alpha(c.col, 0.12 * a);
      g.ctx.strokeStyle = alpha(c.col, 0.65 * a);
      g.ctx.lineWidth = 1.1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.text(c.title, right.x + pad + 10, cy + ch * 0.24, { size: 10.2, color: c.col, weight: 700, alpha: a });
      g.text(c.val, right.x + pad + 10, cy + ch * 0.54, { size: 11.2, color: C.ink, weight: 700, alpha: a });
      g.text(c.sub, right.x + pad + 10, cy + ch * 0.80, { size: 9.5, color: C.muted, alpha: a });
    });
  },
  metrics: () => [
    { label: 'Chế độ chấm', value: state.treeMode === 'prm' ? 'PRM (Từng bước)' : 'ORM (Lá cuối)', tone: state.treeMode === 'prm' ? 'lime' : 'amber' },
    { label: 'Nút tiêu thụ', value: state.treeMode === 'prm' ? '7 / 15 nút' : '15 / 15 nút', tone: state.treeMode === 'prm' ? 'cyan' : 'red' },
    { label: 'MATH Benchmark', value: state.treeMode === 'prm' ? '78,2% (PRM)' : '72,4% (ORM)', tone: 'violet' },
  ],
};

const chapter3: Scene = {
  title: 'Kiến trúc GRPO vs PPO: Bỏ Value Critic (~50% VRAM) & Chuẩn hóa Advantage nhóm',
  duration: 11,
  idle: false,
  beats: () => {
    const stats = grpoGroupStats(state.groupSize);
    return [
      {
        at: 0,
        text: 'PPO truyền thống phải nuôi đồng thời 4 bản sao mô hình: Policy (trainable), Value Critic (trainable, cùng kích thước!), Reference và Reward Model — khiến VRAM tăng gấp đôi chỉ để ước lượng baseline V(s).',
      },
      {
        at: 3.8,
        text: `GRPO (DeepSeekMath & DeepSeek-R1) loại bỏ hoàn toàn mạng Critic: với mỗi đề bài, sinh 1 nhóm G = ${state.groupSize} chuỗi trả lời, chấm bằng verifier quy tắc (μ = ${vn(stats.mean, 2)}, σ = ${vn(stats.std, 2)}) rồi chuẩn hóa A_i = (r_i − μ) / σ.`,
      },
      {
        at: 7.4,
        text: `Kết quả trên mô hình 7B: VRAM RL giảm từ ${stats.ppoMemoryGB} GB (PPO) xuống ~${vn(stats.grpoMemoryGB, 0)} GB (GRPO) — cắt giảm ~${vn(stats.memoryReductionPct, 0)}% bộ nhớ và giải phóng compute để mở rộng RL lên quy mô DeepSeek-R1 (AIME 2024 đạt 79,8%).`,
      },
    ];
  },
  formula: () => {
    const s = grpoGroupStats(state.groupSize);
    return `A_i = (r_i − ${vn(s.mean, 2)}) / (${vn(s.std, 2)} + ε)  |  G = ${state.groupSize} rollouts  |  VRAM 7B: PPO ${s.ppoMemoryGB} GB → GRPO ${vn(s.grpoMemoryGB, 0)} GB (−${vn(s.memoryReductionPct, 0)}%)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const stats = grpoGroupStats(state.groupSize);
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.02, 1.22], narrow);
    const rev = fast(t, 0.9);

    // Left: PPO vs GRPO GPU Memory Architecture Comparison
    g.panel(left.x, left.y, left.w, left.h, 'Bộ nhớ huấn luyện RL (mô hình 7B · BF16 + AdamW FP32)', C.amber);
    const padX = 22;
    const colGap = 24;
    const colW = (left.w - padX * 2 - colGap) / 2;
    const baseBottom = left.y + left.h - 46;
    const maxBarH = left.h - 104;
    const scaleY = maxBarH / 260;

    const drawStack = (
      x: number,
      title: string,
      totalGB: number,
      blocks: { label: string; gb: number; col: string }[],
    ) => {
      let curY = baseBottom;
      blocks.forEach((b, i) => {
        const bh = Math.max(12, b.gb * scaleY * rev);
        curY -= bh + 3;
        const a = vis(t, i * 0.7, 1.4 + i * 0.7);
        g.ctx.fillStyle = alpha(b.col, 0.25 * a);
        g.ctx.strokeStyle = alpha(b.col, 0.88 * a);
        g.ctx.lineWidth = 1.3;
        g.ctx.beginPath();
        g.ctx.roundRect(x, curY, colW, bh, 7);
        g.ctx.fill();
        g.ctx.stroke();
        if (bh >= 18) {
          g.text(`${b.label}`, x + colW / 2, curY + bh / 2 - (bh > 32 ? 6 : 0), { size: 10.2, color: C.ink, align: 'center', weight: 700, alpha: a });
          if (bh > 32) {
            g.text(`${vn(b.gb, 0)} GB`, x + colW / 2, curY + bh / 2 + 8, { size: 9.5, color: b.col, align: 'center', mono: true, alpha: a });
          }
        }
      });
      g.text(`${vn(totalGB, 0)} GB`, x + colW / 2, curY - 12, { size: 12.5, color: C.white, align: 'center', mono: true, weight: 700 });
      g.text(title, x + colW / 2, baseBottom + 18, { size: 11.2, color: C.ink, align: 'center', weight: 700 });
    };

    drawStack(left.x + padX, 'PPO (Cần Critic)', stats.ppoMemoryGB, [
      { label: 'Policy + AdamW', gb: 112, col: C.cyan },
      { label: 'Value Critic + AdamW', gb: 112, col: C.red },
      { label: 'Ref (Frozen)', gb: 14, col: C.violet },
      { label: 'Neural RM', gb: 14, col: C.amber },
    ]);

    drawStack(left.x + padX + colW + colGap, 'GRPO (Bỏ Critic)', stats.grpoMemoryGB, [
      { label: 'Policy + AdamW', gb: 112, col: C.cyan },
      { label: 'Ref (Frozen)', gb: 14, col: C.violet },
      { label: `Group G=${state.groupSize} KV`, gb: Math.max(8, stats.grpoMemoryGB - 126), col: C.lime },
    ]);

    // Callout arrow showing eliminated Value Critic
    const savedX = left.x + padX + colW + colGap + colW / 2;
    const savedY = left.y + 84;
    g.tag(`−${vn(stats.memoryReductionPct, 0)}% VRAM (Bỏ Critic!)`, savedX, savedY, C.lime);

    // Right: Group Rollout Normalized Advantage Chart A_i = (r_i - mu) / sigma
    g.panel(right.x, right.y, right.w, right.h, `Chuẩn hóa Advantage trong nhóm G = ${state.groupSize} rollouts`, C.lime);
    const plot = new Plot(g, right, [-0.5, state.groupSize - 0.5], [-1.7, 1.7], { l: 44, r: 16, t: 46, b: 44 });
    plot.axes({
      yTicks: [-1.5, -0.75, 0, 0.75, 1.5],
      fy: v => (v > 0 ? `+${vn(v, 2)}` : vn(v, 2)),
      xLabel: 'Chỉ số rollout o_i trong cùng 1 prompt',
    });

    // Zero baseline line
    const zeroY = plot.py(0);
    g.line([[plot.box.x, zeroY], [plot.box.x + plot.box.w, zeroY]], alpha(C.white, 0.5), { width: 1.3 });
    g.text(`μ = ${vn(stats.mean, 2)}, σ = ${vn(stats.std, 2)}`, plot.box.x + plot.box.w - 6, plot.box.y + 12, { size: 10.2, color: C.cyan, align: 'right', mono: true, weight: 650 });

    const slotW = plot.box.w / state.groupSize;
    const bw = Math.min(34, slotW * 0.62);

    stats.samples.forEach((s, idx) => {
      const cx = plot.px(idx);
      const aVal = s.advantage * rev;
      const topBar = plot.py(Math.max(0, aVal));
      const botBar = plot.py(Math.min(0, aVal));
      const bh = Math.max(2, botBar - topBar);
      const col = s.advantage >= 0 ? C.lime : C.magenta;

      g.ctx.save();
      g.ctx.fillStyle = alpha(col, 0.78);
      g.ctx.shadowColor = col;
      g.ctx.shadowBlur = 8;
      g.ctx.beginPath();
      g.ctx.roundRect(cx - bw / 2, topBar, bw, bh, 4);
      g.ctx.fill();
      g.ctx.restore();

      // Label value above/below bar
      const valY = s.advantage >= 0 ? topBar - 9 : botBar + 10;
      g.text(`${s.advantage >= 0 ? '+' : ''}${vn(s.advantage, 1)}`, cx, valY, {
        size: state.groupSize > 12 ? 8.5 : 9.6,
        color: col,
        align: 'center',
        mono: true,
        weight: 700,
      });

      g.text(`o${s.index}`, cx, plot.box.y + plot.box.h + 13, { size: 9.8, color: C.muted, align: 'center', mono: true });
      g.text(`r=${s.reward === 1 ? '1' : s.reward === 0 ? '0' : '0.15'}`, cx, plot.box.y + plot.box.h + 26, {
        size: state.groupSize > 12 ? 7.8 : 8.6,
        color: s.outcome === 'pass' ? C.lime : s.outcome === 'partial' ? C.amber : C.muted,
        align: 'center',
        mono: true,
      });
    });
  },
  metrics: () => {
    const s = grpoGroupStats(state.groupSize);
    return [
      { label: 'Cắt giảm VRAM', value: `−${vn(s.memoryReductionPct, 0)}%`, tone: 'lime' },
      { label: 'Mean / Std nhóm', value: `${vn(s.mean, 2)} / ${vn(s.std, 2)}`, tone: 'cyan' },
      { label: 'DeepSeek-R1 AIME', value: '79,8% (Pass@1)', tone: 'amber' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Độ dài Thinking Tokens vs Độ chính xác & Bẫy "Overthinking" ở bài dễ',
  duration: 11,
  idle: false,
  beats: () => {
    const accEasy = thinkingTokenAccuracy(state.thinkTokens, 'easy');
    const accMed = thinkingTokenAccuracy(state.thinkTokens, 'medium');
    const accHard = thinkingTokenAccuracy(state.thinkTokens, 'hard');
    const isOverthinking = state.thinkTokens > 1200;
    return [
      {
        at: 0,
        text: 'Trong RLVR (như DeepSeek-R1-Zero), mô hình tự học kéo dài chuỗi suy nghĩ từ vài trăm lên hàng nghìn token — xuất hiện hành vi tự kiểm tra ("aha moment") giúp điểm AIME 2024 tăng vọt từ ~15% lên 71,0% (và 79,8% ở R1).',
      },
      {
        at: 3.8,
        text: `Tại ngân sách ${vn(state.thinkTokens, 0)} thinking tokens: đề Khó (AIME) đạt ${vn(accHard, 1)}%, đề Trung bình đạt ${vn(accMed, 1)}%, còn đề Dễ ở mức ${vn(accEasy, 1)}%.`,
      },
      {
        at: 7.4,
        text: isOverthinking
          ? 'Cảnh báo Overthinking: kéo dài suy luận quá 1.200 token trên câu hỏi Dễ làm mô hình tự nghi ngờ đáp án đúng ban đầu, vừa tốn độ trễ/tiền API gấp nhiều lần vừa làm tụt độ chính xác!'
          : 'Với ngân sách ngắn (< 1.200 token), câu hỏi Dễ đạt đỉnh hiệu quả chi phí, nhưng bài Khó vẫn bị nghẽn — cần router độ khó hoặc ngân sách động (thinking budget) trong production.',
      },
    ];
  },
  formula: () =>
    `Budget = ${vn(state.thinkTokens, 0)} thinking tokens  |  Khó (AIME): ${vn(thinkingTokenAccuracy(state.thinkTokens, 'hard'), 1)}%  ·  Trung bình: ${vn(thinkingTokenAccuracy(state.thinkTokens, 'medium'), 1)}%  ·  Dễ: ${vn(thinkingTokenAccuracy(state.thinkTokens, 'easy'), 1)}%`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.48, 1], narrow);
    const prog = fast(t, 1.0);

    g.panel(left.x, left.y, left.w, left.h, 'Độ chính xác theo độ dài Thinking Tokens (128 → 8.192)', C.violet);
    const plot = new Plot(g, left, [0, 6], [10, 100], { l: 46, r: 16, t: 44, b: 38 });
    plot.axes({
      xTicks: [0, 1, 2, 3, 4, 5, 6],
      yTicks: [20, 40, 60, 80, 100],
      fx: v => {
        const tok = Math.round(128 * 2 ** v);
        return tok >= 1024 ? `${tok / 1024}k` : `${tok}`;
      },
      fy: v => `${v}%`,
      xLabel: 'Độ dài chuỗi suy nghĩ trung bình (thinking tokens, thang log₂)',
    });

    // Shade overthinking risk zone for Easy queries (tokens > 1024 => x > 3)
    const ox0 = plot.px(3.0);
    const ox1 = plot.px(6.0);
    g.ctx.fillStyle = alpha(C.red, 0.08);
    g.ctx.fillRect(ox0, plot.box.y, ox1 - ox0, plot.box.h);
    g.text('Vùng rủi ro Overthinking (bài dễ)', (ox0 + ox1) / 2, plot.box.y + 14, { size: 9.8, color: C.red, align: 'center', weight: 650 });

    const steps = 48;
    const nShow = Math.max(2, Math.round(steps * prog));
    const curveFor = (diff: Difficulty): Point[] =>
      Array.from({ length: nShow }, (_, i) => {
        const x = (i / (steps - 1)) * 6;
        const tok = 128 * 2 ** x;
        return [x, thinkingTokenAccuracy(tok, diff)] as const;
      });

    plot.clip(() => {
      plot.line(curveFor('easy'), C.amber, { width: 2.5, glow: 6 });
      plot.line(curveFor('medium'), C.cyan, { width: 2.6, glow: 6 });
      plot.line(curveFor('hard'), C.lime, { width: 3.1, glow: 10 });
    });

    // Cursor at selected thinking tokens
    const curX = clamp(Math.log2(state.thinkTokens / 128), 0, 6);
    const px = plot.px(curX);
    g.line([[px, plot.box.y], [px, plot.box.y + plot.box.h]], alpha(C.white, 0.4), { width: 1.2, dash: [3, 3] });

    const yEasy = thinkingTokenAccuracy(state.thinkTokens, 'easy');
    const yMed = thinkingTokenAccuracy(state.thinkTokens, 'medium');
    const yHard = thinkingTokenAccuracy(state.thinkTokens, 'hard');
    g.circle(px, plot.py(yEasy), 5, C.amber, { glow: 10 });
    g.circle(px, plot.py(yMed), 5, C.cyan, { glow: 10 });
    g.circle(px, plot.py(yHard), 6, C.lime, { glow: 14, stroke: C.white, width: 1.3 });

    // Direct legend bottom-left
    g.text('── Khó (AIME): tăng đều theo CoT', plot.box.x + 8, plot.box.y + plot.box.h - 40, { size: 10, color: C.lime, weight: 700 });
    g.text('── Trung bình: bão hòa ~2k–4k tok', plot.box.x + 8, plot.box.y + plot.box.h - 25, { size: 10, color: C.cyan, weight: 650 });
    g.text('── Dễ: đỉnh sớm, tụt do overthinking', plot.box.x + 8, plot.box.y + plot.box.h - 10, { size: 10, color: C.amber, weight: 650 });

    // Right: Token Efficiency & Production Budget Tradeoff Panel
    g.panel(right.x, right.y, right.w, right.h, `Chi phí & Đánh đổi tại ${vn(state.thinkTokens, 0)} tokens`, C.amber);
    const latencySec = (state.thinkTokens / 75).toFixed(1);
    const relCost = (state.thinkTokens / 256).toFixed(1);
    const easyPeak = thinkingTokenAccuracy(750, 'easy');
    const easyDelta = yEasy - easyPeak;

    const cards = [
      {
        title: 'Độ trễ suy luận ước tính (75 tok/s)',
        val: `~${latencySec.replace('.', ',')} giây / câu hỏi`,
        sub: `Chi phí decode gấp ${relCost.replace('.', ',')}× so với trả lời ngắn 256 tok`,
        col: C.cyan,
      },
      {
        title: 'Lợi ích biên trên đề Khó (AIME)',
        val: `${vn(yHard, 1)}% (+${vn(yHard - 15, 1)} điểm so với 128 tok)`,
        sub: 'Tự sửa sai & quay lui giúp giải bài tổ hợp/số học nhiều bước',
        col: C.lime,
      },
      {
        title: 'Tác động Overthinking trên đề Dễ',
        val: easyDelta < -0.5 ? `${vn(easyDelta, 1)} điểm so với đỉnh (750 tok)` : 'Vùng tối ưu — chưa tự nghi ngờ',
        sub: easyDelta < -0.5 ? 'Nên giới hạn max_thinking_tokens hoặc router theo độ khó' : 'Trả lời gọn, chưa tốn vòng lặp kiểm chứng thừa',
        col: easyDelta < -0.5 ? C.red : C.amber,
      },
    ];

    const pad = 14;
    const ch = Math.max(54, (right.h - 76) / 3);
    cards.forEach((c, i) => {
      const cy = right.y + 44 + i * (ch + 8);
      const a = vis(t, 0.8 + i * 1.1, 2.2 + i * 1.1);
      g.ctx.fillStyle = alpha(c.col, 0.13 * a);
      g.ctx.strokeStyle = alpha(c.col, 0.65 * a);
      g.ctx.lineWidth = 1.1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, cy, right.w - pad * 2, ch, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.text(c.title, right.x + pad + 10, cy + ch * 0.24, { size: 10.2, color: c.col, weight: 700, alpha: a });
      g.text(c.val, right.x + pad + 10, cy + ch * 0.54, { size: 11.2, color: C.ink, weight: 700, alpha: a });
      g.text(c.sub, right.x + pad + 10, cy + ch * 0.80, { size: 9.5, color: C.muted, alpha: a });
    });
  },
  metrics: () => [
    { label: 'Budget suy nghĩ', value: `${vn(state.thinkTokens, 0)} tok`, tone: 'violet' },
    { label: 'Đề Khó (AIME)', value: `${vn(thinkingTokenAccuracy(state.thinkTokens, 'hard'), 1)}%`, tone: 'lime' },
    { label: 'Đề Dễ (Overthink?)', value: `${vn(thinkingTokenAccuracy(state.thinkTokens, 'easy'), 1)}%`, tone: state.thinkTokens > 1200 ? 'red' : 'amber' },
  ],
};

export const initTestTimeScalingLab = () =>
  glassLab('test-time-scaling', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('budget', v => `N = ${v}`, v => {
      state.budgetN = v;
    });
    lab.on('[data-diff]', 'click', el => {
      state.difficulty = el.dataset.diff as Difficulty;
      lab.root.querySelectorAll<HTMLElement>('[data-diff]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-treemode]', 'click', el => {
      state.treeMode = el.dataset.treemode as 'prm' | 'orm';
      lab.root.querySelectorAll<HTMLElement>('[data-treemode]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.range('groupsize', v => `G = ${v}`, v => {
      state.groupSize = v;
    });
    lab.range('thinktokens', v => `${v} tok`, v => {
      state.thinkTokens = v;
    });
  });
