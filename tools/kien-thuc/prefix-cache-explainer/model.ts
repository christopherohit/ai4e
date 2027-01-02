// Cuốn sổ dày 100 trang, mỗi lượt hỏi thêm 2 trang. Cô đọc mỗi giây một trang. Ví dụ tự đặt.
export const BOOK = 100, ADD = 2, TURNS = 10;
/** Mười lần bạn nhỏ ra ngoài: tám lần về sau 3 giây, một lần 60 giây, một lần 600 giây. */
export const GAPS = [3, 3, 3, 3, 60, 3, 3, 3, 600, 3];
/** Đọc lại cả sổ mất 100 giây, giữ sổ thì chỉ đọc 2 trang mới: mỗi lần giữ trúng đỡ 98 giây. */
export const SAVED = BOOK - ADD;

const pages = (turn: number) => BOOK + ADD * turn;
/** Số trang phải đọc ở từng lượt nếu lần nào cũng đọc lại từ đầu. */
export const fromScratch = () => Array.from({ length: TURNS }, (_, t) => pages(t));
/** Số trang phải đọc khi các lượt được chia vòng cho `readers` cô, mỗi cô giữ sổ ở chỗ mình đọc tới. */
export const rotating = (readers: number) => Array.from({ length: TURNS }, (_, t) => (t < readers ? pages(t) : ADD * readers));
export const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Số trang đầu còn dùng lại được: dừng ở trang đầu tiên khác nhau. */
export const matched = (same: readonly number[]) => { const at = same.indexOf(0); return at < 0 ? same.length : at; };

/** Giữ chỗ tối đa `hold` giây: có kịp không, tốn bao nhiêu giây chiếm chỗ, và lời ròng trung bình một lần nghỉ. */
export const back = (gap: number, hold: number) => (hold > 0 && gap <= hold ? 1 : 0);
export const kept = (gap: number, hold: number) => Math.min(gap, hold);
export const net = (hold: number) => sum(GAPS.map((gap) => back(gap, hold) * SAVED - kept(gap, hold))) / GAPS.length;
