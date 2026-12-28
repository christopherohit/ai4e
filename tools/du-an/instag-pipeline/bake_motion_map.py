"""Rút gọn số đo của mô hình InsTaG đã huấn luyện thành motion-map.json cho phần 3 và 4 của hình.

Chạy: python tools/du-an/instag-pipeline/bake_motion_map.py   (cần numpy)
Đầu vào: tools/_shared/radiance/data/trained/{instag,clip}. Mỗi tệp proj-*.f16 ghi (x0, y0, x1, y1) của từng Gaussian
trên ảnh 450 × 450, trước và sau khi mạng chuyển động đẩy nó. Không chạy lại mô hình.
"""
import json
from pathlib import Path

import numpy as np

here = Path(__file__).resolve().parent
data = here.parents[1] / '_shared/radiance/data/trained'
meta = json.loads((data / 'instag/meta.json').read_text())
clip = json.loads((data / 'clip/signals.json').read_text())
frames = [frame['index'] for frame in meta['frames']]


def projected(branch, count):
    rows = [np.fromfile(data / f'instag/proj-{branch}-{frame:04d}.f16', np.float16).astype(np.float32).reshape(count, 4) for frame in frames]
    return np.stack(rows)


face, mouth = projected('face', meta['faceCount']), projected('mouth', meta['mouthCount'])
push, inner = face[:, :, 2:] - face[:, :, :2], mouth[:, :, 2:] - mouth[:, :, :2]
x, y = face[0, :, 0], face[0, :, 1]                       # chỗ đứng lúc nghỉ, theo máy ảnh của khung hình đầu
au = np.array([clip['mouth'][frame] for frame in frames])  # độ mở môi do OpenFace đo
wide, shut = au >= .9, au <= .05

lips = (x > 175) & (x < 242)
upper, lower = lips & (y > 282) & (y < 299), lips & (y >= 300) & (y < 325)
regions = [
    ('Trán', y < 170), ('Mắt', (y >= 170) & (y < 225)), ('Mũi, má', (y >= 225) & (y < 325) & ~upper & ~lower),
    ('Môi trên', upper), ('Môi dưới', lower), ('Cằm', y >= 325),
]


def stats(name, mask):
    """Trung bình độ nhích theo chiều dọc lúc mở miệng trừ lúc ngậm, kèm sai số chuẩn và tương quan với AU25."""
    series = push[:, mask, 1].mean(1)
    gap = series[wide].mean() - series[shut].mean()
    error = np.sqrt(series[wide].var(ddof=1) / wide.sum() + series[shut].var(ddof=1) / shut.sum())
    return {'name': name, 'count': int(mask.sum()), 'mean': round(float(gap), 2), 'error': round(float(error), 2),
            'r': round(float(np.corrcoef(series, au)[0, 1]), 2)}


region_of = np.zeros(len(x), int)
for index, (_, mask) in enumerate(regions):
    region_of[mask] = index
change = push[wide].mean(0)[:, 1] - push[shut].mean(0)[:, 1]
keep = np.arange(0, len(x), 2)                            # vẽ một nửa số hạt cho nhẹ trang; số thống kê dùng đủ
points = np.stack([np.round(x[keep] * 2), np.round(y[keep] * 2), np.round(change[keep] * 10), region_of[keep]], 1).astype(int)

lip_gap = push[:, lower, 1].mean(1) - push[:, upper, 1].mean(1)
rest = mouth[0, :, 1]
low = rest >= np.median(rest)
teeth_gap = inner[:, low, 1].mean(1) - inner[:, ~low, 1].mean(1)
out = {
    'frames': frames, 'open': int(wide.sum()), 'shut': int(shut.sum()),
    'regions': [stats(*region) for region in regions],
    'points': points.ravel().tolist(),
    'lipGap': [round(float(v), 2) for v in lip_gap], 'teethGap': [round(float(v), 2) for v in teeth_gap], 'au25': au.tolist(),
    'gapCorrelation': round(float(np.corrcoef(lip_gap, teeth_gap)[0, 1]), 2),
}
(here / 'motion-map.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(json.dumps({key: value for key, value in out.items() if key != 'points'}, ensure_ascii=False, indent=1))
