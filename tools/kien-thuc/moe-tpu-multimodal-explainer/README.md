# MoE on 3,072 TPU, Nemotron 72 Open Datasets & Qwen-SVG Explainer

Interactive GlassLab visualizing three major AI engineering milestones from December 2026:
1. Ai2 + Google Cloud Olmo MoE (72.6B total / 4.1B active, 8/256 routed + 1 shared expert, 7:1 Kimi Delta linear-to-full hybrid attention, 14T tokens in 17.8 days / 422h at 96.3% efficiency on 3,072 TPU v4 via JAX/MaxText/Pathways, ~70% less compute than Dense 32B).
2. NVIDIA Nemotron 3 & 3.5 Open Data (72 public Hugging Face datasets across Pretraining ~20–25T tokens / 9.1T Nemotron-CC, SFT synthetic verification, and NeMo Gym RL; 83/100 Openness Index).
3. Qwen-SVG (arXiv:2612.15631) unified executable code representation combining `<path>`, `<animateTransform>`, `<text>`/calligraphy strokes, and `<cosine>`/`<band>` MDCT audio reconstruction inside a single SVG document.
