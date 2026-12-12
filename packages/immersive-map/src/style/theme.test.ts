// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

// Ported from `NightThemeTests` (the palette), `ProtomapsBasemapThemeTests`
// (`apply`), `ImmersiveMapLabelOpacityTests` (the curves) and the theme
// parts of `ImmersiveMapSettingsDefaultsTests` and
// `BuildingExtrusionToggleTests`. The cache fingerprint is the `map-style`
// crate's, so its tests stay there.

import { describe, expect, test } from "vitest";
import { applyTheme, labelOpacityFrame, themeBaseColors, themesPrepareAlike } from "./theme.ts";
import { zoomCurve } from "../configuration/zoom-curve.ts";
import { daySettings, nightSettings } from "../testing/day-settings.ts";

/** The theme of the night the engine ships, a style file (`nightStyleFile`). */
const nightTheme = nightSettings.data.mapStyle.theme;

describe("the night palette", () => {
  /** The night is its own palette, baked into its own tiles: a dark land and water, light grey labels, the biomes sunk. */
  test("the night palette is dark and its own identity", () => {
    const day = daySettings.data.mapStyle.theme;
    const night = nightTheme;
    expect(themesPrepareAlike(night, day)).toBe(false);
    expect(night.layers.land[0] + night.layers.land[1] + night.layers.land[2]).toBeLessThan(0.5);
    expect(night.layers.water[1]).toBeLessThan(day.layers.water[1]);
    expect(night.labels.city.fillColor[0]).toBeGreaterThan(0.75);
    expect(night.labels.city.fillColor[0]).toBeLessThan(0.9);
    expect(night.labels.city.fillColor[0]).toBeGreaterThan(night.labels.town.fillColor[0]);
    expect(night.labels.town.fillColor[0]).toBeGreaterThan(night.labels.district.fillColor[0]);
    expect(night.labels.city.strokeColor[0]).toBeLessThan(0.1);
    expect(night.layers.biomes.temperateBroadleafForest[1]).toBeLessThan(day.layers.biomes.temperateBroadleafForest[1] * 0.5);
    const forest = night.layers.biomes.temperateBroadleafForest;
    const desert = night.layers.biomes.desert;
    expect(forest[1] - forest[0]).toBeGreaterThan(desert[1] - desert[0]);
    expect(night.roadMetrics).toEqual(day.roadMetrics);
    const plate = night.routeShields.fallback;
    expect(plate).not.toBeNull();
    expect(plate?.fillColor[0]).toBeLessThan(0.6);
    expect(plate?.fillColor[0]).toBeGreaterThan(0.4);
    expect(plate?.borderColor[0] ?? 1).toBeLessThan(plate?.fillColor[0] ?? 0);
    const food = night.labels.poiCategories.food;
    expect(food[0]).toBeLessThan(day.labels.poiCategories.food[0] * 0.6);
    expect(food[0]).toBeGreaterThan(food[2] * 2);
    expect(plate?.textColor).toEqual(day.routeShields.fallback?.textColor);
    const russia = night.routeShields.rules.find((rule) => rule.network === "ru:national")?.appearance;
    const dayRussia = day.routeShields.rules.find((rule) => rule.network === "ru:national")?.appearance;
    expect(russia).toBeTruthy();
    expect(russia?.fillColor[0] ?? 1).toBeLessThan(dayRussia?.fillColor[0] ?? 0);
    expect(russia?.fillColor[0] ?? 0).toBeGreaterThan((russia?.fillColor[1] ?? 1) * 3);
    expect(russia?.textColor[0] ?? 1).toBeLessThan(1);
    expect(night.routeShields.rules.map((rule) => rule.network)).toEqual(day.routeShields.rules.map((rule) => rule.network));
    expect(night.routeShields.minimumTileZoom).toEqual(day.routeShields.minimumTileZoom);
    expect(night.labelVisibility).toEqual(day.labelVisibility);
    expect(themeBaseColors(night).map).toEqual(night.layers.land);
  });

  /** The night is the map's, not the planet's: the globe wears the day's palette. */
  test("the globe of the night is the day's", () => {
    expect(nightTheme.globeLayers).toEqual(daySettings.data.mapStyle.theme.layers);
    expect(nightTheme.globeLabels).toEqual(daySettings.data.mapStyle.theme.labels);
    expect(daySettings.data.mapStyle.theme.globeLayers).toBeNull();
    expect(daySettings.data.mapStyle.theme.globeLabels).toBeNull();
    expect(themeBaseColors(nightTheme).northCap).toEqual(daySettings.data.mapStyle.theme.layers.water);
  });
});

describe("the theme", () => {
  /** `applyTheme` is a copy with the changes: the original is untouched. */
  test("apply makes a changed copy", () => {
    const water = [0.2, 0.4, 0.8, 1] as const;
    const recoloured = applyTheme(daySettings.data.mapStyle.theme, (theme) => {
      theme.layers.water = [...water];
    });
    expect(daySettings.data.mapStyle.theme.layers.water).toEqual([0.647, 0.812, 0.945, 1.0]);
    expect(recoloured.layers.water).toEqual(water);
    // The colours are the frame's palette's: the tiles are the same.
    expect(themesPrepareAlike(daySettings.data.mapStyle.theme, recoloured)).toBe(true);
    expect(Object.isFrozen(recoloured.layers.water)).toBe(true);
  });

  /** What no tile paints comes from the same palette as the tiles. */
  test("the base colours are the theme's land, water and ice", () => {
    const base = themeBaseColors(daySettings.data.mapStyle.theme);
    expect(base.map).toEqual(daySettings.data.mapStyle.theme.layers.land);
    expect(base.northCap).toEqual(daySettings.data.mapStyle.theme.layers.water);
    expect(base.southCap).toEqual(daySettings.data.mapStyle.theme.layers.ice);
  });

  test("the day extrudes its buildings", () => {
    expect(daySettings.data.mapStyle.theme.features.buildingExtrusion).toBe(true);
  });

  test("the values drawn at frame time leave the prepared tiles alike", () => {
    const shaded = applyTheme(daySettings.data.mapStyle.theme, (theme) => {
      theme.hillshade.intensity = 0;
      theme.terrainOcclusion.isEnabled = false;
    });
    expect(themesPrepareAlike(daySettings.data.mapStyle.theme, shaded)).toBe(true);
    const signedZero = applyTheme(daySettings.data.mapStyle.theme, (theme) => {
      theme.labels.town.haloEm = -0;
    });
    const positiveZero = applyTheme(daySettings.data.mapStyle.theme, (theme) => {
      theme.labels.town.haloEm = 0;
    });
    expect(themesPrepareAlike(signedZero, positiveZero)).toBe(true);
  });

  test("the JSON of a theme is the same theme", () => {
    expect(JSON.parse(JSON.stringify(nightTheme))).toEqual(nightTheme);
    expect(Object.keys(daySettings.data.mapStyle.theme)).toEqual([
      "labels",
      "globeLabels",
      "labelVisibility",
      "layers",
      "globeLayers",
      "features",
      "roadMetrics",
      "routeShields",
      "hillshade",
      "terrainOcclusion",
      "labelOpacity",
    ]);
    expect(daySettings.data.mapStyle.theme.layers.trees.wood).toEqual({ spacingMetres: 9, minimumHeightMetres: 7, maximumHeightMetres: 11, roadClearanceMetres: 3 });
    expect(daySettings.data.mapStyle.theme.labels.city.sizePoints).toBe(15);
  });

});

describe("the labels' opacity", () => {
  test("the day leaves every label at its own opacity", () => {
    expect(labelOpacityFrame(daySettings.data.mapStyle.theme.labelOpacity, 12)).toEqual({ names: 1, pois: 1 });
  });

  test("the curves are read at the zoom and held to the unit range", () => {
    const opacity = { names: zoomCurve({ 2: 1, 6: 0.4 }), pois: zoomCurve({ 14: 1.5, 16: -0.2 }) };
    expect(labelOpacityFrame(opacity, 1).names).toBe(1);
    expect(labelOpacityFrame(opacity, 8).names).toBeCloseTo(0.4, 6);
    expect(labelOpacityFrame(opacity, 10).pois).toBe(1);
    expect(labelOpacityFrame(opacity, 18).pois).toBe(0);
  });
});
