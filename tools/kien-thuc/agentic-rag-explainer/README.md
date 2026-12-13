# Agentic RAG, Self-RAG & Corrective RAG (CRAG) Explainer

Interactive GlassLab visualizing adaptive retrieval architectures grounded in Self-RAG (Asai et al., arXiv:2310.11511), Corrective RAG / CRAG (Yan et al., arXiv:2401.15884), and production latency-accuracy trade-offs:
1. Interactive Retrieval Control-Flow Graph comparing linear Naive RAG against the Adaptive Agentic Loop (`Query Decompose → Retrieve → Grade [Relevant / Ambiguous / Incorrect] → CRAG Web Fallback / Rewrite → Groundedness Verification`).
2. Self-RAG Reflection Tokens (`[Retrieve]`, `[IsRel]`, `[IsSup]`, `[IsUse]`) live beam scoring across candidate passages with interactive critic weights.
3. Multi-Hop Recall vs Latency Waterfall simulator across configurable max hops (`1..4`) and corpus noise ratio (`5..60%`).
4. Production Decision Matrix showing when Single-Shot Hybrid BM25 + Dense + Cross-Encoder Reranking outperforms Agentic RAG on p95 latency and cost.
