# Giao việc cho Composer: viết dài một bài và làm phiếu kiểm tra

Bạn sửa **một** bài có sẵn của trang AI4E và tạo phiếu kiểm tra cho nó. Viết tiếng Việt. Người duyệt sẽ kiểm từng con số.

## Đọc trước, theo thứ tự

1. `docs/development/writing-articles.md`: toàn bộ luật viết, độ dài và định dạng phiếu.
2. Hai bài mẫu, đọc hết, nhất là phần `<Beginner>`:
   `blog/src/content/posts/kien-thuc/nen-tang/gradient-descent.mdx` và
   `blog/src/content/posts/kien-thuc/toi-uu-llm/thu-nhieu-lan-pass-at-k.mdx`.
3. Phiếu mẫu: `blog/src/content/quizzes/gradient-descent.json`.
4. Bài được giao, và hình của nó trong `tools/` (trường `viz` ở đầu bài): `model.ts` cho biết những con số mà hình hiện ra.

## Việc phải làm

- Viết lại cả ba phần `<Beginner>`, `<Engineer>`, `<Expert>` cho dài và kỹ theo luật. Phần dễ hiểu gần như viết mới: mỗi phần một ý, tính tay từng bước, `<Recap>` cuối mỗi phần.
- Giữ nguyên phần đầu tệp (title, slug, viz, cover, order, date), các thẻ `<Try step={…}>` đang đúng, và mọi liên kết nguồn đang có.
- Tạo `blog/src/content/quizzes/<slug>.json`, ba bộ, mỗi bộ 15 câu.
- Tạo `docs/drafts/<slug>.md`, sổ cho người duyệt: mỗi con số *mới* kèm phép tính hoặc đoạn code sinh ra nó; mỗi câu khẳng định *mới* kèm nguồn; những chỗ bạn không chắc.

## Không được làm

- Không bịa số đo, tên bài báo, tác giả, mã arXiv hay trích dẫn. Chỉ dùng nguồn đã có trong bài. Nếu cần nguồn mới thì ghi vào sổ duyệt, không đưa vào bài.
- Không viết kết quả vào ghi chú của code khi chưa chạy đoạn code ấy.
- Không bớt ý nào đang có trong bài.
- Không sửa tệp nào khác: không đụng component, CSS, kiểm thử, hình, bài khác. Không cài gói. Không chạy `git`.
- Không dùng từ quảng cáo, không viết hoa cả từ để nhấn, không để `{`, `}`, `<` trần trong câu chữ.

## Xong khi

`cd blog && npm run check:article -- <slug>` báo đạt. Lỗi ở đâu thì sửa bài hoặc phiếu ở đó, không sửa bộ kiểm tra.
