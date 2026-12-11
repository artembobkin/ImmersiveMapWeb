// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

/**
 * The frame's palette (the Swift `TilePaletteRenderSubsystem`): the colours
 * of the fills, the lines, the buildings, the labels and the route signs,
 * which the prepared tiles name by their place (a style table's
 * `TilePolygonStyle.paletteIndex`, a label style's `fillColor`) and the
 * frame resolves for itself, the globe's look handed over to the plane's
 * and a look switched at a camera zoom included, so the GPU decides
 * nothing of a colour. Every tile pipeline reads it: binding 9 of the tile
 * frame group (`kTilePaletteBinding`), binding 7 of the standing frame. The
 * labels read the same colours on the CPU (`colors`), into their draw records.
 *
 * The palette is the core's (crates/frame-wasm `TilePalette`), read from
 * the map's style on every frame, so a recolour of an open map draws from
 * the tiles it has in the next frame.
 */

import { TilePalette } from "../../wasm/frame_wasm/frame_wasm.js";
import { assertFrameWasm, isFrameWasmReady } from "../../frame/frame-wasm.ts";
import { type ProtomapsBasemapMapStyle, type ProtomapsBasemapTheme, type RouteShieldAppearance, themesPrepareAlike, themesPrepareAlikeButPalette } from "../../style/theme.ts";
import { tileStyleConfig } from "../loading/tile-parser-config.ts";
import { TILE_PALETTE_CAPACITY, TILE_PALETTE_COLOR_BYTES, TilePaletteLooks, writePaletteRgb } from "./tile-palette-layout.ts";

export { TILE_PALETTE_CAPACITY, TILE_PALETTE_COLOR_BYTES, writePaletteRgb };

/** A value of a theme the core's palette reads: its count of floats, or whether it is there, and its path in the theme. */
interface ThemeField {
  readonly floats: number;
  readonly presence: boolean;
  readonly path: readonly string[];
}

/** The values the core's palette reads of a theme, in its order (crates/frame-wasm `TilePalette.themeFields`), read once. */
let themeFields: readonly ThemeField[] | undefined;

function paletteThemeFields(): readonly ThemeField[] {
  themeFields ??= TilePalette.themeFields()
    .split("\n")
    .map((line) => {
      const colon = line.indexOf(":");
      const count = line.slice(0, colon);
      return { floats: count === "?" ? 1 : Number(count), presence: count === "?", path: line.slice(colon + 1).split(".") };
    });
  return themeFields;
}

/** The floats of one route sign: whether the rule signs, whether the sign has a band, its fill, its number's colour, its border and its band. */
const SIGN_FLOATS = 14;

/**
 * A theme as the core's palette reads it (crates/frame-wasm
 * `TilePalette.ofTheme`): numbers alone, the values of the theme the core
 * names, in its order, then its route signs, every rule's and the
 * fallback's last. A value under a null (the globe's layers of a theme
 * without them) is zeros.
 */
export function themePaletteValues(theme: ProtomapsBasemapTheme): Float32Array {
  const fields = paletteThemeFields();
  const signs: readonly (RouteShieldAppearance | null)[] = [...theme.routeShields.rules.map((rule) => rule.appearance), theme.routeShields.fallback];
  const values = new Float32Array(fields.reduce((sum, field) => sum + field.floats, 0) + signs.length * SIGN_FLOATS);
  let at = 0;
  for (const field of fields) {
    let value: unknown = theme;
    for (const key of field.path) value = value === null || value === undefined ? undefined : (value as Readonly<Record<string, unknown>>)[key];
    if (field.presence) values[at] = value === null || value === undefined ? 0 : 1;
    else if (typeof value === "number") values[at] = value;
    else if (Array.isArray(value)) values.set(value.slice(0, field.floats) as number[], at);
    at += field.floats;
  }
  for (const sign of signs) {
    if (sign !== null) {
      values[at] = 1;
      values[at + 1] = sign.headerColor === null ? 0 : 1;
      values.set(sign.fillColor, at + 2);
      values.set(sign.textColor, at + 5);
      values.set(sign.borderColor, at + 8);
      if (sign.headerColor !== null) values.set(sign.headerColor, at + 11);
    }
    at += SIGN_FLOATS;
  }
  return values;
}

/** The core's palette of a style: a built-in style's by its name, a theme's of the app's own from its values. The caller frees it. */
export function tilePaletteOf(mapStyle: ProtomapsBasemapMapStyle): TilePalette {
  const style = tileStyleConfig(mapStyle);
  return style.theme === undefined ? new TilePalette(style.palette === "night") : TilePalette.ofTheme(themePaletteValues(style.theme));
}

/**
 * Whether two themes prepare the same tiles, as the core answers it
 * (`AnyMapStyle::prepares_tiles_alike`): alike in what the tiles are
 * prepared by besides the palette, and their palettes of one layout, which
 * colours are opaque and which the globe veils. A recolour keeps the tiles,
 * the night over the day's included. Before the frame's module is loaded
 * the answer is the themes' own (`themesPrepareAlike`), which re-prepares
 * on a changed alpha.
 */
export function stylesPrepareAlike(a: ProtomapsBasemapTheme, b: ProtomapsBasemapTheme): boolean {
  if (themesPrepareAlike(a, b)) return true;
  if (!isFrameWasmReady() || !themesPrepareAlikeButPalette(a, b)) return false;
  return paletteLayout(a) === paletteLayout(b);
}

/** The layout fingerprint of a theme's palette (the core's `Palette::layout_fingerprint`). */
function paletteLayout(theme: ProtomapsBasemapTheme): number {
  const palette = TilePalette.ofTheme(themePaletteValues(theme));
  try {
    return palette.layoutFingerprint;
  } finally {
    palette.free();
  }
}

/**
 * The palette's buffer, written each frame. Its revision counts the frames
 * whose colours changed: what is drawn from the tiles into a texture
 * (the raster rings' bake) is drawn again when it moves.
 */
export class TilePaletteFrame {
  readonly buffer: GPUBuffer;
  /** The looks of the style last written, read from the core again when the style changes. */
  private palette: { readonly mapStyle: ProtomapsBasemapMapStyle; readonly looks: TilePaletteLooks } | undefined;
  private revisionValue = 0;

  constructor(private readonly device: GPUDevice) {
    this.buffer = device.createBuffer({
      label: "tile palette",
      size: TILE_PALETTE_CAPACITY * TILE_PALETTE_COLOR_BYTES,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
  }

  /** The colours last written, four floats a colour (RGBA, straight alpha), in the palette's order. */
  get colors(): Float32Array {
    return this.palette?.looks.colors ?? noColors;
  }

  /** The revision of the colours last written. */
  get revision(): number {
    return this.revisionValue;
  }

  /**
   * Writes the frame's colours of `mapStyle`: the globe's look handed over
   * to the plane's by `handover` (1 on the plane), a look switched at a
   * camera zoom read at `planningZoom`, the zoom the styles' fades are
   * read at. The core is asked for the style's looks once, when the style
   * changes: a frame resolves them here, and one that changes no colour
   * writes nothing.
   */
  write(mapStyle: ProtomapsBasemapMapStyle, handover: number, planningZoom: number): void {
    if (this.palette?.mapStyle !== mapStyle) {
      assertFrameWasm();
      const palette = tilePaletteOf(mapStyle);
      try {
        this.palette = { mapStyle, looks: new TilePaletteLooks(palette.looks()) };
      } finally {
        palette.free();
      }
    }
    if (!this.palette.looks.resolve(handover, planningZoom)) return;
    this.revisionValue = (this.revisionValue + 1) >>> 0;
    this.device.queue.writeBuffer(this.buffer, 0, this.palette.looks.colors);
  }

  destroy(): void {
    this.palette = undefined;
    this.buffer.destroy();
  }
}

const noColors = new Float32Array(0);
