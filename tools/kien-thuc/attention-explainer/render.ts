import { explorer } from '../../_shared/o-ly/kit';
import { attention } from '../../_shared/o-ly/attention';
import { CAT } from './model';

explorer('attention-explainer', (ex) => attention(ex, {
  ...CAT,
  steps: [
    {
      title: { beginner: 'Mỗi chữ cầm ba tấm thẻ', engineer: 'Ba phép chiếu Q, K, V', expert: 'Ba vai trò tách rời' },
      text: {
        beginner: 'Thẻ hỏi ghi điều chữ ấy muốn tìm. Thẻ đáp ghi chữ ấy là gì. Thẻ ý ghi điều chữ ấy sẽ kể cho bạn khác nghe.',
        engineer: 'Mỗi token có một query, một key và một value, là ba phép chiếu tuyến tính của cùng một vector. Ở đây d = 2 để tính tay được.',
        expert: 'Tách Q khỏi K cho phép quan hệ bất đối xứng: “nó” tìm “mèo” không bắt “mèo” phải tìm “nó”. Cái giá là ba ma trận tham số cho mỗi head.',
      },
      focus: ['q', 'k', 'v'], select: ['q', 3, 0],
    },
    {
      title: { beginner: 'So thẻ hỏi với thẻ đáp', engineer: 'Tích vô hướng QKᵀ', expert: 'QKᵀ: nơi chi phí T² xuất hiện' },
      text: {
        beginner: 'Lấy thẻ hỏi của một hàng gặp thẻ đáp của một cột, như tra bảng cửu chương. Hợp nhau nhiều thì điểm cao.',
        engineer: 'Ô (i, j) nằm đúng chỗ hàng i của Q gặp cột j của Kᵀ. Năm token cho 25 tích vô hướng, tính cùng lúc bằng một phép nhân ma trận.',
        expert: 'Mọi cặp đều được chấm điểm, kể cả những cặp vô nghĩa. Đây là chỗ FlashAttention, sparse attention và linear attention cùng nhắm vào.',
      },
      focus: ['q', 'k', 's'], select: ['s', 3, 0], sweep: 's',
    },
    {
      title: { beginner: 'Đổi điểm thành phần trăm', engineer: 'Chia √d rồi softmax', expert: 'Softmax luôn phải chia hết 100%' },
      text: {
        beginner: 'Mỗi hàng có đúng 100% sự chú ý để chia. Chữ “nó” dành phần lớn cho chữ “Mèo”.',
        engineer: 'Softmax tính riêng từng hàng. Tắt ô “Chia cho √d” để thấy phân phối nhọn hẳn lên; khi d lớn, độ nhọn này làm gradient gần như bằng 0.',
        expert: 'Nhìn hàng “vì”: chẳng có gì đáng chú ý, nhưng nó vẫn phải phát đủ 100%. Trong mô hình thật phần thừa này dồn vào token đầu câu.',
      },
      focus: ['s', 'w'], select: ['w', 3, 0], sweep: 'w',
    },
    {
      title: { beginner: 'Lấy ý theo phần trăm', engineer: 'Trung bình có trọng số của V', expert: 'Chỉ trộn, không tính toán mới' },
      text: {
        beginner: 'Chú ý ai bao nhiêu thì lấy ý của người đó bấy nhiêu, rồi cộng lại thành tấm thẻ mới.',
        engineer: 'Đầu ra của mỗi hàng là tổ hợp lồi của các hàng trong V. Bấm một ô đầu ra để thấy cả hàng trọng số và cả cột value góp vào.',
        expert: 'Đầu ra tuyến tính theo V. Mọi tính phi tuyến nằm trong softmax; phần “suy nghĩ” còn lại phải nhờ MLP ngay sau đó.',
      },
      focus: ['w', 'v', 'o'], select: ['o', 3, 0], sweep: 'o',
    },
    {
      title: { beginner: '“Nó” đã biết mình là ai', engineer: 'Trước và sau attention', expert: 'Đọc trọng số có phải là hiểu mô hình?' },
      text: {
        beginner: 'Lúc đầu thẻ ý của “nó” chỉ có 1 điểm chất mèo. Sau khi nghe các bạn, thẻ mới có gần 4 điểm. Chữ “nó” giờ mang nghĩa “con mèo”.',
        engineer: 'Value của “nó” là (1; 0), đầu ra là khoảng (3,7; 0,4): biểu diễn đã nhận thông tin từ “Mèo”. Thử sửa key của “Mèo” thành 0 rồi xem “nó” mất phương hướng.',
        expert: 'Ở ví dụ này trọng số kể đúng câu chuyện vì số do người chọn. Trong mô hình thật, trọng số cao chưa chứng minh token đó gây ra kết quả.',
      },
      focus: ['v', 'w', 'o'], select: ['o', 3, 0],
    },
  ],
}));
