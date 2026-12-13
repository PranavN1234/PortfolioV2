import { sprites } from './sprites';
import { fps } from '../avatar/waveLayout';

async function enableInspector(viewer: HTMLElement) {
  const sheet = viewer.querySelector<HTMLImageElement>('.wave-sheet')!;
  const canvas = viewer.querySelector<HTMLCanvasElement>('.wave-detail canvas')!;
  const grid = viewer.querySelector<HTMLCanvasElement>('.sprite-grid')!;
  if (!sheet.complete) {
    sheet.addEventListener('load', () => void enableInspector(viewer), { once: true });
    return;
  }
  const tiles = grid.getContext('2d');
  if (!sheet.naturalWidth || !tiles || !canvas.getContext('2d')) return;
  const { loadWaveSheet, spritePlayer } = await import('../avatar/wave');
  const picker = viewer.querySelector<HTMLElement>('.sprite-picker')!;
  const menu = picker.querySelector('select')!;
  const controls = viewer.querySelector<HTMLElement>('.frame-controls')!;
  const slider = controls.querySelector('input')!;
  const play = controls.querySelector<HTMLButtonElement>('.play-wave')!;
  const label = viewer.querySelector<HTMLElement>('.selected-frame')!;
  const marker = viewer.querySelector<HTMLElement>('.frame-marker')!;
  const panel = viewer.querySelector<HTMLElement>('.sheet-grid')!;
  const status = viewer.querySelector('.preview-note')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = sprites[0];
  let player = spritePlayer(canvas, sheet, current);
  let cols = current.cols, rows = current.rows;
  let revision = 0;
  let requested = false;
  let playing = false;
  let atPoster = true;

  function display(frame: number) {
    slider.valueAsNumber = frame;
    slider.setAttribute('aria-valuetext', `Frame ${frame} of ${current.frames}`);
    label.textContent = String(frame).padStart(2, '0');
    marker.style.left = ((frame - 1) % cols) * 100 / cols + '%';
    marker.style.top = Math.floor((frame - 1) / cols) * 100 / rows + '%';
    canvas.hidden = false;
  }

  function pause() {
    player.stop();
    playing = false;
    play.setAttribute('aria-label', 'Play ' + current.name.toLowerCase());
  }

  function start(first: number) {
    playing = true;
    atPoster = false;
    play.setAttribute('aria-label', 'Pause ' + current.name.toLowerCase());
    player.play(display, pause, first);
  }

  // Keep the small wave usable while the Home image decodes.
  async function requestFullSize() {
    if (requested || reduced.matches || current.sheet) return;
    requested = true;
    const id = revision;
    try {
      const full = await loadWaveSheet();
      if (id !== revision) return;
      player.stop();
      player = spritePlayer(canvas, full, current);
      if (playing) start(slider.valueAsNumber);
      else player.seek(slider.valueAsNumber);
    } catch {
      if (id === revision) status.textContent = 'Using the smaller preview. The full-size frames couldn’t load.';
    }
  }

  function select(frame: number) {
    pause();
    atPoster = false;
    player.seek(frame);
    display(frame);
    void requestFullSize();
  }

  async function switchSprite() {
    const id = ++revision;
    const index = menu.selectedIndex;
    const next = sprites[index];
    pause();
    controls.inert = true;
    status.textContent = '';
    let image = sheet;
    if (next.sheet) {
      image = new Image();
      image.src = next.sheet;
      try {
        await image.decode();
      } catch {
        if (id !== revision) return;
        menu.value = current.id;
        status.textContent = `Couldn’t load ${next.name}. Showing ${current.name}.`;
        controls.inert = false;
        return;
      }
    }
    if (id !== revision) return;
    current = next;
    requested = false;
    atPoster = true;
    player = spritePlayer(canvas, image, current);
    // Reflow the wide backpack and square accessory sheets into the same space.
    cols = current.sheet ? 7 : current.cols;
    rows = current.sheet ? 4 : current.rows;
    if (current.sheet) {
      grid.width = cols * 80;
      grid.height = rows * 105;
      for (let i = 0; i < current.frames; i++) {
        player.seek(i + 1);
        tiles!.drawImage(canvas, i % cols * 80, Math.floor(i / cols) * 105 + 5, 80, 100);
      }
      grid.setAttribute('aria-label', current.name + ' sequence');
    }
    grid.hidden = !current.sheet;
    sheet.hidden = !!current.sheet;
    panel.style.setProperty('--cols', String(cols));
    panel.style.setProperty('--rows', String(rows));
    viewer.querySelector('.grid-size')!.textContent = cols + ' × ' + rows;
    viewer.querySelector('.frame-total')!.textContent = String(current.frames);
    viewer.querySelector('.sprite-count')!.textContent = (index + 1) + ' / ' + sprites.length;
    viewer.querySelector('.wave-rate')!.textContent = current.sheet
      ? (current.duration / 1000).toFixed(2) + ' s' : fps + ' fps';
    slider.max = String(current.frames);
    slider.setAttribute('aria-label', current.name + ' frame');
    const poster = current.sheet ? current.frames : 24;
    player.seek(poster);
    display(poster);
    canvas.hidden = !current.sheet;
    pause();
    controls.inert = false;
    viewer.dataset.sprite = current.id;
  }

  menu.addEventListener('change', switchSprite);
  for (const button of picker.querySelectorAll<HTMLButtonElement>('button')) {
    button.addEventListener('click', () => {
      menu.selectedIndex = (menu.selectedIndex + Number(button.dataset.step) + sprites.length) % sprites.length;
      void switchSprite();
    });
  }
  slider.addEventListener('input', () => select(slider.valueAsNumber));
  panel.addEventListener('click', event => {
    if (controls.inert) return;
    const box = panel.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left) / box.width * cols);
    const row = Math.floor((event.clientY - box.top) / box.height * rows);
    const frame = 1 + row * cols + col;
    if (frame > 0 && frame <= current.frames) select(frame);
  });
  controls.querySelector('.previous-frame')!.addEventListener('click', () =>
    select(slider.valueAsNumber === 1 ? current.frames : slider.valueAsNumber - 1));
  controls.querySelector('.next-frame')!.addEventListener('click', () =>
    select(slider.valueAsNumber % current.frames + 1));
  play.addEventListener('click', () => {
    if (playing) return pause();
    const frame = slider.valueAsNumber;
    start(atPoster || frame === current.frames ? 1 : frame);
    void requestFullSize();
  });
  reduced.addEventListener('change', () => {
    pause();
    play.hidden = reduced.matches;
  });
  play.hidden = reduced.matches;
  menu.selectedIndex = 0;
  picker.hidden = false;
  controls.hidden = false;
}

void enableInspector(document.querySelector<HTMLElement>('.wave-inspector')!);
