import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, Plot, alpha, lerp, seg, split, vn } from '../../_shared/glass-lab/gfx';
import {
  AGENT_TOPOLOGIES,
  HOST_LABELS,
  MCP_PRIMITIVES,
  SERVER_LABELS,
  computeIntegrationMath,
  evaluateToolContextBudget,
  type AgentTopologyId,
  type DiscoveryMode,
  type McpPrimitiveId,
} from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.68 + 0.32 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.85 + 0.15 * seg(t, 0, d);

const state = {
  hosts: 5,
  servers: 8,
  primitive: 'tools' as McpPrimitiveId,
  toolCount: 64,
  discovery: 'eager' as DiscoveryMode,
  topology: 'isolated' as AgentTopologyId,
};

const chapter1: Scene = {
  title: 'Chuẩn hóa tích hợp: Lưới N×M Custom Glue sụp gọn thành N+M qua MCP',
  duration: 11,
  idle: true,
  beats: () => {
    const m = computeIntegrationMath(state.hosts, state.servers);
    return [
      { at: 0, text: `Với ${m.hosts} ứng dụng AI Host và ${m.servers} nguồn dữ liệu/công cụ, cách tích hợp thủ công đòi hỏi viết và bảo trì ${m.legacyEdges} bộ kết nối (N × M) khác nhau về xác thực, retry và schema.` },
      { at: 3.8, text: `Model Context Protocol (MCP) đặt một ranh giới JSON-RPC 2.0 thống nhất ở giữa: mỗi Host chỉ cài 1 MCP Client và mỗi dịch vụ chỉ viết 1 MCP Server — tổng số kết nối giảm còn ${m.mcpEdges} (N + M).` },
      { at: 7.4, text: `Thử kéo thanh N và M: khi hệ sinh thái mở rộng, lợi thế cấu trúc bùng nổ theo hàm nhân — hiện tại đã loại bỏ ${m.savedEdges} bộ kết nối trùng lặp (giảm ${vn(m.reductionPct, 1)}%).` },
    ];
  },
  formula: () => {
    const m = computeIntegrationMath(state.hosts, state.servers);
    return `Custom Glue = ${m.hosts} × ${m.servers} = ${m.legacyEdges} kết nối  →  MCP = ${m.hosts} + ${m.servers} = ${m.mcpEdges} kết nối  (Tiết kiệm ${m.savedEdges} kết nối · −${vn(m.reductionPct, 1)}%)`;
  },
  render(f) {
    const { g, t, time, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1.08], narrow);
    const m = computeIntegrationMath(state.hosts, state.servers);
    const rev = fast(t, 0.9);

    // Left: Tangled N x M mesh
    g.panel(left.x, left.y, left.w, left.h, `Tích hợp thủ công N × M = ${m.legacyEdges} bộ kết nối rối`, C.red);
    const lLeftX = left.x + 62;
    const lRightX = left.x + left.w - 64;
    const lTop = left.y + 46;
    const lSpan = Math.max(100, left.h - 76);

    const hYs = Array.from({ length: m.hosts }, (_, i) => lTop + ((i + 0.5) / m.hosts) * lSpan);
    const sYs = Array.from({ length: m.servers }, (_, j) => lTop + ((j + 0.5) / m.servers) * lSpan);

    // Draw all N * M crossing lines
    hYs.forEach(hy => {
      sYs.forEach(sy => {
        g.line([[lLeftX + 10, hy], [lRightX - 10, sy]], alpha(C.red, Math.min(0.45, 0.16 + 2.2 / m.legacyEdges) * rev), { width: 1.05 });
      });
    });

    hYs.forEach((hy, i) => {
      g.circle(lLeftX, hy, 6.5, C.amber, { glow: 8, stroke: C.bg0, width: 1.2 });
      g.text(HOST_LABELS[i]!, lLeftX - 10, hy, { size: 8.8, color: C.ink, align: 'right', weight: 600 });
    });
    sYs.forEach((sy, j) => {
      g.square(lRightX, sy, 5, C.magenta, { glow: 6, stroke: C.bg0 });
      g.text(SERVER_LABELS[j]!, lRightX + 10, sy, { size: 8.8, color: C.muted, align: 'left' });
    });
    g.text(`Mỗi khi thêm 1 Host mới → phải viết lại ${m.servers} adapter`, left.x + left.w / 2, left.y + left.h - 15, { size: 9.8, color: C.red, align: 'center', weight: 650 });

    // Right: Clean N + M Hub-and-Spoke MCP Protocol Bus
    g.panel(right.x, right.y, right.w, right.h, `Chuẩn hóa MCP: N + M = ${m.mcpEdges} kết nối (JSON-RPC 2.0)`, C.lime);
    const rLeftX = right.x + 62;
    const rRightX = right.x + right.w - 64;
    const busW = Math.min(78, right.w * 0.22);
    const busX = right.x + (right.w - busW) / 2;
    const busY = right.y + 48;
    const busH = Math.max(100, right.h - 82);
    const pulse = (time * 0.7) % 1;

    // Host -> MCP Bus clean connectors
    hYs.forEach((hy, i) => {
      const targetY = busY + ((i + 0.5) / m.hosts) * busH;
      g.line([[rLeftX + 10, hy], [busX, targetY]], alpha(C.cyan, 0.8 * rev), { width: 1.7 });
      const u = (pulse + i * 0.14) % 1;
      g.circle(lerp(rLeftX + 10, busX, u), lerp(hy, targetY, u), 2.8, C.cyan, { glow: 8 });
      g.circle(rLeftX, hy, 6.5, C.cyan, { glow: 9, stroke: C.bg0, width: 1.2 });
      g.text(HOST_LABELS[i]!, rLeftX - 10, hy, { size: 8.8, color: C.ink, align: 'right', weight: 600 });
    });

    // MCP Bus -> Servers clean connectors
    sYs.forEach((sy, j) => {
      const srcY = busY + ((j + 0.5) / m.servers) * busH;
      g.line([[busX + busW, srcY], [rRightX - 10, sy]], alpha(C.lime, 0.75 * rev), { width: 1.5 });
      const u = (pulse + j * 0.09) % 1;
      g.circle(lerp(busX + busW, rRightX - 10, u), lerp(srcY, sy, u), 2.5, C.lime, { glow: 7 });
      g.square(rRightX, sy, 5, C.lime, { glow: 7, stroke: C.bg0 });
      g.text(SERVER_LABELS[j]!, rRightX + 10, sy, { size: 8.8, color: C.ink, align: 'left' });
    });

    // Central MCP Bus Pillar
    g.ctx.save();
    g.ctx.fillStyle = alpha(C.cyan, 0.16);
    g.ctx.strokeStyle = alpha(C.cyan, 0.92);
    g.ctx.lineWidth = 1.8;
    g.ctx.beginPath();
    g.ctx.roundRect(busX, busY, busW, busH, 10);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();

    const midBusX = busX + busW / 2;
    const midBusY = busY + busH / 2;
    g.text('MCP', midBusX, midBusY - 22, { size: 14, color: C.cyan, align: 'center', weight: 800, mono: true });
    g.text('JSON-RPC', midBusX, midBusY - 4, { size: 9.2, color: C.ink, align: 'center', mono: true });
    g.text('2.0', midBusX, midBusY + 10, { size: 9.2, color: C.lime, align: 'center', mono: true, weight: 700 });
    g.text('stdio / HTTP', midBusX, midBusY + 28, { size: 8.4, color: C.muted, align: 'center', mono: true });

    g.text(`Giảm từ ${m.legacyEdges} → ${m.mcpEdges} kết nối (tiết kiệm ${vn(m.reductionPct, 1)}%)`, right.x + right.w / 2, right.y + right.h - 15, {
      size: 9.8,
      color: C.lime,
      align: 'center',
      weight: 700,
    });
  },
  metrics: () => {
    const m = computeIntegrationMath(state.hosts, state.servers);
    return [
      { label: 'Custom Glue (N×M)', value: `${m.legacyEdges} kết nối`, tone: 'red' },
      { label: 'Chuẩn MCP (N+M)', value: `${m.mcpEdges} kết nối`, tone: 'lime' },
      { label: 'Giảm độ phức tạp', value: `−${vn(m.reductionPct, 1)}%`, tone: 'cyan' },
    ];
  },
};

const chapter2: Scene = {
  title: 'Vòng đời JSON-RPC 2.0 & 3 Primitive: Tools, Resources và Prompts',
  duration: 11,
  idle: true,
  beats: () => {
    const spec = MCP_PRIMITIVES[state.primitive];
    return [
      { at: 0, text: 'Mỗi phiên MCP bắt đầu bằng bắt tay capability: Host/Client gửi initialize (khai báo phiên bản & khả năng hỗ trợ), Server phản hồi năng lực rồi Client xác nhận notifications/initialized.' },
      { at: 3.8, text: `Đang theo dõi primitive ${spec.title} — Quyền kiểm soát: ${spec.controller}. Luồng JSON-RPC: ${spec.listMethod} → ${spec.execMethod}.` },
      { at: 7.4, text: spec.securityNote },
    ];
  },
  formula: () => {
    const spec = MCP_PRIMITIVES[state.primitive];
    return `initialize → initialized  |  ${spec.listMethod} → ${spec.execMethod}  |  Quyền điều khiển: ${spec.id === 'tools' ? 'Model' : spec.id === 'resources' ? 'Application' : 'User'}`;
  },
  render(f) {
    const { g, t, time, narrow } = f;
    const spec = MCP_PRIMITIVES[state.primitive];
    const [topPane, botPane] = split(f.safe, narrow ? [1.3, 0.85] : [1.45, 0.72], true, 12);
    const primCol = state.primitive === 'tools' ? C.amber : state.primitive === 'resources' ? C.cyan : C.violet;

    // Top Pane: 4-Swimlane Animated Sequence Diagram
    g.panel(topPane.x, topPane.y, topPane.w, topPane.h, `Chuỗi thông điệp JSON-RPC 2.0 · ${spec.title}`, primCol);
    const lanes = [
      { label: 'User / UI', col: C.violet },
      { label: 'Host + LLM', col: C.amber },
      { label: 'MCP Client (1:1)', col: C.cyan },
      { label: 'MCP Server', col: C.lime },
    ];
    const padX = 46;
    const laneXs = lanes.map((_, i) => topPane.x + padX + (i / (lanes.length - 1)) * (topPane.w - padX * 2));
    const headY = topPane.y + 46;
    const footY = topPane.y + topPane.h - 14;

    lanes.forEach((ln, i) => {
      const lx = laneXs[i]!;
      g.line([[lx, headY + 12], [lx, footY]], alpha(ln.col, 0.28), { width: 1.4, dash: [4, 4] });
      g.tag(ln.label, lx, headY, ln.col, 'center');
    });

    // Draw Trust Boundary vertical red line between Client (lane 2) and Server (lane 3)
    const trustX = (laneXs[2]! + laneXs[3]!) / 2;
    g.line([[trustX, headY + 14], [trustX, footY]], alpha(C.red, 0.55), { width: 1.4, dash: [3, 3] });
    g.text('Trust Boundary', trustX, footY - 8, { size: 8.6, color: C.red, align: 'center', mono: true, weight: 700 });

    const steps: { from: number; to: number; label: string; col: string }[] = [
      { from: 2, to: 3, label: '1. initialize (capabilities)', col: C.cyan },
      { from: 3, to: 2, label: '2. result + notifications/initialized', col: C.lime },
      {
        from: state.primitive === 'prompts' ? 0 : 1,
        to: 2,
        label: state.primitive === 'tools' ? '3. LLM chọn gọi tool' : state.primitive === 'resources' ? '3. Host gắn URI resource' : '3. User chọn /slash prompt',
        col: primCol,
      },
      { from: 2, to: 3, label: `4. ${spec.listMethod} → ${spec.execMethod}`, col: primCol },
      { from: 3, to: 1, label: '5. JSON-RPC result (untrusted payload → sanitize)', col: C.lime },
    ];

    const stepSpan = (footY - headY - 34) / steps.length;
    const activeIdx = Math.floor((time * 0.75) % steps.length);
    const stepFrac = (time * 0.75) % 1;

    steps.forEach((st, i) => {
      const y = headY + 26 + i * stepSpan;
      const x1 = laneXs[st.from]!;
      const x2 = laneXs[st.to]!;
      const isCur = i === activeIdx;
      const a = vis(t, 0.3 + i * 0.35, 1.4 + i * 0.35);
      g.arrow(x1, y, x2, y, alpha(st.col, (isCur ? 1 : 0.65) * a), { width: isCur ? 2.2 : 1.4, glow: isCur ? 10 : 0, head: 8 });
      g.text(st.label, (x1 + x2) / 2, y - 9, { size: 9.6, color: isCur ? st.col : C.ink, align: 'center', weight: isCur ? 700 : 500, mono: i === 0 || i === 1 || i === 3, alpha: a });
      if (isCur) {
        g.circle(lerp(x1, x2, stepFrac), y, 4.2, st.col, { glow: 12, stroke: C.white, width: 1.2 });
      }
    });

    // Bottom Pane: Wire JSON-RPC Inspector + Security Boundary Note
    g.panel(botPane.x, botPane.y, botPane.w, botPane.h, 'Gói tin JSON-RPC 2.0 thực tế & Ranh giới Prompt Injection', C.red);
    const bx = botPane.x + 14;
    const maxChars = Math.max(44, Math.floor((botPane.w - 28) / 6.0));
    const trunc = (s: string) => (s.length > maxChars ? s.slice(0, maxChars - 1) + '…' : s);
    g.text(`REQ → ${trunc(spec.sampleRequest)}`, bx, botPane.y + 44, { size: 9.6, color: C.cyan, mono: true });
    g.text(`RES ← ${trunc(spec.sampleResponse)}`, bx, botPane.y + 64, { size: 9.6, color: C.lime, mono: true });
    g.text(`Bảo mật: ${spec.securityNote}`, bx, botPane.y + Math.min(botPane.h - 14, 88), { size: 9.8, color: C.amber, weight: 600 });
  },
  metrics: () => {
    const spec = MCP_PRIMITIVES[state.primitive];
    return [
      { label: 'Primitive', value: spec.id.toUpperCase(), tone: spec.id === 'tools' ? 'amber' : spec.id === 'resources' ? 'cyan' : 'violet' },
      { label: 'Quyền kiểm soát', value: spec.id === 'tools' ? 'Model' : spec.id === 'resources' ? 'Application' : 'User', tone: 'lime' },
      { label: 'Transport chuẩn', value: 'stdio / Stream HTTP', tone: 'cyan' },
    ];
  },
};

const chapter3: Scene = {
  title: 'Ngân sách Ngữ cảnh Schema Công cụ: Nạp toàn bộ vs Khám phá lười (Tool Search)',
  duration: 11,
  idle: false,
  beats: () => {
    const ev = evaluateToolContextBudget(state.toolCount, state.discovery);
    return [
      { at: 0, text: `Mỗi định nghĩa công cụ MCP (JSON Schema + mô tả tham số) thường ngốn ~560 tokens. Kết nối ${ev.toolCount} công cụ theo kiểu nạp toàn bộ (Eager) chiếm thẳng ${vn(ev.schemaTokens / 1000, 1)}k tokens (${vn(ev.schemaSharePct, 1)}% cửa sổ 128k) trước cả câu hỏi đầu tiên!` },
      { at: 3.8, text: `Ở chế độ ${ev.mode === 'eager' ? 'Nạp toàn bộ (Eager)' : 'Khám phá lười (Tool Search / Deferred)'}: phần ngữ cảnh còn trống cho suy luận là ${vn(ev.freeTokens / 1000, 1)}k tokens, độ chính xác chọn đúng công cụ đạt ${vn(ev.selectionAccPct, 1)}%.` },
      { at: 7.4, text: 'Thử chuyển sang "Khám phá lười (Tool Search)": chỉ nạp 1 meta-tool tìm kiếm và kéo đúng ~5 schema cần dùng theo yêu cầu — cắt >85% phình ngữ cảnh và giữ độ chính xác chọn công cụ ổn định trên 85%.' },
    ];
  },
  formula: () => {
    const ev = evaluateToolContextBudget(state.toolCount, state.discovery);
    return `${ev.toolCount} MCP Tools (${ev.mode === 'eager' ? 'Eager' : 'Deferred'})  |  Schema: ${vn(ev.schemaTokens / 1000, 1)}k / 128k (${vn(ev.schemaSharePct, 1)}%)  |  Chọn đúng tool: ${vn(ev.selectionAccPct, 1)}%  |  TTFT +${ev.ttftOverheadMs} ms`;
  },
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.05, 1.15], narrow);
    const eagerRef = evaluateToolContextBudget(state.toolCount, 'eager');
    const defRef = evaluateToolContextBudget(state.toolCount, 'deferred');
    const rev = fast(t, 0.9);

    // Left: 128k Context Window Stacked Memory Map (Eager vs Deferred comparison bars)
    g.panel(left.x, left.y, left.w, left.h, `Bản đồ Cửa sổ Ngữ cảnh 128k tokens (${state.toolCount} MCP tools)`, state.discovery === 'eager' ? C.red : C.lime);
    const pad = 16;
    const barW = left.w - pad * 2;

    const drawMemoryBar = (title: string, data: ReturnType<typeof evaluateToolContextBudget>, y: number, active: boolean) => {
      g.text(title + (active ? '  ◀ ĐANG CHỌN' : ''), left.x + pad, y, { size: 10.5, color: active ? C.ink : C.muted, weight: active ? 700 : 500 });
      g.text(`Trống: ${vn(data.freeTokens / 1000, 1)}k / 128k`, left.x + left.w - pad, y, {
        size: 10,
        color: data.freeTokens < 45000 ? C.red : C.lime,
        align: 'right',
        mono: true,
        weight: 700,
      });

      const by = y + 12;
      const bh = 30;
      const segs = [
        { val: data.systemTokens, col: C.cyan, lbl: 'Sys' },
        { val: data.schemaTokens, col: data.mode === 'eager' && data.schemaTokens > 22000 ? C.red : C.amber, lbl: `Schema ${vn(data.schemaTokens / 1000, 1)}k` },
        { val: data.intermediateTokens, col: C.violet, lbl: 'Tool I/O' },
        { val: data.freeTokens, col: C.lime, lbl: 'Headroom' },
      ];
      let cx = left.x + pad;
      g.ctx.save();
      g.ctx.strokeStyle = active ? alpha(C.white, 0.45) : C.edge;
      g.ctx.lineWidth = active ? 1.5 : 1;
      segs.forEach((s, idx) => {
        const w = (s.val / data.windowTokens) * barW * (idx === 3 ? 1 : rev);
        g.ctx.fillStyle = alpha(s.col, idx === 3 ? 0.16 : active ? 0.85 : 0.48);
        g.ctx.fillRect(cx, by, Math.max(0, w), bh);
        if (w > 54) {
          g.text(s.lbl, cx + w / 2, by + bh / 2, { size: 9.2, color: idx === 3 ? C.lime : C.bg0, align: 'center', weight: 700, shadow: false });
        }
        cx += w;
      });
      g.ctx.strokeRect(left.x + pad, by, barW, bh);
      g.ctx.restore();
    };

    const y1 = left.y + 52;
    const y2 = left.y + 126;
    drawMemoryBar('1. Nạp toàn bộ Schema (Eager Injection)', eagerRef, y1, state.discovery === 'eager');
    drawMemoryBar('2. Khám phá lười (Tool Search / Code Exec)', defRef, y2, state.discovery === 'deferred');

    // Legend & Savings Summary Box
    const savedTok = Math.max(0, eagerRef.schemaTokens - defRef.schemaTokens);
    const boxY = Math.min(left.y + left.h - 74, y2 + 64);
    const boxH = Math.max(54, left.y + left.h - boxY - 14);
    g.ctx.save();
    g.ctx.fillStyle = 'rgba(255,255,255,0.04)';
    g.ctx.strokeStyle = alpha(C.cyan, 0.45);
    g.ctx.beginPath();
    g.ctx.roundRect(left.x + pad, boxY, barW, boxH, 9);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();

    g.text(`Tiết kiệm ngay khi chuyển sang Deferred: ${vn(savedTok / 1000, 1)}k tokens schema`, left.x + pad + 10, boxY + 19, { size: 10.4, color: C.lime, weight: 700 });
    g.text(
      `TTFT prefill overhead: Eager +${eagerRef.ttftOverheadMs} ms  vs  Deferred +${defRef.ttftOverheadMs} ms`,
      left.x + pad + 10,
      boxY + 40,
      { size: 9.6, color: C.cyan, mono: true },
    );

    // Right: Tool-Selection Accuracy Curve across 5..120 registered tools
    g.panel(right.x, right.y, right.w, right.h, 'Độ chính xác chọn đúng Tool (%) theo số công cụ đăng ký', C.amber);
    const plot = new Plot(g, right, [0, 125], [35, 100], { l: 42, r: 16, t: 44, b: 36 });
    plot.axes({
      xTicks: [10, 30, 60, 90, 120],
      yTicks: [40, 55, 70, 85, 100],
      fx: v => `${v}`,
      fy: v => `${v}%`,
      xLabel: 'Tổng số công cụ MCP đăng ký',
    });

    const ks = [5, 15, 25, 40, 60, 80, 100, 120];
    const eagerPts = ks.map(k => [k, evaluateToolContextBudget(k, 'eager').selectionAccPct] as const);
    const defPts = ks.map(k => [k, evaluateToolContextBudget(k, 'deferred').selectionAccPct] as const);
    plot.line(defPts, C.lime, { width: 2.8, glow: 8, alpha: rev });
    plot.line(eagerPts, C.red, { width: 2.4, dash: [5, 4], alpha: rev });

    // Current tool count marker
    const cxPlot = plot.px(state.toolCount);
    g.line([[cxPlot, plot.box.y], [cxPlot, plot.box.y + plot.box.h]], alpha(C.white, 0.35), { width: 1.2, dash: [3, 3] });
    g.circle(cxPlot, plot.py(defRef.selectionAccPct), state.discovery === 'deferred' ? 7 : 4.5, C.lime, { glow: state.discovery === 'deferred' ? 14 : 0 });
    g.circle(cxPlot, plot.py(eagerRef.selectionAccPct), state.discovery === 'eager' ? 7 : 4.5, C.red, { glow: state.discovery === 'eager' ? 14 : 0 });

    g.text(`── Tool Search / Deferred (${vn(defRef.selectionAccPct, 1)}%)`, plot.box.x + 8, plot.box.y + 12, { size: 10, color: C.lime, weight: 650 });
    g.text(`- - Eager Schema Injection (${vn(eagerRef.selectionAccPct, 1)}%)`, plot.box.x + 8, plot.box.y + 27, { size: 10, color: C.red, weight: 650 });
  },
  metrics: () => {
    const ev = evaluateToolContextBudget(state.toolCount, state.discovery);
    return [
      { label: 'Token Schema', value: `${vn(ev.schemaTokens / 1000, 1)}k (${vn(ev.schemaSharePct, 1)}%)`, tone: ev.schemaSharePct > 20 ? 'red' : 'lime' },
      { label: 'Chọn đúng Tool', value: `${vn(ev.selectionAccPct, 1)}%`, tone: ev.selectionAccPct >= 85 ? 'lime' : 'amber' },
      { label: 'Còn trống 128k', value: `${vn(ev.freeTokens / 1000, 1)}k tok`, tone: ev.freeTokens < 45000 ? 'red' : 'cyan' },
    ];
  },
};

const chapter4: Scene = {
  title: 'Kiến trúc Multi-Agent: Orchestrator–Worker vs Handoff Swarm vs Isolated Subagent',
  duration: 11,
  idle: true,
  beats: () => {
    const p = AGENT_TOPOLOGIES[state.topology];
    return [
      { at: 0, text: 'Không phải bài toán nào cũng cần nhiều agent: nguyên tắc vàng là bắt đầu từ 1 agent có công cụ gọn sạch, chỉ tách multi-agent khi cần song song hóa hoặc cách ly ngữ cảnh.' },
      { at: 3.6, text: `Đang xem ${p.name}: ${p.summary}` },
      { at: 7.4, text: `Phù hợp nhất: ${p.bestFor} Rủi ro cần canh chừng: ${p.failureMode}` },
    ];
  },
  formula: () => {
    const p = AGENT_TOPOLOGIES[state.topology];
    return `${p.shortName}  |  Cách ly ngữ cảnh: ${p.contextIsolation}/100 · Song song: ${p.parallelism}/100 · Dễ debug: ${p.debuggability}/100 · Nhân token: ${p.tokenAmplification}`;
  },
  render(f) {
    const { g, t, time, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1.15, 1] : [1.22, 1], narrow);
    const prof = AGENT_TOPOLOGIES[state.topology];
    const pulse = (time * 0.7) % 1;

    // Left: Bespoke Animated Multi-Agent Topology with Context-Window Fill Gauges
    const topCol = state.topology === 'orchestrator' ? C.cyan : state.topology === 'handoff' ? C.amber : C.lime;
    g.panel(left.x, left.y, left.w, left.h, `Sơ đồ luồng & Mức đầy Context Window · ${prof.shortName}`, topCol);
    const mx = left.x + 16;
    const my = left.y + 44;
    const mw = left.w - 32;
    const mh = Math.max(120, left.h - 62);

    const drawAgentBox = (x: number, y: number, w: number, h: number, label: string, fillPct: number, col: string) => {
      g.ctx.save();
      g.ctx.fillStyle = alpha(col, 0.14);
      g.ctx.strokeStyle = alpha(col, 0.88);
      g.ctx.lineWidth = 1.5;
      g.ctx.beginPath();
      g.ctx.roundRect(x - w / 2, y - h / 2, w, h, 9);
      g.ctx.fill();
      g.ctx.stroke();
      g.ctx.restore();
      g.text(label, x, y - 9, { size: 10.2, color: C.ink, align: 'center', weight: 700 });
      // Context window gauge inside node
      const gw = w - 18;
      const gx = x - gw / 2;
      const gy = y + 5;
      g.ctx.fillStyle = 'rgba(255,255,255,0.1)';
      g.ctx.fillRect(gx, gy, gw, 7);
      const gaugeCol = fillPct > 75 ? C.red : fillPct > 50 ? C.amber : C.lime;
      g.ctx.fillStyle = alpha(gaugeCol, 0.9);
      g.ctx.fillRect(gx, gy, gw * (fillPct / 100), 7);
      g.text(`ctx ${fillPct}%`, x, y + 20, { size: 8.6, color: gaugeCol, align: 'center', mono: true });
    };

    if (state.topology === 'orchestrator') {
      const orch = { x: mx + mw * 0.5, y: my + mh * 0.22 };
      const workers = [
        { x: mx + mw * 0.18, y: my + mh * 0.72, lbl: 'Worker A (SQL)', fill: 42 },
        { x: mx + mw * 0.50, y: my + mh * 0.72, lbl: 'Worker B (Docs)', fill: 58 },
        { x: mx + mw * 0.82, y: my + mh * 0.72, lbl: 'Worker C (API)', fill: 36 },
      ];
      workers.forEach((w, i) => {
        g.arrow(orch.x, orch.y + 26, w.x, w.y - 26, alpha(C.cyan, 0.75), { width: 1.6, head: 7 });
        g.circle(lerp(orch.x, w.x, (pulse + i * 0.2) % 1), lerp(orch.y + 26, w.y - 26, (pulse + i * 0.2) % 1), 3.4, C.cyan, { glow: 9 });
        drawAgentBox(w.x, w.y, Math.min(118, mw * 0.29), 52, w.lbl, w.fill, C.lime);
      });
      drawAgentBox(orch.x, orch.y, Math.min(156, mw * 0.42), 52, 'Orchestrator Planner', 46, C.cyan);
    } else if (state.topology === 'handoff') {
      const nodes = [
        { x: mx + mw * 0.20, y: my + mh * 0.32, lbl: 'Triage Agent', fill: 54 },
        { x: mx + mw * 0.80, y: my + mh * 0.32, lbl: 'Billing Agent', fill: 78 },
        { x: mx + mw * 0.50, y: my + mh * 0.78, lbl: 'Tech Specialist', fill: 88 },
      ];
      const pairs = [[0, 1], [1, 2], [2, 0]] as const;
      pairs.forEach(([a, b], i) => {
        const na = nodes[a]!;
        const nb = nodes[b]!;
        g.arrow(na.x, na.y, nb.x, nb.y, alpha(C.amber, 0.65), { width: 1.6, dash: [4, 3], head: 8 });
        if (Math.floor(time * 0.7) % 3 === i) {
          g.circle(lerp(na.x, nb.x, pulse), lerp(na.y, nb.y, pulse), 4.2, C.amber, { glow: 12 });
        }
      });
      nodes.forEach(n => drawAgentBox(n.x, n.y, Math.min(126, mw * 0.32), 52, n.lbl, n.fill, C.amber));
      g.text('Lịch sử hội thoại đầy dần qua mỗi lần chuyển giao (handoff)', mx + mw / 2, my + mh - 4, { size: 9.2, color: C.red, align: 'center' });
    } else {
      const parent = { x: mx + mw * 0.24, y: my + mh * 0.50 };
      const subs = [
        { x: mx + mw * 0.74, y: my + mh * 0.26, lbl: 'Subagent 1 (Đọc 80 file)', fill: 86 },
        { x: mx + mw * 0.74, y: my + mh * 0.74, lbl: 'Subagent 2 (Chạy Test)', fill: 79 },
      ];
      // Dashed isolation wall
      const wallX = mx + mw * 0.49;
      g.line([[wallX, my + 4], [wallX, my + mh - 8]], alpha(C.lime, 0.55), { width: 1.6, dash: [5, 4] });
      g.text('Ranh giới nén Context', wallX, my + 12, { size: 9.2, color: C.lime, align: 'center', mono: true, weight: 700 });

      subs.forEach((s, i) => {
        g.arrow(parent.x + 68, parent.y, s.x - 74, s.y, alpha(C.cyan, 0.7), { width: 1.5, head: 7 });
        g.arrow(s.x - 74, s.y + 12, parent.x + 68, parent.y + 12, alpha(C.lime, 0.9), { width: 2.0, head: 8 });
        g.circle(lerp(s.x - 74, parent.x + 68, (pulse + i * 0.35) % 1), lerp(s.y + 12, parent.y + 12, (pulse + i * 0.35) % 1), 3.6, C.lime, { glow: 10 });
        drawAgentBox(s.x, s.y, Math.min(156, mw * 0.42), 52, s.lbl, s.fill, C.violet);
      });
      drawAgentBox(parent.x, parent.y, Math.min(138, mw * 0.36), 54, 'Parent Agent (Sạch)', 22, C.lime);
      g.text('Chỉ trả về bản tóm tắt ~400 tok thay vì 60k tok log thô', mx + mw / 2, my + mh - 4, { size: 9.3, color: C.lime, align: 'center', weight: 650 });
    }

    // Right: Quantitative Engineering Profile
    g.panel(right.x, right.y, right.w, right.h, `Hồ sơ kỹ thuật · ${prof.shortName}`, C.amber);
    const rx = right.x + 14;
    const rw = right.w - 28;
    const rev = fast(t, 0.9);
    const bars = [
      { label: 'Cách ly ngữ cảnh (Context Isolation)', val: prof.contextIsolation, col: C.lime },
      { label: 'Khả năng chạy song song (Parallelism)', val: prof.parallelism, col: C.cyan },
      { label: 'Dễ truy vết & Kiểm thử (Debuggability)', val: prof.debuggability, col: C.violet },
    ];
    bars.forEach((b, i) => {
      const y = right.y + 44 + i * 42;
      const a = vis(t, 0.4 + i * 0.35, 1.5 + i * 0.35);
      g.text(b.label, rx, y, { size: 9.8, color: C.ink, weight: 600, alpha: a });
      g.text(`${b.val}/100`, rx + rw, y, { size: 10, color: b.col, align: 'right', mono: true, weight: 700, alpha: a });
      g.ctx.fillStyle = 'rgba(255,255,255,0.08)';
      g.ctx.fillRect(rx, y + 11, rw, 10);
      g.ctx.fillStyle = alpha(b.col, 0.85 * a);
      g.ctx.fillRect(rx, y + 11, rw * (b.val / 100) * rev, 10);
    });

    const noteY = right.y + 178;
    const noteH = Math.max(82, right.y + right.h - noteY - 14);
    g.ctx.save();
    g.ctx.fillStyle = 'rgba(255,255,255,0.04)';
    g.ctx.strokeStyle = alpha(topCol, 0.55);
    g.ctx.beginPath();
    g.ctx.roundRect(rx, noteY, rw, noteH, 9);
    g.ctx.fill();
    g.ctx.stroke();
    g.ctx.restore();

    g.text(`Hệ số nhân Token: ${prof.tokenAmplification}`, rx + 10, noteY + 18, { size: 10.4, color: C.amber, weight: 700, mono: true });
    g.text(`Dùng khi: ${prof.bestFor}`, rx + 10, noteY + 40, { size: 9.6, color: C.lime });
    g.text(`Điểm gãy: ${prof.failureMode}`, rx + 10, noteY + Math.min(noteH - 14, 64), { size: 9.4, color: C.red });
  },
  metrics: () => {
    const p = AGENT_TOPOLOGIES[state.topology];
    return [
      { label: 'Cách ly Context', value: `${p.contextIsolation} / 100`, tone: p.contextIsolation >= 80 ? 'lime' : 'amber' },
      { label: 'Song song hóa', value: `${p.parallelism} / 100`, tone: 'cyan' },
      { label: 'Hệ số Token', value: p.tokenAmplification, tone: 'amber' },
    ];
  },
  table: () => ({
    caption: 'So sánh 3 kiến trúc Multi-Agent phổ biến trong hệ thống sản xuất',
    headers: ['Kiến trúc', 'Cách ly Context', 'Song song', 'Dễ Debug', 'Hệ số Token'],
    rows: (['orchestrator', 'handoff', 'isolated'] as const).map(id => {
      const p = AGENT_TOPOLOGIES[id];
      return [p.shortName, `${p.contextIsolation}/100`, `${p.parallelism}/100`, `${p.debuggability}/100`, p.tokenAmplification];
    }),
  }),
};

export const initMcpAgentLab = () =>
  glassLab('mcp-agent', [chapter1, chapter2, chapter3, chapter4], lab => {
    lab.range('hosts', v => `${v} Host`, v => {
      state.hosts = v;
    });
    lab.range('servers', v => `${v} Server`, v => {
      state.servers = v;
    });
    lab.on('[data-prim]', 'click', el => {
      state.primitive = el.dataset.prim as McpPrimitiveId;
      lab.root.querySelectorAll<HTMLElement>('[data-prim]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.range('tools', v => `${v} tools`, v => {
      state.toolCount = v;
    });
    lab.on('[data-disc]', 'click', el => {
      state.discovery = el.dataset.disc as DiscoveryMode;
      lab.root.querySelectorAll<HTMLElement>('[data-disc]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
    lab.on('[data-topo]', 'click', el => {
      state.topology = el.dataset.topo as AgentTopologyId;
      lab.root.querySelectorAll<HTMLElement>('[data-topo]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      lab.invalidate();
    });
  });
