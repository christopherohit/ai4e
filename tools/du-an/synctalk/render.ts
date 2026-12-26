import { talkingView } from '../../_shared/radiance/talking-view';
import type { Explanations, LabView, Root, ViewContext } from '../../_shared/radiance/lab-core';

// The baked talking-head view (real test clip, AU/RMS signals, model outputs) is shared with the other talking-head
// project; what differs per project is the explanation of each step and the data folder chosen by mode.
export const explanations: Explanations = [
  { level: 1, formula: 'f<sub>a</sub> = AVE(âm thanh), e = AU45',
    name: { beginner: 'Nghe', engineer: 'Tín hiệu' }, title: { beginner: 'Nghe rồi mới mở miệng', engineer: 'Tín hiệu điều khiển', expert: 'Tách môi khỏi phần còn lại' },
    text: { beginner: 'Máy đổi tiếng nói thành một hàng số cho từng khoảnh khắc. Thêm một số nữa cho biết lúc nào chớp mắt.', engineer: 'Bộ mã hoá âm thanh và hình ảnh cho đặc trưng f_a; AU45 đo bằng OpenFace điều khiển vùng mắt.', expert: 'Đặc trưng âm thanh được học chung với hình môi nên bám môi tốt. Biểu cảm ngoài miệng vẫn phải lấy từ nguồn khác.' } },
  { level: 2, formula: 'F(x, f<sub>a</sub>, e) → (σ, c)',
    name: { beginner: 'Tra bản đồ', engineer: 'Ba mặt phẳng' }, title: { beginner: 'Khuôn mặt cất trong ba tấm bản đồ', engineer: 'Ba mặt phẳng băm', expert: 'Đổi bộ nhớ lấy tốc độ' },
    text: { beginner: 'Mỗi điểm trên đầu được tra trên ba tấm bản đồ: nhìn từ trước, từ bên và từ trên. Ghép ba câu trả lời với tiếng nói thì biết điểm ấy màu gì.', engineer: 'Điểm 3D chiếu lên ba lưới băm 2D, ghép đặc trưng với f_a và e, rồi qua một MLP nhỏ.', expert: 'Ba mặt phẳng bớt va chạm băm so với lưới 3D. Bù lại, mọi điểm có cùng hình chiếu trên một mặt phải dùng chung đặc trưng của mặt ấy.' } },
  { level: 3, formula: 'αᵢ = 1 − e<sup>−σᵢδᵢ</sup>',
    name: { beginner: 'Dừng ở da', engineer: 'Mẫu trên tia' }, title: { beginner: 'Chỉ da mới chắn ánh sáng', engineer: 'Mẫu trên tia', expert: 'Bề mặt sắc tới đâu?' },
    text: { beginner: 'Bấm vào khuôn mặt. Sợi chỉ đi từ máy ảnh qua điểm ấy. Hầu hết chỗ dừng là không khí, tới da mới có hạt chắn nhiều.', engineer: 'Chỉ các mẫu sát bề mặt có α đáng kể.', expert: 'Bấm vào má, rồi vào mép tóc, và so khoảng Δt chứa 90% trọng số ở bước sau.' } },
  { level: 4, formula: 'C = Σ Tᵢ·αᵢ·cᵢ',
    name: { beginner: 'Gom và ghép', engineer: 'Dựng khung hình' }, title: { beginner: 'Gom màu rồi ghép vào người', engineer: 'Ghép đầu với thân và nền', expert: 'Chỗ nối là chỗ lộ' },
    text: { beginner: 'Gom màu dọc từng sợi chỉ thì ra cái đầu đang nói. Dán nó lên phần vai và nền là xong một khung hình.', engineer: 'Kết xuất thể tích cho vùng đầu; thân và nền trộn vào theo alpha.', expert: 'Viền cổ là nơi hai nguồn gặp nhau. PSNR trên cả khung hình gần như không nhìn thấy lỗi ở đó.' } },
];

export function createView(root: Root, context: ViewContext): Promise<LabView> { return talkingView(root, context, (stage) => explanations[stage].level); }
