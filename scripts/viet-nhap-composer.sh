#!/usr/bin/env bash
# Cho Composer 2.5 (Cursor CLI) viết nháp từng bài, mỗi bài một commit trên nhánh nhap-composer. Không tự đẩy lên GitHub.
#   scripts/viet-nhap-composer.sh 3                 viết 3 bài đầu tiên chưa có phiếu kiểm tra
#   scripts/viet-nhap-composer.sh bias-variance svm viết đúng các bài này
#   MODEL=… scripts/viet-nhap-composer.sh 3         đổi mô hình
# Composer được quyền sửa tệp và chạy lệnh trong thư mục này mà không hỏi lại (cờ --force), nên hãy chạy trong một bản clone sạch.
set -euo pipefail
cd "$(dirname "$0")/.."

MODEL="${MODEL:-composer-2.5}"
BRANCH="nhap-composer"
todo() {
  find blog/src/content/posts -name '*.mdx' | sort | while read -r file; do
    slug="$(basename "$file" .mdx)"
    [ -f "blog/src/content/quizzes/$slug.json" ] || echo "$slug"
  done
}
if [ "$#" -eq 0 ]; then echo "Còn $(todo | wc -l | tr -d ' ') bài chưa viết lại. Ví dụ: $0 3"; exit 0; fi

CLI="$(command -v cursor-agent || command -v agent || true)"
[ -n "$CLI" ] || { echo "Không thấy Cursor CLI (cursor-agent). Cài đặt rồi chạy: cursor-agent login"; exit 1; }
[ "$(git branch --show-current)" = "$BRANCH" ] || { echo "Hãy đứng ở nhánh $BRANCH: git switch -c $BRANCH"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Thư mục còn thay đổi chưa commit. Commit hoặc cất đi rồi chạy lại."; exit 1; }
[ -d blog/node_modules ] || (cd blog && npm ci)

case "$1" in *[!0-9]*) slugs="$*" ;; *) slugs="$(todo | sed -n "1,${1}p")" ;; esac

for slug in $slugs; do
  file="$(find blog/src/content/posts -name "$slug.mdx" | head -n 1)"
  [ -n "$file" ] || { echo "Không có bài $slug"; exit 1; }
  echo; echo "== $slug"
  prompt="Làm đúng theo docs/development/composer-brief.md cho bài $file (slug: $slug)."
  ok=no
  for round in 1 2 3; do
    "$CLI" -p --force --trust --model "$MODEL" --output-format text "$prompt" </dev/null
    if (cd blog && npm run --silent check:article -- "$slug") > /tmp/kiem-"$slug".txt 2>&1; then ok=yes; break; fi
    prompt="Bài $file (slug: $slug) chưa qua bộ kiểm tra. Theo docs/development/composer-brief.md, chỉ sửa bài, phiếu và sổ duyệt của bài này. Kết quả kiểm tra: $(tail -c 6000 /tmp/kiem-"$slug".txt)"
  done
  # Chỉ nhận ba tệp được giao.
  for made in "$file" "blog/src/content/quizzes/$slug.json" "docs/drafts/$slug.md"; do [ ! -e "$made" ] || git add -- "$made"; done
  if [ -n "$(git diff --name-only; git ls-files --others --exclude-standard)" ]; then
    echo "Composer còn đụng tới các tệp sau. Tôi dừng ở đây để bạn xem, chưa xoá gì:"; git diff --name-only; git ls-files --others --exclude-standard; exit 1
  fi
  [ "$ok" = yes ] && note="nháp" || note="nháp, chưa qua kiểm tra"
  if git diff --cached --quiet; then echo "Composer không sửa gì ở bài này."; else git commit -q -m "$note: $slug"; echo "Đã lưu ($note)."; fi
done
echo; echo "Xong. Xem lại bằng git log, rồi đẩy lên: git push -u origin $BRANCH"
