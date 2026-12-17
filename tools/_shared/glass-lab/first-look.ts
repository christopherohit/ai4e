/** Editorial guides mapped to the actual first chapter of each audited lab.
 * Leave other IDs unlisted until their first-chapter default is checked in a browser.
 * None of these summaries claim that the educational simulation ran inference. */
const guides: Record<string, readonly [question: string, observation: string, interpretation: string]> = {
  "activation": [
    "Chỉ kéo và xoay mặt phẳng có tách được hai nhóm hình trăng khuyết?",
    "Theo các đường kẻ ô sau phép biến đổi. Chúng vẫn thẳng, dù cả lưới nghiêng đi.",
    "Một ranh giới thẳng không ôm được đường cong của hai nhóm. Các chương sau thử thêm một phép gập phi tuyến."
  ],
  "mini-batch-sgd": [
    "Muốn sửa một lần dự đoán giá nhà, có cần xem hết mọi khu?",
    "So số bước cập nhật với số mẫu đã xử lý. Ở chế độ batch, đọc hết một lượt dữ liệu mới cập nhật một bước.",
    "Đường học dùng đầy đủ thông tin nhưng mỗi bước tốn nhiều phép tính. Chương sau đổi số khu được lấy mỗi lần."
  ],
  "naive-bayes": [
    "Máy lọc tin nhắn biết gì trước khi đọc tin mới?",
    "Xem tỷ lệ tin rác trong tập huấn luyện, rồi so cùng một từ ở hai cột tin rác và tin thường.",
    "Hai loại số đếm có vai trò khác nhau: tỷ lệ ban đầu là điểm xuất phát; từ ngữ trong tin mới cung cấp thêm bằng chứng."
  ],
  "svm": [
    "Nếu có nhiều đường đều tách đúng hai loài hoa, nên chọn đường nào?",
    "Nhìn khoảng trống từ đường chia đến những bông hoa gần nó nhất ở hai phía.",
    "Đường có hành lang rộng nhất không nhất thiết sát một nhóm. Chính các điểm gần đường nhất quyết định khoảng đệm."
  ],
  "pca": [
    "Một đơn vị mã lực và một đơn vị cân nặng có nên được so trực tiếp?",
    "So đám điểm trước và sau chuẩn hóa hai cột. Tâm và thang trục đổi, nhưng mỗi chấm vẫn là cùng một chiếc xe.",
    "Đưa các cột về thang tương đương giúp PCA tìm hướng biến thiên chung thay vì ưu tiên cột chỉ vì đơn vị của nó lớn."
  ],
  "bias-variance": [
    "Vì sao đường khớp rất sát xe đã học vẫn có thể đoán xe khác kém?",
    "Đối chiếu sai số trên xe huấn luyện với sai số trên xe để riêng; đừng chỉ nhìn đường đi qua bao nhiêu chấm.",
    "Đường quá đơn giản bỏ sót xu hướng. Đường quá linh hoạt có thể bám cả nhiễu của mẫu huấn luyện."
  ],
  "classifier-metrics": [
    "Đổi ngưỡng dự đoán thì những trường hợp nào đổi nhóm?",
    "Nhìn vị trí ngưỡng giữa hai phân bố điểm, rồi đối chiếu số ca bị bỏ sót và số cảnh báo nhầm.",
    "Ngưỡng đánh đổi hai loại lỗi khác nhau. Ví dụ là để học cách đọc kết quả phân loại, không phải chỉ dẫn chẩn đoán."
  ],
  "regularization": [
    "Vì sao hai cách hạn chế hệ số lại có thể cho ra hai mô hình khác nhau?",
    "So điểm chạm của các đường đồng mức với đường biên tròn và đường biên hình thoi.",
    "Góc nhọn của hình thoi có thể đặt một hệ số đúng bằng 0. Hình tròn thường làm nhỏ các hệ số thay vì xóa hẳn một hệ số."
  ],
  "hypothesis": [
    "Hai lần đo trên cùng một người nên được so ra sao?",
    "Đọc từng cặp trong bảng rồi nhìn chênh lệch trung bình, thay vì xem chúng như hai nhóm người độc lập.",
    "Chương đầu mô tả chênh lệch đã quan sát; riêng số trung bình này chưa cho thấy chênh lệch có khác 0 một cách thuyết phục hay không."
  ],
  "quantization": [
    "Tại sao cùng số trọng số mà mô hình có thể chiếm ít bộ nhớ hơn?",
    "So số bit dành cho mỗi trọng số ở các định dạng trước khi nhìn tổng dung lượng.",
    "Dùng ít bit tiết kiệm không gian nhưng cho ít mức biểu diễn hơn. Chỉ riêng kích thước không cho biết chất lượng dự đoán."
  ],
  "inference": [
    "Vì sao phải chờ chữ đầu tiên nhưng các chữ sau lần lượt hiện ra?",
    "Trên dòng thời gian, phân biệt lúc đọc câu hỏi với những lần tạo thêm một token. So thời gian chờ đầu tiên với thời gian mỗi token sau.",
    "Hai khoảng chờ đo hai phần khác nhau của trải nghiệm; tối ưu một phần không tự động làm phần kia nhanh hơn."
  ],
  "paged-attention": [
    "Khi cuộc trò chuyện dài ra, mô hình phải giữ thêm những gì?",
    "So lượng bộ nhớ cho mỗi token ở các cấu hình. Thông tin được lưu lại là key và value để có thể đọc lại ngữ cảnh.",
    "Nhiều token đồng nghĩa cần thêm chỗ lưu. Chia trang trong các chương sau nhằm quản lý chỗ lưu đó, không phải xóa nội dung câu hỏi."
  ],
  "sparse-attention": [
    "Trong cả đoạn văn, một token thực sự tập trung vào đâu?",
    "Đọc mỗi hàng như một token đang nhìn về các vị trí trước. Tìm các dải hoặc điểm sáng thay vì đếm mọi ô như nhau.",
    "Một số ít vị trí nhận nhiều trọng số. Không phải mọi ô đều đáng bỏ: chương sau xem điều gì xảy ra khi chỉ giữ một phần."
  ],
  "moe": [
    "Mô hình có nhiều tham số thì mỗi từ phải chạy qua tất cả không?",
    "Phân biệt số tham số có sẵn với số tham số được kích hoạt cho một token trong bảng.",
    "Router chọn một số chuyên gia cho từng token. Vì thế tổng kích thước mô hình và lượng tính toán mỗi bước không phải cùng một số."
  ],
  "gated-delta-net": [
    "Vì sao càng đọc lâu, hai cách ghi nhớ lại tốn bộ nhớ khác nhau?",
    "So bộ nhớ khi mọi tầng giữ lịch sử attention với khi mô hình dùng thêm các tầng có trạng thái cố định.",
    "Lưu từng token tạo bộ nhớ lớn dần. Nén lịch sử vào trạng thái cố định là một đánh đổi, không phải cách giữ nguyên mọi chi tiết miễn phí."
  ],
  "qwen3-8-flash-next": [
    "Một token đi qua những loại tầng nào trước khi thành dự đoán?",
    "Theo đường đi từ phần biểu diễn đầu vào qua các tầng đánh dấu GDN và QSA. Đếm theo loại, không cần nhớ tên từng tầng.",
    "Các tầng không làm cùng một việc: một số cập nhật trạng thái, một số đọc lại ngữ cảnh. Sơ đồ mô tả cấu hình của bài này."
  ],
  "lora": [
    "Muốn sửa cách mô hình trả lời, có cần cập nhật cả ma trận lớn?",
    "So số tham số của ma trận gốc với số tham số của hai ma trận nhỏ được học thêm.",
    "LoRA giữ nguyên trọng số gốc và học phần điều chỉnh. Ít tham số được học không có nghĩa mọi bài toán đều giữ nguyên chất lượng."
  ],
  "kv-compression": [
    "Ngoài trọng số, vì sao ngữ cảnh dài còn có thể làm hết bộ nhớ?",
    "So dung lượng lưu key và value ở cùng một độ dài ngữ cảnh, trước và sau nén.",
    "Nén nhắm vào phần lưu ngữ cảnh. Đây là so sánh bộ nhớ trong cấu hình minh họa, chưa phải kết luận về độ chính xác."
  ],
  "flash-attention": [
    "Tính attention theo từng khối tiết kiệm công việc ở đâu?",
    "So lượng đọc và ghi ở bộ nhớ ngoài khi giữ toàn bộ ma trận trung gian với khi xử lý từng khối nhỏ.",
    "Điểm khác biệt ở đây là lượng dữ liệu phải chuyển. Ít dữ liệu di chuyển không đồng nghĩa ít đi cùng một tỷ lệ phép nhân."
  ],
  "mla": [
    "Có cần lưu một bộ key và value đầy đủ cho từng đầu attention?",
    "So số phần tử được lưu cho một token ở cùng một tầng giữa MHA, GQA và MLA.",
    "MLA giữ một biểu diễn nén để phục vụ nhiều đầu. Hãy so cùng đơn vị token và tầng trước khi nhìn tỷ lệ giảm."
  ],
  "rope-yarn": [
    "Làm sao phép xoay biểu diễn được khoảng cách giữa hai vị trí?",
    "Nhìn hai kim như hai vector và so độ lệch góc của chúng, thay vì chỉ nhìn từng kim quay bao xa.",
    "Nếu cả hai vị trí dịch cùng một lượng thì khoảng cách giữa chúng không đổi. Đó là phần thông tin tương đối cần quan sát."
  ],
  "diff-attention": [
    "Trừ hai bản đồ chú ý có thể làm vùng nhiễu thay đổi thế nào?",
    "So vùng nền lẫn tín hiệu hữu ích ở bản đồ thường và bản đồ hiệu. Chú ý phần cùng xuất hiện ở cả hai bản đồ.",
    "Phép trừ có thể làm thành phần chung yếu đi; kết quả còn phụ thuộc hệ số và mẫu minh họa, không bảo đảm xóa mọi nhiễu."
  ],
  "graphrag": [
    "Nếu hai đoạn văn không dùng cùng từ, làm sao nhìn được quan hệ giữa chúng?",
    "Xem các nút, cạnh và nhóm trong đồ thị: nút là thực thể, cạnh là quan hệ, còn màu nhóm biểu thị cộng đồng.",
    "Nhóm ở mức rộng giúp nhìn chủ đề; nhóm nhỏ giữ chi tiết. Cấu trúc này bổ sung cho việc tìm từng đoạn văn riêng lẻ."
  ],
  "agentic-rag": [
    "Điều gì xảy ra nếu hệ thống tìm được tài liệu không trả lời đúng câu hỏi?",
    "So đường đi trả lời ngay với đường đi kiểm tra tài liệu trước. Nhìn quyết định ở điểm rẽ cùng kết quả của ví dụ.",
    "Kiểm tra thêm có thể tránh dựa vào tài liệu lạc đề, nhưng cũng thêm bước xử lý. Số liệu ở đây thuộc kịch bản minh họa."
  ],
  "mcp-agent": [
    "Có nhiều ứng dụng và nhiều công cụ thì phải viết bao nhiêu bộ kết nối?",
    "So lưới nối từng cặp với sơ đồ dùng một giao diện chung ở giữa, giữ nguyên số ứng dụng và công cụ.",
    "Số thành phần tích hợp trong hai thiết kế tăng theo cách khác nhau. Đây không phải là số yêu cầu mạng thực tế khi chạy."
  ],
  "speculative-decoding": [
    "Đoán trước vài token giúp gì nếu mô hình lớn vẫn phải kiểm tra?",
    "So dòng thời gian sinh từng token với lượt mô hình nhỏ đề xuất một nhóm rồi mô hình lớn xác minh.",
    "Lợi ích phụ thuộc có bao nhiêu đề xuất được chấp nhận và chi phí kiểm tra, không chỉ phụ thuộc nhóm đề xuất dài bao nhiêu."
  ],
  "flow-matching": [
    "Cùng số bước cập nhật, đường đi khác nhau ảnh hưởng sai số đích ra sao?",
    "Theo hai quỹ đạo trong hình 2D và so khoảng cách giữa điểm cuối với đích của từng cách.",
    "Đường đi dễ theo hơn có thể giảm sai số khi chỉ có ít bước. Đây là minh họa hình học, không phải thử nghiệm chất lượng ảnh."
  ],
  "speech-asr": [
    "Làm thế nào một đoạn âm thanh trở thành đầu vào cho mô hình ngôn ngữ?",
    "Theo thứ tự tín hiệu âm thanh, đặc trưng qua bộ mã hóa, rồi biểu diễn đi vào mô hình ngôn ngữ.",
    "Không gửi thẳng sóng âm như một chuỗi từ. Mỗi khâu đổi hình thức hoặc độ dài của tín hiệu để khâu sau có thể dùng."
  ],
  "kernel-eval": [
    "Chạy nhanh hơn một bản đối chiếu có đủ để chọn một GPU kernel?",
    "Đặt hệ số tăng tốc cạnh mức tận dụng phần cứng và kết quả qua các kích thước đầu vào trong ví dụ.",
    "Nhanh hơn một mốc chậm có thể vẫn chưa tốt trên đầu vào thật. Cần đọc điều kiện so sánh trước khi xếp hạng."
  ],
  "jev": [
    "Với một kết quả dạng JSON, vì sao sinh tuần tự có thể mất nhiều lượt?",
    "Theo các token của câu trả lời, rồi đối chiếu số lượt mô hình đã chạy để tạo chuỗi đó.",
    "Trong cách sinh tuần tự, token sau phải chờ token trước. Đó là mốc để so với cách xử lý từng trường ở các chương sau."
  ],
  "moe-tpu-multimodal": [
    "Khi tăng số chuyên gia được chọn, hai con số tham số thay đổi ra sao?",
    "Đối chiếu số tham số kích hoạt cho token với tổng số tham số của mô hình trong hình.",
    "Một mô hình có thể giữ nhiều chuyên gia nhưng chỉ dùng một phần mỗi bước. Bảng đang mô tả cấu hình giả định của lần so sánh."
  ],
  "looped-llm": [
    "Cùng một mô hình, dùng ít mức trọng số hơn sẽ giảm phần lưu trữ nào?",
    "So dung lượng trọng số ở dạng BF16 với dạng nén trước khi xem cơ chế lặp ở các chương sau.",
    "Dung lượng nhỏ hơn là kết quả về cách lưu trọng số. Riêng con số này không chứng minh mô hình giữ nguyên khả năng suy luận."
  ]
};
export function firstLook(id: string) { return Object.hasOwn(guides, id) ? guides[id] : undefined; }
