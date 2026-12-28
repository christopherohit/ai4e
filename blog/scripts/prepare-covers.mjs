import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const covers = new URL('../src/assets/covers/', import.meta.url);
const sources = {
  'cnn-explainer': 'tools/kien-thuc/cnn-explainer/public/assets/figures/preview.png',
  'transformer-explainer': 'tools/kien-thuc/transformer-explainer/static/preview/teaser.png',
  'diffusion-explainer': 'tools/kien-thuc/diffusion-explainer/assets/preview/de_crownjewel.png',
  ganlab: 'tools/kien-thuc/ganlab/ganlab-teaser.png',
  dodrio: 'https://i.imgur.com/wA5wudI.png',
  fairvis: 'tools/du-an/FairVis/teaser.png',
  viscuit: 'tools/du-an/VisCUIT/assets/logo/thumbnail.png',
  // The repository README references this teaser; it has no local raster preview.
  energyvis: 'https://i.imgur.com/gqqnF3d.png',
};
// Sơ đồ chụp từ trang báo còn dính chữ bị cắt dở ở trên và dưới: chỉ lấy phần hình, đặt giữa khung 16:9 nền trắng.
const diagrams = {
  'gated-delta-net': ['gated-delta-net-diagram.png', { left: 296, top: 156, width: 828, height: 882 }],
  'qwen3-8-flash-next': ['qwen3-8-flash-next-architecture.png', { left: 190, top: 38, width: 1218, height: 1244 }],
  'sparse-attention': ['qwen-sparse-attention-diagram.png', { left: 80, top: 222, width: 1434, height: 740 }],
};
await mkdir(covers, { recursive: true });
for (const [slug, [file, area]] of Object.entries(diagrams)) {
  const drawing = await sharp(fileURLToPath(new URL(`../src/assets/figures/${file}`, import.meta.url))).flatten({ background: '#fff' }).extract(area)
    .resize(1500, 830, { fit: 'inside' }).toBuffer();
  await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#fff' } }).composite([{ input: drawing }]).webp({ quality: 88 }).toFile(fileURLToPath(new URL(`${slug}.webp`, covers)));
}
if (process.argv.includes('--diagrams')) process.exit(0);
for (const [slug, source] of Object.entries(sources)) {
  let input;
  if (source.startsWith('https:')) {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${slug}: HTTP ${response.status}`);
    input = Buffer.from(await response.arrayBuffer());
  } else input = fileURLToPath(new URL(source, root));
  const output = fileURLToPath(new URL(`${slug}.webp`, covers));
  await sharp(input).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 85 }).toFile(output);
  const meta = await sharp(output).metadata();
  if (!meta.width || meta.width > 1600) throw new Error(`${slug}: invalid cover dimensions`);
  console.log(`${slug}: ${meta.width}x${meta.height}`);
}
await writeFile(new URL('.handoff/survey.json', root), JSON.stringify({
  surveyedAt: new Date().toISOString(),
  note: 'Recovered cover survey from repository files; EnergyVis teaser URL comes from its README.',
  thumbnailCandidates: sources,
}, null, 2) + '\n');
