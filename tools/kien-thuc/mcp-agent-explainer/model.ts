// Mô hình số cho bài mcp-va-kien-truc-multi-agent.
// Thứ tự thông điệp theo đặc tả MCP bản 2026-07-28 (modelcontextprotocol.io). Số công cụ và token của năm máy chủ, tỉ lệ chọn đúng công cụ:
// Anthropic, “Advanced tool use”, 24/11/2025. Bữa tiệc 12 giờ công, 25 token mỗi dòng sổ là ví dụ tự đặt.

export const APPS = ['Soạn mã', 'Trò chuyện', 'Trực sự cố', 'Chăm khách', 'Báo cáo', 'Dòng lệnh', 'Điện thoại', 'Trang web'] as const;
export const TOOLS = ['Lịch', 'Thư', 'Kho mã', 'Cơ sở dữ liệu', 'Nhắn tin', 'Tệp chung', 'Báo lỗi', 'Thanh toán', 'Bản đồ', 'Ghi chú', 'Nhật ký', 'Thời tiết'] as const;
/** Công cụ đổi cách đăng nhập trong ví dụ “một chỗ đổi, mấy chỗ sửa”. */
export const CHANGED = 2;
export const adapters = (apps: number, tools: number) => ({ pairs: apps * tools, shared: apps + tools });

export type Actor = 'user' | 'model' | 'app' | 'server';
export const ACTORS: Record<Actor, string> = { user: 'Người dùng', model: 'Mô hình', app: 'Ứng dụng', server: 'Máy chủ MCP' };
export interface Step { readonly from: Actor; readonly to: Actor; readonly say: string; readonly wire?: string; readonly key?: boolean }
export type FeatureId = 'tools' | 'resources' | 'prompts';
export interface Feature { readonly name: string; readonly decider: Actor; readonly why: string; readonly steps: readonly Step[] }
export const FEATURES: Record<FeatureId, Feature> = {
  tools: { name: 'Công cụ', decider: 'model', why: 'Mô hình tự chọn lúc dùng, nên phải có người gật đầu trước những việc không sửa lại được.', steps: [
    { from: 'app', to: 'server', say: '“Có những công cụ gì?”', wire: 'tools/list' },
    { from: 'server', to: 'app', say: 'Danh sách kèm tờ hướng dẫn' },
    { from: 'app', to: 'model', say: 'Câu hỏi và danh sách' },
    { from: 'model', to: 'app', say: '“Xem thời tiết ở Huế”', key: true },
    { from: 'app', to: 'user', say: '“Cho phép không?”' },
    { from: 'app', to: 'server', say: 'Chạy thật', wire: 'tools/call' },
    { from: 'server', to: 'app', say: '“31 độ, có mây”' },
  ] },
  resources: { name: 'Tài liệu', decider: 'app', why: 'Tài liệu chỉ để đọc. Ứng dụng quyết định lấy tờ nào, mô hình không phải tốn một lượt nghĩ.', steps: [
    { from: 'app', to: 'server', say: '“Có những tài liệu gì?”', wire: 'resources/list' },
    { from: 'server', to: 'app', say: 'Danh sách, mỗi tờ một địa chỉ' },
    { from: 'app', to: 'app', say: 'Ứng dụng chọn tờ cần', key: true },
    { from: 'app', to: 'server', say: 'Lấy tờ ấy', wire: 'resources/read' },
    { from: 'server', to: 'app', say: 'Nội dung' },
    { from: 'app', to: 'model', say: 'Câu hỏi và tài liệu' },
  ] },
  prompts: { name: 'Mẫu câu', decider: 'user', why: 'Mẫu câu là việc làm đi làm lại. Người dùng bấm thì mới chạy.', steps: [
    { from: 'app', to: 'server', say: '“Có những mẫu nào?”', wire: 'prompts/list' },
    { from: 'server', to: 'app', say: 'Danh sách mẫu' },
    { from: 'app', to: 'user', say: 'Hiện thành lệnh tắt' },
    { from: 'user', to: 'app', say: 'Bấm “báo cáo sự cố”', key: true },
    { from: 'app', to: 'server', say: 'Xin mẫu ấy', wire: 'prompts/get' },
    { from: 'server', to: 'app', say: 'Mẫu đã điền sẵn' },
    { from: 'app', to: 'model', say: 'Đưa mẫu cho mô hình' },
  ] },
};

export interface Server { readonly name: string; readonly tools: number; readonly tokens: number }
export const SERVERS: readonly Server[] = [
  { name: 'GitHub', tools: 35, tokens: 26000 }, { name: 'Slack', tools: 11, tokens: 21000 }, { name: 'Sentry', tools: 5, tokens: 3000 },
  { name: 'Grafana', tools: 5, tokens: 3000 }, { name: 'Splunk', tools: 2, tokens: 2000 },
];
export const WINDOW = 200000, SEARCH_TOOL = 500, FOUND_TOOLS = 3000, ROW_TOKENS = 25, KEEP = 0.02;
export interface Budget { readonly tools: number; readonly guides: number; readonly rows: number; readonly all: number; readonly leanGuides: number; readonly leanRows: number; readonly lean: number }
/** Bày hết hướng dẫn và dữ liệu thô ra bàn, so với tra mục lục (một công cụ tìm và vài công cụ tìm được) và lọc dữ liệu ở ngoài. */
export function budget(on: readonly boolean[], rowCount: number): Budget {
  const used = SERVERS.filter((_, i) => on[i]), guides = used.reduce((sum, server) => sum + server.tokens, 0), rows = rowCount * ROW_TOKENS;
  const leanGuides = Math.min(guides, SEARCH_TOOL + FOUND_TOOLS), leanRows = Math.round(rows * KEEP);
  return { tools: used.reduce((sum, server) => sum + server.tools, 0), guides, rows, all: guides + rows, leanGuides, leanRows, lean: leanGuides + leanRows };
}
export const PICK_RATE = [{ name: 'Claude Opus 4', before: 49, after: 74 }, { name: 'Claude Opus 4.5', before: 79.5, after: 88.1 }] as const;

export const WORK = 12, BRIEFING = 0.5, MAX_HELPERS = 9;
/** Bữa tiệc 12 giờ công: phần nối đuôi làm trước, dặn từng người nửa giờ, rồi chia đều phần còn lại. */
export const finishTime = (helpers: number, share: number) => (1 - share) * WORK + BRIEFING * helpers + share * WORK / helpers;
export const bestCrew = (share: number) => Array.from({ length: MAX_HELPERS }, (_, i) => i + 1).reduce((best, k) => (finishTime(k, share) < finishTime(best, share) - 1e-9 ? k : best), 1);
