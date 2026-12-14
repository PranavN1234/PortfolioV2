// Manual export only. The site serves the reviewed sheets, never a runtime rig.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { review } from './preview.cjs';
import { matchFace, renderPortraits } from '../portrait-render.mjs';

const poses = {
  home: [null, 'src/assets/home/wave.webp'],
  backpack: [null, 'src/assets/journey/hold.webp'],
  glasses: ['EquipGlasses', '.astro/portrait/glasses-still.webp'],
  headphones: ['EquipHeadphones', '.astro/portrait/headphones-still.webp'],
  chef: ['EquipChefHat', '.astro/portrait/chef-hat-still.webp'],
  phone: ['AnswerPhone', '.astro/portrait/phone-still.webp'],
};

// The GLB preview uses broad fill lighting. Match the brown skin and two
// bright edge reflections in the original Home and accessory renders.
function lightPortrait() {
  const { scene, renderer, T } = avatar;
  const model = scene.getObjectByName('Avatar');
  renderer.toneMappingExposure = 2.0;
  const lights = scene.children.filter(light => light.isLight);
  for (const light of lights) scene.remove(light);
  for (const [color, intensity, x, y, z] of [
    [0xfff6ed, 2.7, -4, 7, 6], [0xfff1e5, 1.18, 4, 2, 4],
    [0xfff1d9, 5.8, 3, 4, -4], [0xddeeff, 4.1, -4, 1, -3],
  ]) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  scene.add(new T.HemisphereLight(0xfffaff, 0xf8f3ff, .72));
  const materials = new Set();
  model.traverse(part => {
    if (!part.isMesh || materials.has(part.material)) return;
    const material = part.material;
    materials.add(material);
    if (/Honey brown|Warm ear/.test(material.name)) {
      material.color.multiply(new T.Color(1.17, .86, .72));
      material.roughness = .51;
    }
    if (/Espresso|Cocoa|Midnight$|Soft black/.test(material.name)) {
      material.color.multiplyScalar(.91);
      material.roughness = .39;
    }
  });
}

function render({ clip, pose }) {
  const { scene, T, renderer, camera, clips, canvas, props } = avatar;
  const original = scene.getObjectByName('Avatar');
  const model = original.clone();
  const node = name => model.getObjectByName(name);
  original.visible = false;
  scene.add(model);
  const phone = clip === 'AnswerPhone';
  if (clip) {
    const prop = node(props[clip]);
    prop.visible = true;
    const equip = new T.AnimationMixer(model);
    const action = equip.clipAction(clips[clip]);
    action.clampWhenFinished = true;
    action.setLoop(T.LoopOnce, 1).play();
    equip.update(clips[clip].duration);
    node('Head').attach(prop);
  } else if (pose === 'backpack') {
    node('Backpack').scale.setScalar(1);
  }

  const sheet = document.createElement('canvas');
  const home = pose === 'home';
  const w = home ? 336 : 168;
  const h = w * 5 / 4;
  const columns = phone ? 10 : 14;
  const tileWidth = w * 10 / columns;
  const tileHeight = phone ? 156 : h * .6;
  sheet.width = w * 10;
  const top = home ? h * 6 : h;
  sheet.height = top + tileHeight * 9;
  // One still torso per accessory. Home alone keeps the wave timeline.
  node('Head').visible = false;
  if (phone) node('ShoulderR').visible = false;
  const height = home ? 6.34 : 7.6;
  camera.position.y = (home ? .41 : .08) + height / 2;
  camera.top = height / 2;
  camera.bottom = -camera.top;
  camera.right = height * .4;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
  const ctx = sheet.getContext('2d');
  renderer.setSize(w * 2, h * 2, false);
  ctx.imageSmoothingQuality = 'high';
  renderer.render(scene, camera);
  const frames = home ? 60 : 1;
  for (let i = 0; i < frames; i++) {
    ctx.drawImage(canvas, i % 10 * w, Math.floor(i / 10) * h, w, h);
  }

  const head = node('Head');
  head.visible = true;
  if (phone) node('ShoulderR').visible = true;
  const parts = new Set();
  head.traverse(part => parts.add(part));
  if (phone) node('ShoulderR').traverse(part => parts.add(part));
  model.traverse(part => { if (part.isMesh && !parts.has(part)) part.visible = false; });

  const world = obj => obj.getWorldQuaternion(new T.Quaternion());
  const position = obj => obj.getWorldPosition(new T.Vector3());
  const neck = world(head.parent).invert();
  // Pin the grip to the ear. Solve the elbow with fixed upper and lower arm lengths.
  const shoulder = node('ShoulderR'), elbow = node('ElbowR'), wrist = node('WristR');
  const s = position(shoulder), e = position(elbow), hand = position(wrist);
  const upper = e.clone().sub(s), lower = hand.clone().sub(e);
  const a = upper.length(), b = lower.length();
  const socket = head.worldToLocal(hand), grip = world(head).invert().multiply(world(wrist));
  const armRotation = world(shoulder), elbowRotation = world(elbow);
  function fitPhone() {
    const goal = head.localToWorld(socket.clone());
    const axis = goal.clone().sub(s).normalize();
    const distance = T.MathUtils.clamp(goal.distanceTo(s), Math.abs(a - b) + .001, a + b - .001);
    const along = (a*a - b*b + distance*distance) / (2*distance);
    const bend = upper.clone().projectOnPlane(axis).normalize();
    const joint = s.clone().addScaledVector(axis, along).addScaledVector(bend, Math.sqrt(a*a - along*along));
    shoulder.quaternion.setFromUnitVectors(upper.clone().normalize(), joint.clone().sub(s).normalize())
      .multiply(armRotation);
    elbow.quaternion.setFromUnitVectors(lower.clone().normalize(), goal.clone().sub(joint).normalize())
      .multiply(elbowRotation).premultiply(world(shoulder).invert());
    wrist.quaternion.copy(world(elbow).invert().multiply(world(head)).multiply(grip));
  }

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < columns; col++) {
      const yaw = phone ? -.51 + .73 * col / 9 : -.7 + 1.4 * col / (columns - 1);
      const pitch = -.34 + .08 * row;
      head.quaternion.setFromEuler(new T.Euler(pitch, yaw, .035 - .055 * yaw, 'YXZ')).premultiply(neck);
      if (phone) fitPhone();
      renderer.render(scene, camera);
      ctx.drawImage(canvas, w - tileWidth, 0, tileWidth * 2, tileHeight * 2,
        col * tileWidth, top + row * tileHeight, tileWidth, tileHeight);
    }
  }
  scene.remove(model);
  original.visible = true;
  return sheet.toDataURL().split(',')[1];
}

// Reuse the original Home wave or settled corner still for clothing.
// Keep the phone arm on the moving head layer.
async function matchBody(sheet, pose, source) {
  const { data, info } = await sheet.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width / 10, h = w * 5 / 4;
  const home = pose === 'home';
  const body = await sharp(source).resize(home ? info.width : w, home ? h * 6 : h).ensureAlpha().raw().toBuffer();
  const split = home ? .46 : pose === 'phone' ? .70 : .53;
  for (let frame = 0; frame < (home ? 60 : 1); frame++) {
    const x = frame % 10 * w, y = Math.floor(frame / 10) * h;
    for (let row = Math.ceil(.27 * h); row < h; row++) {
      const start = ((y + row) * info.width + x) * 4;
      if (row >= split * h) {
        const offset = home ? start : row * w * 4;
        // The phone arm ends on plain fabric, away from a natural collar
        // seam. Feather its lighting into the still below the elbow.
        const mix = pose === 'phone' ? Math.min(1, (row / h - split) / .1) : 1;
        if (mix === 1) body.copy(data, start, offset, offset + w * 4);
        else for (let i = 0; i < w * 4; i++) {
          data[start + i] = Math.round((1 - mix) * data[start + i] + mix * body[offset + i]);
        }
      } else if (home) {
        // Only the raised hand enters this strip beside the Home cheek.
        const end = start + Math.round(.275 * w) * 4;
        if (frame >= 13 && frame <= 49) body.copy(data, start, start, end);
        else data.fill(0, start, end);
      }
    }
  }
  const top = home ? h * 6 : h;
  const width = info.width / (pose === 'phone' ? 10 : 14);
  const height = (info.height - top) / 9;
  // WebP chroma subsampling mixes the dark rims with the cheeks in the
  // small tiles. Compensate before encoding, then check the decoded sheet.
  const skin = home ? undefined : [pose === 'glasses' ? 202 : 199, 127, 98];
  for (let y = top; y < info.height; y += height) {
    for (let x = 0; x < info.width; x += width) {
      matchFace({ data, info }, x, y, width, height, skin);
    }
  }
  return sharp(data, { raw: info });
}

await renderPortraits();
await mkdir('src/assets/greetings', { recursive: true });
await review('public/avatar/pranav.glb', async page => {
  await page.evaluate(lightPortrait);
  for (const [pose, [clip, source]] of Object.entries(poses)) {
    const sheet = sharp(Buffer.from(await page.evaluate(render, { clip, pose }), 'base64'));
    const portrait = await matchBody(sheet, pose, source);
    await portrait.webp({ quality: 90 }).toFile(`src/assets/greetings/look-${pose}.webp`);
  }
});
