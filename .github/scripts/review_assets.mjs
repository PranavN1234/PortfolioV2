// Run only the trusted base decoder, with bounded input and no service tokens.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const input = readFileSync(0);
if (input.length > 2 * 1024 * 1024) throw Error('Asset too large');
const image = sharp(input, { failOn: 'warning', limitInputPixels: 20_000_000 });
const { format, width, height, pages, hasAlpha } = await image.metadata();
if (!['webp', 'png'].includes(format) || (pages ?? 1) !== 1) throw Error('Unsupported image');
const pixels = await image.ensureAlpha().raw().toBuffer();
process.stdout.write(JSON.stringify({
  format, width, height, hasAlpha,
  rgba_sha256: createHash('sha256').update(pixels).digest('hex'),
}));
