/** Site-wide metadata and category definitions. */

export const SITE = {
  name: 'AI4E',
  tagline: 'Học AI bằng cách nhìn nó tính',
  description:
    'Học AI bằng tiếng Việt. Mỗi bài có hình chạy phép tính thật và ba cách đọc: dễ hiểu, kỹ thuật, chuyên gia.',
  author: 'Nhan Huynh (AI4E)',
  year: 2026,
} as const;

export type CategorySlug = 'kien-thuc' | 'du-an';

export interface CategoryMeta {
  slug: CategorySlug;
  label: string;
  description: string;
  /** Inner SVG markup (Lucide-style, 24×24 viewBox, stroke icons). */
  icon: string;
  href: string;
}

export const CATEGORIES: Record<CategorySlug, CategoryMeta> = {
  'kien-thuc': {
    slug: 'kien-thuc',
    label: 'Kiến thức',
    description:
      'Từ cách máy sửa một lần đoán sai, tới cách một mô hình ngôn ngữ chọn từ tiếp theo. Mỗi bài một ý, một hình và ba cách đọc.',
    icon: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    href: '/kien-thuc/',
  },
  'du-an': {
    slug: 'du-an',
    label: 'Dự án',
    description:
      'Những ý ấy khi đem ra dùng: bản đồ cơ thể người, nhân vật biết nói, agent sửa file kỹ thuật, công cụ soi thiên lệch và điện năng của AI.',
    icon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    href: '/du-an/',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [CATEGORIES['kien-thuc'], CATEGORIES['du-an']];

export function isCategorySlug(value: string): value is CategorySlug {
  return Object.prototype.hasOwnProperty.call(CATEGORIES, value);
}

export function getCategory(slug: string): CategoryMeta | undefined {
  return isCategorySlug(slug) ? CATEGORIES[slug] : undefined;
}

export interface NavItem {
  label: string;
  href: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Trang chủ', href: '/' },
  { label: 'Kiến thức', href: '/kien-thuc/' },
  { label: 'Dự án', href: '/du-an/' },
  { label: 'Tin nghiên cứu', href: '/ai-news/' },
  { label: 'Chủ đề', href: '/chu-de/' },
  { label: 'Giới thiệu', href: '/gioi-thieu/' },
];

/** True when `pathname` belongs to the section `href` (home matches only itself). */
export function isActivePath(pathname: string, href: string, base = '/'): boolean {
  const norm = (p: string) => (p.endsWith('/') ? p : `${p}/`);
  const prefix = base.replace(/\/+$/, '');
  const path = norm(pathname === prefix ? '/' : prefix && pathname.startsWith(prefix + '/') ? pathname.slice(prefix.length) : pathname);
  const target = norm(href);
  if (target === '/') return path === '/';
  return path === target || path.startsWith(target);
}
