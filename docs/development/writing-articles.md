# Viết bài: ba cách đọc trong một tệp

Mỗi bài là **một** tệp MDX chứa ba bản của cùng một chủ đề. Người đọc đổi bản bằng ba thẻ ở đầu bài; trang nhớ lựa chọn
và mở bài sau theo đúng cách đọc ấy. Không tách thành ba bài, không tạo ba URL.

| Thẻ trong MDX | Tên trên trang | Viết cho ai | `?doc=` |
| --- | --- | --- | --- |
| `<Beginner>` | Dễ hiểu | học sinh tiểu học, hoặc người lớn chưa từng nghe tới chủ đề | `de-hieu` |
| `<Engineer>` | Kỹ thuật | người sẽ viết code với thứ này | `ky-thuat` |
| `<Expert>` | Chuyên gia | người phải quyết định có dùng hay không, và nghiên cứu tiếp ở đâu | `chuyen-gia` |

Bài thiếu cả ba thẻ vẫn chạy được: trang ghi “Bài này mới có bản kỹ thuật”. Bài mới phải có đủ ba.

## Khung một bài

```mdx
---
title: "Attention tính bằng tay: chữ “nó” tìm ra con mèo như thế nào?"
short: "Attention Q, K, V"        # tên ngắn trong lộ trình và phần đọc thêm
description: "…"                   # tối đa 200 ký tự
category: kien-thuc
topic: xu-ly-ngon-ngu
tags: ['Attention', 'Transformer']
viz: attention-explainer           # bỏ dòng này nếu bài không có hình
cover: ../../../../assets/covers/….webp
order: 4
date: 2026-10-20
---

<Beginner>

## Tựa đề là một câu chuyện, không phải thuật ngữ

…

<Try step={2}>Chỗ này mở đúng bước 2 của hình phía trên.</Try>

<mark>Một câu mang về nhà.</mark>

## Hỏi thêm một chút

<AskMore items={[
  ['Câu hỏi mà một bạn nhỏ sẽ hỏi?', 'Lời đáp hai, ba câu. Kể nốt điều câu chuyện chưa kịp kể.'],
]} />

<Vocab words={[
  ['Từ mới', 'Giải nghĩa bằng lời thường.'],
]} />

<QuizCheck question="…" options={[
  { label: '…', feedback: 'Vì sao chưa đúng.' },
  { label: '…', correct: true, feedback: 'Vì sao đúng.' },
]} />

</Beginner>

<Engineer>

## Công thức

…

## Tên gọi chuẩn để tra tiếp

<Terms items={[
  ['copy-on-write', 'Khối dùng chung chỉ được sao ra khi có người sắp ghi vào.'],
]} />

<SeeAlso items={[{ id: 'slug-bai-khac', why: 'Vì sao nên đọc tiếp bài đó.' }]} />

**Nguồn gốc:** [Tên bài báo](https://arxiv.org/abs/…)

</Engineer>

<Expert>

## Luận điểm

<Verdict good={['…']} bad={['…']} use="…" avoid="…" />

## Những chỗ chưa ổn

## Nên tối ưu ở đâu

## Góc nhìn dài hạn

<SeeAlso title="Đào sâu" items={[…]} />

</Expert>
```

Ảnh bìa hiện trên thẻ bài trong khung 16:9, rộng tối đa 1600 px, định dạng WebP. Ảnh lệch khuôn bị xén hai bên: khai báo cách đặt ở `blog/src/lib/covers.ts` để không mất chữ.

Các thẻ trên có sẵn trong mọi bài, không cần `import`. Thẻ `<Beginner>`, `</Beginner>`… phải đứng một mình ở đầu dòng.
Không đặt chữ nào ngoài ba thẻ.

## Bản dễ hiểu

- **Không bớt kiến thức.** Ý nào có ở bản kỹ thuật thì ở đây cũng phải có, bằng lời khác. Dễ hơn, không phải ngắn hơn.
- Mở bằng một tình huống có người thật việc thật. Dùng một hình ảnh xuyên suốt bài, đừng đổi ví dụ giữa chừng.
- Câu ngắn, mỗi câu một ý. Số nhỏ, tính được bằng tay, và phải khớp với số trong hình.
- Từ chuyên môn xuất hiện *sau* khi người đọc đã hiểu ý, in đậm một lần, rồi nhắc lại trong `<Vocab>`.
- Nhiều nhất một công thức, đặt ở cuối, khi người đọc vừa tự tay làm xong nó.
- `<AskMore>` chứa ít nhất bốn cặp hỏi đáp, cho những ý của bản kỹ thuật và bản chuyên gia mà câu chuyện chính chưa kể tới.
  Đây là chỗ giữ lời hứa “không bớt kiến thức”: đọc lại hai bản kia, ý nào chưa có thì viết thành một câu hỏi.

## Bản kỹ thuật

- Công thức kèm kích thước tensor, rồi code chạy được. Dòng ghi chú kết quả trong code phải là kết quả đã chạy thật.
- Nhìn cùng một thứ từ vài phía: xác suất, hình học, phần cứng, lịch sử…
- “Lỗi hay gặp” là lỗi có thật, kèm cách nhận ra.
- `<Terms>` ghi ít nhất sáu tên gọi chuẩn (thường là tiếng Anh) kèm một dòng nghĩa. Trong lời văn ta nói tiếng Việt, nên đây là chỗ
  người làm nghề lấy đúng từ để tra tiếp. Cột tên của `<Terms>` và `<Vocab>` được đưa vào ô tìm kiếm của trang.
- `<SeeAlso>` nối sang kiến thức liên quan, mỗi dòng nói rõ vì sao nên đọc.

## Bản chuyên gia

- Nêu một luận điểm có thể bị phản bác. Chỉ ra ưu, nhược, và điều kiện để dùng.
- Mỗi chỗ chưa ổn phải dựa trên bài báo có thật (kèm liên kết) hoặc số đo của chính trang này. Không chắc thì không viết.
- Bảng “Nên tối ưu ở đâu” có cột “Đo bằng gì”: đề xuất không đo được thì chưa phải đề xuất.
- Viết ở ngôi “tôi” của bài viết. Không giả giọng, không đặt lời vào miệng một nhà khoa học có thật.

## Văn phong chung

Số theo kiểu Việt Nam: `0,95`, `50.257`. Không dùng từ quảng cáo (“cực kỳ mạnh mẽ”, “đột phá”). Không viết hoa toàn bộ.
Trong MDX không để `{`, `}` hay `<` trần trong câu chữ; trong công thức dùng `\lt`.

Công thức: chữ Việt để trong `\text{…}`, dấu sẽ tự liền vào chữ. Công thức đặt riêng dòng tự xuống dòng trên màn hẹp, theo thứ
tự: giữa hai vế cách nhau bằng `\quad` hay `\qquad`, rồi trước dấu bằng, rồi trước dấu cộng, không bao giờ trong ngoặc. Bảng
`aligned` và `cases` thì không tự ngắt được, nên mỗi dòng giữ dưới chừng 40 ký hiệu. Cách làm nằm ở `blog/src/lib/rehype-formulas.mjs`.

## Kiểm tra

```sh
cd blog
npm test          # tests/unit/reading-modes.test.ts kiểm tra cấu trúc ba bản và mọi liên kết đọc thêm
npm run check
npm run build && npx astro preview --port 4322 &
npm run check:figures -- ten-bai   # đi hết các bước của hình ở 390px và 1280px, báo chữ bị cắt, chồng nhau hay quá bé
npm run dev       # xem cả ba bản, nền sáng, nền tối, và màn hình điện thoại
```
