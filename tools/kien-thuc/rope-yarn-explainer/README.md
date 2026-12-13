# RoPE, YaRN & Long-Context Extrapolation (4K → 128K → 1M+) Explainer

Interactive GlassLab visualizing Rotary Position Embedding (Su et al., arXiv:2104.09864), YaRN (Peng et al., arXiv:2309.00071), and million-token scaling recipes (ABF + YaRN + Dual Chunk Attention):
1. 2D complex-plane rotary vector clocks across high, mid, and low frequency pairs proving relative-position invariance $\langle R_m q, R_n k \rangle = f(m - n)$.
2. Full 64-pair frequency wavelength spectrum comparing Vanilla RoPE, Linear PI, NTK-aware, and YaRN NTK-by-parts controlled by $\alpha, \beta, s$.
3. Attention entropy stabilization via YaRN temperature scaling $\sqrt{1/t} = 0.1\ln(s) + 1$ absorbed directly into RoPE embeddings.
4. Proof-pile sliding-window perplexity curves (4K → 128K, LLaMA-2-7B reaching 2.37 at 128K) and the 1M-token scaling stack (RoPE base $10^7$ + YaRN + DCA).
