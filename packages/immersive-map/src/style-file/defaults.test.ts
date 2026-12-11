// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

/// <reference types="node" />
// Node's fs reads the core's defaults: the package's own types are the browser's.

// Ported from `StyleFileDefaultsTests`.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deepEqual } from "../configuration/deep.ts";
import { ImmersiveMapSettings } from "../configuration/immersive-map-settings.ts";
import type { ImmersiveMapSettingsData } from "../configuration/immersive-map-settings.ts";
import { mergeSettingsData } from "./codec.ts";
import type { StyleFilePatch } from "./codec.ts";

// The standard's default of every setting (crates/map-style-file/defaults), which core-sync copies here.
const defaults = JSON.parse(readFileSync(new URL("./testdata/defaults.json", import.meta.url), "utf8")) as StyleFilePatch;

/** The paths of the values two data part at, down to the leaves. */
function partings(a: unknown, b: unknown, path: string, out: string[]): void {
  if (deepEqual(a, b)) return;
  const isGroup = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
  if (isGroup(a) && isGroup(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) partings(a[key], b[key], path === "" ? key : `${path}.${key}`, out);
    return;
  }
  out.push(`${path}: ${JSON.stringify(a)} here, ${JSON.stringify(b)} in the standard`);
}

describe("the engine's defaults", () => {
  /**
   * The engine's defaults are the standard's: the default of every setting
   * as ImmersiveMapCore states it, laid over the engine's defaults, changes
   * nothing, and the standard states every setting the engine has. So a
   * style file, which holds only what differs from the defaults, draws the
   * same map in every engine. A default is changed in the core first.
   */
  it("are the standard's", () => {
    const engine = ImmersiveMapSettings.default.data;
    const laid = mergeSettingsData<ImmersiveMapSettingsData>(engine, defaults);
    const parted: string[] = [];
    partings(engine, laid, "", parted);
    expect(parted).toEqual([]);
    const missing: string[] = [];
    partings(JSON.parse(JSON.stringify(engine)), defaults, "", missing);
    expect(missing.filter((line) => line.includes("undefined in the standard"))).toEqual([]);
  });
});
