/** Câu "Mèo ngủ vì nó mệt": số nhỏ, chọn bằng tay để mỗi chiều có nghĩa đọc được. Bài viết dùng đúng các số này. */
const tokens = ['Mèo', 'ngủ', 'vì', 'nó', 'mệt'];
export const CAT = {
  asking: tokens,
  answering: tokens,
  q: [[0, 2], [1, 0], [0, 1], [2, 0], [2, 1]],
  k: [[2, 0], [0, 2], [0, 0], [1, 0], [0, 1]],
  v: [[5, 0], [0, 4], [0, 0], [1, 0], [0, 5]],
  match: ['con<br>vật', 'trạng<br>thái'] as [string, string],
  carry: ['chất<br>mèo', 'chất<br>mệt'] as [string, string],
};
