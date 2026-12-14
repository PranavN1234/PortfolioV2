// A point on the nose moves farther than the ears for the same head turn.
// Reproject the four neighboring views onto a rounded face before blending.
// Moving the entire tile by the eyes' displacement makes the outline pulse.
export function headRenderer(image: HTMLImageElement, height: number, home: boolean, phone: boolean) {
  const columns = phone ? 10 : 14;
  const top = height * (home ? 6 : 1);
  const w = image.naturalWidth / columns, h = (image.naturalHeight - top) / 9;
  const step = (phone ? .73 : 1.4) / (columns - 1);
  const unit = height / (home ? 6.34 : 7.6);
  const pivot = height - (4 - (home ? .41 : .08)) * unit;
  const buffer = document.createElement('canvas');
  buffer.width = 2 * w;
  buffer.height = 2 * h;
  const source = buffer.getContext('2d', { willReadFrequently: true });
  if (!source) return null;
  const output = new ImageData(w, h);
  let left = -1, upper = -1;
  let tiles: Uint8ClampedArray;
  let lastYaw = NaN, lastPitch = NaN;

  return function head(yaw: number, pitch: number) {
    if (yaw === lastYaw && pitch === lastPitch) return output;
    lastYaw = yaw;
    lastPitch = pitch;
    const col = (yaw + (phone ? .51 : .7)) / step, row = (pitch + .34) / .08;
    const x = Math.max(0, Math.min(columns - 2, Math.floor(col)));
    const y = Math.max(0, Math.min(7, Math.floor(row)));
    if (left !== x || upper !== y) {
      // Keep only the current 2x2 block. Constant angles during a wave
      // reuse the finished head without another readback or resample.
      left = x;
      upper = y;
      source.globalCompositeOperation = 'copy';
      source.drawImage(image, w * x, top + h * y, 2 * w, 2 * h, 0, 0, 2 * w, 2 * h);
      tiles = source.getImageData(0, 0, 2 * w, 2 * h).data;
    }

    const u = col - x, v = row - y;
    const weights = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
    const stride = 8 * w;
    const pixels = output.data;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
    // Use the same neck pivot and roll as the offline camera. The face
    // center sits one model unit above the pivot before head rotation.
    const roll = .035 - .055 * yaw;
    const cx = sinYaw * sinPitch - cosYaw * roll;
    const cz = cosYaw * sinPitch + sinYaw * roll;
    for (let j = 0; j < h; j++) {
      const py = (pivot - j - .5) / unit;
      const dy = (py - cosPitch) / 1.04;
      for (let i = 0; i < w; i++) {
        const px = (i + .5 - w / 2) / unit;
        const dx = px - cx;
        // Approximate visible depth in the rig's orthographic camera.
        // The silhouette stays anchored while the features turn.
        const z = cz + .88 * Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
        const yawX = (z + .055 * py) * unit * step;
        const yawY = .055 * px * unit * step;
        const pitchX = sinYaw * py * unit * .08;
        const pitchY = (cosYaw * z + sinYaw * px) * unit * .08;
        let r = 0, g = 0, b = 0, a = 0;
        for (let k = 0; k < 4; k++) {
          const du = (k & 1) - u, dv = (k >> 1) - v;
          const sampleX = i + du * yawX + dv * pitchX;
          const sampleY = j + du * yawY + dv * pitchY;
          if (sampleX < 0 || sampleY < 0 || sampleX >= w - 1 || sampleY >= h - 1) continue;
          const ix = Math.floor(sampleX), iy = Math.floor(sampleY);
          const fx = sampleX - ix, fy = sampleY - iy;
          const base = (iy + (k >> 1) * h) * stride + 4 * (ix + (k & 1) * w);
          // Sample subpixels in premultiplied alpha to avoid dark fringes.
          for (let q = 0; q < 4; q++) {
            const p = base + (q & 1) * 4 + (q >> 1) * stride;
            const weight = weights[k] * ((q & 1) ? fx : 1 - fx) * (q > 1 ? fy : 1 - fy) * tiles[p + 3];
            a += weight;
            r += tiles[p] * weight;
            g += tiles[p + 1] * weight;
            b += tiles[p + 2] * weight;
          }
        }
        const p = (j * w + i) * 4;
        pixels[p] = a ? r / a : 0;
        pixels[p + 1] = a ? g / a : 0;
        pixels[p + 2] = a ? b / a : 0;
        pixels[p + 3] = a;
      }
    }
    return output;
  };
}
