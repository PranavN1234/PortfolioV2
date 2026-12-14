import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const output = '.astro/portrait';
const size = { width: 256, height: 320 };
const origin = { left: 0, top: 0, ...size };

async function neutral(path) {
  return sharp(path).extract(origin).ensureAlpha().raw().toBuffer();
}

// The key light changes the exposure of the face as it turns, and the
// glasses cast a shadow during their lift. Match the central skin sample
// to Home at rest while keeping local shading and specular highlights.
export function matchFace({ data, info }, left, top, width, height, target = [196, 128, 100]) {
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = top; y < top + height; y++) {
    for (let x = left + Math.round(width / 4); x < left + width * .75; x++) {
      const i = (y * info.width + x) * 4;
      if (data[i + 3] < 210 || data[i] < 140 || data[i] - data[i + 2] < 40) continue;
      for (let c = 0; c < 3; c++) sum[c] += data[i + c];
      count++;
    }
  }
  if (!count) throw new Error('Missing face in portrait frame');
  const lift = target.map((value, c) => value - sum[c] / count);
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      const i = (y * info.width + x) * 4;
      const red = data[i], blue = data[i + 2];
      // Feather the correction out of dark hair, neutral props and glints.
      const weight = Math.min(1, (red - 95) / 50, (red - blue - 24) / 42, (245 - red) / 20);
      if (weight <= 0) continue;
      for (let c = 0; c < 3; c++) {
        data[i + c] = Math.round(Math.min(255, Math.max(0, data[i + c] + weight * lift[c])));
      }
    }
  }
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
  for (const name of ['glasses', 'headphones', 'chef-hat', 'phone', 'tie']) {
    const source = name === 'glasses' ? 'src/assets/publications/glasses.webp' : 'src/assets/engineering/' + name + '.webp';
    const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (name === 'glasses') {
      for (let i = 0; i < 25; i++) {
        matchFace({ data, info }, i % 5 * size.width, Math.floor(i / 5) * size.height, size.width, 165);
      }
    } else {
      shade(data, info.width, reference, await neutral(source));
    }
    const sheet = sharp(data, { raw: info });
    await sheet.clone().webp({ quality: 90 }).toFile(`${output}/${name}.webp`);
    if (name !== 'tie') {
      await sheet.extract({ left: 4 * size.width, top: 4 * size.height, ...size })
        .webp({ quality: 90 }).toFile(`${output}/${name}-still.webp`);
    }
  }
}
