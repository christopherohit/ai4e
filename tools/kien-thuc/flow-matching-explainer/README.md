# Diffusion Transformers (DiT) & Rectified Flow Matching Explainer

Interactive GlassLab visualizing the architectural and mathematical foundation behind modern image/video generative systems (DiT, SD3 MM-DiT, Flux):
1. Curved DDPM SDE vs Straight Rectified Flow ODE Trajectories in 2D data space (Gaussian noise → bimodal target modes): showing discretization error across `4..50` NFE steps.
2. Closed-Form Analytical Velocity Field $v_\theta(x_t, t)$ Vector Grid and evolving probability path $p_t(x)$ controlled by a live time slider $t \in [0, 1]$.
3. Diffusion Transformer (DiT) Patchify + `adaLN-Zero` Conditioning Block (Peebles & Xie, arXiv:2212.09748): interactive patch size $p \in \{2, 4, 8\}$ scaling tokens/Gflops/FID and `α = 0` identity initialization toggle.
4. FID / Discretization Error vs NFE Steps (DDPM vs DDIM vs Rectified Flow) paired with Stable Diffusion 3 Logit-Normal timestep weighting (Esser et al., arXiv:2403.03206).
