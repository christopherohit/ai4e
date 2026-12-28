import { isTechnicalTerm } from './technical-terms';

/**
 * Câu chữ của riêng hình CNN. Bảng này được tra trước danh sách thuật ngữ giữ nguyên: “normalization” đứng riêng là
 * thuật ngữ, nhưng nằm giữa một câu tiếng Việt thì phải là “chuẩn hoá”. Tên lớp và tên phép tính (conv, Kernel, Bias,
 * Padding…) cố ý không có ở đây.
 * Công cụ cắt câu thành nhiều mẩu chữ rời, mỗi mẩu một kiểu chữ, nên vài mẩu bên dưới để trống: phần nghĩa của nó đã
 * nằm ở mẩu bên cạnh, theo đúng trật tự từ tiếng Việt (“Red” + “ channel” thành “Kênh đỏ”).
 */
export const CNN_TRANSLATIONS: Record<string, string> = {
  'Show detail': 'Hiện chi tiết',
  Unit: 'Theo lớp', Module: 'Theo khối', Global: 'Toàn mạng',
  'Change color scale range': 'Đổi phạm vi thang màu',
  'Add new input image': 'Thêm ảnh đầu vào',
  'Add Input Image': 'Thêm ảnh đầu vào',
  'Paste URL of image...': 'Dán đường dẫn ảnh…',
  Upload: 'Tải ảnh lên', or: 'hoặc', close: 'Đóng', Close: 'Đóng',
  'Play animation': 'Chạy hoặc tạm dừng mô phỏng',
  'Jump to article section': 'Đọc phần giải thích',
  'Move to article section': 'Đọc phần giải thích',

  'Hover over': 'Chỉ vào',
  'the matrices to change kernel position.': 'các ma trận để đổi vị trí kernel.',
  'the matrices to change pixel.': 'các ma trận để đổi điểm ảnh.',
  'the numbers to highlight logit circles.': 'các con số để làm nổi bật điểm logit.',
  'Input Size:': 'Kích thước đầu vào:',
  'Input (': 'Đầu vào (', 'Output (': 'Đầu ra (',
  'Softmax Score for': 'Điểm softmax của',

  Red: 'Kênh đỏ', Green: 'Kênh lục', Blue: 'Kênh lam', channel: '',
  input: 'đầu vào', output: 'đầu ra', intermediate: 'trung gian',
  lifeboat: 'xuồng cứu sinh', ladybug: 'bọ rùa', pizza: 'pizza',
  'bell pepper': 'ớt chuông', 'school bus': 'xe buýt trường học',
  koala: 'gấu koala', espresso: 'cà phê espresso', 'red panda': 'gấu trúc đỏ',
  orange: 'cam', 'sport car': 'xe thể thao', 'sports car': 'xe thể thao',

  'Slide kernel over input channel': 'Trượt kernel trên kênh đầu vào',
  'to get intermediate result': 'để có kết quả trung gian',
  'Each input chanel': 'Mỗi kênh đầu vào',
  'gets a different kernel': 'dùng một kernel khác nhau',
  'to see value!': 'để xem giá trị',
  'Add up all intermediate': 'Cộng các kết quả trung gian',
  'results and then add bias': 'rồi thêm bias',
  Click: 'Nhấp', 'to learn more': 'để tìm hiểu thêm',

  'Add up all products': 'Cộng tất cả các tích',
  element: 'phần tử', weight: 'trọng số', 'and then': 'rồi thêm',
  'matrix to': 'ma trận để', 'see how it is flattened': 'xem cách trải phẳng', 'into a 1D array!': 'thành một hàng',
  'Same flattening': 'Cùng phép trải phẳng', 'operation for': 'áp dụng cho', 'each neuron': 'mỗi nơ-ron',
  Normalize: 'Chuẩn hoá', into: 'thành', 'class probabilities': 'xác suất các lớp',
  Before: 'Trước khi', After: 'Sau khi', normalization: 'chuẩn hoá',
  // “Hover over to see / its logit value” thành “Chỉ vào để xem / logit của nó”.
  'to see': 'để xem', its: '', value: 'của nó',

  // Nhãn khi chưa chỉ vào ô nào: bản gốc in chữ “undefined” trong suốt, mắt không thấy nhưng trình đọc màn hình vẫn đọc.
  undefined: '',
};

const READOUTS: Record<string, string> = { 'Output value': 'Giá trị đầu ra', 'Pixel value': 'Giá trị điểm ảnh', Weight: 'Trọng số' };

export function translateCnnText(value: string): string {
  const trimmed = value.trim();
  const own = Object.hasOwn(CNN_TRANSLATIONS, trimmed) ? CNN_TRANSLATIONS[trimmed] : undefined;
  if (own !== undefined) return value.replace(trimmed, own);
  if (isTechnicalTerm(value)) return value;
  return value.replace(/^(\s*)(Output value|Pixel value|Weight):/, (_, space: string, name: string) => `${space}${READOUTS[name]}:`);
}

export function localizeCnn(root: HTMLElement) {
  function translateNode(node: Node) {
    if (node.nodeType === Node.TEXT_NODE && node.parentElement && !node.parentElement.closest('script, style')) {
      const before = node.textContent ?? '';
      const after = translateCnnText(before);
      if (before !== after) node.textContent = after;
    }
    if (node instanceof Element) {
      for (const attribute of ['title', 'aria-label', 'placeholder', 'alt']) {
        const before = node.getAttribute(attribute);
        if (before !== null) {
          const after = translateCnnText(before);
          if (before !== after) node.setAttribute(attribute, after);
        }
      }
    }
    for (const child of node.childNodes) translateNode(child);
  }
  translateNode(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') {
        for (const node of record.addedNodes) translateNode(node);
      } else translateNode(record.target);
    }
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder', 'alt'] });
  window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
}
