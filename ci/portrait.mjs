import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import sharp from 'sharp';

// Every accessory starts at rest. Compare the same opaque pixels at the
// handoff so shifts in shading and hair highlights cannot hide in a mean color.
async function neutral(name) {
  const file = readdirSync('dist/_astro').find(path => path.startsWith(name + '.'));
  return sharp('dist/_astro/' + file)
    .extract({ left: 0, top: 0, width: 256, height: 320 }).ensureAlpha().raw().toBuffer();
}

const reference = await neutral('glasses');
for (const name of ['headphones', 'chef-hat', 'phone', 'tie']) {
  const frame = await neutral(name);
  for (const [region, top, bottom] of [['hair', 50, 90], ['face', 90, 161], ['clothing', 161, 320]]) {
    let difference = 0;
    let samples = 0;
    for (let i = top * 256 * 4; i < bottom * 256 * 4; i += 4) {
      if (reference[i + 3] < 250 || frame[i + 3] < 250) continue;
      for (let channel = i; channel < i + 3; channel++) {
        difference += Math.abs(reference[channel] - frame[channel]);
        samples++;
      }
    }
    assert.ok(difference / samples < 5, `${name} ${region} changed by ${difference / samples} levels`);
  }
}
