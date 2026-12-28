import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { rehypeFormulas } from './src/lib/rehype-formulas.mjs';
import { remarkModes } from './src/lib/remark-modes.mjs';

export default defineConfig({
  // GitHub Pages: SITE_URL=https://<user>.github.io BASE_PATH=/<repo> (see .github/workflows/deploy.yml).
  site: process.env.SITE_URL ?? 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
  integrations: [mdx(), sitemap()],
  // Hình tương tác nằm ở ../tools: cho máy chủ lúc viết bài (npm run dev) đọc cả CSS ở đó.
  vite: { server: { fs: { allow: ['..'] } } },
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
    processor: unified({
      remarkPlugins: [remarkMath, remarkModes],
      rehypePlugins: [[rehypeKatex, { strict: false }], rehypeFormulas],
    }),
  },
});
