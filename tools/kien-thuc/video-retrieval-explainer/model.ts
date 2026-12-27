/** Bước 1: phim và cảnh cần tìm, độ dài lấy từ ví dụ minh hoạ của bài báo FastLVU (79 phút; chứng cứ ở 53:26 tới 53:52). */
export const FILM = 79 * 60, SCENE = 26, SCENE_AT = 53 * 60 + 26;
export const spacing = (frames: number) => FILM / frames;
export const shots = (frames: number) => Array.from({ length: frames }, (_, i) => (i + 0.5) * spacing(frames));
export const caught = (frames: number, at: number) => shots(frames).filter((t) => t >= at && t <= at + SCENE).length;
/** Giấu cảnh ở một chỗ bất kỳ thì khả năng có ít nhất một khung rơi vào. */
export const luck = (frames: number) => Math.min(1, SCENE / spacing(frames));

/** Từ bước 2: tám đoạn phim, mỗi đoạn 16 khung. Trí nhớ của mỗi đoạn là 16 điểm chia cho tám từ (ví dụ tự đặt). */
export const WORDS = ['xe', 'đường', 'áo đỏ', 'tủ lạnh', 'sữa', 'bàn', 'chìa khoá', 'mèo'] as const;
export const FRAMES = 16;
export interface Clip { name: string; memory: readonly number[]; picture: string }
export const CLIPS: Clip[] = [
  { name: 'Xe về tới cổng', memory: [4, 4, 2, 1, 1, 1, 2, 1], picture: '..........|..........|...####...|..#oo#oo#.|.########.|.########.|..##..##..|==========|..==..==..|==========' },
  { name: 'Mặc áo đỏ vào', memory: [1, 1, 8, 1, 1, 1, 2, 1], picture: '....##....|...####...|..######..|.########.|.##.##.##.|.#.####.#.|...####...|...####...|...####...|..........' },
  { name: 'Mở tủ lạnh', memory: [1, 1, 4, 4, 2, 1, 1, 2], picture: '..######..|..#oooo#..|..#oo#o#..|..#oooo#..|..######..|..#oooo#..|..#oo#o#..|..#oo#o#..|..#oooo#..|..######..' },
  { name: 'Sữa trên bàn gỗ', memory: [1, 1, 1, 1, 4, 4, 2, 2], picture: '....##....|...#oo#...|...####...|...#oo#...|...#oo#...|...####...|==========|.=......=.|.=......=.|.=......=.' },
  { name: 'Mèo ngủ', memory: [1, 2, 1, 1, 1, 1, 1, 8], picture: '.#......#.|.##....##.|.########.|.#o####o#.|.########.|.###oo###.|..######..|..######..|..##..##..|..........' },
  { name: 'Chìa khoá, bàn xanh', memory: [1, 1, 2, 1, 1, 4, 4, 2], picture: '..........|.##.......|#oo#......|#oo######.|.##..#.#..|..........|==========|.=......=.|.=......=.|.=......=.' },
  { name: 'Ra phố đi bộ', memory: [2, 8, 1, 1, 1, 1, 1, 1], picture: '....==....|....==....|...====...|...=oo=...|..==oo==..|..=oooo=..|.==o##o==.|.=oo##oo=.|==oo##oo==|=ooo##ooo=' },
  { name: 'Chữ chạy cuối phim', memory: [2, 2, 2, 2, 2, 2, 2, 2], picture: '..######..|..........|.########.|..........|...####...|..........|.########.|..........|..######..|..........' },
];
export interface Question { key: string; short: string; text: string; words: readonly number[]; answer: number; reply: string }
export const QUESTIONS: Question[] = [
  { key: 'khoa', short: 'chìa khoá đâu?', text: 'Chìa khoá để trên cái bàn màu gì?', words: [6, 5], answer: 5, reply: 'Bàn màu xanh.' },
  { key: 'meo', short: 'con mèo đâu?', text: 'Con mèo đang làm gì?', words: [7], answer: 4, reply: 'Nó đang ngủ.' },
  { key: 'cau', short: 'câu hỏi bắc cầu', text: 'Người áo đỏ mở tủ lạnh lấy một món. Món ấy được đặt lên đâu?', words: [2, 3], answer: 3, reply: 'Lên bàn gỗ.' },
];
/** Độ lạ của một từ khi vừa xem đoạn i: −log₂ của phần điểm nhớ dành cho từ ấy. */
export const shock = (i: number, word: number) => Math.log2(FRAMES / CLIPS[i].memory[word]);
export const score = (i: number, q: Question) => q.words.reduce((sum, w) => sum + shock(i, w), 0) / q.words.length;
export const ranking = (q: Question) => CLIPS.map((_, i) => i).sort((a, b) => score(a, q) - score(b, q) || a - b);
export function open(q: Question, k: number, wide: boolean) {
  const top = ranking(q).slice(0, k);
  return [...new Set(wide ? top.flatMap((i) => [i - 1, i, i + 1]) : top)].filter((i) => i >= 0 && i < CLIPS.length).sort((a, b) => a - b);
}
