import { talkingView } from '../../_shared/radiance/talking-view';
import type { Explanations, LabView, Root, ViewContext } from '../../_shared/radiance/lab-core';

// The baked talking-head view (real test clip, AU/RMS signals, model outputs) is shared with the other talking-head
// project; what differs per project is the explanation of each step and the data folder chosen by mode.
export const explanations: Explanations = [
  { level: 1, formula: 'θ = {μ, s, q, α, màu}',
    name: { beginner: 'Mặt lúc nghỉ', engineer: 'Tư thế chuẩn' }, title: { beginner: 'Khuôn mặt lúc chưa nói', engineer: 'Tư thế chuẩn', expert: 'Tách mặt và miệng bằng tay' },
    text: { beginner: 'Khuôn mặt được dựng từ 10.546 hạt màu, khoang miệng thêm 858 hạt.', engineer: '10.546 Gaussian cho mặt, 858 cho khoang miệng, ở tư thế trung tính.', expert: 'Khoang miệng bị môi che lúc ngậm nên có nhánh riêng. Cách tách thủ công này hợp với khuôn mặt, khó mở rộng ra cả cơ thể.' } },
  { level: 1, formula: 'Δμ = M(μ, f<sub>a</sub>, AU)',
    name: { beginner: 'Tiếng nói đẩy hạt', engineer: 'Trường chuyển động' }, title: { beginner: 'Tiếng nói đẩy các hạt', engineer: 'Dịch chuyển theo âm thanh', expert: 'Học trước trên năm người' },
    text: { beginner: 'Nghe thấy gì, máy tính xem từng hạt phải xê dịch đi đâu. Các vạch trên mặt là hướng đẩy, đã phóng to cho dễ nhìn.', engineer: 'Mạng chuyển động nhận f_a và AU, trả về Δμ cho từng Gaussian ở mỗi khung hình.', expert: 'Phần chuyển động chung được học trước từ 5 người, nên người mới chỉ cần 10 giây video. Thói quen riêng của người ấy có thể bị làm phẳng.' } },
  { level: 1, formula: 'I<sub>mặt</sub>, A<sub>mặt</sub>; I<sub>miệng</sub>, A<sub>miệng</sub>',
    name: { beginner: 'Vẽ hai phần', engineer: 'Hai nhánh' }, title: { beginner: 'Vẽ mặt riêng, miệng riêng', engineer: 'Hai nhánh kết xuất' },
    text: { beginner: 'Mỗi phần kèm một tấm mặt nạ: chỗ trắng là đặc, chỗ đen là trong suốt. Đổi mục “Đang xem” để nhìn từng mặt nạ.', engineer: 'Mỗi nhánh cho ảnh màu và alpha. Đổi lớp hiển thị để xem riêng từng alpha.' } },
  { level: 1, formula: 'I = I<sub>mặt</sub> + I<sub>miệng</sub>·(1 − A<sub>mặt</sub>)',
    name: { beginner: 'Ghép lại', engineer: 'Ghép' }, title: { beginner: 'Đặt mặt lên trên miệng', engineer: 'Ghép theo alpha' },
    text: { beginner: 'Miệng nằm dưới, mặt phủ lên trên. Môi mở tới đâu thì thấy bên trong tới đó.', engineer: 'Nhánh miệng chỉ hiện ở nơi alpha của mặt nhỏ hơn 1.' } },
];

export function createView(root: Root, context: ViewContext): Promise<LabView> { return talkingView(root, context, (stage) => explanations[stage].level); }
