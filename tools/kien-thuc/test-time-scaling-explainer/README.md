# Test-Time Compute Scaling, PRM & GRPO Explainer

Interactive GlassLab visualizing four core mechanisms of modern LLM reasoning systems:
1. Compute-Optimal Test-Time Scaling Frontier (Snell et al., arXiv:2408.03314): comparing Majority Voting, Best-of-N (ORM), and PRM Beam Search across sample budgets `N = 1..64` and query difficulties (`Easy`, `Medium`, `Hard`).
2. Step-Level PRM Search Tree vs Leaf-Only ORM Verification (Lightman et al., arXiv:2305.20050): pruning invalid algebraic branches at intermediate steps rather than wasting FLOPs completing doomed rollouts.
3. GRPO vs PPO Memory & Advantage Architecture (DeepSeekMath arXiv:2402.03300 & DeepSeek-R1 arXiv:2501.12948): removing the auxiliary Value Critic model (~50% RL memory reduction) via group-normalized relative advantages $A_i = (r_i - \mu) / \sigma$.
4. Thinking-Token Budget vs Accuracy: monotonic gains on competition-level math vs diminishing returns and overthinking degradation on simple prompts.
