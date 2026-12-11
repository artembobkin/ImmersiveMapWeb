// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

/// <reference types="node" />
// Node's fs reads the core's defaults: the package's own types are the browser's.

// Ported from `StyleFileApplyClassTests`.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ImmersiveMapSettings } from "../configuration/immersive-map-settings.ts";
import type { ImmersiveMapSettingsData } from "../configuration/immersive-map-settings.ts";
import { planSettingsApplication } from "../configuration/settings-application-planner.ts";
import { stylesPrepareAlike } from "../tile/palette/tile-palette.ts";
import { resolveSettingsRebuild } from "../ui/immersive-map-settings-rebuild.ts";
import { applyClassCostsMore, styleFileApplyClass } from "./apply-class.ts";
import { mergeSettingsData } from "./codec.ts";
import type { StyleFilePatch } from "./codec.ts";
import type { StyleFileApplyClass } from "./schema-types.ts";

// The standard's default of every setting, which core-sync copies here.
const defaults = JSON.parse(readFileSync(new URL("./testdata/defaults.json", import.meta.url), "utf8")) as StyleFilePatch;

/** Values to change a leaf to, the first one the settings take is the probe. */
function candidates(value: unknown): unknown[] {
  if (typeof value === "boolean") return [!value];
  if (typeof value === "number") return [value + 1, value - 1, value * 0.5, value + 0.01, value * 2];
  if (Array.isArray(value) && typeof value[0] === "number") return [[value[0] > 0.5 ? value[0] - 0.25 : value[0] + 0.25, ...value.slice(1)]];
  return [];
}

/** How the web map applies a change of the default settings to `next`, in the schema's classes. */
function appliedClass(next: ImmersiveMapSettings): StyleFileApplyClass | undefined {
  const base = ImmersiveMapSettings.default;
  const rebuild = resolveSettingsRebuild(base, next, planSettingsApplication(base, next, stylesPrepareAlike));
  return rebuild === "none" ? undefined : rebuild === "live" ? "frame" : rebuild;
}

function settingsWith(path: readonly string[], value: unknown): ImmersiveMapSettings | undefined {
  let patch: unknown = value;
  for (const key of [...path].reverse()) patch = { [key]: patch };
  try {
    const next = new ImmersiveMapSettings(mergeSettingsData<ImmersiveMapSettingsData>(ImmersiveMapSettings.default.data, patch as StyleFilePatch));
    return next.equals(ImmersiveMapSettings.default) ? undefined : next;
  } catch {
    return undefined;
  }
}

describe("how soon a changed setting shows", () => {
  /**
   * Every setting of the standard, changed alone on the defaults, applies
   * no later than the schema promises (its `apply` class, `frame`,
   * `tiles` or `renderer`), which an editor shows its user. A setting this
   * fails for is made to apply sooner, or its class settled in the core's
   * schema.
   */
  it("is no later than the schema promises", () => {
    const late: string[] = [];
    let probed = 0;
    const walk = (path: string[], value: unknown): void => {
      if (value !== null && typeof value === "object" && !Array.isArray(value) && !("kind" in value)) {
        for (const [key, child] of Object.entries(value)) walk([...path, key], child);
        return;
      }
      for (const candidate of candidates(value)) {
        const next = settingsWith(path, candidate);
        if (next === undefined) continue;
        const applied = appliedClass(next);
        if (applied === undefined) break;
        probed += 1;
        const promised = styleFileApplyClass(path);
        if (applyClassCostsMore(applied, promised)) late.push(`${path.join(".")}: ${applied}, promised ${promised}`);
        break;
      }
    };
    walk([], defaults);
    expect(probed, "the probes reach the settings").toBeGreaterThan(400);
    expect(late).toEqual([]);
  });

  it("is the tiles' for another overview archive", () => {
    const next = settingsWith(["tiles", "overview", "source"], { kind: "url", url: "https://example.com/overview.pmtiles" })!;
    expect(styleFileApplyClass(["tiles", "overview", "source"])).toBe("tiles");
    expect(appliedClass(next)).toBe("tiles");
  });
});
