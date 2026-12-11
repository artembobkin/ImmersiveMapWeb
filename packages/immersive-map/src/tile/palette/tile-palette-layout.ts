// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

/** The frame's palette as the GPU holds it (tile/palette/tile-palette.ts). */

/** The colours the palette's buffer holds: fixed, so the frame groups never change. */
export const TILE_PALETTE_CAPACITY = 1024;
/** One colour, a `vec4f`. */
export const TILE_PALETTE_COLOR_BYTES = 16;

/**
 * Writes the RGB of the colour at `place` of a frame's palette
 * (`TilePaletteFrame.colors`) into `target` at `offset` (the Swift
 * `TilePaletteFrame.rgb`): black for a place the palette does not have. The
 * colour's alpha is not a label's: its opacity is its style's.
 */
export function writePaletteRgb(target: Float32Array, offset: number, colors: Float32Array, place: number): void {
  const at = place * 4;
  const has = at + 2 < colors.length;
  target[offset] = has ? colors[at]! : 0;
  target[offset + 1] = has ? colors[at + 1]! : 0;
  target[offset + 2] = has ? colors[at + 2]! : 0;
}

/** The floats of one colour's two looks (crates/frame-wasm `TilePalette.looks`). */
export const TILE_PALETTE_LOOK_FLOATS = 9;

/**
 * Resolves a palette's looks into a frame's colours, four floats each,
 * straight alpha (the core's `PaletteColor::resolved`): the globe's look
 * handed over to the plane's by `handover` (1 on the plane), a look kept up
 * to a camera zoom read at `zoom` and switched there at once. `looks` are
 * nine floats a colour: the plane's RGBA, the globe's RGB, the share of the
 * alpha kept on the globe, the zoom the globe's look holds up to (zero for
 * a look handed over with the air). Returns whether a colour of `target`
 * changed.
 */
export function resolvePaletteLooks(looks: Float32Array, handover: number, zoom: number, target: Float32Array): boolean {
  const t = Math.min(Math.max(handover, 0), 1);
  const count = Math.min(Math.floor(looks.length / TILE_PALETTE_LOOK_FLOATS), Math.floor(target.length / 4));
  let changed = false;
  for (let i = 0, from = 0, to = 0; i < count; i++, from += TILE_PALETTE_LOOK_FLOATS, to += 4) {
    const alpha = looks[from + 3]!;
    const globeAlpha = looks[from + 7]!;
    const untilZoom = looks[from + 8]!;
    // A look kept up to a zoom is one or the other whole; otherwise the two are mixed by the handover.
    const share = untilZoom > 0 ? (zoom < untilZoom ? 0 : 1) : t;
    const r = Math.fround(looks[from + 4]! + (looks[from]! - looks[from + 4]!) * share);
    const g = Math.fround(looks[from + 5]! + (looks[from + 1]! - looks[from + 5]!) * share);
    const b = Math.fround(looks[from + 6]! + (looks[from + 2]! - looks[from + 6]!) * share);
    const a = Math.fround(alpha * (globeAlpha + (1 - globeAlpha) * share));
    if (target[to] !== r || target[to + 1] !== g || target[to + 2] !== b || target[to + 3] !== a) {
      target[to] = r;
      target[to + 1] = g;
      target[to + 2] = b;
      target[to + 3] = a;
      changed = true;
    }
  }
  return changed;
}

/**
 * A style's palette as the frame resolves it: its looks, read from the core
 * once, and the colours of the last frame. A frame whose handover and zoom
 * give the colours it already has does no work: the looks are resolved only
 * when the handover moves or the zoom crosses one a look is switched at.
 */
export class TilePaletteLooks {
  /** The frame's colours, four floats each, resolved in place. */
  readonly colors: Float32Array;
  /** The camera zooms a look is switched at, ascending. */
  private readonly switchZooms: readonly number[];
  private handover = Number.NaN;
  private zoomBand = -1;

  /** `looks` are the core's (`TilePalette.looks`), at most `capacity` colours of them. */
  constructor(
    private readonly looks: Float32Array,
    capacity: number = TILE_PALETTE_CAPACITY,
  ) {
    const count = Math.min(Math.floor(looks.length / TILE_PALETTE_LOOK_FLOATS), capacity);
    this.colors = new Float32Array(count * 4);
    const zooms = new Set<number>();
    for (let i = 0; i < count; i++) {
      const zoom = looks[i * TILE_PALETTE_LOOK_FLOATS + 8]!;
      if (zoom > 0) zooms.add(zoom);
    }
    this.switchZooms = [...zooms].sort((a, b) => a - b);
  }

  /** Resolves the colours of a frame. Returns whether a colour changed. */
  resolve(handover: number, zoom: number): boolean {
    const t = Math.min(Math.max(handover, 0), 1);
    // The switch zooms the camera has reached: the looks read nothing else of the zoom.
    let band = 0;
    while (band < this.switchZooms.length && zoom >= this.switchZooms[band]!) band++;
    if (t === this.handover && band === this.zoomBand) return false;
    this.handover = t;
    this.zoomBand = band;
    return resolvePaletteLooks(this.looks, t, zoom, this.colors);
  }
}
