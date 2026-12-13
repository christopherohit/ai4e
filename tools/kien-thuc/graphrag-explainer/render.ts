import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, clamp, lerp, seg, split, vn } from '../../_shared/glass-lab/gfx';
import {
  GRAPH_EDGES,
  GRAPH_NODES,
  LEIDEN_LEVELS,
  MAP_REPORTS,
  costFrontier,
  evaluateLocalTraversal,
  type LeidenLevel,
  type QueryMode,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  leidenLevel: 1 as LeidenLevel,
  queryMode: 'global' as QueryMode,
  hops: 2,
  budgetK: 8,
  corpusM: 10,
};

const CLUSTER_COLORS = [C.cyan, C.amber, C.lime, C.violet, C.magenta, C.red, '#6ee7b7'] as const;

function clusterOf(node: (typeof GRAPH_NODES)[number], level: LeidenLevel): number {
  return level === 0 ? node.c0 : level === 1 ? node.c1 : node.c2;
}

const chapter1: Scene = {
  title: 'Đồ thị tri thức & phân cụm cộng đồng phân cấp Leiden (C0 / C1 / C2)',
  duration: 11,
  idle: true,
  beats: () => {
    const meta = LEIDEN_LEVELS[state.leidenLevel]!;
    return [
      { at: 0, text: 'GraphRAG rút trích thực thể, quan hệ và tuyên bố (claims) từ các đoạn văn bản rời rạc để dựng đồ thị tri thức có thuộc tính G = (V, E).' },
      { at: 3.6, text: `Thuật toán Leiden tối ưu độ mô-đun Q (hiện tại ${meta.code}: ${meta.clusters} cụm, Q = ${vn(meta.modularityQ, 2)}) kèm bước tinh chỉnh để bảo đảm mọi cộng đồng đều liên thông thực sự.` },
      { at: 7.4, text: 'Thử chuyển tầng C0 / C1 / C2: các cộng đồng gộp lại thành chủ đề vĩ mô hoặc tách nhỏ thành tiểu cụm, mỗi cụm được LLM tóm tắt sẵn trước khi truy vấn.' },
    ];
  },
  formula: () => {
    const meta = LEIDEN_LEVELS[state.leidenLevel]!;
    return `Q = (1/2m) Σ [A_ij − γ·k_i·k_j/(2m)] δ(c_i, c_j)  |  Đang xem: ${meta.code} (${meta.clusters} cộng đồng, Q = ${vn(meta.modularityQ, 2)})`;
  },
  render(f) {
    const { g, t, time, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1.25, 1] : [1.45, 1], narrow);
    const meta = LEIDEN_LEVELS[state.leidenLevel]!;
    const rev = fast(t, 0.9);

    // Left: Interactive Knowledge Graph + Leiden Community Enclosures
    g.panel(left.x, left.y, left.w, left.h, `Đồ thị thực thể chuỗi cung ứng · Phân hoạch Leiden ${meta.code}`, C.cyan);
    const gx = left.x + 22;
    const gy = left.y + 42;
    const gw = left.w - 44;
    const gh = Math.max(120, left.h - 60);

    const nodePos = new Map<string, [number, number]>();
    GRAPH_NODES.forEach(n => {
      nodePos.set(n.id, [gx + n.nx * gw, gy + n.ny * gh]);
    });

    // Draw soft Leiden community hulls per cluster
    const groups = new Map<number, [number, number][]>();
    GRAPH_NODES.forEach(n => {
      const cid = clusterOf(n, state.leidenLevel);
      const pos = nodePos.get(n.id)!;
      const arr = groups.get(cid) ?? [];
      arr.push(pos);
      groups.set(cid, arr);
    });

    const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
    groups.forEach((pts, cid) => {
      const col = CLUSTER_COLORS[cid % CLUSTER_COLORS.length]!;
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      let rx = 28;
      let ry = 24;
      for (const [px, py] of pts) {
        rx = Math.max(rx, Math.abs(px - cx) + 26);
        ry = Math.max(ry, Math.abs(py - cy) + 22);
      }
      const hullAlpha = vis(t, 0.4, 2.2);
      g.ctx.save();
      g.ctx.beginPath();
      g.ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.ctx.fillStyle = alpha(col, (0.11 + 0.03 * pulse) * hullAlpha);
      g.ctx.strokeStyle = alpha(col, 0.68 * hullAlpha);
      g.ctx.lineWidth = 1.5;
      g.ctx.setLineDash([5, 4]);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();
      g.text(`${meta.code}-${cid}`, cx - rx + 12, cy - ry + 11, { size: 9.5, color: col, weight: 700, mono: true, alpha: hullAlpha });
    });

    // Draw edges (solid intra-community, dashed inter-community bridges)
    GRAPH_EDGES.forEach(e => {
      const a = nodePos.get(e.from);
      const b = nodePos.get(e.to);
      if (!a || !b) return;
      const na = GRAPH_NODES.find(n => n.id === e.from)!;
      const nb = GRAPH_NODES.find(n => n.id === e.to)!;
      const same = clusterOf(na, state.leidenLevel) === clusterOf(nb, state.leidenLevel);
      const col = same ? CLUSTER_COLORS[clusterOf(na, state.leidenLevel) % CLUSTER_COLORS.length]! : C.muted;
      g.line([a, b], alpha(col, (same ? 0.55 : 0.28) * rev), { width: same ? 1.5 : 1.0, dash: same ? [] : [3, 3] });
    });

    // Draw entity nodes
    GRAPH_NODES.forEach((n, idx) => {
      const [px, py] = nodePos.get(n.id)!;
      const cid = clusterOf(n, state.leidenLevel);
      const col = CLUSTER_COLORS[cid % CLUSTER_COLORS.length]!;
      const a = vis(t, 0.2 + idx * 0.04, 1.4 + idx * 0.04);
      const r = 4.5 + n.degree * 0.7;
      g.circle(px, py, r, col, { glow: 10, stroke: C.bg0, width: 1.4, alpha: a });
      g.text(n.label, px, py + r + 9, { size: 9.2, color: C.ink, align: 'center', weight: 600, alpha: a });
    });

    // Right: Leiden Hierarchy Tree + Active Community Report
    g.panel(right.x, right.y, right.w, right.h, 'Cây phân cấp Leiden & Báo cáo tóm tắt', C.amber);
    const pad = 14;
    const cardH = Math.max(46, (right.h - 142) / 3);
    LEIDEN_LEVELS.forEach((lv, i) => {
      const y = right.y + 42 + i * (cardH + 8);
      const active = lv.level === state.leidenLevel;
      const col = active ? C.amber : C.cyan;
      const a = vis(t, 1.0 + i * 0.6, 2.2 + i * 0.6);
      g.ctx.save();
      g.ctx.fillStyle = alpha(col, (active ? 0.20 : 0.07) * a);
      g.ctx.strokeStyle = alpha(col, (active ? 0.92 : 0.35) * a);
      g.ctx.lineWidth = active ? 1.7 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, y, right.w - pad * 2, cardH, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();
      g.text(`${lv.name}`, right.x + pad + 11, y + cardH * 0.34, { size: 11, color: active ? C.amber : C.ink, weight: 700, alpha: a });
      g.text(`Q = ${vn(lv.modularityQ, 2)} · ~${lv.avgSummaryTokens} tok/báo cáo`, right.x + pad + 11, y + cardH * 0.72, { size: 10, color: C.muted, mono: true, alpha: a });
    });

    // Summary preview box at bottom right
    const boxY = right.y + 42 + 3 * (cardH + 8) + 4;
    const boxH = Math.max(48, right.y + right.h - boxY - 12);
    g.ctx.save();
    g.ctx.fillStyle = 'rgba(255,255,255,0.04)';
    g.ctx.strokeStyle = alpha(C.lime, 0.5);
    g.ctx.beginPath();
    g.ctx.roundRect(right.x + pad, boxY, right.w - pad * 2, boxH, 9);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();
    g.text(`Báo cáo ${meta.code} sẵn sàng cho Map-Reduce:`, right.x + pad + 10, boxY + 15, { size: 10.2, color: C.lime, weight: 700 });
    const maxChars = Math.max(28, Math.floor((right.w - pad * 2 - 20) / 5.7));
    const words = meta.summaryPreview.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > maxChars) {
        lines.push(cur.trim());
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((ln, idx) => {
      g.text(ln, right.x + pad + 10, boxY + 32 + idx * 14, { size: 9.8, color: C.ink });
    });
  },
  metrics: () => {
    const meta = LEIDEN_LEVELS[state.leidenLevel]!;
    return [
      { label: 'Tầng Leiden', value: `${meta.code} (${meta.clusters} cụm)`, tone: 'cyan' },
      { label: 'Modularity Q', value: vn(meta.modularityQ, 2), tone: 'amber' },
      { label: 'Tóm tắt TB', value: `${meta.avgSummaryTokens} tok`, tone: 'lime' },
    ];
  },
  table: () => ({
    caption: 'So sánh 3 tầng phân cấp Leiden trên cùng đồ thị chuỗi cung ứng',
    headers: ['Tầng', 'Số cộng đồng', 'Modularity Q', 'Token/báo cáo', 'Vai trò truy vấn'],
    rows: LEIDEN_LEVELS.map(l => [
      l.code,
      l.clusters,
      vn(l.modularityQ, 2),
      l.avgSummaryTokens,
      l.level === 0 ? 'Tổng quan nhanh, ít lệnh Map' : l.level === 1 ? 'Cân bằng độ bao phủ & chi tiết' : 'Chi tiết hẹp, chi phí Map cao hơn',
    ]),
  }),
};

const chapter2: Scene = {
  title: 'Vector RAG vs GraphRAG Global Map-Reduce trên câu hỏi toàn cục',
  duration: 11,
  idle: true,
  beats: () => {
    const isGlobal = state.queryMode === 'global';
    return isGlobal
      ? [
          { at: 0, text: 'Câu hỏi toàn cục: "Những rủi ro chuỗi cung ứng mang tính hệ thống nào lặp lại qua 5.000 báo cáo?" — không một đoạn văn đơn lẻ nào chứa đủ bức tranh.' },
          { at: 3.8, text: 'Vector RAG chỉ lấy top-k đoạn gần vector truy vấn nhất nên mắc kẹt vào 1 cụm tài liệu hẹp (bao phủ ~24% chủ đề, bỏ sót rủi ro hàng hải và kiểm soát xuất khẩu).' },
          { at: 7.4, text: 'GraphRAG chạy Map song song trên toàn bộ báo cáo cộng đồng C1, chấm điểm hữu ích 0..100 rồi gộp ở bước Reduce — nâng độ bao phủ chủ đề lên 91%.' },
        ]
      : [
          { at: 0, text: 'Đổi sang câu hỏi tra cứu định danh: "Lead-time hiện tại của dây chuyền đóng gói CoWoS-L là bao nhiêu tuần?"' },
          { at: 3.8, text: 'Với truy vấn cụ thể thế này, Vector RAG định vị trúng cụm chứa đoạn tài liệu gốc chỉ trong 1 bước tìm kiếm gần kề (độ trễ <1 giây, chi phí tối thiểu).' },
          { at: 7.4, text: 'Ngược lại, chạy Global Map-Reduce phải quét cả 4 cụm dù 3 cụm cho điểm thấp — minh họa rõ nguyên tắc: chỉ dùng Global Search cho câu hỏi tổng hợp toàn kho.' },
        ];
  },
  formula: () =>
    state.queryMode === 'global'
      ? 'Global QFS:  Vector Top-k bao phủ 24% (1/4 cụm)  vs  GraphRAG Map-Reduce bao phủ 91% (4/4 cụm C1)'
      : 'Local Lookup: Vector Top-k đạt 92% trong 1 bước (~0,8s)  vs  Global Map-Reduce lãng phí 3/4 nhánh Map (~6,5s)',
  render(f) {
    const { g, t, time, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1.2], narrow);
    const isGlobal = state.queryMode === 'global';
    const rev = fast(t, 0.9);

    // Left: Flat Vector RAG embedding cluster view
    g.panel(left.x, left.y, left.w, left.h, 'Flat Vector RAG · Top-k lân cận trong không gian Embedding', isGlobal ? C.red : C.lime);
    const bx = left.x + 18;
    const by = left.y + 44;
    const bw = left.w - 36;
    const bh = Math.max(110, left.h - 104);

    // 4 semantic cluster centers of chunks
    const centers = [
      { x: bx + bw * 0.28, y: by + bh * 0.30, col: C.cyan, label: 'Đóng gói CoWoS' },
      { x: bx + bw * 0.74, y: by + bh * 0.26, col: C.amber, label: 'Quang khắc EUV' },
      { x: bx + bw * 0.28, y: by + bh * 0.74, col: C.lime, label: 'Hàng hải Biển Đỏ' },
      { x: bx + bw * 0.74, y: by + bh * 0.74, col: C.violet, label: 'Pháp lý & CapEx' },
    ];

    // Draw deterministic chunk dots
    centers.forEach((c, ci) => {
      for (let i = 0; i < 14; i++) {
        const ang = (i * 2.39996) + ci;
        const rad = 8 + (i % 5) * 7.5;
        const px = c.x + Math.cos(ang) * rad;
        const py = c.y + Math.sin(ang) * rad * 0.78;
        const caught = ci === 0;
        g.circle(px, py, caught ? 3.4 : 2.5, c.col, { alpha: (caught ? 0.92 : 0.35) * rev, glow: caught ? 6 : 0 });
      }
      g.text(c.label, c.x, c.y + 38, { size: 9.5, color: ci === 0 ? c.col : C.muted, align: 'center', weight: ci === 0 ? 700 : 500 });
    });

    // Query vector & Top-k capture radius
    const qx = isGlobal ? bx + bw * 0.37 : bx + bw * 0.28;
    const qy = isGlobal ? by + bh * 0.38 : by + bh * 0.30;
    const rad = Math.min(bw, bh) * 0.23;
    g.ctx.save();
    g.ctx.beginPath();
    g.ctx.arc(qx, qy, rad, 0, Math.PI * 2);
    g.ctx.fillStyle = alpha(isGlobal ? C.red : C.lime, 0.12);
    g.ctx.strokeStyle = alpha(isGlobal ? C.red : C.lime, 0.82);
    g.ctx.lineWidth = 1.6;
    g.ctx.setLineDash([4, 3]);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();
    g.circle(qx, qy, 6, C.white, { glow: 12, stroke: isGlobal ? C.red : C.lime, width: 2 });
    g.text('Query Vector (top-k)', qx, qy - rad - 8, { size: 9.8, color: isGlobal ? C.red : C.lime, align: 'center', weight: 700 });

    // Bottom status summary on left
    const footY = left.y + left.h - 26;
    g.text(
      isGlobal
        ? 'Bỏ sót 3/4 nhóm rủi ro vì từ khóa trừu tượng không trùng chunk cục bộ'
        : 'Bắt trúng đoạn CoWoS-L trực tiếp trong 1 truy vấn HNSW (~0,8s)',
      left.x + left.w / 2,
      footY,
      { size: 10.2, color: isGlobal ? C.red : C.lime, align: 'center', weight: 650 },
    );

    // Right: GraphRAG Global Map-Reduce Trace
    g.panel(right.x, right.y, right.w, right.h, 'GraphRAG Global Search · Map song song → Chấm điểm → Reduce', isGlobal ? C.lime : C.amber);
    const pad = 14;
    const mapW = (right.w - pad * 2) * 0.56;
    const reduceX = right.x + pad + mapW + (right.w - pad * 2) * 0.12;
    const reduceW = right.x + right.w - pad - reduceX;
    const rowH = Math.max(38, (right.h - 94) / 4);
    const reduceMidY = right.y + 44 + 2 * (rowH + 6) - 6;

    const pulsePos = (time * 0.65) % 1;

    MAP_REPORTS.forEach((rep, i) => {
      const y = right.y + 42 + i * (rowH + 6);
      const score = isGlobal ? rep.globalScore : rep.localScore;
      const kept = score >= 40;
      const col = kept ? CLUSTER_COLORS[i]! : C.muted;
      const a = vis(t, 0.8 + i * 0.5, 2.2 + i * 0.5);

      g.ctx.save();
      g.ctx.fillStyle = alpha(col, (kept ? 0.15 : 0.05) * a);
      g.ctx.strokeStyle = alpha(col, (kept ? 0.78 : 0.28) * a);
      g.ctx.lineWidth = kept ? 1.4 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, y, mapW, rowH, 8);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();

      g.text(rep.label, right.x + pad + 9, y + rowH * 0.34, { size: 10.2, color: kept ? col : C.muted, weight: 700, alpha: a });
      g.text(`score ${score}/100`, right.x + pad + mapW - 8, y + rowH * 0.34, { size: 9.8, color: kept ? C.ink : C.red, align: 'right', mono: true, weight: 700, alpha: a });
      g.text(
        kept ? rep.theme.slice(0, narrow ? 30 : 38) + (rep.theme.length > (narrow ? 30 : 38) ? '…' : '') : 'Bị lọc (score < ngưỡng hữu ích)',
        right.x + pad + 9,
        y + rowH * 0.72,
        { size: 9.2, color: kept ? C.ink : C.muted, alpha: a },
      );

      // Curved flow line from Map worker to Reduce box
      const sx = right.x + pad + mapW;
      const sy = y + rowH / 2;
      const ex = reduceX;
      const ey = reduceMidY;
      g.ctx.save();
      g.ctx.beginPath();
      g.ctx.moveTo(sx, sy);
      g.ctx.bezierCurveTo(lerp(sx, ex, 0.55), sy, lerp(sx, ex, 0.45), ey, ex, ey);
      g.ctx.strokeStyle = alpha(col, (kept ? 0.65 : 0.18) * a);
      g.ctx.lineWidth = kept ? 1.8 : 1;
      if (!kept) g.ctx.setLineDash([3, 3]);
      g.ctx.stroke();
      g.ctx.restore();

      if (kept) {
        const u = (pulsePos + i * 0.17) % 1;
        const bxP = (1 - u) ** 3 * sx + 3 * (1 - u) ** 2 * u * lerp(sx, ex, 0.55) + 3 * (1 - u) * u ** 2 * lerp(sx, ex, 0.45) + u ** 3 * ex;
        const byP = (1 - u) ** 3 * sy + 3 * (1 - u) ** 2 * u * sy + 3 * (1 - u) * u ** 2 * ey + u ** 3 * ey;
        g.circle(bxP, byP, 3.6, col, { glow: 10 });
      }
    });

    // Reduce Synthesizer box
    const redH = Math.max(96, rowH * 2.2);
    const redY = reduceMidY - redH / 2;
    const redCol = isGlobal ? C.lime : C.amber;
    g.ctx.save();
    g.ctx.fillStyle = alpha(redCol, 0.16);
    g.ctx.strokeStyle = alpha(redCol, 0.88);
    g.ctx.lineWidth = 1.6;
    g.ctx.beginPath();
    g.ctx.roundRect(reduceX, redY, reduceW, redH, 10);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();

    g.text('REDUCE', reduceX + reduceW / 2, redY + 24, { size: 12, color: redCol, align: 'center', weight: 750, mono: true });
    g.text('Tổng hợp cuối', reduceX + reduceW / 2, redY + 42, { size: 10, color: C.ink, align: 'center' });
    g.text(isGlobal ? '4/4 cụm giữ' : '1/4 cụm giữ', reduceX + reduceW / 2, redY + 66, { size: 10.5, color: redCol, align: 'center', weight: 700, mono: true });
    g.text(isGlobal ? 'Độ phủ: 91%' : 'Lãng phí 3 Map', reduceX + reduceW / 2, redY + 84, { size: 9.8, color: C.muted, align: 'center' });
  },
  metrics: () => {
    const isGlobal = state.queryMode === 'global';
    return [
      { label: 'Vector RAG', value: isGlobal ? '24% bao phủ' : '92% · 0,8s', tone: isGlobal ? 'red' : 'lime' },
      { label: 'GraphRAG Global', value: isGlobal ? '91% bao phủ' : 'Dư thừa 3 Map', tone: isGlobal ? 'lime' : 'amber' },
      { label: 'Số lệnh LLM', value: isGlobal ? '4 Map + 1 Reduce' : '1 vs 5 calls', tone: 'cyan' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Truy xuất cục bộ đa bước (Local Multi-Hop) & Ngân sách Ngữ cảnh',
  duration: 10,
  idle: true,
  beats: () => {
    const m = evaluateLocalTraversal(state.hops, state.budgetK);
    return [
      { at: 0, text: 'Local Search khởi phát từ thực thể hạt giống (HBM3E Stack), bung rộng theo cạnh liên kết để gom thực thể lân cận, báo cáo cộng đồng và nguồn trích dẫn gốc.' },
      { at: 3.4, text: `Với ${m.hops} bước nhảy (hops) và ngân sách ${m.budgetK}k tokens, hệ thống tiếp cận ${m.reachableNodes} thực thể (cần ${vn(m.requiredTokens / 1000, 1)}k tok), nạp được ${m.fittedNodes} nút và cắt bỏ ${m.truncatedCount} nút vượt trần.` },
      { at: 6.8, text: 'Điểm ngọt thực tế thường nằm ở 2 hops: đủ nối nhân quả xuyên tài liệu (91–100% bằng chứng) trước khi hiện tượng bùng nổ bậc nút (hub fan-out) ở hop 3 nhồi đầy nhiễu vào context.' },
    ];
  },
  formula: () => {
    const m = evaluateLocalTraversal(state.hops, state.budgetK);
    return `Hops = ${m.hops} · Budget = ${m.budgetK}k tok  |  Cần ${vn(m.requiredTokens / 1000, 1)}k tok · Bao phủ bằng chứng: ${vn(m.coveragePct, 1)}% · Nhiễu: ${vn(m.noiseRatioPct, 1)}%`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1.15, 1] : [1.2, 1], narrow);
    const m = evaluateLocalTraversal(state.hops, state.budgetK);
    const rev = fast(t, 0.9);

    // Left: Concentric Multi-Hop Radial Graph from seed HBM3E
    g.panel(left.x, left.y, left.w, left.h, `Duyệt Local Multi-Hop từ hạt giống "HBM3E Stack" (${state.hops} hop)`, C.violet);
    const cx = left.x + left.w * 0.5;
    const cy = left.y + 44 + (left.h - 62) * 0.5;
    const maxR = Math.min(left.w * 0.41, (left.h - 82) * 0.46);

    // Draw concentric hop rings 1, 2, 3
    for (let h = 1; h <= 3; h++) {
      const r = (h / 3) * maxR;
      const active = h <= state.hops;
      g.ctx.save();
      g.ctx.beginPath();
      g.ctx.arc(cx, cy, r, 0, Math.PI * 2);
      g.ctx.strokeStyle = alpha(active ? C.cyan : C.muted, active ? 0.42 : 0.16);
      g.ctx.lineWidth = active ? 1.4 : 1;
      g.ctx.setLineDash([4, 4]);
      g.ctx.stroke();
      g.ctx.restore();
      g.text(`Hop ${h}`, cx + r - 18, cy - 8, { size: 9, color: active ? C.cyan : C.muted, mono: true });
    }

    // Place nodes radially by hop ring
    const byHop: (typeof GRAPH_NODES)[number][][] = [[], [], [], []];
    GRAPH_NODES.forEach(n => byHop[n.hop]!.push(n));
    const pos = new Map<string, [number, number]>();
    pos.set('hbm', [cx, cy]);
    for (let h = 1; h <= 3; h++) {
      const ring = byHop[h]!;
      const r = (h / 3) * maxR;
      ring.forEach((n, i) => {
        const ang = -Math.PI * 0.65 + (i / ring.length) * Math.PI * 2;
        pos.set(n.id, [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
      });
    }

    // Determine fitted vs truncated node sets
    const reachableSorted = GRAPH_NODES.filter(n => n.hop <= state.hops).sort((a, b) => a.hop - b.hop || b.degree - a.degree);
    const fittedIds = new Set(reachableSorted.slice(0, m.fittedNodes).map(n => n.id));
    const truncatedIds = new Set(reachableSorted.slice(m.fittedNodes).map(n => n.id));

    // Draw edges
    GRAPH_EDGES.forEach(e => {
      const p1 = pos.get(e.from);
      const p2 = pos.get(e.to);
      if (!p1 || !p2) return;
      const inFit = fittedIds.has(e.from) && fittedIds.has(e.to);
      const inReach = (fittedIds.has(e.from) || truncatedIds.has(e.from)) && (fittedIds.has(e.to) || truncatedIds.has(e.to));
      g.line([p1, p2], inFit ? alpha(C.lime, 0.65 * rev) : inReach ? alpha(C.red, 0.35 * rev) : alpha(C.muted, 0.14), {
        width: inFit ? 1.7 : 1,
        dash: inFit ? [] : [3, 3],
      });
    });

    // Draw nodes
    GRAPH_NODES.forEach(n => {
      const [px, py] = pos.get(n.id)!;
      const isSeed = n.hop === 0;
      const isFit = fittedIds.has(n.id);
      const isTrunc = truncatedIds.has(n.id);
      const col = isSeed ? C.amber : isFit ? (n.hop <= 2 ? C.lime : C.cyan) : isTrunc ? C.red : C.muted;
      const a = isSeed || isFit ? 1 : isTrunc ? 0.78 : 0.25;
      g.circle(px, py, isSeed ? 8.5 : 5.5, col, { glow: isSeed || isFit ? 11 : 0, stroke: C.bg0, width: 1.4, alpha: a });
      if (isSeed || isFit || isTrunc) {
        g.text(n.label, px, py + (isSeed ? 15 : 12), { size: 8.8, color: isTrunc ? C.red : C.ink, align: 'center', weight: isSeed ? 700 : 500, alpha: a });
      }
    });

    g.text('● Nạp đủ budget   ● Bị cắt (vượt trần token)   ● Ngoài tầm hop', left.x + left.w / 2, left.y + left.h - 14, { size: 9.5, color: C.muted, align: 'center' });

    // Right: Coverage vs Token Demand & Noise across Hops 1..3
    g.panel(right.x, right.y, right.w, right.h, `Bao phủ bằng chứng vs Nhiễu (Ngân sách ${state.budgetK}k tok)`, C.lime);
    const plot = new Plot(g, right, [0.8, 3.2], [0, 105], { l: 42, r: 16, t: 44, b: 38 });
    plot.axes({
      xTicks: [1, 2, 3],
      yTicks: [0, 25, 50, 75, 100],
      fx: v => `${v} hop`,
      fy: v => `${v}%`,
      xLabel: 'Độ sâu duyệt đồ thị',
    });

    const evals = [1, 2, 3].map(h => evaluateLocalTraversal(h, state.budgetK));
    const covPts = evals.map(e => [e.hops, e.coveragePct] as const);
    const noisePts = evals.map(e => [e.hops, e.noiseRatioPct] as const);
    const budgetFillPts = evals.map(e => [e.hops, clamp((e.requiredTokens / (state.budgetK * 1000)) * 50, 0, 100)] as const);

    plot.line(covPts, C.lime, { width: 2.8, glow: 8, alpha: rev });
    plot.line(noisePts, C.magenta, { width: 2.2, dash: [5, 4], alpha: rev });
    plot.line(budgetFillPts, C.amber, { width: 1.8, dash: [2, 3], alpha: 0.8 * rev });

    // Highlight current hop vertical guide
    const hx = plot.px(state.hops);
    g.line([[hx, plot.box.y], [hx, plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    evals.forEach(e => {
      const hi = e.hops === state.hops;
      g.circle(plot.px(e.hops), plot.py(e.coveragePct), hi ? 6 : 3.5, C.lime, { glow: hi ? 14 : 0 });
      g.circle(plot.px(e.hops), plot.py(e.noiseRatioPct), hi ? 5.5 : 3, C.magenta, { glow: hi ? 12 : 0 });
    });

    g.text('── Bao phủ bằng chứng (%)', plot.box.x + 8, plot.box.y + 12, { size: 10, color: C.lime, weight: 650 });
    g.text('- - Tỷ lệ nhiễu ngữ cảnh (%)', plot.box.x + 8, plot.box.y + 27, { size: 10, color: C.magenta, weight: 650 });
    g.text('··· Áp lực ngân sách token', plot.box.x + 8, plot.box.y + 42, { size: 10, color: C.amber });
  },
  metrics: () => {
    const m = evaluateLocalTraversal(state.hops, state.budgetK);
    return [
      { label: 'Bao phủ bằng chứng', value: `${vn(m.coveragePct, 1)}%`, tone: m.coveragePct >= 80 ? 'lime' : 'amber' },
      { label: 'Nút nạp / bị cắt', value: `${m.fittedNodes} / ${m.truncatedCount} cắt`, tone: m.truncatedCount > 0 ? 'red' : 'cyan' },
      { label: 'Tỷ lệ nhiễu', value: `${vn(m.noiseRatioPct, 1)}%`, tone: m.noiseRatioPct > 25 ? 'magenta' : 'lime' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Biên giới Chi phí Indexing vs Chất lượng: Vector RAG, LazyGraphRAG & Full GraphRAG',
  duration: 11,
  idle: false,
  beats: () => {
    const pts = costFrontier(state.corpusM);
    const lazy = pts[2]!;
    const full = pts[3]!;
    return [
      { at: 0, text: `Xét kho tài liệu ${state.corpusM} triệu tokens: Full GraphRAG tốn khoảng $${vn(full.indexUsd, 0)} ngay trước câu hỏi đầu tiên do phải gọi LLM trích xuất + gleaning + tóm tắt mọi cộng đồng.` },
      { at: 3.8, text: `LazyGraphRAG bỏ hoàn toàn bước LLM tóm tắt lúc index, dùng đồ thị đồng xuất hiện cụm danh từ nhẹ (chỉ ~$${vn(lazy.indexUsd, 2)}, tức ~0,1%–0,4% so với Full GraphRAG) và trì hoãn suy luận sang lúc truy vấn.` },
      { at: 7.4, text: 'Trên đường biên Pareto, LazyGraphRAG tiệm cận chất lượng tổng hợp toàn cục của Full GraphRAG trong khi giữ chi phí dựng chỉ mục ngang hàng Vector RAG và Hybrid BM25+Dense.' },
    ];
  },
  formula: () => {
    const pts = costFrontier(state.corpusM);
    return `Corpus ${state.corpusM}M tok  |  Index USD: Vector $${vn(pts[0]!.indexUsd, 1)} · LazyGraphRAG $${vn(pts[2]!.indexUsd, 1)} · Full GraphRAG $${vn(pts[3]!.indexUsd, 0)}`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.22, 1], narrow);
    const pts = costFrontier(state.corpusM);
    const rev = fast(t, 0.9);

    // Left: Log-scale Cost vs Global Quality Frontier Plot
    g.panel(left.x, left.y, left.w, left.h, `Biên giới Pareto (${state.corpusM}M tokens): Chi phí Index (log USD) vs Chất lượng`, C.amber);
    const plot = new Plot(g, left, [-1.0, 3.6], [25, 100], { l: 44, r: 20, t: 44, b: 38 });
    plot.axes({
      xTicks: [-1, 0, 1, 2, 3],
      yTicks: [30, 50, 70, 90],
      fx: v => (v < 0 ? '$0,1' : `$${10 ** v}`),
      fy: v => `${v}%`,
      xLabel: 'Chi phí Indexing ban đầu (thang log USD)',
    });

    // Draw Pareto frontier dashed curve linking Vector -> Hybrid -> Lazy -> Full
    const curvePts = pts.map(p => [Math.log10(Math.max(0.1, p.indexUsd)), p.globalQualityPct] as const);
    plot.line(curvePts, alpha(C.white, 0.25 * rev), { width: 1.5, dash: [4, 4] });

    const colors = [C.cyan, C.violet, C.lime, C.amber];
    pts.forEach((p, i) => {
      const lx = Math.log10(Math.max(0.1, p.indexUsd));
      const [px, py] = plot.p([lx, p.globalQualityPct]);
      const col = colors[i]!;
      const a = vis(t, 0.6 + i * 0.5, 1.8 + i * 0.5);
      g.circle(px, py, i === 2 ? 9.5 : 7, col, { glow: i === 2 ? 18 : 10, stroke: C.white, width: i === 2 ? 2 : 1, alpha: a });
      const labelAlign = lx > 2.2 ? 'right' : 'left';
      const dx = labelAlign === 'right' ? -12 : 12;
      const dy = i === 1 ? 14 : i === 2 ? -10 : -4;
      g.text(p.shortName, px + dx, py + dy, { size: 10.5, color: col, weight: 700, align: labelAlign, alpha: a });
      g.text(`$${vn(p.indexUsd, p.indexUsd >= 10 ? 0 : 1)} · ${vn(p.globalQualityPct, 0)}%`, px + dx, py + dy + 13, {
        size: 9.2,
        color: C.muted,
        mono: true,
        align: labelAlign,
        alpha: a,
      });
    });

    // Right: Engineering Trade-off Breakdown Cards
    g.panel(right.x, right.y, right.w, right.h, `Bảng chi phí & vận hành tại ${state.corpusM}M tokens`, C.cyan);
    const pad = 12;
    const ch = Math.max(46, (right.h - 66) / 4);
    pts.forEach((p, i) => {
      const y = right.y + 40 + i * (ch + 6);
      const col = colors[i]!;
      const a = vis(t, 0.8 + i * 0.45, 2.0 + i * 0.45);
      g.ctx.save();
      g.ctx.fillStyle = alpha(col, (i === 2 ? 0.17 : 0.08) * a);
      g.ctx.strokeStyle = alpha(col, (i === 2 ? 0.88 : 0.42) * a);
      g.ctx.lineWidth = i === 2 ? 1.6 : 1;
      g.ctx.beginPath();
      g.ctx.roundRect(right.x + pad, y, right.w - pad * 2, ch, 8);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();

      g.text(p.name, right.x + pad + 10, y + ch * 0.32, { size: 10.5, color: col, weight: 700, alpha: a });
      g.text(`Index: $${vn(p.indexUsd, p.indexUsd >= 10 ? 0 : 2)} · 1k query: $${vn(p.queryPer1kUsd, 1)}`, right.x + pad + 10, y + ch * 0.68, {
        size: 9.5,
        color: C.ink,
        mono: true,
        alpha: a,
      });
    });
  },
  metrics: () => {
    const pts = costFrontier(state.corpusM);
    const ratio = pts[3]!.indexUsd / Math.max(0.01, pts[2]!.indexUsd);
    return [
      { label: 'Full GraphRAG Index', value: `$${vn(pts[3]!.indexUsd, 0)}`, tone: 'amber' },
      { label: 'LazyGraphRAG Index', value: `$${vn(pts[2]!.indexUsd, 1)}`, tone: 'lime' },
      { label: 'Tỷ lệ tiết kiệm Index', value: `~${vn(ratio, 0)}×`, tone: 'cyan' },
    ];
  },
  table: () => {
    const pts = costFrontier(state.corpusM);
    return {
      caption: `Ước tính chi phí & chất lượng tổng hợp toàn cục cho kho ${state.corpusM}M tokens`,
      headers: ['Kiến trúc', 'Chi phí Index (USD)', 'Chi phí / 1k truy vấn', 'Chất lượng QFS (%)', 'Cập nhật dữ liệu'],
      rows: pts.map(p => [p.name, `$${vn(p.indexUsd, p.indexUsd >= 10 ? 0 : 2)}`, `$${vn(p.queryPer1kUsd, 1)}`, `${vn(p.globalQualityPct, 1)}%`, p.updateFriction]),
    };
  },
};

export const initGraphRagLab = () =>
  glassLab('graphrag', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.on('[data-leiden]', 'click', el => {
      state.leidenLevel = Number(el.dataset.leiden) as LeidenLevel;
      lab.root.querySelectorAll<HTMLElement>('[data-leiden]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-qmode]', 'click', el => {
      state.queryMode = el.dataset.qmode as QueryMode;
      lab.root.querySelectorAll<HTMLElement>('[data-qmode]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.range('hops', v => `${v} hop`, v => {
      state.hops = v;
    });
    lab.range('budget', v => `${v}k tok`, v => {
      state.budgetK = v;
    });
    lab.range('corpus', v => `${v}M tok`, v => {
      state.corpusM = v;
    });
  });
