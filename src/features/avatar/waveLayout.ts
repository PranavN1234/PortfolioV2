// The Blender wave runs left to right in six rows. Frames are numbered from 1.
export const columns = 10;
export const rows = 6;
export const frameCount = columns * rows;
export const fps = 24;
export const wave = { cols: columns, rows, frames: frameCount, duration: frameCount / fps * 1000 };
