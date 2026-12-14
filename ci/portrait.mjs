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

// Compare a broad cheek sample and bright hair reflections with the original
// glossy Home still. A neutral gray tint used to replace the warm brown on move.
function finish({ data, info }, left, top, width, height, checkGloss = false) {
  const skin = [0, 0, 0], hair = [];
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = ((top + y) * info.width + left + x) * 4;
      if (data[i + 3] < 210) continue;
      // Exclude dark brown spectacle rims and eyebrows from the skin sample.
      if (data[i] > 140 && data[i] - data[i + 2] > 40 && x > width * .25 && x < width * .75) {
        for (let c = 0; c < 3; c++) skin[c] += data[i + c];
        count++;
      } else if (checkGloss && y < height * .45 && data[i + 1] < 200) hair.push(data[i + 1]);
    }
  }
  hair.sort((a, b) => a - b);
  return { skin: skin.map(value => Math.round(value / count)), gloss: hair[Math.floor(hair.length * .95)] };
}
const rgba = path => sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const home = finish(await rgba('src/assets/home/rest.png'), 64, 0, 384, 300, true);

// The lenses and raised hands used to darken the whole face mid-gesture.
const glasses = await rgba('dist/_astro/' + readdirSync('dist/_astro').find(path => path.startsWith('glasses.')));
for (let i = 0; i < 25; i++) {
  const { skin } = finish(glasses, i % 5 * 256 + 32, Math.floor(i / 5) * 320, 192, 165);
  assert.ok(skin.every((v, c) => Math.abs(v - home.skin[c]) <= 5),
    `Glasses frame ${i} changed skin from ${home.skin} to ${skin}`);
}

// Each head needs a transparent margin so blending cannot cut through hair,
// the chef's hat or the hand holding the phone in adjacent directions.
for (const pose of ['home', 'backpack', 'glasses', 'headphones', 'chef', 'phone']) {
  const file = readdirSync('dist/_astro').find(path => path.startsWith('look-' + pose + '.'));
  assert.ok(file, 'Missing tracking sheet for ' + pose);
  const sheet = await rgba('dist/_astro/' + file);
  const { data, info } = sheet;
  const bodyHeight = info.width / 10 * 1.25;
  const top = pose === 'home' ? bodyHeight * 6 : bodyHeight;
  const width = info.width / (pose === 'phone' ? 10 : 14);
  const height = (info.height - top) / 9;
  assert.ok(Number.isInteger(width) && Number.isInteger(height) && height > 0);
  const center = pose === 'phone' ? 3 : 4;
  const waist = await sharp('dist/_astro/' + file).extract({
    left: Math.floor(info.width / 20), top: Math.floor(bodyHeight * .96), width: 5, height: 5,
  }).extractChannel('red').raw().toBuffer();
  assert.ok(waist.reduce((sum, value) => sum + value, 0) / waist.length < 50,
    `${pose} switched to lighter denim during tracking`);
  if (pose === 'phone') {
    // The moving phone arm needs a longer section of rendered sweater.
    // Check the plain fabric below the elbow for a horizontal join.
    const fabric = await sharp('dist/_astro/' + file).extract({
      left: 74, top: 141, width: 20, height: 26,
    }).greyscale().removeAlpha().raw().toBuffer();
    let previous;
    for (let i = 0; i < fabric.length; i += 20) {
      const mean = fabric.subarray(i, i + 20).reduce((sum, v) => sum + v, 0) / 20;
      if (previous !== undefined) assert.ok(Math.abs(mean - previous) < 3, 'Visible seam across the phone sweater');
      previous = mean;
    }
  }
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < info.width / width; col++) {
      const gloss = row === 4 && col === center && (pose === 'home' || pose === 'backpack');
      const sample = finish(sheet, col * width, top + row * height, width, height, gloss);
      assert.ok(sample.skin.every((v, i) => Math.abs(v - home.skin[i]) <= 5),
        `${pose} at column ${col}, row ${row} changed skin from ${home.skin} to ${sample.skin}`);
      if (gloss) assert.ok(sample.gloss >= home.gloss - 24,
        `${pose} lost the hair highlights (${home.gloss} to ${sample.gloss})`);
    }
  }
  for (let y = top; y < info.height; y++) {
    const edge = (y - top) % height === 0 || (y - top) % height === height - 1;
    for (let x = 0; x < info.width; x++) {
      if (!edge && x % width !== 0 && x % width !== width - 1) continue;
      if (data[(y * info.width + x) * 4 + 3] > 100) assert.fail(`${pose} clipped at ${x}, ${y}`);
    }
  }
}
