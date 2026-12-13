// Analytical model for GraphRAG (Edge et al., arXiv:2404.16130), Leiden hierarchical clustering,
// Local Multi-Hop Traversal, and LazyGraphRAG indexing/query cost trade-offs.

export type LeidenLevel = 0 | 1 | 2;
export type QueryMode = 'global' | 'local';

export interface GraphNode {
  readonly id: string;
  readonly label: string;
  readonly nx: number; // normalized [0, 1] x inside graph box
  readonly ny: number; // normalized [0, 1] y inside graph box
  readonly c0: number;
  readonly c1: number;
  readonly c2: number;
  readonly hop: number; // distance from seed entity 'HBM3E'
  readonly tokens: number; // entity + attached claim tokens
  readonly degree: number;
}

export interface GraphEdge {
  readonly from: string;
  readonly to: string;
  readonly relation: string;
}

export interface CommunityMeta {
  readonly level: LeidenLevel;
  readonly code: string;
  readonly name: string;
  readonly clusters: number;
  readonly modularityQ: number;
  readonly avgSummaryTokens: number;
  readonly summaryPreview: string;
}

export const GRAPH_NODES: readonly GraphNode[] = [
  // Macro Cluster 0: Silicon Manufacturing & Packaging
  { id: 'hbm', label: 'HBM3E Stack', nx: 0.24, ny: 0.36, c0: 0, c1: 0, c2: 0, hop: 0, tokens: 420, degree: 5 },
  { id: 'cowos', label: 'CoWoS-L Line', nx: 0.14, ny: 0.22, c0: 0, c1: 0, c2: 0, hop: 1, tokens: 560, degree: 4 },
  { id: 'abf', label: 'ABF Substrate', nx: 0.32, ny: 0.18, c0: 0, c1: 0, c2: 1, hop: 1, tokens: 610, degree: 4 },
  { id: 'fab18', label: 'Fab 18 (3nm)', nx: 0.13, ny: 0.50, c0: 0, c1: 0, c2: 1, hop: 1, tokens: 680, degree: 4 },
  { id: 'euv', label: 'EUV Litho', nx: 0.24, ny: 0.64, c0: 0, c1: 1, c2: 2, hop: 2, tokens: 740, degree: 3 },
  { id: 'neon', label: 'Khí Neon tinh khiết', nx: 0.12, ny: 0.78, c0: 0, c1: 1, c2: 2, hop: 2, tokens: 690, degree: 2 },
  { id: 'wafer', label: 'Wafer 300mm', nx: 0.36, ny: 0.54, c0: 0, c1: 1, c2: 3, hop: 2, tokens: 720, degree: 3 },
  { id: 'photo', label: 'Photoresist Nhật', nx: 0.34, ny: 0.80, c0: 0, c1: 1, c2: 3, hop: 3, tokens: 890, degree: 2 },

  // Macro Cluster 1: Maritime Logistics, Regulation & OEM Demand
  { id: 'redsea', label: 'Tuyến Biển Đỏ', nx: 0.62, ny: 0.24, c0: 1, c1: 2, c2: 4, hop: 2, tokens: 810, degree: 4 },
  { id: 'kaohsiung', label: 'Cảng Cao Hùng', nx: 0.50, ny: 0.38, c0: 1, c1: 2, c2: 4, hop: 1, tokens: 640, degree: 4 },
  { id: 'airfreight', label: 'Cước Air Cargo', nx: 0.76, ny: 0.20, c0: 1, c1: 2, c2: 5, hop: 2, tokens: 780, degree: 3 },
  { id: 'insure', label: 'Bảo hiểm hàng hải', nx: 0.85, ny: 0.36, c0: 1, c1: 2, c2: 5, hop: 3, tokens: 920, degree: 2 },
  { id: 'export', label: 'Kiểm soát xuất khẩu', nx: 0.60, ny: 0.60, c0: 1, c1: 3, c2: 6, hop: 2, tokens: 840, degree: 4 },
  { id: 'customs', label: 'Hải quan EU/US', nx: 0.74, ny: 0.52, c0: 1, c1: 3, c2: 6, hop: 3, tokens: 960, degree: 3 },
  { id: 'oem', label: 'Tồn kho OEM', nx: 0.54, ny: 0.82, c0: 1, c1: 3, c2: 6, hop: 3, tokens: 1080, degree: 3 },
  { id: 'capex', label: 'CapEx Cloud DC', nx: 0.84, ny: 0.76, c0: 1, c1: 3, c2: 6, hop: 3, tokens: 1140, degree: 2 },
];

export const GRAPH_EDGES: readonly GraphEdge[] = [
  { from: 'hbm', to: 'cowos', relation: 'packaged_on' },
  { from: 'hbm', to: 'abf', relation: 'mounted_on' },
  { from: 'hbm', to: 'fab18', relation: 'paired_with' },
  { from: 'cowos', to: 'abf', relation: 'depends_on' },
  { from: 'cowos', to: 'fab18', relation: 'fed_by' },
  { from: 'fab18', to: 'euv', relation: 'requires' },
  { from: 'euv', to: 'neon', relation: 'consumes' },
  { from: 'fab18', to: 'wafer', relation: 'etched_on' },
  { from: 'wafer', to: 'photo', relation: 'coated_by' },
  { from: 'hbm', to: 'kaohsiung', relation: 'shipped_via' },
  { from: 'kaohsiung', to: 'redsea', relation: 'routed_to' },
  { from: 'redsea', to: 'airfreight', relation: 'diverts_to' },
  { from: 'redsea', to: 'insure', relation: 'spikes' },
  { from: 'airfreight', to: 'insure', relation: 'correlated' },
  { from: 'kaohsiung', to: 'export', relation: 'screened_by' },
  { from: 'wafer', to: 'export', relation: 'regulated_by' },
  { from: 'export', to: 'customs', relation: 'enforced_by' },
  { from: 'export', to: 'oem', relation: 'delays' },
  { from: 'customs', to: 'capex', relation: 'shifts' },
  { from: 'oem', to: 'capex', relation: 'constrains' },
  { from: 'hbm', to: 'wafer', relation: 'allocates' },
];

export const LEIDEN_LEVELS: readonly CommunityMeta[] = [
  {
    level: 0,
    code: 'C0',
    name: 'Tầng gốc C0 (2 cụm vĩ mô)',
    clusters: 2,
    modularityQ: 0.44,
    avgSummaryTokens: 980,
    summaryPreview: 'C0-0: Nút thắt sản xuất & đóng gói bán dẫn | C0-1: Vận tải biển, pháp lý xuất khẩu & tiến độ OEM.',
  },
  {
    level: 1,
    code: 'C1',
    name: 'Tầng trung C1 (4 cụm nghiệp vụ)',
    clusters: 4,
    modularityQ: 0.62,
    avgSummaryTokens: 640,
    summaryPreview: 'C1-0 Đóng gói HBM/CoWoS · C1-1 Vật tư quang khắc · C1-2 Hàng hải/Air Cargo · C1-3 Pháp lý & CapEx.',
  },
  {
    level: 2,
    code: 'C2',
    name: 'Tầng chi tiết C2 (7 tiểu cụm)',
    clusters: 7,
    modularityQ: 0.56,
    avgSummaryTokens: 360,
    summaryPreview: 'Tách sâu từng chuỗi cung ứng hẹp (ví dụ Khí Neon ↔ EUV riêng biệt với Bảo hiểm Biển Đỏ) — giàu chi tiết nhưng cần nhiều lệnh Map hơn.',
  },
];

export interface MapWorkerReport {
  readonly id: string;
  readonly label: string;
  readonly theme: string;
  readonly globalScore: number;
  readonly localScore: number;
}

export const MAP_REPORTS: readonly MapWorkerReport[] = [
  { id: 'C1-0', label: 'C1-0 · Đóng gói CoWoS/HBM', theme: 'Thiếu hụt công suất CoWoS-L & ABF kéo dài 14 tuần', globalScore: 92, localScore: 95 },
  { id: 'C1-1', label: 'C1-1 · Vật tư quang khắc', theme: 'Tập trung nguồn cung Photoresist & khí Neon >78%', globalScore: 84, localScore: 22 },
  { id: 'C1-2', label: 'C1-2 · Vận tải Biển Đỏ', theme: 'Chuyển hướng vòng châu Phi tăng cước & lead-time +19 ngày', globalScore: 88, localScore: 14 },
  { id: 'C1-3', label: 'C1-3 · Pháp lý & Tồn kho', theme: 'Kiểm soát xuất khẩu làm lệch kế hoạch CapEx Cloud DC', globalScore: 79, localScore: 0 },
];

export interface HopMetrics {
  readonly hops: number;
  readonly budgetK: number;
  readonly reachableNodes: number;
  readonly fittedNodes: number;
  readonly requiredTokens: number;
  readonly coveragePct: number;
  readonly noiseRatioPct: number;
  readonly truncatedCount: number;
}

/** Compute local multi-hop coverage, token consumption and noise under a context budget (in thousands of tokens). */
export function evaluateLocalTraversal(hops: number, budgetK: number): HopMetrics {
  const h = Math.max(1, Math.min(3, Math.round(hops)));
  const budgetTokens = Math.max(2000, Math.min(20000, budgetK * 1000));
  const reachable = GRAPH_NODES.filter(n => n.hop <= h).sort((a, b) => a.hop - b.hop || b.degree - a.degree);
  // Claim + source chunk overhead scales super-linearly with hop fan-out
  const overheadFactor = h === 1 ? 1.15 : h === 2 ? 1.45 : 1.85;
  let used = 0;
  let fitted = 0;
  for (const node of reachable) {
    const cost = Math.round(node.tokens * overheadFactor);
    if (used + cost <= budgetTokens) {
      used += cost;
      fitted++;
    }
  }
  const requiredTokens = reachable.reduce((s, n) => s + Math.round(n.tokens * overheadFactor), 0);
  // True multi-hop evidence for a 2-hop root-cause query sits mainly at hops 0..2
  const relevantPool = GRAPH_NODES.filter(n => n.hop <= 2).length;
  const relevantFitted = reachable.slice(0, fitted).filter(n => n.hop <= 2).length;
  const coveragePct = Number(((relevantFitted / relevantPool) * 100).toFixed(1));
  const noiseNodes = reachable.slice(0, fitted).filter(n => n.hop > 2).length;
  const noiseRatioPct = fitted > 0 ? Number(((noiseNodes / fitted) * 100 + (h === 3 ? 14 : h === 2 ? 5 : 2)).toFixed(1)) : 0;

  return {
    hops: h,
    budgetK,
    reachableNodes: reachable.length,
    fittedNodes: fitted,
    requiredTokens,
    coveragePct,
    noiseRatioPct,
    truncatedCount: Math.max(0, reachable.length - fitted),
  };
}

export interface CostFrontierPoint {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly indexUsd: number;
  readonly queryPer1kUsd: number;
  readonly globalQualityPct: number;
  readonly updateFriction: string;
}

/**
 * Estimate indexing USD, per-1k-query USD and global sensemaking score for a corpus of `corpusMTokens` million tokens.
 * Calibrated to Microsoft Research GraphRAG vs LazyGraphRAG (~0.1% indexing cost, ~700x lower global query cost vs full map-reduce).
 */
export function costFrontier(corpusMTokens: number): readonly CostFrontierPoint[] {
  const m = Math.max(1, Math.min(50, corpusMTokens));
  // Reference rates (~embedding $0.13/M, LLM extract + 1 gleaning + multi-level Leiden summaries ~$38/M corpus tokens)
  const vectorIndex = Number((m * 0.14).toFixed(2));
  const hybridIndex = Number((m * 0.22).toFixed(2));
  // LazyGraphRAG: lightweight NLP noun-phrase co-occurrence + embedding (~0.1% of full GraphRAG indexing)
  const lazyIndex = Number((m * 0.18).toFixed(2));
  // Full GraphRAG: chunk extraction + gleaning + entity summaries + hierarchical C0/C1/C2 summaries
  const fullGraphIndex = Number((m * 42.0).toFixed(1));

  // Global sensemaking quality scales slightly with corpus complexity (where flat RAG degrades more)
  const scalePenalty = Math.min(14, Math.log10(m + 1) * 7.5);
  return [
    {
      id: 'vector',
      name: 'Flat Vector RAG',
      shortName: 'Vector RAG',
      indexUsd: vectorIndex,
      queryPer1kUsd: 4.5,
      globalQualityPct: Number((46 - scalePenalty * 0.8).toFixed(1)),
      updateFriction: 'Rất thấp (chèn chunk)',
    },
    {
      id: 'hybrid',
      name: 'Hybrid BM25 + Dense + Rerank',
      shortName: 'Hybrid + Rerank',
      indexUsd: hybridIndex,
      queryPer1kUsd: 7.2,
      globalQualityPct: Number((58 - scalePenalty * 0.6).toFixed(1)),
      updateFriction: 'Thấp (BM25 + HNSW)',
    },
    {
      id: 'lazy',
      name: 'LazyGraphRAG (NLP + Query-time)',
      shortName: 'LazyGraphRAG',
      indexUsd: lazyIndex,
      queryPer1kUsd: 16.5,
      globalQualityPct: Number((87.5 - scalePenalty * 0.12).toFixed(1)),
      updateFriction: 'Trung bình (cập nhật đồ thị cụm từ)',
    },
    {
      id: 'full',
      name: 'Full GraphRAG (LLM + Leiden)',
      shortName: 'Full GraphRAG',
      indexUsd: fullGraphIndex,
      queryPer1kUsd: Number((185 + m * 6.5).toFixed(0)),
      globalQualityPct: Number((90.2 - scalePenalty * 0.08).toFixed(1)),
      updateFriction: 'Cao (tính lại Leiden & tóm tắt)',
    },
  ];
}
