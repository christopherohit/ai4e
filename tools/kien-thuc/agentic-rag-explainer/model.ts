// Analytical model for Agentic RAG, Self-RAG (Asai et al., arXiv:2310.11511),
// Corrective RAG / CRAG (Yan et al., arXiv:2401.15884), and Hybrid BM25+Rerank latency budgets.

export type GradeOutcome = 'relevant' | 'ambiguous' | 'incorrect';
export type WorkloadId = 'faq' | 'legal' | 'noisy' | 'medical';

export interface GradeScenario {
  readonly id: GradeOutcome;
  readonly label: string;
  readonly evaluatorScore: number;
  readonly naiveResult: string;
  readonly naiveGroundedPct: number;
  readonly adaptiveAction: string;
  readonly adaptiveGroundedPct: number;
  readonly extraLatencyMs: number;
}

export const GRADE_SCENARIOS: Record<GradeOutcome, GradeScenario> = {
  relevant: {
    id: 'relevant',
    label: 'Relevant (Đúng đích)',
    evaluatorScore: 0.89,
    naiveResult: 'Trả lời đúng nhờ đoạn top-k trùng khớp trực tiếp.',
    naiveGroundedPct: 86,
    adaptiveAction: 'Decompose-Recompose lọc câu thừa → Sinh câu trả lời → Kiểm chứng Groundedness.',
    adaptiveGroundedPct: 95,
    extraLatencyMs: 380,
  },
  ambiguous: {
    id: 'ambiguous',
    label: 'Ambiguous (Mơ hồ)',
    evaluatorScore: 0.52,
    naiveResult: 'Lẫn câu nhiễu vào ngữ cảnh khiến mô hình suy diễn sai chi tiết phụ.',
    naiveGroundedPct: 54,
    adaptiveAction: 'Giữ lát kiến thức sạch nội bộ + bổ sung truy vấn Web → Gộp lại trước khi sinh.',
    adaptiveGroundedPct: 88,
    extraLatencyMs: 1120,
  },
  incorrect: {
    id: 'incorrect',
    label: 'Incorrect (Lạc đề — CRAG)',
    evaluatorScore: 0.14,
    naiveResult: 'Ảo giác nghiêm trọng: ép LLM tin vào tài liệu sai chủ đề (tệ hơn không RAG).',
    naiveGroundedPct: 21,
    adaptiveAction: 'Loại bỏ hoàn toàn tài liệu nội bộ → Viết lại truy vấn + CRAG Web Fallback → Tái kiểm chứng.',
    adaptiveGroundedPct: 85,
    extraLatencyMs: 1680,
  },
};

export interface SelfRagCandidate {
  readonly id: string;
  readonly title: string;
  readonly snippet: string;
  readonly usesRetrieval: boolean;
  readonly baseLogProb: number; // normalized LM fluency likelihood [0..1]
  readonly isRel: number; // [0..1] probability of Relevant
  readonly isSup: number; // [0..1] probability of Fully Supported
  readonly isUse: number; // [0..1] normalized utility 1..5 -> [0..1]
  readonly relTag: 'Relevant' | 'Irrelevant' | 'No-Ret';
  readonly supTag: 'Fully Sup' | 'Partial' | 'No Sup';
}

export const SELF_RAG_CANDIDATES: readonly SelfRagCandidate[] = [
  {
    id: 'P1',
    title: 'P1 · Trích dẫn chuẩn xác',
    snippet: 'Bám sát bảng số liệu trích xuất, dẫn nguồn đầy đủ từng mệnh đề.',
    usesRetrieval: true,
    baseLogProb: 0.74,
    isRel: 0.94,
    isSup: 0.96,
    isUse: 0.88,
    relTag: 'Relevant',
    supTag: 'Fully Sup',
  },
  {
    id: 'P2',
    title: 'P2 · Trôi chảy nhưng suy diễn',
    snippet: 'Văn phong rất mượt (LM prob cao) nhưng tự thêm con số không có trong đoạn văn.',
    usesRetrieval: true,
    baseLogProb: 0.91,
    isRel: 0.86,
    isSup: 0.24,
    isUse: 0.78,
    relTag: 'Relevant',
    supTag: 'No Sup',
  },
  {
    id: 'P3',
    title: 'P3 · Nhiễu trùng từ khóa',
    snippet: 'Đoạn văn cùng từ khóa nhưng thuộc dự án khác năm trước.',
    usesRetrieval: true,
    baseLogProb: 0.68,
    isRel: 0.16,
    isSup: 0.42,
    isUse: 0.30,
    relTag: 'Irrelevant',
    supTag: 'Partial',
  },
  {
    id: 'P4',
    title: 'P4 · Không truy xuất (Parametric)',
    snippet: 'Dùng trí nhớ sẵn trong trọng số mô hình (bỏ qua bước Retrieve).',
    usesRetrieval: false,
    baseLogProb: 0.84,
    isRel: 0.50,
    isSup: 0.55,
    isUse: 0.68,
    relTag: 'No-Ret',
    supTag: 'Partial',
  },
];

export interface ScoredCandidate {
  readonly candidate: SelfRagCandidate;
  readonly score: number;
  readonly gatedOut: boolean;
}

/**
 * Self-RAG beam scoring: S(y_t, d) = P_LM + w_rel*IsRel + w_sup*IsSup + w_use*IsUse
 * with adaptive [Retrieve] threshold gating (if retrieveProb < threshold, retrieval beams are bypassed).
 */
export function scoreSelfRagBeams(wSup: number, retrieveThreshold: number): readonly ScoredCandidate[] {
  const queryRetrieveProb = 0.72; // probability mass assigned to [Retrieve=Yes] for a factual query
  const shouldRetrieve = queryRetrieveProb >= retrieveThreshold;
  const wRel = 0.8;
  const wUse = 0.6;

  return SELF_RAG_CANDIDATES.map(c => {
    const gatedOut = c.usesRetrieval ? !shouldRetrieve : shouldRetrieve && retrieveThreshold <= 0.4;
    const rawScore = c.usesRetrieval
      ? c.baseLogProb + wRel * c.isRel + wSup * c.isSup + wUse * c.isUse
      : c.baseLogProb + wUse * c.isUse + 0.42;
    return {
      candidate: c,
      score: Number(rawScore.toFixed(2)),
      gatedOut,
    };
  });
}

export interface MultiHopEval {
  readonly hops: number;
  readonly noisePct: number;
  readonly naiveRecallPct: number;
  readonly cragRecallPct: number;
  readonly agenticRecallPct: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly stagesMs: readonly { readonly label: string; readonly ms: number; readonly kind: 'search' | 'eval' | 'llm' }[];
}

/** Simulate multi-hop evidence recall and p50/p95 latency waterfall given max hops (1..4) and corpus noise (5..60%). */
export function evaluateMultiHop(maxHops: number, noisePct: number): MultiHopEval {
  const h = Math.max(1, Math.min(4, Math.round(maxHops)));
  const noise = Math.max(5, Math.min(60, noisePct)) / 100;

  // Naive RAG does 1 shot regardless of maxHops, degrading heavily with corpus noise
  const naiveRecallPct = Number(Math.max(18, 62 - noise * 62).toFixed(1));
  // CRAG uses T5-large evaluator + decompose-recompose + web fallback (resists noise well, limited on 3-4 hop chains)
  const cragBase = 72 + Math.min(2, h - 1) * 5;
  const cragRecallPct = Number(Math.max(40, cragBase - noise * 22).toFixed(1));
  // Agentic multi-hop decomposes & chains hops, diminishing returns after hop 3
  const hopGain = h === 1 ? 0 : h === 2 ? 19 : h === 3 ? 28 : 30.5;
  const agenticRecallPct = Number(Math.min(96, Math.max(48, 64 + hopGain - noise * 18)).toFixed(1));

  // Realistic production latency breakdown (ms)
  const decomposeMs = h > 1 ? 420 : 0;
  const retrieveMs = 110 * h;
  const gradeMs = 140 * h + (noise > 0.3 ? 320 : 0); // T5/LLM grader + web fallback overhead under high noise
  const rewriteMs = Math.max(0, h - 1) * 480;
  const synthMs = 760 + h * 110;
  const p50Ms = decomposeMs + retrieveMs + gradeMs + rewriteMs + synthMs;
  // Tail latency compounds across sequential LLM round-trips
  const tailFactor = 1.25 + (h - 1) * 0.14;
  const p95Ms = Math.round(p50Ms * tailFactor);

  const stagesMs: { label: string; ms: number; kind: 'search' | 'eval' | 'llm' }[] = [
    { label: 'Query Decompose', ms: decomposeMs, kind: 'llm' },
    { label: `Hybrid Search (×${h})`, ms: retrieveMs, kind: 'search' },
    { label: 'Grader / CRAG Strip', ms: gradeMs, kind: 'eval' },
    { label: `Hop Rewrite (×${Math.max(0, h - 1)})`, ms: rewriteMs, kind: 'llm' },
    { label: 'Synthesize + Verify', ms: synthMs, kind: 'llm' },
  ];

  return { hops: h, noisePct, naiveRecallPct, cragRecallPct, agenticRecallPct, p50Ms, p95Ms, stagesMs };
}

export interface ArchitecturePoint {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly p95Sec: number;
  readonly tokenMult: number;
  readonly accuracyByWorkload: Record<WorkloadId, number>;
  readonly complexity: string;
}

export interface WorkloadProfile {
  readonly id: WorkloadId;
  readonly label: string;
  readonly slaSec: number;
  readonly recommendedId: string;
  readonly rationale: string;
}

export const WORKLOADS: readonly WorkloadProfile[] = [
  {
    id: 'faq',
    label: 'FAQ / Docs nội bộ (SLA < 1,5s)',
    slaSec: 1.5,
    recommendedId: 'hybrid',
    rationale: 'Single-Shot Hybrid BM25 + Dense + Cross-Encoder Rerank đạt ~89% trong 1,05s p95 — vượt xa Agentic RAG về SLA và rẻ hơn 4,5×.',
  },
  {
    id: 'legal',
    label: 'Phân tích pháp lý đa bước (SLA < 8s)',
    slaSec: 8.0,
    recommendedId: 'agentic',
    rationale: 'Câu hỏi nối điều khoản xuyên 3 văn bản cần phân rã truy vấn và lặp hop; Agentic Loop nâng độ phủ từ 64% lên 93%.',
  },
  {
    id: 'noisy',
    label: 'Kho dữ liệu nhiễu & tin mới (SLA < 3s)',
    slaSec: 3.0,
    recommendedId: 'crag',
    rationale: 'CRAG dùng T5-large chấm điểm nhanh (~140ms), lọc strip rác và fallback Web Search khi kho nội bộ lỗi thời.',
  },
  {
    id: 'medical',
    label: 'Kiểm chứng y khoa độ chính xác cao',
    slaSec: 5.0,
    recommendedId: 'selfrag',
    rationale: 'Self-RAG tối ưu trực tiếp token [IsSup] trên từng đoạn sinh, giảm mạnh lỗi suy diễn không có bằng chứng (FactScore).',
  },
];

export const ARCHITECTURES: readonly ArchitecturePoint[] = [
  {
    id: 'hybrid',
    name: 'Single-Shot Hybrid BM25 + Rerank',
    shortName: 'Hybrid + Rerank',
    p95Sec: 1.05,
    tokenMult: 1.0,
    accuracyByWorkload: { faq: 89, legal: 64, noisy: 61, medical: 72 },
    complexity: 'Thấp (1 lượt LLM)',
  },
  {
    id: 'crag',
    name: 'Corrective RAG (T5 Grader + Web)',
    shortName: 'CRAG',
    p95Sec: 2.35,
    tokenMult: 1.7,
    accuracyByWorkload: { faq: 90, legal: 76, noisy: 89, medical: 83 },
    complexity: 'Trung bình (T5 + Web API)',
  },
  {
    id: 'selfrag',
    name: 'Self-RAG (Reflection Beam)',
    shortName: 'Self-RAG',
    p95Sec: 3.8,
    tokenMult: 2.9,
    accuracyByWorkload: { faq: 91, legal: 82, noisy: 82, medical: 92 },
    complexity: 'Cao (fine-tune critic / beam)',
  },
  {
    id: 'agentic',
    name: 'Full Agentic Multi-Hop Loop',
    shortName: 'Agentic Loop',
    p95Sec: 5.9,
    tokenMult: 4.8,
    accuracyByWorkload: { faq: 92, legal: 93, noisy: 90, medical: 91 },
    complexity: 'Cao (state machine + guardrails)',
  },
];
