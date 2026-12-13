# FlashAttention-3 (Hopper Async, TMA/WGMMA & FP8 Incoherent Processing) Explainer

Interactive GlassLab visualizing the hardware-software co-design of FlashAttention-3 (Shah et al., arXiv:2407.08608) on NVIDIA H100 Hopper GPUs:
1. SRAM tiling vs HBM I/O hierarchy avoiding $O(N^2)$ attention matrix materialization.
2. Warp-specialized asynchronous producer (TMA) / consumer (WGMMA) ping-pong pipeline overlapping GEMM and softmax.
3. Online softmax running maximum and rescaling recurrence across $K, V$ tiles.
4. FP8 block quantization + randomized Hadamard incoherent processing reducing quantization RMSE by ~2.6× and reaching ~740 TFLOP/s (BF16, ~75% H100 utilization) and ~1.2 PFLOP/s (FP8).
