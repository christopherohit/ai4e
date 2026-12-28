import { isTechnicalTerm } from './technical-terms';

const labels: Record<string, string> = {
  Start: 'Bắt đầu', Stop: 'Dừng', Play: 'Chạy', Pause: 'Tạm dừng', Reset: 'Đặt lại',
  Generate: 'Sinh token', 'Next token': 'Token tiếp theo', 'Input text': 'Văn bản đầu vào',
  Temperature: 'Nhiệt độ', 'Top K': 'Top K', 'Sampling': 'Lấy mẫu',
  Attention: 'Chú ý', 'Self-Attention': 'Tự chú ý', 'Embedding': 'Biểu diễn vector',
  'Text embedding': 'Biểu diễn văn bản', 'Text Encoder': 'Bộ mã hoá văn bản',
  'Image Decoder': 'Bộ giải mã ảnh', 'Latent representation': 'Biểu diễn tiềm ẩn',
  'Noise': 'Nhiễu', 'Seed': 'Seed', 'Random seed': 'Seed ngẫu nhiên',
  'Guidance scale': 'Mức định hướng', 'Prompt': 'Mô tả', 'Compare': 'So sánh',
  'Compare prompts': 'So sánh mô tả', 'Timestep': 'Bước',
  'Generator': 'Mạng sinh', 'Discriminator': 'Mạng phân biệt', 'Real data': 'Dữ liệu thật',
  'Generated data': 'Dữ liệu sinh', 'Learning rate': 'Tốc độ học', 'Batch size': 'Kích thước lô',
  'Iterations': 'Số vòng lặp', 'Iteration': 'Vòng lặp', 'Training': 'Huấn luyện',
  'Loss': 'Hàm mất mát', 'Noise dimension': 'Số chiều nhiễu',
  'Dataset': 'Bộ dữ liệu', 'Select dataset': 'Chọn bộ dữ liệu', 'Features': 'Đặc trưng',
  'Accuracy': 'Độ chính xác', 'Precision': 'Độ chuẩn xác', 'Recall': 'Độ bao phủ',
  'Subgroups': 'Nhóm con', 'Suggested groups': 'Nhóm được đề xuất',
  'Confusion Matrix': 'Ma trận nhầm lẫn', 'Neuron': 'Nơ-ron', 'Neurons': 'Các nơ-ron',
  'Underperforming': 'Hiệu suất thấp', 'Well-performing': 'Hiệu suất tốt',
  'Activation threshold': 'Ngưỡng kích hoạt', 'Prediction': 'Dự đoán',
  'Energy': 'Năng lượng', 'Emissions': 'Khí thải', 'Carbon emissions': 'Phát thải carbon',
  'Location': 'Địa điểm', 'Model': 'Mô hình', 'Data source': 'Nguồn dữ liệu',
  'Training time': 'Thời gian huấn luyện', 'Hardware': 'Phần cứng',
  'Sentence': 'Câu', 'Layer': 'Lớp', 'Head': 'Đầu chú ý', 'Heads': 'Các đầu chú ý',
  'Attention heads': 'Các đầu chú ý', 'Search': 'Tìm kiếm', 'Filter': 'Lọc',
  'Close': 'Đóng', 'Cancel': 'Huỷ', 'Apply': 'Áp dụng', 'Submit': 'Xác nhận',
  'Next': 'Tiếp', 'Previous': 'Trước', 'Loading...': 'Đang tải…',
  'Energy Profiles': 'Hồ sơ năng lượng', 'Import': 'Nhập dữ liệu',
  'Interactive Energy Tracking for ML Models': 'Theo dõi năng lượng của mô hình học máy',
  'Your Model’s': 'Mô hình của bạn:', "Your Region's Energy Intensity": 'Cường độ phát thải tại khu vực',
  '(Lower is Better)': '(Thấp hơn là tốt hơn)', 'Enery Consumption (kWh)': 'Điện năng tiêu thụ (kWh)',
  'Select a Dataset': 'Chọn bộ dữ liệu', 'Select': 'Chọn', 'Description': 'Mô tả',
  'Instructions for adding a custom dataset': 'Hướng dẫn thêm bộ dữ liệu riêng',
  'Data Distribution': 'Phân bố dữ liệu', 'Epoch': 'Vòng huấn luyện',
  'Use pre-trained model': 'Dùng mô hình đã huấn luyện',
  'Model Overview Graph': 'Sơ đồ tổng quan mô hình', 'Layered Distributions': 'Phân bố theo lớp',
  'Gradients': 'Các gradient', 'Real': 'Thật', 'Fake': 'Giả',
  'Generated Samples': 'Mẫu được sinh', 'Training Progress': 'Tiến trình huấn luyện',
  'Learning Rate': 'Tốc độ học', 'Number of layers': 'Số lớp',
  'Number of neurons': 'Số nơ-ron', 'Activation': 'Kích hoạt',
  'Underperforming Subgroups': 'Các nhóm có hiệu suất thấp',
  'Well-performing Subgroups': 'Các nhóm có hiệu suất tốt',
  'Visual Auditor for Bias in CNN Image Classifier': 'Kiểm tra thiên lệch của bộ phân loại ảnh CNN',
  'Compare two prompts': 'So sánh hai mô tả', 'Denoising': 'Khử nhiễu',
  'Text Representation': 'Biểu diễn văn bản', 'Image Representation': 'Biểu diễn ảnh',
  'Language Model': 'Mô hình ngôn ngữ', 'Tokenize': 'Tách token',
  'Generate next token': 'Sinh token tiếp theo', 'Show all': 'Hiện tất cả',
  'Attention Head': 'Đầu chú ý', 'Attention Heads': 'Các đầu chú ý',
  'Examples': 'Ví dụ',
  'Multi-head Self Attention': 'Tự chú ý đa đầu', 'Probabilities': 'Xác suất',
  'Residual': 'Kết nối dư', 'Key': 'Khoá', 'Query': 'Truy vấn', 'Value': 'Giá trị',
  '11 more identical': '11 khối giống hệt', 'Blocks': 'nối tiếp',
  'Test your own input text': 'Nhập văn bản của bạn',
  'Try the examples while GPT-2 model is being downloaded (600MB)': 'Thử các ví dụ trong lúc mô hình GPT-2 đang được tải (600 MB)',
  'Try the examples. Please use a desktop computer to input GPT-2 prompts directly.': 'Thử các ví dụ. Dùng máy tính để nhập mô tả trực tiếp cho GPT-2.',
  'Activation Score Threshold': 'Ngưỡng điểm kích hoạt', 'by accuracy': 'theo độ chính xác',
  'Biased': 'Thiên lệch', 'Similar Well-performing Subgroup': 'Nhóm tương tự có hiệu suất tốt',
  'Confusion matrix': 'Ma trận nhầm lẫn', 'Underperforming Subgroup': 'Nhóm hiệu suất thấp',
  'True label': 'Nhãn thật', 'Predicted label': 'Nhãn dự đoán',
  'Save': 'Lưu', 'Download': 'Tải xuống', 'Edit': 'Chỉnh sửa',
  'Carbon Emissions (CO2 lbs)': 'Phát thải carbon (CO2 lb)',
  'How Your': 'Cách tính', 'Emissions are Calculated': 'khí thải của bạn',
  'Electricity (kWH)': 'Điện năng (kWh)', 'Kilowatt Hours (kWH)': 'Kilowatt giờ (kWh)',
  'Iterations per step': 'Số vòng lặp mỗi bước', 'Step': 'Bước', 'Steps': 'Các bước',
  'Slow motion': 'Chuyển động chậm', 'Reset model': 'Đặt lại mô hình',
  'Train': 'Huấn luyện', 'Start training': 'Bắt đầu huấn luyện',
  'Generated samples': 'Các mẫu được sinh', 'Discriminator Loss': 'Mất mát mạng phân biệt',
  'Generator Loss': 'Mất mát mạng sinh', 'Discriminator loss': 'Mất mát mạng phân biệt',
  'Generator loss': 'Mất mát mạng sinh', 'Real samples': 'Các mẫu thật',
  'Metric': 'Chỉ số', 'Metrics': 'Các chỉ số', 'Size': 'Kích thước',
  'Support': 'Số mẫu', 'True Positive Rate': 'Tỷ lệ dương tính đúng',
  'False Positive Rate': 'Tỷ lệ dương tính sai', 'Suggested Subgroups': 'Các nhóm con gợi ý',
  'Selected Subgroup': 'Nhóm con đã chọn', 'Feature Distribution': 'Phân bố đặc trưng',
  'Explore': 'Khám phá', 'Attention Flow': 'Luồng chú ý', 'Saliency': 'Độ nổi bật',
  'Dependency': 'Quan hệ phụ thuộc', 'Instance': 'Mẫu dữ liệu',
  'Text Representation Generator': 'Bộ tạo vector văn bản',
  'Image Representation Refiner': 'Bộ khử nhiễu ảnh',
  'Refined': 'Đã tinh chỉnh', 'Representation': 'Biểu diễn', 'Upscale': 'Phóng',
  'Random noise': 'Nhiễu ngẫu nhiên', 'at timestep 0': 'tại bước 0',
  'Select another prompt': 'Chọn mô tả khác',
  'Ground Truth': 'Nhãn thật', 'Pred': 'Dự đoán',
  'Current Sentence': 'Câu hiện tại', 'Saliency View': 'Độ nổi bật',
  'Dependency List': 'Danh sách quan hệ', 'Dependency Tree': 'Cây quan hệ',
  'Show Comparison': 'Hiện so sánh', 'Syntactic Relations': 'Quan hệ cú pháp',
  'syntactic correlations': 'tương quan cú pháp', 'semantic correlations': 'tương quan ngữ nghĩa',
  'importance scores': 'điểm quan trọng', 'Attention Wights': 'Trọng số chú ý',
  'Semantic Attention Graph': 'Đồ thị chú ý ngữ nghĩa', 'Force Layout': 'Bố cục lực',
  'Radial Layout': 'Bố cục hướng tâm', 'Grid Layout': 'Bố cục lưới',
  'Edge Force': 'Lực cạnh', 'auto': 'Tự động', 'Text Order': 'Thứ tự văn bản',
  'ManyBody': 'Lực giữa các nút', 'Node Distance': 'Khoảng cách nút',
  'Edge Threshold': 'Ngưỡng cạnh', 'Semantic Saliency Score': 'Điểm nổi bật ngữ nghĩa',
  'Attention Head Overview': 'Tổng quan đầu chú ý', 'Show Detail': 'Hiện chi tiết',
  'Select Input Sentence': 'Chọn câu đầu vào', 'True': 'Nhãn thật', 'Predicted': 'Dự đoán',
  'Error': 'Sai lệch', 'Goal': 'Mục tiêu',
  'Audit Classification Models for Intersectional Bias': 'Kiểm tra thiên lệch giao thoa trong mô hình phân loại',
  'Predict income >$50K': 'Dự đoán thu nhập trên 50.000 USD',
  'Predict recidivism': 'Dự đoán tái phạm', 'Full Paper': 'Bài báo đầy đủ',
  'Code': 'Mã nguồn', 'Cite': 'Trích dẫn',
  'Epochs (': 'Số vòng (', 'extrapolated)': 'ước tính)',
  'Epoch Power Consumption': 'Điện năng theo vòng huấn luyện',
  'Total Instantaneous Power': 'Tổng công suất tức thời',
  'Your Hardware': 'Phần cứng của bạn', 'Add Alternative Hardware': 'Thêm phần cứng để so sánh',
  'Add': 'Thêm', 'Well-performing Similar Subgroup': 'Nhóm tương tự có hiệu suất tốt',
  'Smiling': 'Cười', 'Not Smiling': 'Không cười', 'Not': 'Không', 'Both': 'Cả hai',
  'Log loss': 'Mất mát log', 'LeastSq loss': 'Mất mát bình phương',
  'update(s) per epoch': 'lần cập nhật mỗi vòng', 'Optimizer': 'Bộ tối ưu',
  'Prediction of': 'Dự đoán của', 'Samples': 'Các mẫu',
  'hidden layer(s)': 'lớp ẩn', 'neuron(s)': 'nơ-ron',
  '1D Uniform': 'Đều 1D', '1D Gaussian': 'Gauss 1D',
  '2D Uniform': 'Đều 2D', '2D Gaussian': 'Gauss 2D',
  'Generator derives samples from noise': 'Generator tạo mẫu từ noise',
  'Discriminator classifies samples': 'Discriminator phân loại mẫu',
  'Computes discriminator loss/gradients': 'Tính loss và gradients của Discriminator',
  'Updates discriminator based on gradients': 'Cập nhật Discriminator theo gradients',
  'Discriminator classifies fake samples only': 'Discriminator chỉ phân loại mẫu giả',
  'Computes generator loss/gradients': 'Tính loss và gradients của Generator',
  'Updates generator based on gradients': 'Cập nhật Generator theo gradients',
  'Draw a distribution above, then click the apply button.': 'Vẽ phân bố phía trên, rồi nhấn Áp dụng.',
  'Back to Overview': 'Về tổng quan', 'Go back to Overview to expand': 'Về tổng quan để mở rộng',
  'Same random noise': 'Cùng nhiễu ngẫu nhiên', 'Evolution Trajectory': 'Quỹ đạo biến đổi',
  'Image representations projected onto 2D space': 'Biểu diễn ảnh được chiếu lên không gian 2D',
  'Tokenizer': 'Bộ tách token', '77 tokens': '77 token',
  'Image Encoder': 'Bộ mã hoá ảnh', 'Hybrid Text-Image Space': 'Không gian văn bản–ảnh',
  'Guide image generation': 'Định hướng sinh ảnh',
  'Click to see how modifying this phrase changes generated image': 'Nhấn để xem thay đổi cụm từ này ảnh hưởng đến ảnh được sinh như thế nào',
  'Dropout': 'Loại bỏ ngẫu nhiên', 'Layer Normalization': 'Chuẩn hoá lớp',
  'Dot product': 'Tích vô hướng', 'Scaling · Mask': 'Điều chỉnh · Mặt nạ',
  'Out': 'Ra', 'more identical': 'khối giống hệt',
  'click to see QKV calculation': 'Nhấn để xem cách tính Q, K, V', 'click to see Attention Out calculation': 'Nhấn để xem cách tính đầu ra của attention',
  'click to see MLP process': 'Nhấn để xem MLP làm gì', 'click to see Logits calculation': 'Nhấn để xem cách tính logits',
};

/** Chữ riêng của từng công cụ, xét trước bảng chung. Khoá viết thường, bỏ dấu hai chấm cuối. */
const ownLabels: Record<string, Record<string, string>> = {
  ganlab: {
    'data distribution': 'Hình mẫu', epoch: 'Vòng học', noise: 'Nhiễu', generator: 'Bộ sinh', discriminator: 'Bộ phân biệt', gradients: 'Gradient',
    'model overview graph': 'Hai bộ máy thi với nhau', 'layered distributions': 'Nhìn gần hai đám điểm', samples: 'Các điểm',
    'hidden layer(s)': 'lớp ẩn', 'neuron(s)': 'nơ-ron',
    'each dot is a 2d data sample': 'Mỗi chấm là một điểm dữ liệu', 'real samples': 'điểm thật', 'fake samples': 'điểm giả',
    'background colors of grid cells represent': 'Màu nền là phán đoán của', "'s classifications.": '.',
    'samples in': 'Điểm nằm trong', 'green regions': 'vùng xanh', 'are likely to be real; those in': 'thì giống thật, trong', 'purple regions': 'vùng tím', 'likely fake.': 'thì giống giả.',
    manifold: 'Tấm lưới', represents: 'cho thấy', "'s transformation results from noise space.": ' biến đám nhiễu thành hình gì.',
    'opacity encodes density: darker purple means more samples in smaller area.': 'Tím càng đậm thì càng nhiều điểm dồn vào một chỗ.',
    'pink lines from fake samples represent': 'Vạch hồng là', 'for generator.': 'của bộ sinh: mỗi điểm giả nên đi về phía nào.',
    "this sample needs to move upper right to decrease generator's loss.": 'Điểm này nên đi lên bên phải để bộ sinh bớt sai.',
    'generator derives samples from noise': 'Bộ sinh biến nhiễu thành điểm', 'discriminator classifies samples': 'Bộ phân biệt đoán thật hay giả',
    'computes discriminator loss': 'Tính sai số của bộ phân biệt', 'computes discriminator gradients': 'Tính gradient của bộ phân biệt', 'updates discriminator based on gradients': 'Sửa bộ phân biệt theo gradient',
    'discriminator classifies fake samples only': 'Bộ phân biệt chỉ xem điểm giả', 'computes generator loss': 'Tính sai số của bộ sinh', 'computes generator gradients': 'Tính gradient của bộ sinh', 'updates generator based on gradients': 'Sửa bộ sinh theo gradient',
    'it may take a few tens of seconds.': 'Có thể mất vài chục giây.',
    'draw a distribution above, then click the apply button.': 'Vẽ một đám điểm ở khung trên, rồi bấm “Dùng hình này”.', apply: 'Dùng hình này',
  },
  'diffusion-explainer': {
    'a higher value strengthens': 'Số càng lớn thì', "image's": 'ảnh', 'adherence to': 'càng bám sát', 'text prompt': 'câu mô tả', 'but may cause exaggeration': 'nhưng dễ bị làm quá',
    'truncate if prompt consists of more than 77 tokens (words) pad with <end> if less than 77 tokens': 'Dài quá 77 token thì cắt, ngắn hơn thì thêm <end>.', 'vector for each token': 'mỗi token một vector',
    'stable diffusion uses a special': 'Stable Diffusion dùng một', 'that connects text with image.': 'loại đặc biệt, nối được chữ với ảnh.',
    "for an image-caption pair, the text encoder converts the caption's tokens": 'Với một cặp ảnh và chú thích, Text Encoder đổi các token của chú thích',
    "into a vector that is close to the image's vector, produced by a paired": 'thành một vector nằm gần vector của ảnh. Vector của ảnh do một bộ mã hoá ảnh',
    'image encoder (not used in stable diffusion), in hybrid text-image space.': 'đi kèm tạo ra (Stable Diffusion không dùng bộ này), trong cùng một không gian.',
    'predicts noise to remove': 'đoán phần nhiễu cần bỏ', controls: 'quyết định', 'how well the image representation adheres to text prompt.': 'ảnh bám sát câu mô tả tới đâu.',
    'higher gives stronger adherence but can exaggerate.': 'Càng lớn càng bám sát, nhưng dễ bị làm quá.', 'how?': 'Vì sao?', weaken: 'làm yếu',
    'multiply by a small number to gradually denoise over multiple timesteps': 'Nhân với một số nhỏ để khử nhiễu dần qua nhiều bước',
    'timestep is also input to unet.': 'UNet cũng được báo đang ở bước mấy.', 'a lower timestep value informs unet': 'Số bước càng nhỏ, UNet càng biết', 'that the latent has more noise.': 'là ảnh còn nhiều nhiễu.',
    'unet predicts two noises': 'UNet đoán hai phần nhiễu', '(1) generic noise conditioned on an empty prompt': '(1) nhiễu chung, khi câu mô tả để trống', '(2) noise conditioned on your text prompt.': '(2) nhiễu theo câu mô tả của bạn.',
    'to generate images strongly adhering to your text prompt, stable diffusion computes the weighted sum of the two noises with the weights controlled by the': 'Để ảnh bám sát câu mô tả, Stable Diffusion cộng hai phần nhiễu ấy theo một tỉ lệ, do',
    '. the larger the guidance scale, the stronger adherence to the text prompt.': ' quyết định. Số này càng lớn thì ảnh càng bám sát câu mô tả.',
  },
  energyvis: {
    'how your co': 'Khí CO', 'emissions are calculated': 'được tính ra sao', emissions: 'thải ra', 'emissions (co': 'thải ra (CO', 'lbs)': 'tính bằng pound)',
    "entering 'what-if' mode": 'Thử một phương án khác', "you're trying to explore an alternative! this will change your carbon output and your projections.": 'Đường khí thải và phần ước tính sẽ đổi theo lựa chọn mới.',
    "no, don't do that": 'Thôi, giữ nguyên', 'yes, explore alternatives': 'Thử xem', "you're currently exploring alternatives! click reset to reset alternatives with default values.": 'Bạn đang xem một phương án khác. Bấm “Đặt lại” để về số ban đầu.',
    settings: 'Cài đặt', 'measuring unit (y-axis)': 'Đơn vị của trục đứng', 'carbon (co': 'Khí thải (CO', 'cumulative consumption': 'Cộng dồn qua các vòng', off: 'Tắt', on: 'Bật',
  },
  dodrio: { 'dependencies predicted by attention heads with top': 'Các đầu đứng đầu về', 'instance embedding': 'Bản đồ các câu' },
  viscuit: {
    accuracy: 'Độ chính xác', 'activation score threshold': 'Ngưỡng kích hoạt', 'confusion matrix': 'Bảng nhầm lẫn', 'biased celeba': 'CelebA đã làm lệch',
    'activation score': 'Điểm kích hoạt', 'for subgroups': 'của từng nhóm', 'concept patches': 'Ảnh làm nó sáng nhất', 'ground truth': 'Nhãn thật', prediction: 'Máy đoán', smiling: 'Cười', 'not smiling': 'Không cười',
  },
};

/** Nhãn có số thay đổi, xét trước cả hai bảng trên. */
const ownPatterns: Record<string, [RegExp, string][]> = {
  viscuit: [
    [/^subgroup #(\d+)$/, 'Nhóm #$1'], [/^similar subgroup #(\d+)$/, 'Nhóm tương tự #$1'],
    [/^underperforming subgroup #(\d+)$/, 'Nhóm hiệu suất thấp #$1'], [/^well-performing similar subgroup #(\d+)$/, 'Nhóm tương tự, làm tốt #$1'],
    [/^- underperforming \(#(\d+)\)$/, '- Hiệu suất thấp (#$1)'], [/^- well-performing \(#(\d+)\)$/, '- Hiệu suất tốt (#$1)'],
  ],
  energyvis: [[/^quantity: (\d+)$/, 'Số lượng: $1'], [/^alternative: (\d+)$/, 'Phương án mới: $1']],
  'diffusion-explainer': [[/^representation of timestep (\d+)$/, 'Representation ở bước $1']],
};

/** Cụm chữ bị ngắt làm hai dòng. Dịch riêng từng dòng thì sai trật tự từ (“Bộ phân biệt / loss”), nên thay cả cụm. Khoá là bộ chọn CSS, mỗi phần tử của mảng là một dòng. */
const ownPhrases: Record<string, Record<string, string[]>> = {
  ganlab: {
    '#component-d-loss .component-loss-label': ['Loss bộ', 'phân biệt'],
    '#component-g-loss .component-loss-label': ['Loss', 'bộ sinh'],
    '#component-generated-prediction .component-label': ['Chấm xem', 'thật hay giả'],
  },
  'diffusion-explainer': { '#denoise-latent-out-noise-expl-text-1': ['Representation'], '#denoise-latent-out-noise-expl-text-2': ['đã tinh chỉnh'] },
};
function phraseLine(node: Node, tool: string): string | undefined {
  const parent = node.parentElement;
  const lines = parent && Object.entries(ownPhrases[tool] ?? {}).find(([selector]) => parent.matches(selector))?.[1];
  return lines?.[[...parent!.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE && child.textContent!.trim()).indexOf(node as ChildNode)];
}

export function translateToolLabel(value: string, tool = ''): string {
  const trimmed = value.trim();
  const normalized = trimmed.replace(/\s+/g, ' ').replace(/:$/, '').toLowerCase();
  const pattern = ownPatterns[tool]?.find(([shape]) => shape.test(normalized));
  const own = pattern ? normalized.replace(pattern[0], pattern[1]) : ownLabels[tool]?.[normalized];
  if (!own && isTechnicalTerm(value)) return value;
  const key = own ? undefined : Object.keys(labels).find(label => label.toLowerCase() === normalized);
  const text = own ?? (key && labels[key]);
  return text ? value.replace(trimmed, () => text + (trimmed.endsWith(':') ? ':' : '')) : value;
}

/** Chỗ không phải chữ của giao diện: mã, ô nhập, biểu tượng. */
const UNTOUCHED = 'script, style, textarea, [contenteditable], .material-icons';
/**
 * Chỗ hiện chữ lấy từ dữ liệu: token và câu mẫu. Dịch vào đây là sai, vì một từ trong câu có thể trùng với tên nút
 * (“figure it out” từng thành “figure it Ra” trong Dodrio).
 * Dòng đầu là Transformer Explainer, dòng sau là Dodrio.
 */
const DATA_TEXT = [
  '.cell .label', '.token-id', '.editable', '.token-string', '.softmax .text-box',
  '.token-group', '.token-group-saliency', '.token-text-group', '.node-group', '.text-token', '.tree-group', '.text-row',
].join(', ');

export function localizeTool(root: HTMLElement) {
  const tool = root.dataset.nativeSlug ?? '';
  const translate = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE && !node.parentElement?.closest(`${UNTOUCHED}, ${DATA_TEXT}`)) {
      const before = node.textContent ?? '';
      const after = phraseLine(node, tool) ?? translateToolLabel(before, tool);
      if (before !== after) node.textContent = after;
    }
    if (node instanceof Element) {
      for (const attribute of ['title', 'aria-label', 'placeholder']) {
        const before = node.getAttribute(attribute);
        if (before !== null) {
          const after = translateToolLabel(before, tool);
          if (before !== after) node.setAttribute(attribute, after);
        }
      }
    }
    for (const child of node.childNodes) translate(child);
  };
  translate(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') for (const child of record.addedNodes) translate(child);
      else translate(record.target);
    }
  });
  const watch = (node: Node) => observer.observe(node, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder'] });
  watch(root);
  // Hộp thoại và bảng cài đặt của công cụ được gắn thẳng vào body, nằm ngoài khung.
  const outside = new MutationObserver(records => {
    for (const record of records) for (const child of record.addedNodes) if (child instanceof HTMLDivElement) { translate(child); watch(child); }
  });
  outside.observe(document.body, { childList: true });
  window.addEventListener('pagehide', () => { observer.disconnect(); outside.disconnect(); }, { once: true });
}
