// Số liệu và phép tính của hình "Bút chì và bút mực". Tên tầng, mã từ chối và số đo lấy từ mã nguồn và tài liệu thiết kế
// của SDVX Modeler. Các đề nghị ở bước 1 là ví dụ minh hoạ, phát lại theo đúng thứ tự tầng; không chạy mô hình hay dự án nào.

/** The validation stages a candidate transaction passes before one journalled commit (workspace/validation.py). */
export const STAGES = [
  { id: 'WORKSPACE_ADMISSIBILITY', group: 'Nền', label: 'Workspace hợp lệ', what: 'Revision đã biết, không có bản sao workspace lồng nhau, file đích được phép ghi theo vai trò.' },
  { id: 'STRICT_ROUNDTRIP', group: 'Nền', label: 'Round-trip nguyên vẹn', what: 'Đọc rồi ghi lại không đổi byte nào ngoài vùng sửa.' },
  { id: 'XSD_SCHEMA', group: 'Cú pháp', label: 'XSD schema', what: 'Đúng revision AUTOSAR khai báo trong xsi:schemaLocation (7 revision được cache).' },
  { id: 'REFERENCE_INTEGRITY', group: 'Cú pháp', label: 'Tham chiếu', what: 'Mọi REF giải được, đúng meta-class đích, không mơ hồ giữa các AR path trùng.' },
  { id: 'ECUC_CONSTRAINT', group: 'Định nghĩa', label: 'Ràng buộc BSWMD', what: 'Kiểu, MIN/MAX, literal, multiplicity của từng tham số theo định nghĩa module.' },
  { id: 'ECUC_CONFORMANCE', group: 'Định nghĩa', label: 'Conformance', what: 'Cấu trúc container, choice, DESTINATION-REF; không bao giờ bị bỏ qua.' },
  { id: 'DOMAIN_INVARIANT', group: 'Miền', label: 'Invariant khai thác', what: 'Quy luật học từ baseline: định danh duy nhất, cấp số cộng, tham chiếu phủ…' },
  { id: 'SCOPED_BASELINE', group: 'Miền', label: 'So với baseline', what: 'Chỉ lỗi mới phát sinh mới bị chặn; lỗi có sẵn trong baseline không chặn việc khác.' },
  { id: 'DUPLICATE_IDENTIFIER', group: 'Miền', label: 'Định danh trùng', what: 'DID, DTC, NvM block id… không trùng với cái đã có.' },
  { id: 'EFFECT_DIFF', group: 'Hiệu ứng', label: 'Effect contract', what: 'Diff ngữ nghĩa phải khớp hiệu ứng đã khai báo: expected, optional, forbidden.' },
  { id: 'CLOSURE_ACCOUNTING', group: 'Hiệu ứng', label: 'Closure đầy đủ', what: 'Mọi vai trò bắt buộc của closure (Dcm, NvM, Rte, SWC…) đều có mặt.' },
  { id: 'TEXTUAL_CHURN', group: 'Hiệu ứng', label: 'Churn văn bản', what: 'Số byte đổi không vượt mức khai báo; 6 trường dialect của file giữ nguyên.' },
  { id: 'EXTERNAL_TOOLCHAIN', group: 'Ngoài', label: 'Toolchain ngoài', what: 'Kiểm tra bằng công cụ của nhà cung cấp khi có; nếu không có thì báo SKIPPED, không giả vờ PASS.' },
] as const;
export type StageId = typeof STAGES[number]['id'];
export type Outcome = 'PASS' | 'FAIL' | 'DEGRADED' | 'SKIPPED' | 'NOT_RUN';

export interface Proposal {
  id: string;
  title: string;
  call: string;
  /** Stage that stops it; absent = commits. */
  stopsAt?: StageId;
  degraded?: StageId[];
  code: string;
  detail: string;
  repair?: string;
  lesson: string;
}

export const PROPOSALS: Proposal[] = [
  {
    id: 'ok', title: 'Thêm DID từ một DID mẫu đã xác nhận',
    call: 'add_did_transaction(did=0xF1A0, analog=DID_VEHICLE_ID, storage="NvM")',
    code: 'COMMITTED', detail: 'changed_files: Dcm.arxml, NvM.arxml, Rte.arxml, Dcm_swc.arxml. Diff ngữ nghĩa khớp effect contract; 0 lỗi mới so với baseline.',
    degraded: ['EXTERNAL_TOOLCHAIN'], lesson: 'Một thay đổi hợp lệ đi qua mọi tầng rồi được ghi đúng một lần qua journal. Tầng toolchain ngoài báo SKIPPED vì không có DaVinci headless; hệ thống nói rõ điều đó thay vì báo PASS.',
  },
  {
    id: 'raw', title: 'Sửa thẳng văn bản file .arxml',
    call: 'replace_in_file("Config/ECUC/Dcm.arxml", "…Size>8<", "…Size>16<")',
    stopsAt: 'WORKSPACE_ADMISSIBILITY', code: 'SEMANTIC_TRANSACTION_REQUIRED',
    detail: 'Tool ghi văn bản thường không được tạo hay sửa ARXML. Nothing was written.',
    repair: 'Gợi ý: configure_dcm_* transaction, hoặc preflight_diag_change để xem trước.',
    lesson: 'Bị chặn trước mọi kiểm tra khác: quyền ghi ARXML chỉ thuộc về transaction. Lời từ chối kèm hướng đi để agent không thử lại cùng một lời gọi.',
  },
  {
    id: 'generated', title: 'Ghi vào file do công cụ sinh ra',
    call: 'configure_ecuc_container(file="DaVinci_Project/…/Dcm_Generated.arxml", …)',
    stopsAt: 'WORKSPACE_ADMISSIBILITY', code: 'PROTECTED_RESOURCE',
    detail: 'Vai trò file GENERATED_OUTPUT (nhận diện theo nội dung, độ tin cậy 1.0) có writability READ_ONLY. Bằng chứng: AUTOSAR_ROLE_WRITABILITY, “no write authority owns it”.',
    lesson: 'Quyền ghi do vai trò file quyết định (ADR-029), không do đường dẫn. Mọi file sinh tự động, BSWMD và định nghĩa ECUC đều chỉ đọc.',
  },
  {
    id: 'max', title: 'Đặt giá trị vượt MAX trong BSWMD',
    call: 'configure_ecuc_container(action="set", definition=…/DcmDspSecurityLevel, value=0x41)',
    stopsAt: 'ECUC_CONSTRAINT', code: 'INVALID_VALUE',
    detail: 'BSWMD: ECUC-INTEGER-PARAM-DEF, MIN 1, MAX 63. Giá trị 65 vượt MAX 63.',
    repair: 'Nếu agent gọi action="add" lên tham số đã có (UPPER-MULTIPLICITY 1), lời từ chối ECUC_EDIT_LEAF_ALREADY_PRESENT kèm corrected_call đổi sang "set", không tự áp dụng.',
    lesson: 'Ràng buộc đến từ file BSWMD của nhà cung cấp, không từ trí nhớ của model. Không có BSWMD thì tầng này báo DEGRADED, không bao giờ PASS.',
  },
  {
    id: 'dest', title: 'Tham chiếu sai loại đích',
    call: 'set_reference(…/DcmDspDataBlockIdRef → /Dem/DemConfigSet/DemEventParameter_X)',
    stopsAt: 'REFERENCE_INTEGRITY', code: 'REFERENCE_DESTINATION_MISMATCH',
    detail: 'DESTINATION-REF yêu cầu NvMBlockDescriptor; đích là DemEventParameter. Trạng thái giải: RESOLVED_WRONG_TARGET_TYPE.',
    lesson: 'File vẫn là XML hợp lệ và qua XSD. Chỉ bộ giải tham chiếu biết meta-class mới bắt được lỗi này.',
  },
  {
    id: 'unique', title: 'Cấp trùng NvM block id',
    call: 'add_storage_pair_transaction(block="DID_F1A0", block_id=7)',
    stopsAt: 'DOMAIN_INVARIANT', code: 'ECUC_OBSERVED_UNIQUE',
    detail: 'Invariant UNIQUE trên NvMNvramBlockIdentifier: 18 lần xuất hiện trong baseline, 0 phản ví dụ, kiểu INTEGER. Id 7 đã thuộc NvMBlock_Calibration.',
    repair: 'identity_allocation.next_in_observed_progression đề xuất id tiếp theo trong dãy quan sát được.',
    lesson: 'Invariant được khai thác từ baseline, không từ chính thay đổi, nên một transaction không thể tự hợp thức hóa lỗi của mình. Chỉ chặn khi đủ bằng chứng: ít nhất 3 lần ủng hộ, 0 phản ví dụ, có định nghĩa kiểu.',
  },
  {
    id: 'closure', title: 'Thêm DID nhưng quên phía Rte',
    call: 'add_did_transaction(…) // plan bỏ sót SWC-PORT-MAPPING',
    stopsAt: 'CLOSURE_ACCOUNTING', code: 'CLOSURE_INCOMPLETE',
    detail: 'required_closure_roles: DCM_DATA, DCM_DID, NVM_BLOCK, RTE_MAPPING, SWC_PORT. Thiếu RTE_MAPPING.',
    lesson: 'Một port bị thiếu là một sự vắng mặt, không phải một tham chiếu hỏng, nên kiểm tra tham chiếu không thấy. Kế toán closure thì thấy.',
  },
  {
    id: 'churn', title: 'Ghi lại file với kết thúc dòng LF',
    call: 'transaction commit trên file CRLF xuất từ công cụ Windows',
    stopsAt: 'TEXTUAL_CHURN', code: 'DIALECT_CHANGED',
    detail: 'Dialect của file: không BOM, indent 2, CRLF, xmlns đứng đầu, UUID chữ thường. Ứng viên đổi EOL thành LF: 3.642 dòng đổi cho một sửa 6 dòng.',
    lesson: 'Sự cố thật đã xảy ra trước khi tầng này tồn tại. Giờ mọi thay đổi về BOM, khai báo, EOL, indent, thứ tự thuộc tính gốc hay chữ hoa UUID đều bị chặn.',
  },
];

/** Run a proposal through the stages: PASS until the stopping stage, then NOT_RUN. */
export function run(proposal: Proposal): Record<StageId, Outcome> {
  const out = {} as Record<StageId, Outcome>;
  let stopped = false;
  for (const stage of STAGES) {
    if (stopped) out[stage.id] = 'NOT_RUN';
    else if (stage.id === proposal.stopsAt) { out[stage.id] = 'FAIL'; stopped = true; }
    else out[stage.id] = proposal.degraded?.includes(stage.id) ? (stage.id === 'EXTERNAL_TOOLCHAIN' ? 'SKIPPED' : 'DEGRADED') : 'PASS';
  }
  return out;
}

/** Measured figures (sources in the article). */
export const DATA = {
  // docs/arxml-agent-architecture/docs/20_reality_binding_microsar.md §20.4 (file roles), §20.8 (dialects)
  fileRoles: [['ECUC_ACTIVE', 37], ['BSW_INTERNAL_BEHAVIOR', 31], ['DEVELOPER_WORKSPACE', 15], ['SWC_GENERATED', 9], ['SYSTEM_IMPORT', 5], ['ECUC_PARALLEL', 2], ['GENERATED_OUTPUT', 1], ['TOOL_BACKUP', 1]] as [string, number][],
  dialects: [83, 19, 2, 1, 1, 1],
  definitionRoots: [['/MICROSAR', 22422], ['/bplus', 777], ['/AUTOSAR/EcucDefs', 34]] as [string, number][],
  // benchmarks/dcm-did/eval40/table.txt — 40 DID requests, same baseline, one at a time
  eval40: { legacy: { pass: 25, median: 162 }, dsh: { pass: 32, median: 67.5 }, total: 40 },
  // docs/arxml-agent-architecture/docs/26_production_scale_qualification.md
  scale: [[1, 0.092], [10, 0.808], [25, 3.77], [52, 16.505]] as [number, number][],
  // Telemetry snapshot of the in-house engine, 2026-06-22 → 2026-07-16 (git history of README.md)
  latency: [['p50', 54.96], ['p90', 709.49], ['p95', 1581.91], ['max', 3231.76]] as [string, number][],
  tokens: { prompt: 67_069_570, completion: 3_841_022 },
  time: { llm: 87.5, tools: 0.53 },
};

/** Câu hỏi của mỗi trạm, nói bằng lời thường, cùng thứ tự với STAGES. */
export const QUESTIONS = ['Có được mở cuốn này không?', 'Chép lại có y nguyên không?', 'Đúng mẫu giấy chưa?', 'Mũi tên chỉ đúng chỗ chưa?', 'Con số có vượt mức không?', 'Ngăn nào vào ngăn nấy chưa?', 'Có phá nếp cũ của sổ không?', 'Có gây ra lỗi mới không?', 'Có trùng số với ai không?', 'Có sửa ngoài phần đã hứa không?', 'Có bỏ sót cuốn nào không?', 'Có làm xáo trộn chỗ khác không?', 'Hỏi thêm thợ ngoài, nếu có'] as const;
/** Tám đề nghị kể bằng lời thường: [đề nghị, vì sao bị chặn hay được qua]. */
export const PLAIN: Record<string, readonly [title: string, why: string]> = {
  ok: ['Thêm một mã, chép theo mẫu đã đúng', 'Qua cả mười ba trạm. Bác bảo vệ chép vào sổ đúng một lần, rồi đưa biên lai. Trạm cuối ghi rõ “không có thợ ngoài để hỏi”, chứ không giả vờ là đã hỏi.'],
  raw: ['Cầm bút mực viết thẳng vào sổ', 'Dừng ngay ở trạm đầu. Trợ lý chỉ có bút chì. Bác chỉ luôn cách làm đúng, để trợ lý khỏi thử lại y như cũ.'],
  generated: ['Sửa cuốn do máy in ra', 'Dừng ở trạm đầu. Cuốn này do máy khác in, có sửa thì lần in sau cũng mất.'],
  max: ['Viết số 65 vào ô chỉ nhận tới 63', 'Dừng ở trạm 5. Sổ luật của hãng ghi ô này từ 1 tới 63. Bác tra sổ luật, không tin trí nhớ của trợ lý.'],
  dest: ['Vẽ mũi tên sang nhầm loại sổ', 'Dừng ở trạm 4. Chữ viết đúng chính tả, giấy đúng mẫu, nhưng mũi tên trỏ vào sổ báo lỗi thay vì sổ bộ nhớ.'],
  unique: ['Dùng lại số 7 đã có người dùng', 'Dừng ở trạm 7. Trong sổ cũ, 18 ngăn đều có số riêng, chưa lần nào trùng. Bác học nếp ấy từ sổ cũ, không học từ tờ nháp.'],
  closure: ['Thêm mã mà quên một cuốn', 'Dừng ở trạm 11. Thứ bị quên thì không để lại dấu vết gì. Bác phải đếm đủ các cuốn cần có mới biết là thiếu.'],
  churn: ['Chép lại cả cuốn bằng kiểu chữ khác', 'Dừng ở trạm 12. Chỉ cần sửa 6 dòng mà 3.642 dòng bị đổi kiểu xuống dòng. Chuyện này từng xảy ra thật.'],
};

export interface Edit { from: number; to: number; text: string }
export const LINE = 'A=1; B=2', EDITS: readonly [Edit, Edit] = [{ from: 2, to: 3, text: '100' }, { from: 7, to: 8, text: '9' }], WANT = 'A=100; B=9';
/** Áp lần lượt các chỗ sửa, vị trí tính trên dòng gốc. Trả về dòng chữ sau mỗi lần. */
export const patch = (line: string, edits: readonly Edit[]) => { const out = [line]; for (const e of edits) out.push(out.at(-1)!.slice(0, e.from) + e.text + out.at(-1)!.slice(e.to)); return out; };

/** Tủ sổ có sẵn 253 mũi tên gãy. Mỗi đề nghị chữa được bao nhiêu chỗ cũ và làm gãy thêm bao nhiêu chỗ mới. */
export const OLD_FAULTS = 253;
export const CHANGES = [{ id: 'sach', fixed: 0, broke: 0 }, { id: 'gay', fixed: 0, broke: 1 }, { id: 'lon', fixed: 3, broke: 1 }] as const;
export type Rule = 'het' | 'ke' | 'dem' | 'so';
export const RULES: readonly Rule[] = ['het', 'ke', 'dem', 'so'];
/** true là cho qua. Chỉ luật cuối so từng lỗi trước với sau: E mới = E sau trừ E trước. */
export const allows = (rule: Rule, c: (typeof CHANGES)[number]) => ({ het: OLD_FAULTS - c.fixed + c.broke === 0, ke: true, dem: OLD_FAULTS - c.fixed + c.broke <= OLD_FAULTS, so: c.broke === 0 })[rule];
export const rightAnswer = (c: (typeof CHANGES)[number]) => c.broke === 0;

/** Hỏi ý kiến: việc nhỏ hỏi với xác suất p, việc lớn hỏi hết. Tính theo giá trị kỳ vọng. */
export const JOBS = [{ n: 80, good: 0.75 }, { n: 20, good: 0.5 }] as const;
export function poll(p: number) {
  const ask = [p, 1], votes = JOBS.map((j, i) => j.n * ask[i]), good = JOBS.map((j, i) => j.n * j.good * ask[i]), weight = ask.map((x) => 1 / x);
  const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
  return { ask, votes, good, weight, naive: sum(good) / sum(votes), fair: sum(good.map((g, i) => g * weight[i])) / sum(votes.map((v, i) => v * weight[i])), truth: sum(JOBS.map((j) => j.n * j.good)) / sum(JOBS.map((j) => j.n)) };
}
/** Tiền chữ của một lượt: chữ đã nhớ sẵn rẻ hơn chữ mới. */
export const bill = (prompt: number, cached: number, fresh = 10, cheap = 1) => ({ right: (prompt - cached) * fresh + cached * cheap, twice: prompt * fresh + cached * cheap });
