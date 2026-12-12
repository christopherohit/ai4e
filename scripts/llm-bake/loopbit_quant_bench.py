"""Measure ternary AbsMean quantization + low-rank residual correction across loop passes on GPU/CPU.

Demonstrates the mathematical core of LoopBit (arXiv:2612.15928):
  1. Shared ternary core W_ter in {-1, 0, +1} * alpha shrinks VRAM ~5.9x vs BF16.
  2. Each loop pass adds a compact 16-bit rank-r correction SVD(W - W_hat) initialized from the residual error.
  3. Compares weight RMSE, memory footprint, and WikiText-2 perplexity across refinement loops 0..3.
"""
import json, math, os, urllib.request
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(os.environ.get('AI4E_CACHE_DIR', str(ROOT / '.cache/llm-bake')))
MODEL = 'Qwen/Qwen2.5-0.5B-Instruct'
WIKI = 'https://huggingface.co/datasets/Salesforce/wikitext/resolve/main/wikitext-2-raw-v1/test-00000-of-00001.parquet'
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'


def ternary_absmean(w):
    scale = w.abs().mean().clamp(min=1e-8)
    q = (w / scale).round().clamp(-1, 1)
    return q * scale


@torch.no_grad()
def eval_ppl(model, ids, window=512):
    nll, count = 0.0, 0
    for i in range(0, min(len(ids) - 1, 8192), window):
        x = ids[i:i + window + 1].unsqueeze(0).to(DEVICE)
        if x.shape[1] < 2:
            break
        out = model(x[:, :-1])
        nll += torch.nn.functional.cross_entropy(out.logits[0].float(), x[0, 1:], reduction='sum').item()
        count += x.shape[1] - 1
    return math.exp(nll / count)


@torch.no_grad()
def main():
    import pyarrow.parquet as pq
    wpath = CACHE / 'wikitext2-test.parquet'
    if not wpath.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(WIKI, wpath)

    tok = AutoTokenizer.from_pretrained(MODEL)
    text = '\n\n'.join(pq.read_table(wpath).column('text').to_pylist())
    ids = tok(text, return_tensors='pt').input_ids[0, :8192]

    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32).to(DEVICE).eval()
    linears = {n: m for n, m in model.named_modules() if isinstance(m, torch.nn.Linear) and '.layers.' in n}
    original = {n: m.weight.data.clone() for n, m in linears.items()}
    total_elems = sum(w.numel() for w in original.values())

    base_ppl = eval_ppl(model, ids)
    runs = [{'name': 'FP32 / BF16 Baseline', 'loops': 0, 'rank': 0, 'perplexity': round(base_ppl, 3), 'weightRmse': 0.0, 'extraAdapterPct': 0.0}]

    # Step 1: Pure ternary AbsMean core
    approx = {}
    err_sq = 0.0
    for n, m in linears.items():
        w_t = ternary_absmean(original[n])
        approx[n] = w_t
        m.weight.data = w_t
        err_sq += float(((w_t - original[n]) ** 2).sum())
    runs.append({
        'name': 'Ternary Core Only (0 Loops)',
        'loops': 0,
        'rank': 0,
        'perplexity': round(eval_ppl(model, ids), 3),
        'weightRmse': round(math.sqrt(err_sq / total_elems), 5),
        'extraAdapterPct': 0.0,
    })

    # Step 2: Iterative rank-32 low-rank error correction per loop (pass 1..3)
    rank = 32
    adapter_elems = sum((w.shape[0] + w.shape[1]) * min(rank, min(w.shape)) for w in original.values())
    for loop_idx in range(1, 4):
        err_sq = 0.0
        for n, m in linears.items():
            res = (original[n] - approx[n]).float()
            u, s, vh = torch.linalg.svd(res, full_matrices=False)
            r_eff = min(rank, s.shape[0])
            corr = (u[:, :r_eff] * s[:r_eff]) @ vh[:r_eff, :]
            approx[n] = approx[n] + corr
            m.weight.data = approx[n]
            err_sq += float(((approx[n] - original[n]) ** 2).sum())
        runs.append({
            'name': f'Ternary + {loop_idx} Loop Correction (rank={rank})',
            'loops': loop_idx,
            'rank': rank,
            'perplexity': round(eval_ppl(model, ids), 3),
            'weightRmse': round(math.sqrt(err_sq / total_elems), 5),
            'extraAdapterPct': round(loop_idx * adapter_elems / total_elems * 100, 2),
        })
        print(runs[-1])

    dev_label = f"{torch.cuda.get_device_name(0)}" if DEVICE == 'cuda' else 'CPU'
    out_path = ROOT / 'tools/kien-thuc/looped-llm-explainer/data/loopbit-bench.json'
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps({'model': MODEL, 'device': dev_label, 'runs': runs}, ensure_ascii=False, separators=(',', ':')) + '\n')
    print('Wrote', out_path)


if __name__ == '__main__':
    main()
