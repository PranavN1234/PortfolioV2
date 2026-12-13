// Only the moving sheet is projected. Keep the live spread in normal document flow.
const layerDiv = (cls: string, parent?: HTMLElement) => {
  const node = document.createElement('div');
  node.className = cls;
  if (parent) parent.append(node);
  return node;
};
const px = (n: number) => n + 'px';

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));

function snapshot(book: HTMLElement, width: number, height: number, side: string) {
  const face = layerDiv('turn-surface');
  face.style.width = px(width);
  face.style.height = px(height);
  face.append(book.querySelector(':scope > .sheets')!.cloneNode(true));
  for (const page of book.querySelectorAll(':scope > .side')) {
    if (side && !page.classList.contains(side)) continue;
    const child = page.cloneNode(true) as HTMLElement;
    child.querySelector('.entry')?.removeAttribute('aria-live');
    face.append(child);
  }
  return face;
}

// A projective mapping keeps the top, bottom and shared edges of each strip together.
function project(a: number[], b: number[], c: number[], d: number[], w: number, h: number) {
  const x1 = b[0] - c[0],
    y1 = b[1] - c[1],
    x2 = d[0] - c[0],
    y2 = d[1] - c[1];
  const sx = a[0] - b[0] + c[0] - d[0],
    sy = a[1] - b[1] + c[1] - d[1];
  const det = x1 * y2 - x2 * y1;
  // At the fold the quadrilateral becomes nearly edge-on. Avoid a singular projection.
  if (Math.abs(b[0] - a[0]) < 1.9 || Math.abs(det) < 0.06 * w * h) {
    const dd = (a[1] + b[1]) / 2;
    return (
      'matrix(' +
      [
        Math.max(0.05, (b[0] - a[0] + c[0] - d[0]) / 2 / w),
        0,
        (d[0] - a[0]) / h,
        ((d[1] + c[1]) / 2 - dd) / h,
        a[0],
        dd,
      ].join(',') +
      ')'
    );
  }
  const g = (sx * y2 - x2 * sy) / det,
    k = (x1 * sy - sx * y1) / det;
  return (
    'matrix3d(' +
    [
      ((1 + g) * b[0] - a[0]) / w,
      ((1 + g) * b[1] - a[1]) / w,
      0,
      g / w,
      ((1 + k) * d[0] - a[0]) / h,
      ((1 + k) * d[1] - a[1]) / h,
      0,
      k / h,
      0,
      0,
      1,
      0,
      a[0],
      a[1],
      0,
      1,
    ].join(',') +
    ')'
  );
}

function positionSurface(face: HTMLElement, offset: number, top: number) {
  face.style.left = px(-offset);
  face.style.top = px(-top);
  return face;
}

// The old and new faces straddle a fixed spine on desktop. On narrow screens
// the whole page turns and its back is blank.
export function createLeaf(book: HTMLElement, direction: number, swap: () => void) {
  const phone = matchMedia('(max-width:800px)').matches;
  const { width, height: oldHeight } = book.getBoundingClientRect();
  const pad = phone ? 5 : 9,
    top = phone ? 5 : 7,
    bottom = phone ? 8 : 9;
  const firstSide = direction > 0 ? 'writing' : 'picture',
    secondSide = direction > 0 ? 'picture' : 'writing';
  const source = snapshot(book, width, oldHeight, phone ? '' : firstSide);
  const still = phone ? null : snapshot(book, width, oldHeight, secondSide);
  swap();
  const newHeight = book.getBoundingClientRect().height;
  const dest = snapshot(book, width, newHeight, phone ? '' : secondSide);
  const layer = layerDiv('turn-layer');
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  const pageWidth = phone ? width - 2 * pad : width / 2 - pad;
  const hinge = phone ? pad : width / 2;
  const stripCount = phone ? 18 : 26;
  const unit = pageWidth / stripCount;
  if (still) {
    const stay = layerDiv('turn-stay' + (direction < 0 ? ' right-page' : ''), layer);
    stay.append(positionSurface(still, direction > 0 ? pad : hinge, top));
  }
  if (phone && direction < 0) {
    const stay = layerDiv('turn-stay single-back', layer);
    stay.append(positionSurface(source, pad, top));
  }
  const cast = layerDiv('turn-cast', layer);
  const leaf = layerDiv('turn-leaf', layer);
  const front = phone && direction < 0 ? dest : source,
    back = phone ? null : dest;
  const frontSign = phone ? 1 : direction;
  const leafHeight = phone ? (direction > 0 ? oldHeight : newHeight) : Math.max(oldHeight, newHeight);
  const pageHeight = leafHeight - top - bottom;
  const strips: { strip: HTMLElement; views: HTMLElement[]; tone: HTMLElement; shown: number }[] = [];
  for (let i = 0; i < stripCount; i++) {
    const strip = layerDiv('turn-strip', leaf);
    strip.style.height = px(pageHeight);
    const views = [front, back].map((face, k) => {
      if (!face) return layerDiv('turn-blank');
      const orientation = frontSign * (k ? -1 : 1);
      const offset = orientation > 0 ? hinge + i * unit : hinge - (i + 1) * unit;
      return positionSurface(face.cloneNode(true) as HTMLElement, offset, top);
    });
    const tone = layerDiv('turn-tone', strip);
    strips.push({ strip, views, tone, shown: -1 });
  }

  book.classList.add('turning');
  book.append(layer);
  function paint(t: number) {
    // Bend by integrating successive tangents. The free edge lifts first
    // and the fold travels inward. The reverse side carries the next print.
    const eased = t * t * (3 - 2 * t);
    const phase = 0.34 * t + 0.66 * eased;
    const travel = phone ? (direction === 1 ? phase : 1 - phase) : phase;
    const arc = Math.sin(Math.PI * travel);
    const lift = phone ? travel * 0.795 : travel;
    const baseHeight = oldHeight + (newHeight - oldHeight) * eased;
    if (oldHeight !== newHeight) {
      book.style.height = px(baseHeight);
      book.style.setProperty('--shorten', px(Math.max(0, newHeight - baseHeight + bottom)));
    }
    const currentHeight = baseHeight - top - bottom;
    if (phone && direction < 0 && oldHeight !== newHeight)
      source.style.transform = 'scaleY(' + baseHeight / oldHeight + ')';
    const depth = pageWidth * (phone ? 10.8 : 5.35);
    let x = 0,
      z = 0,
      tilt = 0,
      leftEdge = 0,
      rightEdge = 0,
      peak = 0;
    const edge = () => {
      const scale = depth / (depth - z);
      const mid = hinge + frontSign * x * scale;
      const half = currentHeight * scale * 0.5,
        cy = top + currentHeight * 0.5 - z * (phone ? 0.006 : 0.017);
      return { up: [mid + tilt, cy - half], down: [mid - tilt, cy + half], x: mid };
    };
    let a = edge();
    for (let i = 0; i < stripCount; i++) {
      const u = (i + 0.5) / stripCount;
      // Stiffer at the binding, more flexible near the edge.
      const bend = phone
        ? clamp((lift + (u - 0.49) * (0.86 * Math.sin(Math.PI * lift))) * Math.PI, 0, Math.PI)
        : Math.PI * clamp(lift + (0.67 * (u - 0.5) + 0.039 * Math.sin(u * 2 * Math.PI)) * arc);
      x += Math.cos(bend) * unit;
      z += Math.sin(bend) * unit;
      const nextX = hinge + frontSign * x * (depth / (depth - z));
      tilt += frontSign * Math.abs(nextX - a.x) * (0.116 - 0.038 * u) * arc;
      const b = edge(),
        dx = b.x - a.x;
      leftEdge = Math.min(leftEdge, b.x - hinge);
      rightEdge = Math.max(rightEdge, b.x - hinge);
      peak = Math.max(peak, z);
      const { strip, tone, views, shown } = strips[i];
      const reverse = dx * frontSign < 0;
      const which = Number(reverse);
      if (Math.abs(dx) < 0.032) {
        strip.hidden = true;
        a = b;
        continue;
      }
      strip.hidden = false;
      if (which !== shown) {
        if (shown !== -1) views[shown].remove();
        strip.prepend(views[which]);
        strips[i].shown = which;
      }
      // A small bleed in the direction of the next slice closes raster seams.
      const extra =
        i === stripCount - 1
          ? 0
          : Math.min(Math.max((2.5 * unit) / Math.max(2.5, Math.abs(dx)), 2), unit * 0.26);
      strip.style.width = px(unit + extra);
      strip.style.transform =
        dx > 0
          ? project(a.up, b.up, b.down, a.down, unit, pageHeight)
          : project(b.up, a.up, a.down, b.down, unit, pageHeight);
      function shade(f: number) {
        const angle = bend + ((f - 0.5) * arc * 1.8) / stripCount;
        const nz = Math.abs(Math.cos(angle)),
          nx = Math.sin(angle) * (reverse ? 1 : -1) * frontSign;
        const shadow = clamp(0.34 * (1 - nz) + nx * 0.112 + 0.13 * (1 - u) * arc, 0, 0.44);
        const shine = clamp(-nx * 0.34 - 0.15 * (1 - nz), 0, 0.18);
        return shadow > 0.025
          ? 'rgba(62,36,14,' + shadow.toFixed(3) + ')'
          : 'rgba(255,254,246,' + shine.toFixed(3) + ')';
      }
      const gradient = dx > 0 ? 'to right' : 'to left';
      tone.style.background = `linear-gradient(${gradient}, ${shade(0)}, ${shade(1)})`;
      a = b;
    }
    const castX = phone ? rightEdge : pageWidth + (leftEdge + rightEdge) * 0.82;
    const spread = (0.075 + (0.5 * peak) / pageWidth) * pageWidth;
    const density =
      (0.16 + 0.22 * arc) * Math.min(1, arc * 5) * (phone ? clamp((rightEdge / pageWidth) * 4) : 1);
    const dark = 'rgba(60,30,9,' + density.toFixed(3) + ')';
    const start = phone ? 0 : castX - spread;
    cast.style.background = `linear-gradient(to right, transparent ${px(start)}, ${dark} ${px(castX)}, transparent ${px(castX + spread)})`;
  }

  paint(0);
  return {
    paint,
    duration: phone ? 655 : 865,
    dispose() {
      layer.remove();
      book.classList.remove('turning');
      book.style.removeProperty('height');
      book.style.removeProperty('--shorten');
    },
  };
}
