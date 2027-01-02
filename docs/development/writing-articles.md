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

Bài mẫu: `gradient-descent.mdx` và `thu-nhieu-lan-pass-at-k.mdx`. Đọc hai bản dễ hiểu ấy trước khi viết.

- **Mỗi phần một ý.** Một phần `##` chỉ dạy đúng một điều mới, dài khoảng 80 tới 200 chữ. Thấy chữ “ngoài ra” là dấu hiệu phải tách phần.
- **Đi từng bước nhỏ, không nhảy cóc.** Trước khi dùng một phép tính, hãy làm nó với số thật. Mọi con số trong bảng phải có chỗ kể nó từ đâu ra.
- **Hỏi trước, trả lời sau.** Mỗi phần mở bằng câu hỏi mà phần trước vừa để lại (“Sao không thử hết?”, “Bước bao xa?”).
- **Một câu chuyện cho cả bài**, có tên người, có việc cụ thể. Ví dụ mới phải mọc ra từ câu chuyện cũ (trà sữa, rồi trà sữa có phí giao).
- **Cho tính tay.** Số nhỏ, cộng trừ nhân chia được, liệt kê được hết. Số phải khớp với hình.
- **Từ chuyên môn đến sau.** Người đọc hiểu ý đã, rồi mới nói “cái này gọi là…”, in đậm một lần, rồi nhắc lại trong `<Vocab>`.
- **Chốt lại.** Cuối mỗi phần có một `<Recap>` dài một, hai câu. Chỉ đọc các câu chốt cũng phải nhớ lại được cả bài.
- **Không bớt kiến thức.** Ý nào có ở bản kỹ thuật thì ở đây cũng có, bằng lời khác.
- Câu trung bình dưới 14 chữ, không câu nào quá 40 chữ. Nhiều nhất một công thức, đặt ở phần “Nhìn lại cả bài”.
- `<AskMore>` chứa ít nhất bốn cặp hỏi đáp cho những ý câu chuyện chưa kể tới.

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

## Độ dài

| Bản | Ít nhất | Thường là |
| --- | --- | --- |
| Dễ hiểu | 2.800 chữ | 3.300 tới 4.500, chia 17 tới 22 phần ngắn |
| Kỹ thuật | 2.000 chữ, chưa kể code và công thức | 2.300 tới 3.000, ít nhất hai khối code chạy được |
| Chuyên gia | 1.700 chữ | 2.000 tới 2.800 |

Dài ra bằng cách giải thích thêm một bước, thêm một ví dụ tính được, thêm một phép đo. Không dài ra bằng cách nói lại.

## Phiếu kiểm tra cuối bài

Mỗi bài có một tệp `blog/src/content/quizzes/<slug>.json` gồm ba bộ `beginner`, `engineer`, `expert`, mỗi bộ đúng 15 câu:

```json
{
  "q": "Câu hỏi?",
  "right": "Đáp án đúng",
  "why": "Vì sao đúng, một hoặc hai câu, có phép tính nếu câu hỏi cần tính.",
  "wrong": [["Đáp án sai", "Người chọn câu này đang nhầm ở đâu."], ["…", "…"]],
  "see": "Tựa đề của phần nên đọc lại, chép đúng nguyên văn"
}
```

- Đáp án đúng luôn viết ở `right`. Trang tự xếp thứ tự A, B, C.
- Đáp án sai phải là lỗi người ta hay mắc thật. Lời giải nói trúng chỗ nhầm, không chỉ nói “sai”.
- Đáp án đúng không được thường xuyên là câu dài nhất. Không dùng “tất cả đều đúng”.
- Câu hỏi trải khắp bài, ít nhất 7 phần khác nhau. Khoảng một phần ba là câu phải tính hoặc phải áp dụng vào tình huống mới.
- Bản dễ hiểu hỏi về câu chuyện. Bản kỹ thuật hỏi cách làm và cách dò lỗi. Bản chuyên gia hỏi cách phản biện và ra quyết định.
- Chữ thường, `mã` trong dấu nháy ngược, *nhấn* trong dấu sao. Không dùng HTML hay LaTeX; viết `λ`, `²`, `½` bằng ký tự.

Kiểm tra một bài: `cd blog && npm run check:article -- <slug>`. Lệnh này chạy cả các khối Python trong bài và so với ghi chú kết quả.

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
