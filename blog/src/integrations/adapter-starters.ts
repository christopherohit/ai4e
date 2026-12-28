/** Câu hỏi và một câu chỉ dẫn đặt trên mỗi công cụ gốc của Polo Club. */
const starters: Record<string, readonly [question: string, hint: string]> = {
  'transformer-explainer': ['GPT-2 đoán chữ tiếp theo thế nào?', 'Chọn câu ở nút “Ví dụ”. Bấm vào Embedding, Attention, MLP hoặc Probabilities để mở phần bên trong.'],
  'diffusion-explainer': ['Stable Diffusion thật vẽ ra sao?', 'Công cụ Diffusion Explainer: 13 câu dặn, ba seed, bốn mức bám câu dặn, ảnh đã tính sẵn qua 50 bước.'],
  ganlab: ['Bộ sinh có vẽ theo kịp hình mẫu không?', 'Chọn một hình mẫu, bấm nút chạy, rồi xem đám điểm tím bò dần về đám điểm xanh.'],
  dodrio: ['Mỗi đầu attention để ý điều gì?', 'Mỗi hình tròn ở bảng bên phải là một đầu. Bấm vào một hình để xem đầu ấy nối những chữ nào với nhau.'],
  fairvis: ['Điểm chung cao, nhưng nhóm nào đang bị đoán sai?', 'Chọn bộ UCI Adult, rồi so từng nhóm trên cùng một chỉ số.'],
  viscuit: ['Cùng một bộ phân loại ảnh, nhóm nào hay bị đoán nhầm?', 'Chọn một hàng ảnh trong danh sách nhóm có hiệu suất thấp. Hai bảng nhầm lẫn bên dưới đổi theo.'],
  energyvis: ['Cùng lượng điện, vì sao phát thải khác nhau?', 'Giữ nguyên mô hình, bấm vào một bang khác trên bản đồ và nhìn đường phát thải đổi theo.'],
};
export const starterFor = (slug: string) => (Object.hasOwn(starters, slug) ? starters[slug] : undefined);
