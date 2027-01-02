"""Chạy mọi khối ```python trong một bài và so kết quả in ra với ghi chú `# …` ở cuối dòng print.

    python scripts/check-article-code.py blog/src/content/posts/kien-thuc/nen-tang/gradient-descent.mdx

Mỗi khối chạy riêng trong một tiến trình mới. Khối có dòng đầu `# không chạy` được bỏ qua và liệt kê lại.
Thoát với mã 1 khi có khối lỗi hoặc có ghi chú không khớp.
"""
import re
import subprocess
import sys
from pathlib import Path

clean = lambda text: re.sub(r"\s+", "", text)


def check(path: Path) -> int:
    bad = 0
    blocks = re.findall(r"^```python[^\n]*\n(.*?)^```", path.read_text(encoding="utf-8"), re.S | re.M)
    for number, code in enumerate(blocks, 1):
        name = f"{path.stem}, khối {number}"
        if code.lstrip().startswith("# không chạy"):
            print(f"{name}: bỏ qua theo ghi chú")
            continue
        run = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=300)
        if run.returncode:
            bad += 1
            print(f"{name}: LỖI\n{run.stderr.strip()[-1200:]}")
            continue
        wanted = [m.group(1).strip() for m in re.finditer(r"^\s*print\(.*\)\s+#\s*(.+)$", code, re.M)]
        out, at = clean(run.stdout), 0
        for note in wanted:
            found = out.find(clean(note), at)
            if found < 0:
                bad += 1
                print(f"{name}: ghi chú không khớp: {note}\n  in ra: {run.stdout.strip()}")
                break
            at = found + len(clean(note))
        else:
            print(f"{name}: đạt, {len(wanted)} kết quả khớp")
    if not blocks:
        print(f"{path.stem}: không có khối python")
    return bad


if __name__ == "__main__":
    sys.exit(1 if sum(check(Path(arg)) for arg in sys.argv[1:]) else 0)
