import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

/** Mọi bài, và những bài nằm trong lộ trình ở trang chủ, đọc thẳng từ nguồn để test không phải liệt kê lại. */
const root = join(process.cwd(), 'src/content/posts');
export const posts = readdirSync(root, { recursive: true }).map(String).filter((file) => file.endsWith('.mdx')).map((file) => {
  const source = readFileSync(join(root, file), 'utf8');
  const field = (name: string) => source.match(new RegExp(`^${name}:\\s*(\\S+)`, 'm'))?.[1] ?? '';
  const id = basename(file, '.mdx');
  return { id, url: `/${field('category')}/${id}/`, viz: field('viz'), modes: /^<Beginner>$/m.test(source) };
});
const order = [...readFileSync(join(process.cwd(), 'src/lib/path.ts'), 'utf8').matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]!);
export const lessons = order.flatMap((id) => posts.find((post) => post.id === id) ?? []);
