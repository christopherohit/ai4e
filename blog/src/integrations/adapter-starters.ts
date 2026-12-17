/** Each scenario is documented by its bundled upstream article or corresponding native-tools smoke case.
 * The examples explain the controls; they do not change or start a third-party engine. */
const examples: Record<string, readonly [string, string, string, string]> = {
  "transformer-explainer": [
    "GPT-2 đọc câu này thành mấy mảnh?",
    "Data visualization empowers users to",
    "Năm từ tiếng Anh nhưng có sáu token: từ “empowers” tách thành hai mảnh. Nhìn phần tách token trước khi xem xác suất của mảnh tiếp theo.",
    "Dùng câu mẫu trong Examples trước; không cần nhập câu mới hoặc đợi tải mô hình để hiểu ví dụ."
  ],
  "diffusion-explainer": [
    "Ảnh thay đổi thế nào qua từng bước khử nhiễu?",
    "Một lời nhắc, một seed, nhiều mốc thời gian",
    "Giữ nguyên lời nhắc và seed. So khung đầu với một khung ở giữa trước khi xem hình cuối: bố cục có thể hiện ra khi chi tiết vẫn còn mờ.",
    "Trong lab, dùng thanh thời gian để đến bước 20. Đừng đổi lời nhắc hoặc seed cùng lúc nếu muốn so riêng tác động của số bước."
  ],
  "ganlab": [
    "Làm sao biết bộ sinh đã học đúng hình dạng?",
    "Simple line · dữ liệu hai chiều",
    "Các điểm thật tạo thành một đường. So đám điểm do máy sinh với cả chiều dài và mật độ của đường thật; chạm được một đoạn chưa có nghĩa đã học hết.",
    "Trong lab, chọn Simple line; dùng Run/Pause để xem vài lượt rồi dừng trước khi so lại."
  ],
  "dodrio": [
    "Một đường nối đậm giữa hai token có nghĩa gì?",
    "Cùng một câu · attention và cú pháp",
    "Một đường attention là trọng số của một đầu, còn cung cú pháp biểu thị quan hệ giữa các từ. Hai đường trùng nhau không chứng minh quan hệ nhân quả.",
    "Giữ cùng câu; bật hoặc tắt quan hệ dấu câu (punct). Phần hiển thị thay đổi, không phải mô hình được huấn luyện lại."
  ],
  "fairvis": [
    "Điểm tổng thể có che khuất nhóm thường bị đoán sai không?",
    "UCI Adult · so nhóm với toàn bộ dữ liệu",
    "Đọc cùng một chỉ số, chẳng hạn accuracy, trên một nhóm và toàn bộ tập. Xem cả số mẫu trước khi diễn giải chênh lệch; đây không phải kết luận về từng cá nhân.",
    "Trong lab, chọn UCI Adult rồi so các nhóm trên cùng một chỉ số. Không lấy accuracy của nhóm này để so với recall của nhóm khác."
  ],
  "viscuit": [
    "Cùng một bộ phân loại ảnh, hai nhóm có thể sai khác nhau ở đâu?",
    "Một nhóm đoán kém và một nhóm tương tự",
    "Đối chiếu cùng một ô trên hai ma trận nhầm lẫn. Xem ảnh và số mẫu để biết sự khác biệt đến từ lỗi nào, thay vì chỉ so hai tỷ lệ chung.",
    "Trong lab, chọn một hàng ở Underperforming Subgroups. Hai ma trận và nhóm tương tự được cập nhật theo hàng đó."
  ],
  "energyvis": [
    "Dùng cùng lượng điện có luôn tạo cùng lượng phát thải?",
    "Hồ sơ BERT · giữ nguyên phần cứng và năng lượng",
    "Kilowatt-giờ đo điện năng. Phát thải còn phụ thuộc cường độ carbon của nguồn điện. Hai vùng dùng cùng lượng điện có thể cho kết quả khác nhau.",
    "Chọn hồ sơ BERT; để so vùng điện, chỉ đổi vùng. Hồ sơ và các kịch bản là minh họa, không phải phép đo một lượt train của bạn."
  ]
};
export const starterFor = (slug: string) => Object.hasOwn(examples, slug) ? examples[slug] : undefined;
