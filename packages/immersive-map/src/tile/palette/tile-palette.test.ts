// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

import { describe, expect, test } from "vitest";
import { applyTheme, defaultMapStyle, defaultTheme, protomapsBasemapMapStyle, type ProtomapsBasemapMapStyle, themesPrepareAlike } from "../../style/theme.ts";
import { TilePalette } from "../../wasm/frame_wasm/frame_wasm.js";
import { stylesPrepareAlike, themePaletteValues, tilePaletteOf } from "./tile-palette.ts";
import { TilePaletteLooks, writePaletteRgb } from "./tile-palette-layout.ts";
import { ImmersiveMapSettings } from "../../configuration/immersive-map-settings.ts";
import { nightStyleFile } from "../../style-file/presets/night.ts";

/** The night the engine ships, a style file (`nightStyleFile`), and its style and theme. */
const nightSettings = ImmersiveMapSettings.default.styleFile(nightStyleFile);
const nightMapStyle = nightSettings.data.mapStyle;
const nightTheme = nightMapStyle.theme;

const resolved = (mapStyle: ProtomapsBasemapMapStyle, handover = 1, zoom = 12): number[] => {
  const palette = tilePaletteOf(mapStyle);
  try {
    return [...palette.resolve(handover, zoom)];
  } finally {
    palette.free();
  }
};

describe("the frame's palette", () => {
  test("a theme of the app's own is the built-in style's palette in its colours", () => {
    const sameAsDay = protomapsBasemapMapStyle(applyTheme(defaultTheme, () => undefined));
    expect(resolved(sameAsDay)).toEqual(resolved(defaultMapStyle));
    const recoloured = protomapsBasemapMapStyle(
      applyTheme(defaultTheme, (draft) => {
        draft.layers.water = [0.12, 0.34, 0.56, 1];
      }),
    );
    const day = resolved(defaultMapStyle);
    const theirs = resolved(recoloured);
    expect(theirs).not.toEqual(day);
    expect(theirs.length).toBe(day.length);
    expect(theirs).toEqual(expect.arrayContaining([Math.fround(0.12), Math.fround(0.34), Math.fround(0.56), 1]));
  });

  test("the engine's colours come first: transparent, then the debug border's red", () => {
    const day = resolved(defaultMapStyle);
    expect(day.slice(0, 8)).toEqual([0, 0, 0, 0, 1, 0, 0, 1]);
  });

  test("the night's globe wears the day's ground, handed over to the night's with the air", () => {
    const night = nightMapStyle;
    expect(resolved(night, 0)).not.toEqual(resolved(night, 1));
    expect(resolved(defaultMapStyle, 0, 12)).not.toEqual(resolved(night, 1));
  });

  test("a theme sent by its parts is the built-in style's palette, the night's labels and signs included", () => {
    const nightByParts = protomapsBasemapMapStyle(applyTheme(nightTheme, (draft) => void (draft.hillshade.intensity = 0.123)));
    expect(themePaletteValues(nightByParts.theme).length, "the theme's values and fourteen a route sign").toBe(themePaletteValues(defaultTheme).length);
    // The night's derived colours are worked out in doubles here and in floats in the core: equal to a float's last bit.
    const [byParts, builtIn] = [resolved(nightByParts, 0.4, 3), resolved(nightMapStyle, 0.4, 3)];
    expect(byParts.length).toBe(builtIn.length);
    expect(Math.max(...byParts.map((value, index) => Math.abs(value - builtIn[index]!)))).toBeLessThan(1e-6);
  });

  test("every value the core reads of a theme is a value of the theme", () => {
    // A path the theme does not have would be sent as zeros: every field is there, of its length.
    const paths = TilePalette.themeFields().split("\n");
    expect(paths.length).toBeGreaterThan(100);
    for (const line of paths) {
      const [count, path] = line.split(":") as [string, string];
      const value = path.split(".").reduce<unknown>((at, key) => (at as Record<string, unknown> | null | undefined)?.[key], nightTheme);
      if (count === "?") expect(value, path).not.toBeNull();
      else if (count === "1") expect(typeof value, path).toBe("number");
      else expect((value as readonly number[]).length, path).toBe(Number(count));
    }
  });

  test("a label's and a sign's colour is a colour of the palette", () => {
    const day = resolved(defaultMapStyle);
    const recoloured = resolved(
      protomapsBasemapMapStyle(
        applyTheme(defaultTheme, (draft) => {
          draft.labels.city.fillColor = [0.9, 0.1, 0.2];
          draft.labels.addressFillColor = [0.3, 0.6, 0.9];
        }),
      ),
    );
    const changed = day.flatMap((value, index) => (value === recoloured[index] ? [] : [Math.floor(index / 4)]));
    expect([...new Set(changed)].length, "the city's fill and the house numbers'").toBe(2);
    const rgb = new Float32Array(3);
    writePaletteRgb(rgb, 0, new Float32Array(recoloured), changed[0]!);
    expect([...rgb]).toEqual([0.9, 0.1, 0.2].map(Math.fround));
    writePaletteRgb(rgb, 0, new Float32Array(recoloured), 100000);
    expect([...rgb], "a place the palette does not have is black").toEqual([0, 0, 0]);
  });
});

describe("stylesPrepareAlike", () => {
  test("the night draws from the day's tiles: it is colours alone", () => {
    expect(themesPrepareAlike(defaultTheme, nightTheme), "the themes' own answer keeps the alphas").toBe(false);
    expect(stylesPrepareAlike(defaultTheme, nightTheme)).toBe(true);
  });

  test("a recolour keeps the tiles, and a change of what they are prepared by does not", () => {
    const recoloured = applyTheme(defaultTheme, (draft) => {
      draft.labels.town.fillColor = [0.5, 0.1, 0.1];
      draft.labels.poiCategories.food = [0.1, 0.5, 0.1];
      draft.globeLabels = structuredClone(nightTheme.labels) as typeof draft.globeLabels;
      const sign = draft.routeShields.rules.find((rule) => rule.appearance !== null)?.appearance;
      if (sign) sign.fillColor = [0.1, 0.1, 0.5];
    });
    expect(themesPrepareAlike(defaultTheme, recoloured)).toBe(true);
    expect(stylesPrepareAlike(defaultTheme, recoloured)).toBe(true);
    const resized = applyTheme(defaultTheme, (draft) => void (draft.labels.town.sizePoints += 1));
    expect(stylesPrepareAlike(defaultTheme, resized)).toBe(false);
    // A colour made translucent changes which fills are opaque: the palette's layout.
    const translucent = applyTheme(defaultTheme, (draft) => void (draft.layers.water = [0.6, 0.8, 0.9, 0.5]));
    expect(stylesPrepareAlike(defaultTheme, translucent)).toBe(false);
    const banded = applyTheme(defaultTheme, (draft) => {
      const sign = draft.routeShields.rules.find((rule) => rule.appearance !== null && rule.appearance.headerColor === null)?.appearance;
      if (sign) sign.headerColor = [1, 0, 0];
    });
    expect(stylesPrepareAlike(defaultTheme, banded), "a band is the sign's shape").toBe(false);
  });
});

describe("TilePaletteLooks", () => {
  test("a frame's colours are the core's, resolved here from its looks", () => {
    const palette = tilePaletteOf(nightMapStyle);
    try {
      const looks = new TilePaletteLooks(palette.looks());
      for (const [handover, zoom] of [
        [0, 2],
        [0.37, 5],
        [1, 3],
        [1, 14],
        [2, 14],
      ] as const) {
        looks.resolve(handover, zoom);
        const core = palette.resolve(handover, zoom);
        expect(looks.colors.length).toBe(core.length);
        // The mix is worked out in doubles here and in floats in the core: equal to a float's last bit.
        expect(Math.max(...core.map((value, index) => Math.abs(value - looks.colors[index]!)))).toBeLessThan(1e-6);
      }
    } finally {
      palette.free();
    }
  });

  test("a frame that changes no colour does no work, and says so", () => {
    // Two colours: one handed over with the air, one that keeps its globe look up to zoom 6.
    const looks = new TilePaletteLooks(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0.5, 0, 0, 1, 0, 1, 1, 1, 1, 0.25, 6]));
    expect(looks.resolve(0, 3)).toBe(true);
    expect([...looks.colors]).toEqual([0, 0, 1, 0.5, 1, 1, 1, 0.25]);
    expect(looks.resolve(0, 3), "the same frame again").toBe(false);
    expect(looks.resolve(0, 5.9), "a zoom that crosses no switch").toBe(false);
    expect(looks.resolve(0, 6), "the switch zoom: the plane's look at once").toBe(true);
    expect([...looks.colors.slice(4)]).toEqual([0, 1, 0, 1]);
    expect(looks.resolve(0.5, 6)).toBe(true);
    expect([...looks.colors.slice(0, 4)]).toEqual([0.5, 0, 0.5, 0.75]);
    expect(looks.resolve(1, 14)).toBe(true);
    expect(looks.resolve(3, 20), "a handover past its end is its end").toBe(false);
    expect([...looks.colors]).toEqual([1, 0, 0, 1, 0, 1, 0, 1]);
  });

  test("a palette past the buffer's colours is cut to them", () => {
    expect(new TilePaletteLooks(new Float32Array(9 * 5), 3).colors.length).toBe(12);
  });
});
