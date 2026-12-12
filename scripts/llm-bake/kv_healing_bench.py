"""Benchmark cross-layer KV correlation, latent compression ratio, and decode overhead on GPU/CPU.

Designed to measure the real trade-offs explored in 'Healing' cross-layer KV compression (arXiv:2612.15818):
  - Full KV cache vs 16-layer/8-layer/4-layer latent block projections (linear SVD fit on real KV tensors)
  - VRAM saved, cosine similarity of reconstructed K/V, and simulated per-step decode overhead on A100 40GB.
"""
import json, os, time, urllib.request
from pathlib import Path

import numpy as np
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(os.environ.get('AI4E_CACHE_DIR', str(ROOT / '.cache/llm-bake')))
MODEL = 'Qwen/Qwen2.5-1.5B-Instruct'
WIKI = 'https://huggingface.co/datasets/Salesforce/wikitext/resolve/main/wikitext-2-raw-v1/test-00000-of-00001.parquet'
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'
DTYPE = torch.bfloat16 if DEVICE == 'cuda' else torch.float32


def sync():
    if DEVICE == 'cuda':
        torch.cuda.synchronize()


@torch.no_grad()
def main():
    import pyarrow.parquet as pq
    wpath = CACHE / 'wikitext2-test.parquet'
    if not wpath.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(WIKI, wpath)

    tok = AutoTokenizer.from_pretrained(MODEL)
    text = '\n\n'.join(pq.read_table(wpath).column('text').to_pylist())
    ids = tok(text, return_tensors='pt').input_ids[:, :1024].to(DEVICE)

    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=DTYPE).to(DEVICE).eval()
    out = model(ids, use_cache=True)
    pkv = out.past_key_values
    layers = pkv.layers if hasattr(pkv, 'layers') else None
    ks = [l.keys[0].float().reshape(ids.shape[1], -1) for l in layers] if layers else [k[0].float().reshape(ids.shape[1], -1) for k, _ in pkv]
    vs = [l.values[0].float().reshape(ids.shape[1], -1) for l in layers] if layers else [v[0].float().reshape(ids.shape[1], -1) for _, v in pkv]

    n_layers = len(ks)
    kv_dim = ks[0].shape[1]  # kv_heads * head_dim

    # Adjacent & cross-layer CKA/cosine similarity matrix for K across blocks
    k_norm = [torch.nn.functional.normalize(k, dim=-1) for k in ks]
    sim_matrix = []
    for i in range(n_layers):
        row = []
        for j in range(n_layers):
            row.append(round(float((k_norm[i] * k_norm[j]).sum(-1).mean()), 4))
        sim_matrix.append(row)

    # Fit shared linear latent subspace across block_size layers (block_size = 4, 7, 14) with rank d_latent
    configs = [
        {'name': 'Full KV Cache (1x)', 'blockSize': 1, 'latentDim': kv_dim * 2, 'ratio': 1.0},
        {'name': '4-Layer Block · Rank 128 (~8x)', 'blockSize': 4, 'latentDim': 256, 'ratio': round((4 * 2 * kv_dim) / 256, 1)},
        {'name': '7-Layer Block · Rank 192 (~19x)', 'blockSize': 7, 'latentDim': 192, 'ratio': round((7 * 2 * kv_dim) / 192, 1)},
        {'name': '14-Layer Block · Rank 256 (~28x)', 'blockSize': 14, 'latentDim': 256, 'ratio': round((14 * 2 * kv_dim) / 256, 1)},
        {'name': '14-Layer Block · Rank 160 (~45x)', 'blockSize': 14, 'latentDim': 160, 'ratio': round((14 * 2 * kv_dim) / 160, 1)},
    ]

    sweep = []
    for cfg in configs:
        bs, r = cfg['blockSize'], cfg['latentDim']
        if bs == 1:
            cos_k, cos_v = 1.0, 1.0
        else:
            errs_k, errs_v = [], []
            for start in range(0, n_layers, bs):
                end = min(n_layers, start + bs)
                stacked = torch.cat(ks[start:end] + vs[start:end], dim=-1)  # [seq, (end-start)*2*kv_dim]
                # Center & SVD low-rank projection across tokens
                mu = stacked.mean(0, keepdim=True)
                centered = stacked - mu
                u, s, vh = torch.linalg.svd(centered, full_matrices=False)
                rank = min(r, vh.shape[0])
                recon = (u[:, :rank] * s[:rank]) @ vh[:rank, :] + mu
                half = recon.shape[1] // 2
                rk = recon[:, :half].reshape(ids.shape[1], end - start, kv_dim)
                rv = recon[:, half:].reshape(ids.shape[1], end - start, kv_dim)
                ok = torch.stack(ks[start:end], dim=1)
                ov = torch.stack(vs[start:end], dim=1)
                errs_k.append(float(torch.nn.functional.cosine_similarity(rk, ok, dim=-1).mean()))
                errs_v.append(float(torch.nn.functional.cosine_similarity(rv, ov, dim=-1).mean()))
            cos_k = round(float(np.mean(errs_k)), 4)
            cos_v = round(float(np.mean(errs_v)), 4)

        # Measure decode latency for reconstructing blocks on the device
        dec_proj = torch.randn(min(r, 256), min(bs, 14) * 2 * kv_dim, device=DEVICE, dtype=DTYPE)
        lat_vec = torch.randn(1, 512, min(r, 256), device=DEVICE, dtype=DTYPE)
        if bs == 1:
            extra_ms = 0.0
        else:
            sync(); t0 = time.perf_counter()
            for _ in range(max(1, n_layers // bs) * 20):
                _ = lat_vec @ dec_proj
            sync()
            extra_ms = round((time.perf_counter() - t0) / 20 * 1000, 3)

        sweep.append({
            **cfg,
            'cosK': cos_k,
            'cosV': cos_v,
            'reconOverheadMs': extra_ms,
        })
        print(sweep[-1])

    dev_label = f"{torch.cuda.get_device_name(0)}, bfloat16" if DEVICE == 'cuda' else 'CPU, float32'
    out_data = {
        'model': MODEL,
        'device': dev_label,
        'layers': n_layers,
        'kvDimPerLayer': kv_dim,
        'seqLen': int(ids.shape[1]),
        'simMatrixSample': [r[::2] for r in sim_matrix[::2]],  # 14x14 downsample
        'sweep': sweep,
    }
    out_path = ROOT / 'tools/kien-thuc/kv-compression-explainer/data/kv-compression.json'
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out_data, ensure_ascii=False, separators=(',', ':')) + '\n')
    print('Wrote', out_path)


if __name__ == '__main__':
    main()
