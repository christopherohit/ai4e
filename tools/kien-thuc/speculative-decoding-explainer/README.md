# Speculative Decoding, Medusa & EAGLE-2 Tree Verification Explainer

Interactive GlassLab visualizing lossless LLM decoding acceleration:
1. Interactive Draft-Then-Verify Step Timeline (Leviathan et al., arXiv:2211.17192): contrasting memory-bandwidth-bound 1-token autoregressive steps against K sequential draft steps verified in 1 parallel target forward pass.
2. Lossless Rejection Sampling Proof: comparing target $p(x)$ vs draft $q(x)$, acceptance probability $\min(1, p(x)/q(x))$, and residual resampling $\operatorname{norm}(\max(0, p(x)-q(x)))$ proving exact mathematical equivalence ($TV = 0$).
3. EAGLE-2 Context-Aware Dynamic Draft Tree & Tree-Masked Attention (Li et al., arXiv:2406.16858 vs Medusa arXiv:2401.10774): comparing static tree allocation against calibrated confidence reranking plus the exact ancestor attention mask enabling 1-pass parallel tree verification.
4. Net Wall-Time Speedup Surface $(\alpha, c)$ and optimal lookahead $K^*$ from Leviathan et al. Theorem 3.8: $\text{Speedup} = \frac{1 - \alpha^{K+1}}{(1 - \alpha)(K c + 1)}$.
