// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

import { nightStyleFileBase64 } from "./night-bytes.ts";

/**
 * The map of a night, the look the engine ships: the dark map (the land a
 * deep blue-grey, the water a navy, the labels a light grey) under a navy
 * sky, the globe kept in the day's colours under its own sun. It is a style
 * file like any other, the same one in every engine (ImmersiveMapCore's
 * `presets/night.imstyle`), and it changes colours alone, so it applies to
 * an open map from the tiles already prepared:
 *
 * ```ts
 * map.setSettings((settings) => settings.styleFile(nightStyleFile));
 * ```
 *
 * The day is the settings without it. For a night of your own, change the
 * settings after it, or make the file in the studio.
 */
export const nightStyleFile: Uint8Array = Uint8Array.from(atob(nightStyleFileBase64), (c) => c.charCodeAt(0));
