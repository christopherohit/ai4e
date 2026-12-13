import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, lerp, seg, split, vn } from '../../_shared/glass-lab/gfx';
import {
  ARCHITECTURES,
  GRADE_SCENARIOS,
  WORKLOADS,
  evaluateMultiHop,
  scoreSelfRagBeams,
  type GradeOutcome,
  type WorkloadId,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  grade: 'incorrect' as GradeOutcome,
  wSup: 1.2,
  retThreshold: 0.45,
  maxHops: 2,
  noisePct: 25,
  workload: 'faq' as WorkloadId,
};

const chapter1: Scene = {
  title: 'Naive RAG tuyến tính vs Vòng lặp Agentic + CRAG có kiểm chứng',
  duration: 11,
  idle: true,
  beats: () => {
    const sc = GRADE_SCENARIOS[state.grade];
    return [
      { at: 0, text: 'Naive RAG chạy một đường thẳng mù quáng: dù tài liệu top-k lạc đề, hệ thống vẫn nhồi vào LLM và sinh câu trả lời ảo giác.' },
      { at: 3.6, text: `Trạng thái hiện tại [${sc.label}] (điểm Grader = ${vn(sc.evaluatorScore, 2)}): Naive RAG chỉ đạt ${sc.naiveGroundedPct}% bám bằng chứng — ${sc.naiveResult}` },
      { at: 7.4, text: `Agentic Loop + CRAG rẽ nhánh động: ${sc.adaptiveAction} Nâng độ bám bằng chứng lên ${sc.adaptiveGroundedPct}% (+${sc.extraLatencyMs} ms).` },
    ];
  },
  formula: () => {
    const sc = GRADE_SCENARIOS[state.grade];
    return `Grader = ${vn(sc.evaluatorScore, 2)} (${sc.label})  |  Bám bằng chứng: Naive ${sc.naiveGroundedPct}% → Adaptive ${sc.adaptiveGroundedPct}%  |  Phụ trội: +${sc.extraLatencyMs} ms`;
  },
  render(f) {
    const { g, t, time, narrow } = f;
    const sc = GRADE_SCENARIOS[state.grade];
    const rev = fast(t, 0.9);
    const [topPane, mainPane] = split(f.safe, narrow ? [0.42, 1.58] : [0.34, 1.66], true, 12);

    // Top Strip: Linear Naive RAG Pipe
    const naiveCol = state.grade === 'relevant' ? C.lime : state.grade === 'ambiguous' ? C.amber : C.red;
    g.panel(topPane.x, topPane.y, topPane.w, topPane.h, 'Naive RAG (Tuyến tính cố định — không kiểm định tài liệu)', naiveCol);
    const nSteps = ['Query', 'Dense Top-k', 'Prompt + LLM', state.grade === 'incorrect' ? 'Ảo giác (21%)' : state.grade === 'ambiguous' ? 'Lẫn nhiễu (54%)' : 'Đáp án (86%)'];
    const nPad = 18;
    const nSpan = (topPane.w - nPad * 2) / nSteps.length;
    const nBoxW = Math.min(148, nSpan * 0.74);
    const nBoxH = Math.max(28, Math.min(38, topPane.h - 46));
    const nY = topPane.y + 38 + (topPane.h - 44 - nBoxH) / 2;

    nSteps.forEach((lbl, i) => {
      const bx = topPane.x + nPad + i * nSpan + (nSpan - nBoxW) / 2;
      const col = i === 3 ? naiveCol : C.cyan;
      g.ctx.save();
      g.ctx.fillStyle = alpha(col, i === 3 ? 0.18 : 0.08);
      g.ctx.strokeStyle = alpha(col, i === 3 ? 0.9 : 0.45);
      g.ctx.lineWidth = i === 3 ? 1.6 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(bx, nY, nBoxW, nBoxH, 7);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();
      g.text(lbl, bx + nBoxW / 2, nY + nBoxH / 2, { size: 10.5, color: i === 3 ? naiveCol : C.ink, align: 'center', weight: i === 3 ? 700 : 600 });
      if (i < nSteps.length - 1) {
        const nextX = topPane.x + nPad + (i + 1) * nSpan + (nSpan - nBoxW) / 2;
        g.arrow(bx + nBoxW + 3, nY + nBoxH / 2, nextX - 3, nY + nBoxH / 2, alpha(naiveCol, 0.7), { width: 1.6, head: 7 });
      }
    });

    // Main Pane: Adaptive Agentic + CRAG Control-Flow State Machine
    const branchCol = state.grade === 'relevant' ? C.lime : state.grade === 'ambiguous' ? C.amber : C.magenta;
    g.panel(mainPane.x, mainPane.y, mainPane.w, mainPane.h, `Vòng lặp Agentic + CRAG · Nhánh kích hoạt: ${sc.label}`, branchCol);
    const mx = mainPane.x + 16;
    const my = mainPane.y + 42;
    const mw = mainPane.w - 32;
    const mh = Math.max(120, mainPane.h - 56);

    const nodes = {
      decompose: { x: mx + mw * 0.10, y: my + mh * 0.34, w: Math.min(114, mw * 0.17), h: 40, label: 'Decompose', sub: 'Tách ý định', col: C.cyan },
      retrieve: { x: mx + mw * 0.30, y: my + mh * 0.34, w: Math.min(114, mw * 0.17), h: 40, label: 'Retrieve', sub: 'BM25 + Dense', col: C.cyan },
      grade: { x: mx + mw * 0.50, y: my + mh * 0.34, w: Math.min(118, mw * 0.18), h: 46, label: 'CRAG Grade', sub: `score ${vn(sc.evaluatorScore, 2)}`, col: branchCol },
      strip: { x: mx + mw * 0.71, y: my + mh * 0.34, w: Math.min(116, mw * 0.17), h: 40, label: 'Recompose', sub: 'Lọc strip sạch', col: C.lime },
      verify: { x: mx + mw * 0.90, y: my + mh * 0.34, w: Math.min(114, mw * 0.17), h: 44, label: 'Verify', sub: `Grounded ${sc.adaptiveGroundedPct}%`, col: C.lime },
      rewrite: { x: mx + mw * 0.30, y: my + mh * 0.78, w: Math.min(132, mw * 0.21), h: 40, label: 'Rewrite Query', sub: 'Tối ưu từ khóa', col: C.magenta },
      web: { x: mx + mw * 0.58, y: my + mh * 0.78, w: Math.min(144, mw * 0.23), h: 40, label: 'Web Fallback', sub: 'Bổ sung nguồn ngoài', col: C.amber },
    };

    // Draw control-flow edges
    const edge = (
      a: [number, number],
      b: [number, number],
      active: boolean,
      col: string,
      dashed = false,
    ) => {
      g.arrow(a[0], a[1], b[0], b[1], alpha(col, (active ? 0.92 : 0.22) * rev), {
        width: active ? 2.2 : 1.1,
        glow: active ? 8 : 0,
        dash: dashed ? [5, 4] : [],
        head: active ? 8 : 6,
      });
    };

    edge([nodes.decompose.x + nodes.decompose.w / 2, nodes.decompose.y], [nodes.retrieve.x - nodes.retrieve.w / 2, nodes.retrieve.y], true, C.cyan);
    edge([nodes.retrieve.x + nodes.retrieve.w / 2, nodes.retrieve.y], [nodes.grade.x - nodes.grade.w / 2, nodes.grade.y], true, C.cyan);
    // Relevant direct edge
    edge([nodes.grade.x + nodes.grade.w / 2, nodes.grade.y], [nodes.strip.x - nodes.strip.w / 2, nodes.strip.y], state.grade === 'relevant', C.lime);
    // Ambiguous edge: grade -> web -> strip
    edge([nodes.grade.x + 12, nodes.grade.y + nodes.grade.h / 2], [nodes.web.x - 8, nodes.web.y - nodes.web.h / 2], state.grade === 'ambiguous', C.amber, state.grade !== 'ambiguous');
    edge([nodes.web.x + nodes.web.w / 2 - 12, nodes.web.y - nodes.web.h / 2], [nodes.strip.x, nodes.strip.y + nodes.strip.h / 2], state.grade !== 'relevant', state.grade === 'incorrect' ? C.magenta : C.amber, state.grade === 'relevant');
    // Incorrect edge: grade -> rewrite -> web -> strip
    edge([nodes.grade.x - 14, nodes.grade.y + nodes.grade.h / 2], [nodes.rewrite.x + 20, nodes.rewrite.y - nodes.rewrite.h / 2], state.grade === 'incorrect', C.magenta, state.grade !== 'incorrect');
    edge([nodes.rewrite.x + nodes.rewrite.w / 2, nodes.rewrite.y], [nodes.web.x - nodes.web.w / 2, nodes.web.y], state.grade === 'incorrect', C.magenta, state.grade !== 'incorrect');
    // Strip -> Verify
    edge([nodes.strip.x + nodes.strip.w / 2, nodes.strip.y], [nodes.verify.x - nodes.verify.w / 2, nodes.verify.y], true, C.lime);

    // Groundedness retry arc over top (faint dashed guardrail)
    g.ctx.save();
    g.ctx.beginPath();
    g.ctx.moveTo(nodes.verify.x, nodes.verify.y - nodes.verify.h / 2);
    g.ctx.quadraticCurveTo(nodes.grade.x + mw * 0.16, my - 4, nodes.grade.x, nodes.grade.y - nodes.grade.h / 2);
    g.ctx.strokeStyle = alpha(C.violet, 0.36);
    g.ctx.lineWidth = 1.2;
    g.ctx.setLineDash([4, 4]);
    g.ctx.stroke();
    g.ctx.restore();
    g.text('Not Supported → Retry (max 2)', (nodes.verify.x + nodes.grade.x) / 2, my + 8, { size: 9.2, color: C.violet, align: 'center', mono: true });

    // Draw nodes
    const drawNode = (
      n: { x: number; y: number; w: number; h: number; label: string; sub: string; col: string },
      active: boolean,
      i: number,
    ) => {
      const a = vis(t, 0.2 + i * 0.2, 1.3 + i * 0.2);
      g.ctx.save();
      g.ctx.fillStyle = alpha(n.col, (active ? 0.20 : 0.06) * a);
      g.ctx.strokeStyle = alpha(n.col, (active ? 0.94 : 0.32) * a);
      g.ctx.lineWidth = active ? 1.8 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(n.x - n.w / 2, n.y - n.h / 2, n.w, n.h, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();
      g.text(n.label, n.x, n.y - 6, { size: 10.2, color: active ? n.col : C.muted, align: 'center', weight: 700, alpha: a });
      g.text(n.sub, n.x, n.y + 9, { size: 8.8, color: active ? C.ink : C.muted, align: 'center', mono: true, alpha: a });
    };

    drawNode(nodes.decompose, true, 0);
    drawNode(nodes.retrieve, true, 1);
    drawNode(nodes.grade, true, 2);
    drawNode(nodes.strip, true, 3);
    drawNode(nodes.verify, true, 4);
    drawNode(nodes.rewrite, state.grade === 'incorrect', 5);
    drawNode(nodes.web, state.grade !== 'relevant', 6);

    // Animated packet gliding along active path
    const waypoints: [number, number][] =
      state.grade === 'relevant'
        ? [
            [nodes.decompose.x, nodes.decompose.y],
            [nodes.retrieve.x, nodes.retrieve.y],
            [nodes.grade.x, nodes.grade.y],
            [nodes.strip.x, nodes.strip.y],
            [nodes.verify.x, nodes.verify.y],
          ]
        : state.grade === 'ambiguous'
          ? [
              [nodes.decompose.x, nodes.decompose.y],
              [nodes.retrieve.x, nodes.retrieve.y],
              [nodes.grade.x, nodes.grade.y],
              [nodes.web.x, nodes.web.y],
              [nodes.strip.x, nodes.strip.y],
              [nodes.verify.x, nodes.verify.y],
            ]
          : [
              [nodes.decompose.x, nodes.decompose.y],
              [nodes.retrieve.x, nodes.retrieve.y],
              [nodes.grade.x, nodes.grade.y],
              [nodes.rewrite.x, nodes.rewrite.y],
              [nodes.web.x, nodes.web.y],
              [nodes.strip.x, nodes.strip.y],
              [nodes.verify.x, nodes.verify.y],
            ];
    const segTotal = waypoints.length - 1;
    const pos = ((time * 0.65) % 1) * segTotal;
    const segIdx = Math.min(segTotal - 1, Math.floor(pos));
    const frac = pos - segIdx;
    const px = lerp(waypoints[segIdx]![0], waypoints[segIdx + 1]![0], frac);
    const py = lerp(waypoints[segIdx]![1], waypoints[segIdx + 1]![1], frac);
    g.circle(px, py, 5.2, branchCol, { glow: 14, stroke: C.white, width: 1.5 });
  },
  metrics: () => {
    const sc = GRADE_SCENARIOS[state.grade];
    return [
      { label: 'Naive RAG', value: `${sc.naiveGroundedPct}% grounded`, tone: sc.naiveGroundedPct < 60 ? 'red' : 'lime' },
      { label: 'Adaptive CRAG', value: `${sc.adaptiveGroundedPct}% grounded`, tone: 'lime' },
      { label: 'Độ trễ phụ trội', value: `+${sc.extraLatencyMs} ms`, tone: 'amber' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Self-RAG: Reflection Tokens ([Retrieve], [IsRel], [IsSup], [IsUse]) & Chấm điểm Beam',
  duration: 11,
  idle: false,
  beats: () => {
    const scored = scoreSelfRagBeams(state.wSup, state.retThreshold);
    const active = scored.filter(s => !s.gatedOut).sort((a, b) => b.score - a.score);
    const best = active[0] ?? scored[0]!;
    return [
      { at: 0, text: 'Self-RAG (arXiv:2310.11511) huấn luyện mô hình sinh ra các token tự phản chiếu ngay trong luồng giải mã để tự quyết định khi nào cần truy xuất và tự chấm điểm từng ứng viên.' },
      { at: 3.8, text: `Với trọng số w_IsSup = ${vn(state.wSup, 1)} và ngưỡng [Retrieve] = ${vn(state.retThreshold, 2)}, ứng viên thắng cuộc là ${best.candidate.title} (điểm beam = ${vn(best.score, 2)}).` },
      { at: 7.4, text: 'Thử kéo w_IsSup xuống thấp (~0,2): ứng viên P2 (văn phong trôi chảy nhưng tự suy diễn) vượt lên dẫn đầu; kéo w_IsSup ≥ 1,0 lập tức phạt nặng P2 và chọn P1 có [IsSup = Fully Sup].' },
    ];
  },
  formula: () => {
    const scored = scoreSelfRagBeams(state.wSup, state.retThreshold);
    const best = [...scored].filter(s => !s.gatedOut).sort((a, b) => b.score - a.score)[0] ?? scored[0]!;
    return `S(y_t, d) = P_LM + 0,8·IsRel + ${vn(state.wSup, 1)}·IsSup + 0,6·IsUse  |  Beam thắng: ${best.candidate.id} (${vn(best.score, 2)})`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1.25, 1] : [1.42, 1], narrow);
    const scored = scoreSelfRagBeams(state.wSup, state.retThreshold);
    const active = scored.filter(s => !s.gatedOut);
    const winner = [...active].sort((a, b) => b.score - a.score)[0] ?? scored[0]!;
    const maxScore = 4.2;
    const rev = fast(t, 0.9);

    // Left: Candidate Passage Beam Matrix with Reflection Token Pills
    g.panel(left.x, left.y, left.w, left.h, `Chấm điểm Beam song song theo Reflection Tokens (w_IsSup = ${vn(state.wSup, 1)})`, C.cyan);
    const pad = 14;
    const rowH = Math.max(54, (left.h - 70) / 4);

    scored.forEach((item, i) => {
      const c = item.candidate;
      const y = left.y + 42 + i * (rowH + 6);
      const isWin = item.candidate.id === winner.candidate.id && !item.gatedOut;
      const col = item.gatedOut ? C.muted : isWin ? C.lime : c.isSup < 0.35 ? C.red : C.cyan;
      const a = vis(t, 0.4 + i * 0.4, 1.8 + i * 0.4) * (item.gatedOut ? 0.42 : 1);

      g.ctx.save();
      g.ctx.fillStyle = alpha(col, (isWin ? 0.16 : 0.06) * a);
      g.ctx.strokeStyle = alpha(col, (isWin ? 0.92 : 0.35) * a);
      g.ctx.lineWidth = isWin ? 1.7 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(left.x + pad, y, left.w - pad * 2, rowH, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();

      g.text(c.title + (isWin ? '  ★ CHỌN' : item.gatedOut ? '  (Bỏ qua do ngưỡng [Retrieve])' : ''), left.x + pad + 10, y + 14, {
        size: 10.6,
        color: isWin ? C.lime : col,
        weight: 700,
        alpha: a,
      });
      g.text(`S = ${vn(item.score, 2)}`, left.x + left.w - pad - 10, y + 14, {
        size: 11,
        color: isWin ? C.lime : C.ink,
        align: 'right',
        mono: true,
        weight: 700,
        alpha: a,
      });

      // Score progress bar
      const barX = left.x + pad + 10;
      const barW = left.w - pad * 2 - 20;
      const barY = y + 27;
      g.ctx.fillStyle = 'rgba(255,255,255,0.08)';
      g.ctx.fillRect(barX, barY, barW, 6);
      g.ctx.fillStyle = alpha(col, 0.88 * a);
      g.ctx.fillRect(barX, barY, barW * Math.min(1, item.score / maxScore) * rev, 6);

      // Token badges row
      const badgeY = y + rowH - 12;
      g.text(
        `P_LM=${vn(c.baseLogProb, 2)}  [IsRel:${c.relTag} ${vn(c.isRel, 2)}]  [IsSup:${c.supTag} ${vn(c.isSup, 2)}]  [IsUse:${vn(c.isUse, 2)}]`,
        barX,
        badgeY,
        { size: 9.2, color: C.muted, mono: true, alpha: a },
      );
    });

    // Right: Explanation & Retrieval Gate Telemetry
    g.panel(right.x, right.y, right.w, right.h, 'Cơ chế kiểm soát ảo giác của Critic', C.amber);
    const rx = right.x + 14;
    const rw = right.w - 28;
    const retrieveProb = 0.72;
    const retrOn = retrieveProb >= state.retThreshold;

    // Gate meter
    g.text('Cổng [Retrieve] (P_query = 0,72 vs ngưỡng):', rx, right.y + 46, { size: 10.5, color: C.ink, weight: 650 });
    const meterY = right.y + 62;
    g.ctx.fillStyle = 'rgba(255,255,255,0.08)';
    g.ctx.fillRect(rx, meterY, rw, 14);
    g.ctx.fillStyle = alpha(retrOn ? C.lime : C.amber, 0.78);
    g.ctx.fillRect(rx, meterY, rw * retrieveProb, 14);
    const thX = rx + rw * state.retThreshold;
    g.line([[thX, meterY - 5], [thX, meterY + 19]], C.white, { width: 2 });
    g.text(retrOn ? 'Bật truy xuất (Retrieve=Yes)' : 'Bỏ qua truy xuất (dùng P4 Parametric)', rx, meterY + 28, {
      size: 10,
      color: retrOn ? C.lime : C.amber,
      weight: 700,
    });

    // Winning breakdown card
    const cardY = meterY + 48;
    const cardH = Math.max(100, right.y + right.h - cardY - 14);
    const winCol = winner.candidate.id === 'P1' ? C.lime : winner.candidate.id === 'P2' ? C.red : C.amber;
    g.ctx.save();
    g.ctx.fillStyle = alpha(winCol, 0.12);
    g.ctx.strokeStyle = alpha(winCol, 0.72);
    g.ctx.lineWidth = 1.4;
    g.ctx.beginPath();
    g.ctx.roundRect(rx, cardY, rw, cardH, 10);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();

    g.text(`Đầu ra được chọn: ${winner.candidate.title}`, rx + 10, cardY + 20, { size: 10.8, color: winCol, weight: 700 });
    g.text(
      winner.candidate.id === 'P1'
        ? 'An toàn: Mọi mệnh đề đều được hỗ trợ [Fully Sup].'
        : winner.candidate.id === 'P2'
          ? 'Cảnh báo ảo giác: w_IsSup quá thấp khiến P_LM mượt thắng thế!'
          : 'Đang dùng tri thức tham số nội tại (P4) vì ngưỡng [Retrieve] cao.',
      rx + 10,
      cardY + 44,
      { size: 9.8, color: C.ink },
    );
    g.text(
      `Đóng góp w_IsSup·IsSup = ${vn(state.wSup * winner.candidate.isSup, 2)} điểm`,
      rx + 10,
      cardY + 68,
      { size: 9.8, color: C.cyan, mono: true },
    );
    g.text(
      'Đánh đổi: beam song song tăng tính toán inference tỷ lệ với số đoạn k.',
      rx + 10,
      cardY + Math.min(cardH - 14, 92),
      { size: 9.4, color: C.muted },
    );
  },
  metrics: () => {
    const scored = scoreSelfRagBeams(state.wSup, state.retThreshold);
    const winner = [...scored].filter(s => !s.gatedOut).sort((a, b) => b.score - a.score)[0] ?? scored[0]!;
    return [
      { label: 'Ứng viên thắng', value: winner.candidate.id, tone: winner.candidate.id === 'P1' ? 'lime' : winner.candidate.id === 'P2' ? 'red' : 'amber' },
      { label: 'Điểm Beam', value: vn(winner.score, 2), tone: 'cyan' },
      { label: 'Trạng thái [IsSup]', value: winner.candidate.supTag, tone: winner.candidate.supTag === 'Fully Sup' ? 'lime' : 'red' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Multi-Hop Recall vs Ngân sách Độ trễ & Tỷ lệ Nhiễu Kho Tài Liệu',
  duration: 10,
  idle: false,
  beats: () => {
    const ev = evaluateMultiHop(state.maxHops, state.noisePct);
    return [
      { at: 0, text: `Khi kho tài liệu chứa ${ev.noisePct}% đoạn nhiễu trùng từ khóa, Naive RAG tụt recall xuống ${vn(ev.naiveRecallPct, 1)}% vì không biết lọc đoạn rác.` },
      { at: 3.4, text: `Với ${ev.hops} hop tối đa, Agentic Multi-Hop đạt ${vn(ev.agenticRecallPct, 1)}% recall (CRAG đạt ${vn(ev.cragRecallPct, 1)}%), nhưng lợi ích biên bão hòa rất nhanh sau hop thứ 3.` },
      { at: 6.8, text: `Cái giá phải trả nằm ở biểu đồ thác độ trễ bên phải: mỗi hop cộng thêm vòng LLM Rewrite + Grader, đẩy p95 lên ${vn(ev.p95Ms / 1000, 2)} giây (p50 = ${vn(ev.p50Ms / 1000, 2)} giây).` },
    ];
  },
  formula: () => {
    const ev = evaluateMultiHop(state.maxHops, state.noisePct);
    return `Hops = ${ev.hops} · Nhiễu = ${ev.noisePct}%  |  Recall: Naive ${vn(ev.naiveRecallPct, 0)}% · CRAG ${vn(ev.cragRecallPct, 0)}% · Agentic ${vn(ev.agenticRecallPct, 0)}%  |  p95 ≈ ${vn(ev.p95Ms / 1000, 2)}s`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.12, 1], narrow);
    const ev = evaluateMultiHop(state.maxHops, state.noisePct);
    const rev = fast(t, 0.9);

    // Left: Multi-Hop Recall Curves across Hops 1..4 at current noise ratio
    g.panel(left.x, left.y, left.w, left.h, `Multi-Hop Recall (%) theo số Hop (Nhiễu kho = ${state.noisePct}%)`, C.lime);
    const plot = new Plot(g, left, [0.8, 4.2], [10, 102], { l: 42, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [1, 2, 3, 4],
      yTicks: [20, 40, 60, 80, 100],
      fx: v => `${v} hop`,
      fy: v => `${v}%`,
      xLabel: 'Giới hạn Max Hops',
    });

    const hopsArr = [1, 2, 3, 4].map(h => evaluateMultiHop(h, state.noisePct));
    plot.line(hopsArr.map(e => [e.hops, e.agenticRecallPct] as const), C.lime, { width: 2.8, glow: 8, alpha: rev });
    plot.line(hopsArr.map(e => [e.hops, e.cragRecallPct] as const), C.cyan, { width: 2.2, alpha: rev });
    plot.line(hopsArr.map(e => [e.hops, e.naiveRecallPct] as const), C.red, { width: 1.8, dash: [5, 4], alpha: rev });

    const curX = plot.px(state.maxHops);
    g.line([[curX, plot.box.y], [curX, plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    hopsArr.forEach(e => {
      const hi = e.hops === state.maxHops;
      g.circle(plot.px(e.hops), plot.py(e.agenticRecallPct), hi ? 6 : 3.2, C.lime, { glow: hi ? 14 : 0 });
      g.circle(plot.px(e.hops), plot.py(e.cragRecallPct), hi ? 5 : 3, C.cyan);
      g.circle(plot.px(e.hops), plot.py(e.naiveRecallPct), hi ? 4.5 : 2.8, C.red);
    });

    g.text('── Agentic Multi-Hop', plot.box.x + 8, plot.box.y + 12, { size: 10, color: C.lime, weight: 650 });
    g.text('── CRAG (T5 + Web)', plot.box.x + 8, plot.box.y + 26, { size: 10, color: C.cyan, weight: 650 });
    g.text('- - Naive RAG (1-shot)', plot.box.x + 8, plot.box.y + 40, { size: 10, color: C.red });

    // Right: Latency Waterfall Breakdown (ms)
    g.panel(right.x, right.y, right.w, right.h, `Thác độ trễ tuần tự (p50 ${vn(ev.p50Ms / 1000, 2)}s · p95 ${vn(ev.p95Ms / 1000, 2)}s)`, C.amber);
    const pad = 14;
    const maxMs = Math.max(2400, ev.p95Ms * 1.05);
    const barAreaX = right.x + pad;
    const barAreaW = right.w - pad * 2;
    const rowH = Math.max(30, (right.h - 94) / ev.stagesMs.length);
    let offsetMs = 0;

    ev.stagesMs.forEach((st, i) => {
      const y = right.y + 42 + i * (rowH + 5);
      const col = st.kind === 'search' ? C.cyan : st.kind === 'eval' ? C.amber : C.violet;
      const sx = barAreaX + (offsetMs / maxMs) * barAreaW;
      const sw = Math.max(st.ms > 0 ? 6 : 0, (st.ms / maxMs) * barAreaW * rev);
      offsetMs += st.ms;

      g.text(st.label, barAreaX, y + 9, { size: 9.8, color: st.ms > 0 ? C.ink : C.muted, weight: 600 });
      g.text(`${st.ms} ms`, barAreaX + barAreaW, y + 9, { size: 9.6, color: st.ms > 0 ? col : C.muted, align: 'right', mono: true });

      g.ctx.fillStyle = 'rgba(255,255,255,0.06)';
      g.ctx.fillRect(barAreaX, y + 17, barAreaW, 9);
      if (sw > 0) {
        g.ctx.fillStyle = alpha(col, 0.85);
        g.ctx.fillRect(sx, y + 17, sw, 9);
      }
    });

    // p95 tail marker footer
    const footY = right.y + right.h - 24;
    const p95Tone = ev.p95Ms > 4000 ? C.red : ev.p95Ms > 2200 ? C.amber : C.lime;
    g.text(
      `Độ trễ đuôi p95 ≈ ${vn(ev.p95Ms / 1000, 2)}s (cộng dồn biến thiên của ${state.maxHops + 1} lượt gọi LLM)`,
      right.x + right.w / 2,
      footY,
      { size: 10, color: p95Tone, align: 'center', weight: 650 },
    );
  },
  metrics: () => {
    const ev = evaluateMultiHop(state.maxHops, state.noisePct);
    return [
      { label: 'Agentic Recall', value: `${vn(ev.agenticRecallPct, 1)}%`, tone: 'lime' },
      { label: 'Naive Recall', value: `${vn(ev.naiveRecallPct, 1)}%`, tone: 'red' },
      { label: 'Độ trễ p95', value: `${vn(ev.p95Ms / 1000, 2)} s`, tone: ev.p95Ms > 4000 ? 'red' : 'amber' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Ma trận Quyết định: Khi nào Single-Shot Hybrid BM25+Rerank thắng Agentic RAG',
  duration: 11,
  idle: false,
  beats: () => {
    const wl = WORKLOADS.find(w => w.id === state.workload)!;
    return [
      { at: 0, text: 'Agentic RAG không phải bản nâng cấp miễn phí: mỗi vòng suy luận đều nhân chi phí token và đẩy độ trễ p95 vượt ngưỡng SLA của sản phẩm tương tác thời gian thực.' },
      { at: 3.6, text: `Bài toán đang chọn: ${wl.label} (trần SLA ${vn(wl.slaSec, 1)}s). Đường nét đứt dọc phân tách rõ các kiến trúc đạt SLA bên trái và vi phạm SLA bên phải.` },
      { at: 7.4, text: wl.rationale },
    ];
  },
  formula: () => {
    const wl = WORKLOADS.find(w => w.id === state.workload)!;
    const rec = ARCHITECTURES.find(a => a.id === wl.recommendedId)!;
    return `Bài toán: ${wl.label}  |  Khuyến nghị tối ưu: ${rec.shortName} (p95 ${vn(rec.p95Sec, 2)}s · ${rec.accuracyByWorkload[wl.id]}% · ${vn(rec.tokenMult, 1)}× token)`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.18, 1], narrow);
    const wl = WORKLOADS.find(w => w.id === state.workload)!;
    const rev = fast(t, 0.9);

    // Left: 2D SLA vs Accuracy Decision Plane
    g.panel(left.x, left.y, left.w, left.h, `Không gian Quyết định · Trần SLA = ${vn(wl.slaSec, 1)}s`, C.cyan);
    const plot = new Plot(g, left, [0, 7.2], [52, 98], { l: 42, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [0, 1.5, 3, 4.5, 6],
      yTicks: [60, 70, 80, 90],
      fx: v => `${vn(v, 1)}s`,
      fy: v => `${v}%`,
      xLabel: 'Độ trễ p95 (giây — nhỏ hơn tốt hơn)',
    });

    // Shaded SLA violation zone to the right of wl.slaSec
    const slaPx = plot.px(Math.min(7.1, wl.slaSec));
    if (slaPx < plot.box.x + plot.box.w) {
      g.ctx.fillStyle = alpha(C.red, 0.08);
      g.ctx.fillRect(slaPx, plot.box.y, plot.box.x + plot.box.w - slaPx, plot.box.h);
      g.line([[slaPx, plot.box.y], [slaPx, plot.box.y + plot.box.h]], alpha(C.red, 0.8), { width: 1.6, dash: [5, 4] });
      g.text(`Vượt SLA >${vn(wl.slaSec, 1)}s`, Math.min(slaPx + 6, plot.box.x + plot.box.w - 88), plot.box.y + 14, { size: 9.5, color: C.red, weight: 700 });
    }

    const palette = [C.lime, C.cyan, C.violet, C.amber];
    ARCHITECTURES.forEach((arch, i) => {
      const acc = arch.accuracyByWorkload[wl.id];
      const [px, py] = plot.p([arch.p95Sec, acc]);
      const isRec = arch.id === wl.recommendedId;
      const overSla = arch.p95Sec > wl.slaSec;
      const col = overSla ? C.red : palette[i]!;
      const a = vis(t, 0.4 + i * 0.4, 1.6 + i * 0.4) * (overSla ? 0.6 : 1);
      g.circle(px, py, isRec ? 10 : 6.5, col, { glow: isRec ? 18 : 8, stroke: isRec ? C.white : C.bg0, width: isRec ? 2.2 : 1.2, alpha: a * rev });
      const align = arch.p95Sec > 4.2 ? 'right' : 'left';
      const dx = align === 'right' ? -12 : 12;
      g.text(arch.shortName + (isRec ? ' ★' : ''), px + dx, py - 5, { size: 10.2, color: col, weight: 700, align, alpha: a });
      g.text(`${vn(arch.p95Sec, 2)}s · ${acc}% · ${vn(arch.tokenMult, 1)}× tok`, px + dx, py + 9, { size: 9.0, color: C.muted, mono: true, align, alpha: a });
    });

    // Right: Scorecard across 4 architectures
    g.panel(right.x, right.y, right.w, right.h, `So sánh theo bài toán: ${wl.label.split('(')[0]!.trim()}`, C.amber);
    const pad = 12;
    const ch = Math.max(46, (right.h - 68) / 4);
    ARCHITECTURES.forEach((arch, i) => {
      const y = right.y + 40 + i * (ch + 6);
      const isRec = arch.id === wl.recommendedId;
      const overSla = arch.p95Sec > wl.slaSec;
      const col = isRec ? C.lime : overSla ? C.red : C.cyan;
      const a = vis(t, 0.5 + i * 0.4, 1.7 + i * 0.4);
      g.ctx.save();
      g.ctx.fillStyle = alpha(col, (isRec ? 0.16 : 0.06) * a);
      g.ctx.strokeStyle = alpha(col, (isRec ? 0.92 : 0.35) * a);
      g.ctx.lineWidth = isRec ? 1.7 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, y, right.w - pad * 2, ch, 8);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();

      g.text(arch.name + (isRec ? '  [Chọn]' : overSla ? '  [Quá SLA]' : ''), right.x + pad + 10, y + ch * 0.34, {
        size: 10.2,
        color: col,
        weight: 700,
        alpha: a,
      });
      g.text(
        `Chính xác: ${arch.accuracyByWorkload[wl.id]}%  ·  p95: ${vn(arch.p95Sec, 2)}s  ·  Token: ${vn(arch.tokenMult, 1)}×`,
        right.x + pad + 10,
        y + ch * 0.72,
        { size: 9.4, color: C.ink, mono: true, alpha: a },
      );
    });
  },
  metrics: () => {
    const wl = WORKLOADS.find(w => w.id === state.workload)!;
    const rec = ARCHITECTURES.find(a => a.id === wl.recommendedId)!;
    return [
      { label: 'Kiến trúc tối ưu', value: rec.shortName, tone: 'lime' },
      { label: 'Độ trễ p95', value: `${vn(rec.p95Sec, 2)} s`, tone: 'cyan' },
      { label: 'Chi phí Token', value: `${vn(rec.tokenMult, 1)}×`, tone: rec.tokenMult > 3 ? 'amber' : 'lime' },
    ];
  },
  table: () => {
    const wl = WORKLOADS.find(w => w.id === state.workload)!;
    return {
      caption: `Đánh đổi độ chính xác, độ trễ p95 và chi phí token cho bài toán ${wl.label}`,
      headers: ['Kiến trúc', 'Độ chính xác (%)', 'Độ trễ p95 (s)', 'Hệ số Token', 'Đạt SLA?'],
      rows: ARCHITECTURES.map(a => [
        a.name,
        `${a.accuracyByWorkload[wl.id]}%`,
        `${vn(a.p95Sec, 2)}s`,
        `${vn(a.tokenMult, 1)}×`,
        a.p95Sec <= wl.slaSec ? 'Đạt' : 'Vượt trần',
      ]),
    };
  },
};

export const initAgenticRagLab = () =>
  glassLab('agentic-rag', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.on('[data-grade]', 'click', el => {
      state.grade = el.dataset.grade as GradeOutcome;
      lab.root.querySelectorAll<HTMLElement>('[data-grade]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.range('wsup', v => vn(v, 1), v => {
      state.wSup = v;
    });
    lab.range('ret', v => vn(v, 2), v => {
      state.retThreshold = v;
    });
    lab.range('maxhops', v => `${v} hop`, v => {
      state.maxHops = v;
    });
    lab.range('noise', v => `${v}%`, v => {
      state.noisePct = v;
    });
    lab.on('[data-workload]', 'click', el => {
      state.workload = el.dataset.workload as WorkloadId;
      lab.root.querySelectorAll<HTMLElement>('[data-workload]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
  });
