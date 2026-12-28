import { explorer, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { Plane } from '../../_shared/o-ly/parts';
import { INITS, pass, train } from './model';

type Kind = keyof typeof INITS;
explorer('initialization-explainer', (ex) => {
  let kind: Kind = 'same', net = INITS.same(), steps = 0, losses = [pass(net).loss];
  const reset = (next: Kind) => { kind = next; net = INITS[next](); steps = 0; losses = [pass(net).loss]; };
  const learn = (n: number) => { const run = train(net, n); net = run.net; steps += n; losses = [...losses, ...run.losses.slice(1), pass(net).loss]; };
  const twin = () => net.W[0].every((w, j) => Math.abs(w - net.W[1][j]) < 1e-9);
  const css = (name: string) => `var(--${name})`;
  const plane = new Plane(600, 300, [0, 400], [0, 1], undefined, 'Sai số theo số bước học');
  const chart: CustomBlock = {
    id: 'loss', el: plane.el as unknown as HTMLElement, wide: true, from: [], title: { beginner: 'Sai số sau mỗi bước', engineer: 'MSE theo bước', expert: 'MSE theo bước' },
    render: () => {
      const span = Math.max(400, losses.length - 1);
      plane.clear().axes([0, 100, 200, 300, 400], [0, 0.25, 0.5, 0.75, 1], 'bước học', '', (v) => String(Math.round(v * span / 400)));
      plane.line([[0, 0.25], [400, 0.25]], css('color-muted'), 1.5, { 'stroke-dasharray': '5 5' });
      plane.text('đoán bừa 0,5 cho mọi câu', 396, 0.25, { dy: -7, 'text-anchor': 'end' });
      plane.line(losses.map((l, i) => [i / span * 400, Math.min(1, l)] as const), css('pen'));
      plane.dot((losses.length - 1) / span * 400, Math.min(1, losses.at(-1)!), 6, css('pen'));
    },
  };
  const names = ['nơ-ron 1', 'nơ-ron 2'], inputs = ['x₁', 'x₂', 'lệch'];
  const same = () => (twin() ? 'Hai hàng <b>giống hệt</b> nhau.' : 'Hai hàng <b>đã khác</b> nhau.');
  ex.graph([
    { id: 'W', tone: 'div', title: { beginner: 'Trọng số của hai bạn', engineer: 'W: 2 × 3', expert: 'W: 2 × 3' }, note: { beginner: 'mỗi hàng là một nơ-ron', engineer: 'hàng là nơ-ron, cột là đầu vào', expert: 'hoán vị hai hàng không đổi hàm số' }, rows: () => names, cols: () => inputs, value: (i, j) => net.W[i][j], shade: (x) => Math.min(1, Math.abs(x) / 2), edit: (i, j, x) => { net.W[i][j] = x; losses = [pass(net).loss]; steps = 0; },
      trace: (i, j) => ({ uses: [['W', [[1 - i, j]]]], calc: { beginner: `${names[i]}, ${inputs[j]}: <mark>${vn(net.W[i][j], 3)}</mark>. Nơ-ron kia ở cùng chỗ: ${vn(net.W[1 - i][j], 3)}. ${same()}`, engineer: `W = <mark>${vn(net.W[i][j], 4)}</mark>, hàng kia ${vn(net.W[1 - i][j], 4)}. ${same()}`, expert: `${same()} ${twin() ? 'Mạng rộng 2 nơ-ron nhưng chỉ có sức biểu diễn của 1.' : 'Mỗi nơ-ron giờ là một hàm riêng.'}` } }) },
    { id: 'G', tone: 'div', title: { beginner: 'Lời nhắc sửa', engineer: '∂L/∂W', expert: '∂L/∂W' }, note: { beginner: 'số được trừ đi ở bước tới', engineer: 'gradient lúc này', expert: 'cùng hàng W thì cùng hàng gradient' }, rows: () => 2, cols: () => inputs, where: (i, j) => `${names[i]}, ${inputs[j]}`, value: (i, j) => pass(net).gW[i][j], shade: (x) => Math.min(1, Math.abs(x) * 2),
      trace: (i, j) => ({ uses: [['W', [[i, 0], [i, 1], [i, 2]]], ['U', [[0, i]]]], calc: { beginner: twin() ? 'Hai nơ-ron nhìn cùng dữ liệu, có cùng số, nên bị nhắc sửa y hệt. Sửa xong vẫn y hệt.' : 'Hai nơ-ron đang làm hai việc khác nhau, nên mỗi bạn được nhắc sửa một kiểu.', engineer: `∂L/∂W = Σ e · U<sub>k</sub> · (1 − h<sub>k</sub>²) · x = <mark>${vn(pass(net).gW[i][j], 4)}</mark>. Công thức chỉ chứa W và U của chính nơ-ron đó.`, expert: twin() ? 'Điểm bất động của phép hoán vị: gradient descent bảo toàn mọi đối xứng của hàm loss mà điểm xuất phát có.' : `Giá trị <mark>${vn(pass(net).gW[i][j], 4)}</mark>. Đối xứng đã vỡ thì độ chênh giữa hai hàng thường lớn dần.` } }) },
    { id: 'U', tone: 'v', from: [], title: { beginner: 'Tiếng nói của mỗi bạn', engineer: 'U: 1 × 2', expert: 'U: 1 × 2' }, note: { beginner: 'nhân với câu trả lời của nó', engineer: 'trọng số đầu ra', expert: 'cũng phải khác nhau' }, rows: () => 1, cols: () => ['nơ 1', 'nơ 2'], value: (_, k) => net.U[k], shade: (x) => Math.min(1, Math.abs(x) / 2), trace: (_, k) => ({ uses: [], calc: { beginner: `Câu trả lời của ${names[k]} được nhân với <mark>${vn(net.U[k], 3)}</mark> trước khi cộng lại.`, engineer: `U<sub>${k + 1}</sub> = <mark>${vn(net.U[k], 4)}</mark>. Nếu U = 0 cho mọi nơ-ron thì gradient về W cũng bằng 0.`, expert: 'Khởi tạo U = 0 riêng lớp cuối là hợp lệ và hay dùng; khởi tạo 0 ở cả hai lớp thì mọi tích đều bằng 0.' } }) },
    chart,
  ], [['W'], ['G'], ['U'], ['loss']]);
  const pick = ex.choice<Kind>({ beginner: 'Lúc đầu cho số', engineer: 'Khởi tạo', expert: 'Khởi tạo' }, [['same', 'giống hệt nhau'], ['zero', 'toàn số 0'], ['random', 'bốc thăm']], 'same', reset);
  ex.button('Học 1 bước', () => learn(1));
  ex.button('Học 200 bước', () => learn(200));
  const use = (next: Kind, n = 0) => { reset(next); pick.set(next); if (n) learn(n); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Hai bạn sinh đôi', engineer: 'Hai hàng trọng số bằng nhau', expert: 'Xuất phát trên trục đối xứng' }, text: { beginner: 'Hai nơ-ron được phát cùng một bộ số. Chúng nhìn cùng một bài, nên trả lời y như nhau.', engineer: 'W₁ = W₂ và U₁ = U₂ thì h₁ = h₂ với mọi đầu vào, nên gradient của hai hàng cũng bằng nhau.', expert: 'Loss bất biến khi hoán vị nơ-ron. Tập W₁ = W₂ là tập bất động của phép hoán vị, và gradient flow không bao giờ rời tập đó.' }, focus: ['W', 'G', 'U'], enter: () => use('same'), select: ['G', 0, 0] },
    { title: { beginner: 'Học mãi vẫn giống nhau', engineer: '400 bước sau', expert: 'Rộng 2, sức mạnh 1' }, text: { beginner: 'Sửa giống nhau thì vẫn giống nhau. Hai bạn mà chỉ làm được việc của một bạn, nên bài XOR không bao giờ giải xong.', engineer: 'Sai số mắc lại quanh 0,18; học tới 1.000 bước vẫn còn 0,17. XOR cần ít nhất hai nơ-ron khác nhau.', expert: 'Mạng rộng một nghìn nơ-ron khởi tạo như thế này cũng chỉ tương đương một nơ-ron. Tăng độ rộng không cứu được.' }, enter: () => use('same', 400), select: ['W', 0, 0] },
    { title: { beginner: 'Toàn số 0 còn tệ hơn', engineer: 'Khởi tạo 0: gradient bằng 0', expert: 'Điểm yên ngựa hoàn hảo' }, text: { beginner: 'Mọi số bằng 0 thì chẳng có lỗi nào truyền về được. Hai nơ-ron đứng yên, không ai nhúc nhích.', engineer: 'U = 0 làm ∂L/∂W = 0, và h = tanh(0) = 0 làm ∂L/∂U = 0. Chỉ độ lệch đầu ra còn học được.', expert: 'Đây là điểm dừng của mọi tham số trong hai lớp cùng lúc. Nhiễu của SGD cũng không giúp, vì gradient từng mẫu đều bằng 0.' }, enter: () => use('zero', 200), select: ['G', 0, 0] },
    { title: { beginner: 'Bốc thăm cho khác nhau', engineer: 'Khởi tạo ngẫu nhiên phá đối xứng', expert: 'Ngẫu nhiên chưa đủ, còn phải đúng cỡ' }, text: { beginner: 'Chỉ cần lúc đầu mỗi bạn một bộ số khác nhau. Mỗi bạn sẽ lo một phần việc, và sai số tụt về gần 0.', engineer: 'Hai hàng khác nhau nên nhận gradient khác nhau và chuyên môn hoá. Thực tế dùng Xavier cho tanh, He cho ReLU để giữ phương sai qua từng lớp.', expert: 'Phương sai quá lớn thì tanh bão hoà, quá nhỏ thì tín hiệu tắt. Quy tắc 1/n hay 2/n chỉ giữ ổn định ở bước 0; phần còn lại nhờ chuẩn hoá.' }, enter: () => use('random', 200), select: ['W', 0, 0] },
  ]);
});
