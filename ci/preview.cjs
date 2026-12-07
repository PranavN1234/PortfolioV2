const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { validateBytes } = require('gltf-validator');

const props = {
  EquipHeadphones: 'Headphones',
  EquipGlasses: 'Glasses',
  EquipChefHat: 'ChefHat',
  EquipTie: 'TieAndCollar',
  AnswerPhone: 'Phone',
};

// Playwright fulfills every allowed request locally, including ES module imports.
async function review(model, inspect, {width = 1440, still, reduce = false} = {}) {
  const files = new Map([
    ['/', {contentType: 'text/html', body: `<!doctype html>
      <meta name="viewport" content="width=device-width">
      <style>body{margin:0} canvas,img{width:min(100%,560px);display:block}</style>
      <script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>`}],
    ['/avatar.glb', {body: readFileSync(model)}],
  ]);
  if (still) files.set('/rest.webp', {body: readFileSync(still), contentType: 'image/webp'});
  for (const path of ['build/three.module.js', 'build/three.core.js',
    'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js',
    'examples/jsm/utils/SkeletonUtils.js']) {
    files.set('/' + path, {path: resolve(__dirname, 'node_modules/three', path),
      contentType: 'text/javascript'});
  }
  const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({
      viewport: {width, height: width === 390 ? 844 : 900},
      reducedMotion: reduce ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.text().includes('No target node')) errors.push(msg.text());
    });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = url.origin === 'https://avatar.test' && files.get(url.pathname);
      if (file && !(reduce && url.pathname === '/avatar.glb')) return route.fulfill(file);
      errors.push('Unexpected request ' + url.href);
      return route.abort();
    });
    await page.goto('https://avatar.test/');
    await page.evaluate(setup, props);
    await inspect(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

async function setup(props) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const img = document.body.appendChild(new Image());
    img.src = '/rest.webp';
    await img.decode();
    return;
  }
  const T = await import('three');
  const { GLTFLoader } = await import('/examples/jsm/loaders/GLTFLoader.js');
  const { scene, animations } = await new GLTFLoader().loadAsync('/avatar.glb');
  const renderer = new T.WebGLRenderer({alpha: true, antialias: true, preserveDrawingBuffer: true});
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 2.25;
  const canvas = document.body.appendChild(renderer.domElement);
  renderer.setSize(canvas.clientWidth, Math.round(canvas.clientWidth * 1.25), false);
  const camera = new T.OrthographicCamera(-3.04, 3.04, 3.8, -3.8, 0.1, 40);
  camera.position.set(0, 3.88, 15);
  const key = new T.DirectionalLight(0xfff6ed, 2.15);
  key.position.set(-4, 7, 6);
  const fill = new T.DirectionalLight(0xd9eaff, 1.35);
  fill.position.set(4, 2, 4);
  const rim = new T.DirectionalLight(0xffe8d2, 1.75);
  rim.position.set(3, 4, -3);
  scene.add(key, fill, rim, new T.HemisphereLight(0xfffaff, 0xf8f3ff, 1.35));
  const mixer = new T.AnimationMixer(scene);
  const node = name => scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  const groups = Object.values(props).map(node).filter(Boolean);
  const clips = Object.fromEntries(animations.map(clip => [clip.name, clip]));
  let active;
  function sample(name, fraction, draw = true) {
    if (name !== active) {
      mixer.stopAllAction();
      for (const group of groups) group.visible = group.name === props[name];
      if (name) {
        const action = mixer.clipAction(clips[name]);
        action.setLoop(T.LoopOnce, 1);
        action.clampWhenFinished = true;
        action.reset().play();
      }
      active = name;
    }
    if (name) {
      const action = mixer.clipAction(clips[name]);
      action.paused = true;
      action.time = fraction * clips[name].duration;
      mixer.update(0);
    }
    scene.updateMatrixWorld(true);
    if (draw) renderer.render(scene, camera);
  }
  sample(null, 0);
  window.avatar = {T, canvas, camera, scene, clips, groups, node, sample, props, mixer, renderer};
}

function checkPlayback() {
  const {T, canvas, camera, clips, groups, node, sample, props, mixer, renderer, scene} = avatar;
  function check(ok, message) {
    if (!ok) throw new Error(message);
  }
  const names = Object.keys(props);
  check(groups.length === names.length, 'Missing accessory groups');
  check(names.every(name => clips[name]) && clips.Greet, 'Missing animation clips');
  check(groups.every(group => !group.visible), 'Accessory visible on first draw');
  check(canvas.getBoundingClientRect().right <= innerWidth, 'Canvas overflow');

  const position = name => node(name).getWorldPosition(new T.Vector3());
  const controls = ['Head', 'Wrist.R', 'Wrist.L', 'FingerIndex.R', 'FingerIndex.L'];
  const rest = controls.map(name => node(name).matrixWorld.clone());
  function neutral(label) {
    controls.forEach((name, i) => {
      const matrix = node(name).matrixWorld.elements;
      check(matrix.every((v, j) => Math.abs(v - rest[i].elements[j]) < 0.0001),
        label + ' did not reset ' + name);
    });
  }

  // Compare rendered pixels too. A moving empty pivot alone must not pass.
  const capture = document.createElement('canvas');
  const {width, height} = canvas;
  capture.width = width;
  capture.height = height;
  const ctx = capture.getContext('2d', {willReadFrequently: true});
  function pixels(label) {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(canvas, 0, 0);
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let x = 0; x < width; x++) check(!data[4 * x + 3], label + ' cropped at top');
    for (let y = 0; y < height; y++) {
      check(!data[4 * y * width + 3] && !data[4 * (y + 1) * width - 1], label + ' cropped at side');
    }
    return data;
  }
  function changed(a, b) {
    let count = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) +
          Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 40) count++;
    }
    return count;
  }
  const bare = pixels('Rest');
  function phoneHeld() {
    // Earpiece near the top of the inner face, in the phone's local Y-up space.
    const speaker = node('Phone').localToWorld(new T.Vector3(0, 0.385, -0.079));
    const gap = speaker.distanceTo(position('Ear'));
    check(gap < 0.3, 'Phone speaker to ear gap: ' + gap);
    check(position('Phone').distanceTo(position('Ear')) < 0.6, 'Phone is away from ear');
    check(position('Wrist.R').y > 3.5, 'Lost phone hold');
  }
  const home = position('Head');
  for (const name of ['Greet', ...names]) {
    const phone = name === 'AnswerPhone';
    const prop = props[name] && node(props[name]);
    const sides = phone || name === 'EquipTie' || !prop ? ['R'] : ['R', 'L'];
    const frames = Math.round(clips[name].duration * 24);
    sample(name, 0, false);
    neutral(name + ' start');
    if (prop) check(prop.scale.x < 0.001, name + ' appears before pickup');
    const fingers = sides.map(side => node('FingerIndex.' + side).quaternion.clone());
    for (let frame = 0; frame <= frames; frame++) {
      sample(name, frame / frames);
      const label = name + ' frame ' + frame;
      const image = pixels(label);
      if (frame === 24) check(changed(bare, image) > 1000, label + ' has no visible gesture');
      check(position('Head').distanceTo(home) < 0.1, label + ' face drift');
      if (frame === 24) sides.forEach((side, i) => {
        check(position('Wrist.' + side).y > 2, label + ' wrist did not lift ' + side);
        check(node('FingerIndex.' + side).quaternion.angleTo(fingers[i]) > 0.01,
          label + ' finger did not bend ' + side);
      });
      if (prop && frame >= (phone ? 10 : 12) && frame <= (phone ? frames : 30)) {
        for (const side of sides) {
          const gap = position('Grip.' + side).distanceTo(position(prop.name + '.' + side));
          check(gap < 0.035, label + ' grip gap ' + side + ' = ' + gap);
        }
      }
    }
    if (!prop) {
      neutral('Greet finish');
    } else {
      const equipped = pixels(name);
      prop.visible = false;
      renderer.render(scene, camera);
      check(changed(equipped, pixels(name)) > 100, name + ' accessory invisible');
      prop.visible = true;
      if (phone) phoneHeld();
      else neutral(name + ' release');
    }
    sample(null, 0, false);
  }

  // Exercise the mixer clock independently of the exact frame samples above.
  function play(name, reverse, draw = false) {
    if (!reverse) sample(name, 0, false);
    const action = mixer.clipAction(clips[name]);
    action.paused = false;
    action.timeScale = reverse ? -1 : 1;
    for (let step = 0; step < 9; step++) {
      mixer.update(clips[name].duration / 8);
      scene.updateMatrixWorld(true);
      check(groups.every(g => g.visible === (g.name === props[name])), name + ' visibility');
      check(camera.zoom === 1, 'Zoomed during ' + name);
      if (draw) renderer.render(scene, camera);
    }
    check(action.paused && action.time === (reverse ? 0 : clips[name].duration), name + ' hold');
    if (reverse) {
      neutral(name + ' reverse');
      sample(null, 0, false);
      check(groups.every(g => !g.visible), name + ' still visible at home');
    } else if (name === 'AnswerPhone') {
      phoneHeld();
    }
  }
  // Run the review interaction with a fixed clock so the result is repeatable in CI.
  canvas.addEventListener('click', () => {
    const equipped = names.find(name => node(props[name]).visible);
    if (equipped) play(equipped, true, true);
    for (let step = 1; step <= 8; step++) {
      check(groups.every(g => !g.visible), 'Accessory present during zoom');
      neutral('Zoom');
      camera.zoom = 1 + 0.55 * step / 8;
      camera.position.y = 3.88 + 0.87 * step / 8;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
  });
  let chat;
  for (const from of names) {
    for (const to of names) {
      if (from === to) continue;
      play(from, false);
      play(from, true);
      play(to, false);
      play(to, true);
    }
    play(from, false, true);
    canvas.click();
    check(camera.zoom > 1, 'Click did not open chat from ' + from);
    check(groups.every(g => !g.visible), 'Accessory visible in chat after ' + from);
    neutral('Chat from ' + from);
    const image = pixels('Chat');
    if (chat) check(changed(chat, image) === 0, 'Chat varies after ' + from);
    chat = image;
    camera.zoom = 1;
    camera.position.y = 3.88;
    camera.updateProjectionMatrix();
  }
}

async function main() {
  const model = 'public/avatar/pranav.glb';
  const still = 'public/avatar/rest.webp';
  const report = await validateBytes(new Uint8Array(readFileSync(model)));
  assert.equal(report.issues.numErrors, 0, JSON.stringify(report.issues.messages.slice(0, 10)));
  console.log('glTF validator passed with ' + report.issues.numWarnings + ' warnings');
  for (const width of [1440, 390]) {
    await review(model, page => page.evaluate(checkPlayback), {width});
    console.log(width + 'px passed six clips, grip, crop, 20 switches, home and five chat routes');
  }
  await review(model, async page => {
    const valid = await page.evaluate(() => {
      const img = document.querySelector('img');
      return !document.querySelector('canvas') && img.naturalWidth > 0 &&
        img.naturalWidth * 5 === img.naturalHeight * 4 && img.clientWidth <= innerWidth;
    });
    assert.ok(valid, 'Reduced motion requires the 4:5 fallback');
  }, {width: 390, still, reduce: true});
  console.log('Reduced motion passed without a GLB request');
}

module.exports = {review, checkPlayback};
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
