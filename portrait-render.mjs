import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const output = '.astro/portrait';
const size = { width: 256, height: 320 };
const origin = { left: 0, top: 0, ...size };

async function neutral(path) {
  return sharp(path).extract(origin).ensureAlpha().raw().toBuffer();
}

// The later renders use flatter lighting. Transfer the lighting of the
// glasses render wherever the neutral pose is still visible. Moving hands
// and accessories get a contrast curve instead of a stationary highlight.
function shade(pixels, width, reference, base) {
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const x = (i / 4) % width % size.width;
    const y = Math.floor(i / 4 / width) % size.height;
    const j = (y * size.width + x) * 4;
    const distance = Math.max(...[0, 1, 2].map(c => Math.abs(pixels[i + c] - base[j + c])));
    const match = Math.min(reference[j + 3], base[j + 3]) / 255 * Math.max(0, 1 - distance / 45);
    for (let c = 0; c < 3; c++) {
      const value = pixels[i + c];
      const contrast = Math.max(0, value * 1.15 - 36);
      const lit = reference[j + c] + value - base[j + c];
      pixels[i + c] = Math.round(Math.min(255, Math.max(0, contrast + match * (lit - contrast))));
    }
  }
}

export async function renderPortraits() {
  await mkdir(output, { recursive: true });
  const reference = await neutral('src/assets/publications/glasses.webp');
  for (const name of ['headphones', 'chef-hat', 'phone', 'tie']) {
    const source = 'src/assets/engineering/' + name + '.webp';
    const base = await neutral(source);
    const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    shade(data, info.width, reference, base);
    const sheet = sharp(data, { raw: info });
    await sheet.clone().webp({ quality: 90 }).toFile(`${output}/${name}.webp`);
    if (name !== 'tie') {
      await sheet.extract({ left: 4 * size.width, top: 4 * size.height, ...size })
        .webp({ quality: 90 }).toFile(`${output}/${name}-still.webp`);
    }
  }
}
