/** Phép tính của hình "Số áo và cuốn sách luật". Bốn câu luật rút từ một định nghĩa tham số kiểu AUTOSAR, viết gọn lại. */
export type Verdict = 'PASS' | 'FAIL' | 'DEGRADED' | 'CONFLICT';
export type Source = 'hang' | 'cho' | 'nhin' | 'hai';

export const RULE = { min: 1, max: 63, upper: 1 } as const;
/** Cuốn thứ hai ghi khác, dùng cho tình huống hai sách mâu thuẫn. */
export const RIVAL = { min: 1, max: 31 } as const;
/** Các số đang có trong dự án: chỉ là manh mối, không phải luật. */
export const SEEN = [10, 15, 20, 30] as const;

/** Định nghĩa rút gọn; phần tử thứ hai là số thứ tự câu luật mà dòng ấy sinh ra (1…5), 0 là dòng nối. */
export const XML: readonly (readonly [line: string, facet: number])[] = [
  ['<ECUC-MODULE-DEF>', 0], ['  <SHORT-NAME>Dcm</SHORT-NAME>', 0], ['  <REFINED-MODULE-DEF-REF>', 5], ['    /AUTOSAR/EcucDefs/Dcm', 5], ['  </REFINED-MODULE-DEF-REF>', 5], ['  …', 0],
  ['  <ECUC-INTEGER-PARAM-DEF>', 1], ['    <SHORT-NAME>DcmDspSecurityLevel</SHORT-NAME>', 0], ['    <DESC>… Value shall be unique.</DESC>', 4], ['    <LOWER-MULTIPLICITY>0</LOWER-MULTIPLICITY>', 3], ['    <UPPER-MULTIPLICITY>1</UPPER-MULTIPLICITY>', 3], ['    <MIN>1</MIN>', 2], ['    <MAX>63</MAX>', 2], ['  </ECUC-INTEGER-PARAM-DEF>', 1], ['</ECUC-MODULE-DEF>', 0],
];

export interface Ask { name: string; value: number; /** true: thêm một số nữa; false: đặt lại số đang có. */ add: boolean; /** Số đang mặc, nếu có. */ has?: number }
export const PEOPLE: readonly Ask[] = [{ name: 'An', value: 20, add: false }, { name: 'Minh', value: 65, add: false }, { name: 'Lan', value: 10, add: false }, { name: 'Tú', value: 20, add: true, has: 15 }, { name: 'Hà', value: 20.5, add: false }];
/** Bạn khác trong đội đang mặc số 10. */
export const TAKEN = [10];
/** Bốn câu luật: số nguyên, trong khoảng, đếm không quá một, không trùng. */
export const checks = (a: Ask): readonly [boolean, boolean, boolean, boolean] => [Number.isInteger(a.value), a.value >= RULE.min && a.value <= RULE.max, (a.add ? 1 : 0) + (a.has !== undefined || !a.add ? 1 : 0) <= RULE.upper, !TAKEN.includes(a.value)];

/** Phán quyết theo nguồn luật. Chỉ nhìn các số khác thì không bao giờ được nói "đạt". */
export function judge(value: number, source: Source): Verdict {
  if (source === 'hai') return 'CONFLICT';
  if (source === 'nhin') return 'DEGRADED';
  return Number.isInteger(value) && value >= RULE.min && value <= RULE.max ? 'PASS' : 'FAIL';
}

/** Luật chung của ví dụ: 1 tới 100, xuất hiện 0 tới 4 lần. Nhà cung cấp chỉ được thu hẹp (AUTOSAR TPS_ECUC_06008, 01007). */
export const COMMON = { min: 1, max: 100 } as const;
export const refines = (min: number, max: number) => min >= COMMON.min && max <= COMMON.max && min <= max;

/** Ai được ghi: cần đạt và tệp thuộc loại được sửa. */
export const PERMIT: Record<'PASS' | 'DEGRADED' | 'FAIL', readonly [open: 'ghi' | 'hoi' | 'khong', generated: 'khong']> = { PASS: ['ghi', 'khong'], DEGRADED: ['hoi', 'khong'], FAIL: ['khong', 'khong'] };
