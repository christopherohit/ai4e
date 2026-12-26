import { explorer, h, pct } from '../../_shared/o-ly/kit';
import { attention } from '../../_shared/o-ly/attention';
import { CAT } from '../attention-explainer/model';

const next = [...CAT.asking.slice(1), 'hết câu'];

explorer('causal-mask-explainer', (ex) => attention(ex, {
  ...CAT, causal: false, causalToggle: true, weightsOnly: true,
  tail: (weight) => {
    const el = h('div', { class: 'ex-plug ex-answer' });
    return {
      id: 'leak', el, title: { beginner: 'Phải đoán chữ này', engineer: 'Nhãn: token kế tiếp', expert: 'Nhãn và độ rò' },
      note: { beginner: 'nhìn thấy trước là gian lận', engineer: 'trọng số đặt lên đúng đáp án', expert: 'w(i, i+1)' },
      render: () => el.replaceChildren(...next.map((word, i) => {
        const peek = i + 1 < next.length ? weight(i, i + 1) : 0;
        return h('p', { class: peek > 0.001 ? 'bad' : 'ok' }, h('b', {}, word), h('span', {}, i + 1 === next.length ? '' : peek > 0.001 ? `lộ ${pct(peek)}` : 'kín'));
      })),
    };
  },
  steps: (control) => [
    {
      title: { beginner: 'Bài tập: đoán chữ tiếp theo', engineer: 'Bốn bài tập trong một câu', expert: 'Teacher forcing cần một điều kiện' },
      text: {
        beginner: 'Hàng “Mèo” phải đoán chữ “ngủ”. Hàng “ngủ” phải đoán chữ “vì”. Cứ thế, một câu cho ta nhiều bài tập cùng lúc.',
        engineer: 'Mỗi vị trí i học dự đoán token i + 1. Một lần chạy qua mạng cho T bài tập, nên huấn luyện rất nhanh.',
        expert: 'Huấn luyện song song T dự đoán chỉ hợp lệ nếu biểu diễn ở vị trí i không phụ thuộc bất kỳ token nào sau i.',
      },
      focus: ['q', 'k', 's', 'w', 'leak'], enter: () => control.causal(false), select: ['w', 0, 1],
    },
    {
      title: { beginner: 'Nhìn trộm đáp án', engineer: 'Không che thì đáp án bị lộ', expert: 'Loss đẹp, mô hình vô dụng' },
      text: {
        beginner: 'Khi chưa che gì, hàng “Mèo” dành 70% chú ý cho chữ “ngủ”. Mà “ngủ” chính là đáp án! Bạn ấy đang chép bài.',
        engineer: 'Ô (Mèo, ngủ) có trọng số 0,70. Mô hình chỉ cần chép token i + 1 là loss gần 0, nhưng lúc sinh văn bản thì token đó chưa tồn tại.',
        expert: 'Đây là rò rỉ nhãn. Dấu hiệu ngoài đời: perplexity huấn luyện thấp bất thường ngay từ những bước đầu, còn văn bản sinh ra thì vỡ.',
      },
      focus: ['w', 'leak'], enter: () => control.causal(false), select: ['w', 0, 1],
    },
    {
      title: { beginner: 'Úp giấy che phần phía sau', engineer: 'Cộng −∞ vào tam giác trên', expert: 'Che trước softmax, không phải sau' },
      text: {
        beginner: 'Mọi ô ở phía sau được ghi điểm “âm vô cùng”. Khi chia bánh, các ô ấy được đúng 0%.',
        engineer: 'S′ = S + M, với M(i, j) = −∞ khi j > i. Sau softmax, e^(−∞) = 0 nên các ô đó đúng bằng 0, và mỗi hàng vẫn cộng lại bằng 1.',
        expert: 'Nhân mặt nạ sau softmax thì mẫu số vẫn chứa điểm của tương lai: tổng hàng nhỏ hơn 1 và thông tin vẫn rò qua độ lớn của đầu ra.',
      },
      focus: ['s', 'w', 'leak'], enter: () => control.causal(true), select: ['s', 0, 1],
    },
    {
      title: { beginner: 'Bánh được chia lại', engineer: 'Phần còn lại tự chuẩn hoá', expert: 'Hàng đầu luôn dồn 100%' },
      text: {
        beginner: 'Phần của các ô bị che chia lại cho những ô còn thấy. Hàng “Mèo” chỉ còn thấy chính mình nên được trọn 100%.',
        engineer: 'Hàng 0 chỉ có một ô hợp lệ nên trọng số bằng 1 với mọi giá trị Q, K. Hàng cuối không bị che ô nào.',
        expert: 'Token đầu là token duy nhất mà mọi hàng đều được nhìn. Vì thế attention sink mọc lên đúng ở đó.',
      },
      focus: ['w', 'leak'], enter: () => control.causal(true), select: ['w', 0, 0], sweep: 'w',
    },
    {
      title: { beginner: 'Nhờ che mà viết nhanh hơn', engineer: 'KV cache là quà của mặt nạ', expert: 'Cái giá: mỗi token chỉ được đọc một chiều' },
      text: {
        beginner: 'Chữ cũ không bao giờ nhìn chữ mới, nên thẻ của chữ cũ không đổi. Máy cất chúng đi, khi viết thêm chữ chỉ cần tính một hàng mới.',
        engineer: 'Hàng i không phụ thuộc token sau i, nên K và V của các token cũ giữ nguyên khi câu dài thêm. Mỗi bước sinh chỉ tính hàng cuối cùng.',
        expert: 'Chữ “vì” không bao giờ được sửa nghĩa khi đã đọc xong “mệt”. Mô hình phải gánh việc hiểu lại ấy bằng các lớp sau và các token sau.',
      },
      focus: ['q', 'k', 's', 'w'], enter: () => control.causal(true), select: ['w', 4, 0],
    },
  ],
}));
