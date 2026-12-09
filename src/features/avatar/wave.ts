import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadWave(canvas: HTMLCanvasElement, modelUrl: string) {
  const { scene, animations } = await new GLTFLoader().loadAsync(modelUrl);
  for (const name of ['Headphones', 'Glasses', 'ChefHat', 'TieAndCollar', 'Phone']) {
    const group = scene.getObjectByName(name);
    if (group) group.visible = false;
  }
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 2.25;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const camera = new THREE.OrthographicCamera(-2.72, 2.72, 3.4, -3.4, .1, 40);
  camera.position.set(0, 3.48, 15);
  const key = new THREE.DirectionalLight(0xfff6ed, 2.15);
  key.position.set(-4, 7, 6);
  const fill = new THREE.DirectionalLight(0xd9eaff, 1.35);
  fill.position.set(4, 2, 4);
  const rim = new THREE.DirectionalLight(0xffe8d2, 1.75);
  rim.position.set(3, 4, -3);
  scene.add(key, fill, rim, new THREE.HemisphereLight(0xfffaff, 0xf8f3ff, 1.35));
  const mixer = new THREE.AnimationMixer(scene);
  const clip = THREE.AnimationClip.findByName(animations, 'Greet');
  if (!clip) throw new Error('Missing Greet animation');
  const duration = clip.duration;
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  let frame = 0;

  function stop() {
    cancelAnimationFrame(frame);
    action.stop();
  }

  return {
    play(onFrame: (frame: number) => void, onComplete: () => void) {
      stop();
      action.reset().play();
      const start = performance.now();
      function draw(now: number) {
        const seconds = Math.min((now - start) / 1000, duration);
        mixer.setTime(seconds);
        const height = canvas.parentElement!.clientHeight;
        renderer.setSize(height * .8, height, false);
        renderer.render(scene, camera);
        onFrame(Math.min(20, Math.floor(seconds / duration * 19) + 1));
        if (seconds < duration) frame = requestAnimationFrame(draw);
        else onComplete();
      }
      frame = requestAnimationFrame(draw);
    },
    stop,
    dispose() {
      stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => {
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) value.dispose();
            }
            material.dispose();
          });
        }
      });
      renderer.dispose();
    },
  };
}
