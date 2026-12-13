# GraphRAG, Leiden Communities & LazyGraphRAG Explainer

Interactive GlassLab visualizing the architecture and economics of Microsoft GraphRAG (Edge et al., arXiv:2404.16130) and LazyGraphRAG:
1. Interactive Knowledge Graph with hierarchical Leiden community clustering (`C0 / C1 / C2`) showing how communities merge and split alongside modularity $Q$ and executive summaries.
2. Side-by-side comparison of Flat Vector RAG vs GraphRAG Global Map-Reduce on corpus-wide sensemaking (QFS) vs local entity lookup.
3. Local multi-hop entity traversal (`1..3` hops) under a configurable context token budget (`4k..16k`), illustrating evidence coverage vs hub fan-out truncation.
4. Indexing cost vs global synthesis quality frontier across Flat Vector RAG, Hybrid BM25+Dense, LazyGraphRAG (~0.1% indexing cost), and Full GraphRAG as corpus size scales from `1M` to `50M` tokens.
