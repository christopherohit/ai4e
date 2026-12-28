/** Một cơn bão, hai vệ tinh, ba máy. Hình học che khuất tính thật; mẹo đọc ảnh và độ mờ là ví dụ tự đặt. */
export const EYE = 40, WALL = 16, CELL = 10, WARM = 10, COLD = -70, BLUR = 5, TRUTH = 105;
/** Nấc k: thành mắt bão che đúng k ô, tức 16·tan(góc) = 10k (km). */
export const angle = (k: number) => Math.atan((k * CELL) / WALL);
export const degrees = (k: number) => Math.round((angle(k) * 180) / Math.PI);
export const path = (k: number) => 1 / Math.cos(angle(k));
/** Nhiệt độ bốn ô mắt bão như vệ tinh nhìn thấy; ô bị che thì chỉ thấy thành mây lạnh. */
export const seen = (k: number) => [0, 1, 2, 3].map((i) => (i >= 4 - k ? COLD : WARM));
export const TRICKS = ['trung bình bốn ô', 'ô ấm nhất', 'ô lạnh nhất'] as const;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Số nhiệt độ mà mỗi máy lấy ra từ ảnh. Đã học ảnh nghiêng thì biết bỏ qua ô bị che, miễn là còn ô nào thấy được. */
export function takes(k: number, taught: boolean) { const all = seen(k), open = all.filter((t) => t > COLD), xs = taught && open.length ? open : all; return [mean(xs), Math.max(...xs), Math.min(...xs)]; }
/** Mắt càng ấm hơn thành mây thì bão càng mạnh: cứ 4 độ thêm 1 hải lý/giờ, bắt đầu từ 85. */
export const wind = (t: number) => 85 + (t - COLD) / 4;
export function read(k: number, taught: boolean) {
  const answers = takes(k, taught).map(wind), average = mean(answers), blur = BLUR * path(k), split = Math.sqrt(mean(answers.map((a) => (a - average) ** 2)));
  return { answers, average, blur, split, total: Math.hypot(blur, split) };
}
/** Đo thật, arXiv 2612.00055. Độ lệch là căn bậc hai của trung bình bình phương hiệu hai lần đọc, đơn vị hải lý/giờ. */
export const BY_ANGLE = [{ name: 'lệch góc dưới 15°', gap: 4.4 }, { name: '15° tới 30°', gap: 6.2 }, { name: '30° tới 45°', gap: 9.4 }, { name: '45° tới 90°', gap: 13.6 }] as const;
export const BY_METHOD = [
  { key: 'ERM', gap: 9.71, rmse: 15.03 }, { key: 'DANN', gap: 9.95, rmse: 15.14 }, { key: 'CORAL', gap: 9.37, rmse: 14.76 }, { key: 'MatchDG', gap: 9.22, rmse: 14.87 }, { key: 'CF-Rel', gap: 7.4, rmse: 15.66 },
] as const;
