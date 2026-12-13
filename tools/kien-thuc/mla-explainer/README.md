# Multi-Head Latent Attention (MLA — DeepSeek-V2/V3/R1) Explainer

Interactive GlassLab visualizing Multi-Head Latent Attention from DeepSeek-V2 (arXiv:2405.04434) and DeepSeek-V3 (arXiv:2412.19437):
1. Architectural KV cache comparison between MHA, GQA, and MLA (`d_c + d_R^h = 512 + 64 = 576` elements/token/layer, equivalent to GQA-2.25 and 93.3% KV cache reduction vs DeepSeek 67B).
2. Matrix absorption trick merging $W^{UK}$ into $W^Q$ and $W^{UV}$ into $W^O$ during decode so $c_t^{KV}$ is never decompressed into full $K, V$.
3. Decoupled RoPE separating position-agnostic absorbed content keys $k_t^C$ from shared rotary positional keys $k_t^R$.
4. Full-model KV cache HBM footprint vs context length (4K–128K) and batch size on 80 GB H100 GPUs.
