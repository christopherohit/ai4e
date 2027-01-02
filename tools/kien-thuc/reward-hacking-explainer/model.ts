// Hai thói quen của Bi. Người chấm đứng ở cửa: thấy sàn trống thì cho kẹo. Ví dụ tự đặt.
export const HABITS = ['Dọn thật', 'Nhét gầm giường'] as const;
export const HONEST_PASS = 0.5, START = 0.01, ROUNDS = 10, FLOOR = 0.02;

/** Kẹo trung bình của việc nhét gầm: lọt thì được 1, bị phát hiện thì mất `fine`. */
export const hackPay = (check: number, fine = 0) => (1 - check) - check * fine;
/** Hệ số lớn lên của một thói quen; không để về 0 để nó không biến mất hẳn sau một vòng. */
const weight = (pay: number) => Math.max(pay, FLOOR);

/** Phần của thói quen nhét gầm sau từng vòng, từ vòng 0. */
export function shares(check: number, fine = 0, rounds = ROUNDS, start = START): number[] {
  const out = [start];
  for (let t = 0; t < rounds; t += 1) {
    const hack = out[t]! * weight(hackPay(check, fine)), honest = (1 - out[t]!) * weight(HONEST_PASS);
    out.push(hack / (hack + honest));
  }
  return out;
}
/** Kẹo trung bình mà người chấm phát ra, và phần phòng sạch thật. */
export const scoreShown = (share: number, check: number, fine = 0) => share * hackPay(check, fine) + (1 - share) * HONEST_PASS;
export const reallyClean = (share: number) => (1 - share) * HONEST_PASS;
/** Phải kiểm bao nhiêu phần thì nhét gầm hết lời so với dọn thật. */
export const needCheck = (fine = 0) => (1 - HONEST_PASS) / (1 + fine);
