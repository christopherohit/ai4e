/** Hoá đơn điện của một lần dạy máy: từ oát, tới ký điện, tới khói. Mọi phép tính của hình nằm ở đây để test được. */
export const LB = 0.45359237; // 1 pound đổi ra kg
export const PUE = 1.59; // trung bình 2020 của Uptime Institute, là số EnergyVis dùng
export const BALLOON = 0.02; // kg CO₂ trong một quả bóng bay cỡ 28 cm: 11,1 lít ở 25 °C

/** Cường độ phát thải theo bang, pound CO₂ mỗi kWh: đúng dữ liệu NREL đi kèm mã nguồn EnergyVis. [viết tắt, tên, hàng, cột, giá trị] */
export type State = readonly [code: string, name: string, row: number, col: number, lb: number];
export const STATES: readonly State[] = [['ME', 'Maine', 0, 10, 0.1993], ['VT', 'Vermont', 1, 9, 0.0], ['NH', 'New Hampshire', 1, 10, 0.0205], ['WA', 'Washington', 2, 0, 0.0847], ['ID', 'Idaho', 2, 1, 0.1277], ['MT', 'Montana', 2, 2, 0.0741], ['ND', 'North Dakota', 2, 3, 0.822], ['MN', 'Minnesota', 2, 4, 0.6745], ['IL', 'Illinois', 2, 5, 0.5537], ['WI', 'Wisconsin', 2, 6, 1.2116], ['MI', 'Michigan', 2, 7, 1.0443], ['NY', 'New York', 2, 8, 0.3797], ['RI', 'Rhode Island', 2, 9, 0.6081], ['MA', 'Massachusetts', 2, 10, 0.5005], ['OR', 'Oregon', 3, 0, 0.2498], ['NV', 'Nevada', 3, 1, 0.5762], ['WY', 'Wyoming', 3, 2, 1.5166], ['SD', 'South Dakota', 3, 3, 0.2428], ['IA', 'Iowa', 3, 4, 0.8961], ['IN', 'Indiana', 3, 5, 1.5999], ['OH', 'Ohio', 3, 6, 1.261], ['PA', 'Pennsylvania', 3, 7, 0.6866], ['NJ', 'New Jersey', 3, 8, 0.5382], ['CT', 'Connecticut', 3, 9, 0.4099], ['CA', 'California', 4, 0, 0.4143], ['UT', 'Utah', 4, 1, 1.3883], ['CO', 'Colorado', 4, 2, 1.0033], ['NE', 'Nebraska', 4, 3, 0.6888], ['MO', 'Missouri', 4, 4, 1.5439], ['KY', 'Kentucky', 4, 5, 1.8376], ['WV', 'West Virginia', 4, 6, 1.42], ['VA', 'Virginia', 4, 7, 0.6084], ['MD', 'Maryland', 4, 8, 0.3153], ['DE', 'Delaware', 4, 9, 0.869], ['AZ', 'Arizona', 5, 1, 0.6044], ['NM', 'New Mexico', 5, 2, 1.0677], ['KS', 'Kansas', 5, 3, 0.7307], ['AR', 'Arkansas', 5, 4, 0.8434], ['TN', 'Tennessee', 5, 5, 0.7164], ['NC', 'North Carolina', 5, 6, 0.6944], ['SC', 'South Carolina', 5, 7, 0.4701], ['OK', 'Oklahoma', 6, 3, 0.6114], ['LA', 'Louisiana', 6, 4, 0.8478], ['MS', 'Mississippi', 6, 5, 0.7614], ['AL', 'Alabama', 6, 6, 0.7347], ['GA', 'Georgia', 6, 7, 0.6485], ['TX', 'Texas', 7, 3, 0.7027], ['FL', 'Florida', 7, 8, 0.7585]];
/** Lưới điện Việt Nam năm 2024: 0,681 kg CO₂ tương đương mỗi kWh (Đại học Bách khoa Hà Nội). Đặt vào góc trống của bản đồ. */
export const VIETNAM: State = ['VN', 'Việt Nam', 7, 0, 0.681 / LB];
export const PLACES: readonly State[] = [...STATES, VIETNAM];
export const place = (row: number, col: number) => PLACES.find((p) => p[2] === row && p[3] === col);

export const energy = (watt: number, hours: number) => watt * hours / 1000;
/** Khí thải, tính bằng kg. */
export const smoke = (kwh: number, pue: number, lb: number) => kwh * pue * lb * LB;

/** Điện của 16 vòng học đầu tiên, ký điện mỗi vòng: ví dụ tự đặt, lên xuống như đồng hồ thật. */
export const LAPS = [0.13, 0.09, 0.11, 0.1, 0.12, 0.1, 0.09, 0.11, 0.1, 0.1, 0.11, 0.09, 0.1, 0.11, 0.1, 0.1];
/** Kiểu học thứ hai: từ vòng 9 chuyển sang ảnh to gấp đôi, điện mỗi vòng cũng gấp đôi. */
export const lap = (grow: boolean) => LAPS.map((v, i) => (grow && i >= 8 ? v * 2 : v));
export const running = (xs: readonly number[]) => { let sum = 0; return xs.map((x) => (sum += x)); };
/** Đường thẳng khớp nhất qua các điểm (0, y₀), (1, y₁)…: đúng cách EnergyVis kéo dài biểu đồ. */
export function fit(ys: readonly number[]) {
  const n = ys.length, mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
  const slope = ys.reduce((a, y, i) => a + (i - mx) * (y - my), 0) / ys.reduce((a, _, i) => a + (i - mx) ** 2, 0);
  return { slope, start: my - slope * mx, at: (i: number) => my + slope * (i - mx) };
}

/** Tỉ phép tính mỗi giây cho một oát, theo bảng đi kèm EnergyVis, và công suất tối đa của từng card (oát). */
export const CARDS = [
  { name: 'GTX 1080 Ti', eff: 45.36, watt: 250 },
  { name: 'RTX 2080 Ti', eff: 53.8, watt: 250 },
  { name: 'Tesla V100', eff: 62.68, watt: 250 },
  { name: 'Tesla T4', eff: 116.3, watt: 70 },
] as const;
/** Hiệu suất chung của một dàn máy trộn: trung bình điều hoà, như mã nguồn EnergyVis. */
export const together = (counts: readonly number[]) => counts.reduce((a, n) => a + n, 0) / counts.reduce((a, n, i) => a + n / CARDS[i].eff, 0);
export const OLD = [4, 0, 0, 0];
/** Điện mỗi vòng sau khi đổi máy: phần bộ xử lý giữ nguyên, phần card co theo tỉ số hiệu suất. */
export const swap = (counts: readonly number[]) => { const r = together(OLD) / together(counts); return { r, cpu: 0.05, gpu: 0.05 * r, all: 0.05 + 0.05 * r }; };
/** Sức tính của cả dàn, nghìn tỉ phép tính mỗi giây. */
export const force = (counts: readonly number[]) => counts.reduce((a, n, i) => a + n * CARDS[i].eff * CARDS[i].watt, 0) / 1000;

/** Luccioni, Viguier và Ligozat (2022): 50,5 tấn CO₂ tương đương của lần dạy cuối cùng cho BLOOM. */
export const BLOOM = { running: 24.69, idle: 14.6, making: 11.2 };
export const TOTAL = BLOOM.running + BLOOM.idle + BLOOM.making;
