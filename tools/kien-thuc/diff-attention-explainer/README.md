# Differential Transformer & Attention Sink Explainer

Interactive GlassLab visualizing Differential Attention (Ye et al., ICLR 2025 Oral, arXiv:2410.05258) and the Attention Sink phenomenon (Xiao et al., StreamingLLM, arXiv:2309.17453):
1. Interactive causal attention heatmaps comparing noisy standard softmax vs common-mode noise cancellation $\text{softmax}(Q_1K_1^T/\sqrt{d}) - \lambda\,\text{softmax}(Q_2K_2^T/\sqrt{d})$.
2. Attention sink mass allocation on `<bos>` vs answer tokens, paired with the layer-depth initialization schedule $\lambda_{\text{init}}(l) = 0.8 - 0.6\exp(-0.3(l - 1))$.
3. Multi-needle key retrieval across document depth (`0%..100%`, 0.85 vs 0.55 accuracy) illustrating mitigation of Lost-in-the-Middle.
4. Activation outlier suppression and low-bit quantization robustness (4-bit Diff Transformer matching 6-bit standard Transformer and outperforming 4-bit standard by ~25%).
