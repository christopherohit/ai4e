/** Lộ trình học: các chương xếp theo thứ tự nên đọc. Mỗi phần tử là id của một bài. */
export interface Chapter { title: string; intro: string; lessons: string[] }

export const LEARNING_PATH: Chapter[] = [
  { title: 'Máy học từ lỗi sai', intro: 'Đoán, chấm điểm, sửa một chút, rồi đoán lại.', lessons: ['gradient-descent', 'backprop-quy-tac-day-chuyen', 'batch-mini-batch-sgd', 'adamw-cap-nhat-co-bo-nho', 'ham-kich-hoat', 'khoi-tao-va-doi-xung'] },
  { title: 'Học thật hay học vẹt', intro: 'Kiểm tra xem mô hình hiểu bài hay chỉ thuộc đề.', lessons: ['bias-variance', 'l1-l2-regularization', 'chia-tap-theo-nhom', 'danh-gia-bo-phan-loai', 'p-value'] },
  { title: 'Máy đọc chữ', intro: 'Từ một câu văn đến những hàng số biết nhìn nhau.', lessons: ['tokenizer-bpe-tinh-tay', 'embedding-tra-bang', 'attention-qkv-tinh-tay', 'causal-mask-khong-nhin-tuong-lai', 'multihead-khong-phai-nhieu-phieu-bau', 'transformer-explainer'] },
  { title: 'Máy viết chữ', intro: 'Chọn từ tiếp theo, hết lần này đến lần khác.', lessons: ['cross-entropy-va-perplexity', 'teacher-forcing-va-sinh-tu-hoi-quy', 'temperature-va-lay-mau', 'mlm-va-next-token', 'distillation-hoc-phan-phoi'] },
  { title: 'Máy nhìn ảnh', intro: 'Từ ô vuông màu đến con mèo, và ngược lại.', lessons: ['cnn-explainer', 'vit-anh-thanh-token', 'contrastive-learning-hoc-tu-cap', 'diffusion-explainer', 'nerf'] },
  { title: 'Chạy nhanh, chạy rẻ', intro: 'Phục vụ mô hình lớn mà không cháy túi.', lessons: ['inference-engineering', 'paged-attention', 'quantization', 'lora-dora-pissa-vera-qlora', 'mixture-of-experts', 'speculative-decoding-eagle'] },
];
