// Analytical model for Model Context Protocol (MCP, JSON-RPC 2.0), tool-schema context bloat,
// progressive tool discovery, and multi-agent system topologies.

export type McpPrimitiveId = 'tools' | 'resources' | 'prompts';
export type DiscoveryMode = 'eager' | 'deferred';
export type AgentTopologyId = 'orchestrator' | 'handoff' | 'isolated';

export interface IntegrationMath {
  readonly hosts: number;
  readonly servers: number;
  readonly legacyEdges: number;
  readonly mcpEdges: number;
  readonly savedEdges: number;
  readonly reductionPct: number;
}

export function computeIntegrationMath(hosts: number, servers: number): IntegrationMath {
  const n = Math.max(1, Math.min(8, Math.round(hosts)));
  const m = Math.max(2, Math.min(12, Math.round(servers)));
  const legacyEdges = n * m;
  const mcpEdges = n + m;
  const savedEdges = legacyEdges - mcpEdges;
  const reductionPct = legacyEdges > 0 ? Number(((savedEdges / legacyEdges) * 100).toFixed(1)) : 0;
  return { hosts: n, servers: m, legacyEdges, mcpEdges, savedEdges, reductionPct };
}

export interface PrimitiveSpec {
  readonly id: McpPrimitiveId;
  readonly title: string;
  readonly controller: string;
  readonly listMethod: string;
  readonly execMethod: string;
  readonly sampleRequest: string;
  readonly sampleResponse: string;
  readonly securityNote: string;
}

export const MCP_PRIMITIVES: Record<McpPrimitiveId, PrimitiveSpec> = {
  tools: {
    id: 'tools',
    title: 'Tools · Model-controlled (Hành động có tác dụng phụ)',
    controller: 'LLM chủ động đề xuất gọi, Host duyệt quyền & thực thi',
    listMethod: 'tools/list',
    execMethod: 'tools/call',
    sampleRequest: '{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"pg_query","arguments":{"sql":"SELECT ..."}}}',
    sampleResponse: '{"jsonrpc":"2.0","id":7,"result":{"content":[{"type":"text","text":"rows: 14"}],"isError":false}}',
    securityNote: 'Rủi ro Tool Poisoning: mô tả tool từ server lạ có thể nhúng prompt injection ẩn — cần hash schema & duyệt tay thao tác ghi.',
  },
  resources: {
    id: 'resources',
    title: 'Resources · Application-controlled (Ngữ cảnh chỉ đọc)',
    controller: 'Ứng dụng Host chọn gắn vào ngữ cảnh theo URI / chính sách',
    listMethod: 'resources/list',
    execMethod: 'resources/read',
    sampleRequest: '{"jsonrpc":"2.0","id":8,"method":"resources/read","params":{"uri":"postgres://prod/schema/orders"}}',
    sampleResponse: '{"jsonrpc":"2.0","id":8,"result":{"contents":[{"uri":"...","mimeType":"text/plain","text":"CREATE TABLE..."}]}}',
    securityNote: 'Dữ liệu trả về từ resource vẫn là untrusted data: tách rõ vùng ngữ cảnh đọc với công cụ ghi có đặc quyền (Confused Deputy).',
  },
  prompts: {
    id: 'prompts',
    title: 'Prompts · User-controlled (Mẫu quy trình / Slash command)',
    controller: 'Người dùng chọn trực tiếp qua menu hoặc lệnh tắt trong Host UI',
    listMethod: 'prompts/list',
    execMethod: 'prompts/get',
    sampleRequest: '{"jsonrpc":"2.0","id":9,"method":"prompts/get","params":{"name":"incident_postmortem","arguments":{"id":"INC-42"}}}',
    sampleResponse: '{"jsonrpc":"2.0","id":9,"result":{"messages":[{"role":"user","content":{"type":"text","text":"Phân tích sự cố..."}}]}}',
    securityNote: 'Prompt template giúp chuẩn hóa quy trình lặp lại mà không cần hardcode trong mã nguồn của từng ứng dụng Host.',
  },
};

export interface ContextBudgetEval {
  readonly toolCount: number;
  readonly mode: DiscoveryMode;
  readonly windowTokens: number;
  readonly systemTokens: number;
  readonly schemaTokens: number;
  readonly intermediateTokens: number;
  readonly freeTokens: number;
  readonly schemaSharePct: number;
  readonly selectionAccPct: number;
  readonly ttftOverheadMs: number;
}

/**
 * Evaluate 128k context window consumption & tool-selection accuracy for `toolCount` MCP tools (5..120).
 * Average real-world MCP tool JSON schema + parameter descriptions ≈ 560 tokens/tool.
 */
export function evaluateToolContextBudget(toolCount: number, mode: DiscoveryMode): ContextBudgetEval {
  const k = Math.max(5, Math.min(120, Math.round(toolCount)));
  const windowTokens = 128000;
  const systemTokens = 3200;
  const tokensPerTool = 560;

  // Eager loads all k schemas upfront + carries larger raw tool payloads in conversation turns
  // Deferred (Tool Search / Code Execution with MCP) loads 1 meta-search tool + ~4 retrieved active schemas on demand
  const schemaTokens = mode === 'eager' ? k * tokensPerTool : 780 + Math.min(k, 5) * tokensPerTool;
  const intermediateTokens = mode === 'eager' ? 14000 + k * 140 : 4200 + Math.min(k, 20) * 65;
  const used = systemTokens + schemaTokens + intermediateTokens;
  const freeTokens = Math.max(0, windowTokens - used);
  const schemaSharePct = Number(((schemaTokens / windowTokens) * 100).toFixed(1));

  // Selection accuracy drops sharply past ~30 overlapping eager schemas; stays stable with progressive discovery
  const selectionAccPct =
    mode === 'eager'
      ? Number(Math.max(41, 95.5 - Math.max(0, k - 12) * 0.44 - Math.max(0, k - 50) * 0.14).toFixed(1))
      : Number(Math.max(84, 94.5 - Math.log2(k / 5 + 1) * 1.9).toFixed(1));

  // Approximate prefill TTFT overhead in ms
  const ttftOverheadMs = Math.round((schemaTokens / 1000) * 26);

  return {
    toolCount: k,
    mode,
    windowTokens,
    systemTokens,
    schemaTokens,
    intermediateTokens,
    freeTokens,
    schemaSharePct,
    selectionAccPct,
    ttftOverheadMs,
  };
}

export interface AgentTopologyProfile {
  readonly id: AgentTopologyId;
  readonly name: string;
  readonly shortName: string;
  readonly summary: string;
  readonly contextIsolation: number; // 0..100
  readonly parallelism: number; // 0..100
  readonly debuggability: number; // 0..100
  readonly tokenAmplification: string;
  readonly bestFor: string;
  readonly failureMode: string;
}

export const AGENT_TOPOLOGIES: Record<AgentTopologyId, AgentTopologyProfile> = {
  orchestrator: {
    id: 'orchestrator',
    name: 'Orchestrator–Worker (Điều phối trung tâm)',
    shortName: 'Orchestrator-Worker',
    summary: 'Planner trung tâm phân rã nhiệm vụ thành các gói độc lập, chạy worker song song rồi hợp nhất kết quả.',
    contextIsolation: 84,
    parallelism: 95,
    debuggability: 86,
    tokenAmplification: '2,8–4,5×',
    bestFor: 'Nghiên cứu đa nguồn, kiểm toán mã nguồn song song, tổng hợp dữ liệu lớn.',
    failureMode: 'Bottleneck ở Orchestrator nếu bài toán đòi hỏi phản hồi liên tục giữa các worker.',
  },
  handoff: {
    id: 'handoff',
    name: 'Handoff Swarm (Chuyển giao ngang hàng)',
    shortName: 'Handoff Swarm',
    summary: 'Các agent chuyên biệt chuyển giao trực tiếp phiên làm việc cho nhau tùy theo trạng thái hội thoại.',
    contextIsolation: 38,
    parallelism: 28,
    debuggability: 44,
    tokenAmplification: '3,5–6,0×',
    bestFor: 'Chăm sóc khách hàng nhiều bộ phận (Billing ↔ Technical ↔ Refund).',
    failureMode: 'Vòng lặp ping-pong giữa hai agent và lịch sử hội thoại phình to khó truy vết.',
  },
  isolated: {
    id: 'isolated',
    name: 'Isolated Subagent Context (Cách ly ngữ cảnh)',
    shortName: 'Isolated Subagent',
    summary: 'Dùng subagent làm ranh giới nén ngữ cảnh: mọi log đọc file & tool nặng ở lại trong subagent, chỉ trả bản tóm tắt gọn về Parent.',
    contextIsolation: 96,
    parallelism: 82,
    debuggability: 90,
    tokenAmplification: '2,2–3,4×',
    bestFor: 'Coding agent đọc hàng trăm file, điều tra sự cố hệ thống, quy trình dài nhiều giờ.',
    failureMode: 'Mất chi tiết tinh nếu subagent nén bản báo cáo trả về quá tay.',
  },
};

export const HOST_LABELS = ['IDE Agent', 'Desktop App', 'CI Bot', 'Slack Bot', 'Support UI', 'BI Portal', 'CLI Dev', 'Mobile App'] as const;
export const SERVER_LABELS = ['Postgres', 'GitHub', 'Slack', 'Jira', 'GDrive', 'Sentry', 'Stripe', 'Linear', 'Notion', 'S3 Logs', 'K8s API', 'Snowflake'] as const;
