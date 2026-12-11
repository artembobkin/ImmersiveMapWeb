// Copyright (c) 2025-2026 Artem Bobkin.
// SPDX-License-Identifier: MIT

//! The binding of the style's palette (`map_style::style::Palette`): the
//! colours the prepared tiles name by their place, which the frame resolves
//! for itself (the Swift `TilePaletteRenderSubsystem`). The tiles carry no
//! colour of the fills, the lines, the buildings, the labels or the route
//! signs, so a recolour of the map draws from the tiles it has. The
//! TypeScript side is packages/immersive-map/src/tile/palette/tile-palette.ts.
//!
//! A theme of the app's own crosses into the module as numbers alone: the
//! values of the theme the palette reads, in the order `theme_fields`
//! names them, then its route signs (`SIGN_FLOATS` each). The TypeScript
//! side writes them by walking that list over its theme, so the order is
//! stated once, here.

use map_style::style::default::{
    BasemapColor, LabelStyles, LayerStyles, ProtomapsBasemapTheme, RouteShieldRule, RouteShields,
};
use map_style::style::{Palette, RouteShieldLook};
use wasm_bindgen::prelude::*;

type Rgba = [f32; 4];
type Rgb = [f32; 3];
/// A colour of a theme's layers, and of its labels.
type LayerColor = fn(&mut LayerStyles) -> &mut Rgba;
type LabelColor = fn(&mut LabelStyles) -> &mut Rgb;

/// The colours of a theme's layers the palette reads, by their camelCase
/// path in the layers.
const LAYER_COLORS: &[(&str, LayerColor)] = &[
    ("land", |l| &mut l.land),
    ("water", |l| &mut l.water),
    ("wood", |l| &mut l.wood),
    ("grass", |l| &mut l.grass),
    ("farmland", |l| &mut l.farmland),
    ("ice", |l| &mut l.ice),
    ("sand", |l| &mut l.sand),
    ("wetland", |l| &mut l.wetland),
    ("park", |l| &mut l.park),
    ("residential", |l| &mut l.residential),
    ("industrial", |l| &mut l.industrial),
    ("boundary", |l| &mut l.boundary),
    ("aeroway", |l| &mut l.aeroway),
    ("roads.motorway", |l| &mut l.roads.motorway),
    ("roads.trunk", |l| &mut l.roads.trunk),
    ("roads.primary", |l| &mut l.roads.primary),
    ("roads.secondary", |l| &mut l.roads.secondary),
    ("roads.tertiary", |l| &mut l.roads.tertiary),
    ("roads.minor", |l| &mut l.roads.minor),
    ("roads.service", |l| &mut l.roads.service),
    ("roads.path", |l| &mut l.roads.path),
    ("roads.rail", |l| &mut l.roads.rail),
    ("roads.casing", |l| &mut l.roads.casing),
    ("roads.marking", |l| &mut l.roads.marking),
    ("biomes.tropicalMoistForest", |l| &mut l.biomes.tropical_moist_forest),
    ("biomes.tropicalDryForest", |l| &mut l.biomes.tropical_dry_forest),
    ("biomes.tropicalConiferForest", |l| &mut l.biomes.tropical_conifer_forest),
    ("biomes.temperateBroadleafForest", |l| &mut l.biomes.temperate_broadleaf_forest),
    ("biomes.temperateConiferForest", |l| &mut l.biomes.temperate_conifer_forest),
    ("biomes.borealForest", |l| &mut l.biomes.boreal_forest),
    ("biomes.tropicalGrassland", |l| &mut l.biomes.tropical_grassland),
    ("biomes.temperateGrassland", |l| &mut l.biomes.temperate_grassland),
    ("biomes.floodedGrassland", |l| &mut l.biomes.flooded_grassland),
    ("biomes.montaneGrassland", |l| &mut l.biomes.montane_grassland),
    ("biomes.tundra", |l| &mut l.biomes.tundra),
    ("biomes.mediterraneanScrub", |l| &mut l.biomes.mediterranean_scrub),
    ("biomes.desert", |l| &mut l.biomes.desert),
    ("biomes.mangrove", |l| &mut l.biomes.mangrove),
    ("biomes.forestCover", |l| &mut l.biomes.forest_cover),
    ("biomes.farmlandCover", |l| &mut l.biomes.farmland_cover),
    ("biomes.barrenCover", |l| &mut l.biomes.barren_cover),
    ("overviewRoads.major", |l| &mut l.overview_roads.major),
    ("overviewRoads.minor", |l| &mut l.overview_roads.minor),
];

/// The colours of a theme's labels the palette reads, by their camelCase
/// path in the labels.
const LABEL_COLORS: &[(&str, LabelColor)] = &[
    ("city.fillColor", |l| &mut l.city.fill_color),
    ("city.strokeColor", |l| &mut l.city.stroke_color),
    ("town.fillColor", |l| &mut l.town.fill_color),
    ("town.strokeColor", |l| &mut l.town.stroke_color),
    ("district.fillColor", |l| &mut l.district.fill_color),
    ("district.strokeColor", |l| &mut l.district.stroke_color),
    ("country.fillColor", |l| &mut l.country.fill_color),
    ("country.strokeColor", |l| &mut l.country.stroke_color),
    ("region.fillColor", |l| &mut l.region.fill_color),
    ("region.strokeColor", |l| &mut l.region.stroke_color),
    ("poi.fillColor", |l| &mut l.poi.fill_color),
    ("poi.strokeColor", |l| &mut l.poi.stroke_color),
    ("water.fillColor", |l| &mut l.water.fill_color),
    ("water.strokeColor", |l| &mut l.water.stroke_color),
    ("road.fillColor", |l| &mut l.road.fill_color),
    ("road.strokeColor", |l| &mut l.road.stroke_color),
    ("poiCategories.food", |l| &mut l.poi_categories.food),
    ("poiCategories.coffee", |l| &mut l.poi_categories.coffee),
    ("poiCategories.bar", |l| &mut l.poi_categories.bar),
    ("poiCategories.shop", |l| &mut l.poi_categories.shop),
    ("poiCategories.hotel", |l| &mut l.poi_categories.hotel),
    ("poiCategories.health", |l| &mut l.poi_categories.health),
    ("poiCategories.education", |l| &mut l.poi_categories.education),
    ("poiCategories.culture", |l| &mut l.poi_categories.culture),
    ("poiCategories.leisure", |l| &mut l.poi_categories.leisure),
    ("poiCategories.transport", |l| &mut l.poi_categories.transport),
    ("poiCategories.civic", |l| &mut l.poi_categories.civic),
    ("poiCategories.worship", |l| &mut l.poi_categories.worship),
    ("addressFillColor", |l| &mut l.address_fill_color),
];

/// The floats of one route sign after the theme's fields: whether the rule
/// signs at all, whether the sign has a band, then its fill, its number's
/// colour, its border and its band, RGB each.
const SIGN_FLOATS: usize = 14;

/// The values of a theme the palette reads, in the order they are sent: a
/// line a value, its count of floats, a colon, its camelCase path in the
/// theme. A count of `?` is one float, whether the value at the path is
/// there (1) or null (0), and a value under a null is sent as zeros.
fn theme_fields() -> String {
    let mut out = String::from("4:features.buildingFillColor\n1:roadMetrics.globeOpacity");
    for (group, optional) in [("layers", false), ("globeLayers", true)] {
        if optional {
            out.push_str(&format!("\n?:{group}"));
        }
        for (path, _) in LAYER_COLORS {
            out.push_str(&format!("\n4:{group}.{path}"));
        }
    }
    for (group, optional) in [("labels", false), ("globeLabels", true)] {
        if optional {
            out.push_str(&format!("\n?:{group}"));
        }
        for (path, _) in LABEL_COLORS {
            out.push_str(&format!("\n3:{group}.{path}"));
        }
    }
    out
}

/// The floats of the theme's fields, before its signs.
fn theme_field_floats() -> usize {
    2 * (LAYER_COLORS.len() * 4 + LABEL_COLORS.len() * 3) + 4 + 1 + 2
}

/// The values read in the order they were sent.
struct Reader<'a> {
    values: &'a [f32],
    at: usize,
}

impl Reader<'_> {
    fn float(&mut self) -> f32 {
        let value = self.values.get(self.at).copied().unwrap_or(0.0);
        self.at += 1;
        value
    }

    fn rgb(&mut self) -> Rgb {
        [self.float(), self.float(), self.float()]
    }

    fn rgba(&mut self) -> Rgba {
        [self.float(), self.float(), self.float(), self.float()]
    }

    fn layers(&mut self, layers: &mut LayerStyles) {
        for (_, field) in LAYER_COLORS {
            *field(layers) = self.rgba();
        }
    }

    fn labels(&mut self, labels: &mut LabelStyles) {
        for (_, field) in LABEL_COLORS {
            *field(labels) = self.rgb();
        }
    }

    fn sign(&mut self) -> Option<RouteShieldLook> {
        let (present, has_header) = (self.float() != 0.0, self.float() != 0.0);
        let (fill, text, border, header) = (self.rgb(), self.rgb(), self.rgb(), self.rgb());
        present.then(|| RouteShieldLook::new(fill, text).border(border, 0.0).header(has_header.then_some(header)))
    }
}

/// The default theme in the palette's values of a theme sent as
/// `theme_fields` says, its signs after them: every rule's, then the
/// fallback's.
fn theme_of(values: &[f32]) -> Result<ProtomapsBasemapTheme, String> {
    let fields = theme_field_floats();
    if values.len() < fields + SIGN_FLOATS || !(values.len() - fields).is_multiple_of(SIGN_FLOATS) {
        return Err(format!("a theme of {} values: {fields} and {SIGN_FLOATS} a route sign, the fallback's last, are read", values.len()));
    }
    let mut reader = Reader { values, at: 0 };
    let mut theme = ProtomapsBasemapTheme::default();
    theme.features.building_fill_color = reader.rgba();
    theme.road_metrics.globe_opacity = reader.float();
    reader.layers(&mut theme.layers);
    // The globe's own look: every colour of it is sent, so what it starts from is not read.
    let mut globe_layers = theme.layers;
    let has_globe_layers = reader.float() != 0.0;
    reader.layers(&mut globe_layers);
    theme.globe_layers = has_globe_layers.then_some(globe_layers);
    reader.labels(&mut theme.labels);
    let mut globe_labels = theme.labels;
    let has_globe_labels = reader.float() != 0.0;
    reader.labels(&mut globe_labels);
    theme.globe_labels = has_globe_labels.then_some(globe_labels);
    // The palette reads a sign's colours by its place among the rules, not its network.
    let rules = (values.len() - fields) / SIGN_FLOATS - 1;
    let rules = (0..rules).map(|_| RouteShieldRule::new("", reader.sign())).collect();
    theme.route_shields = RouteShields { rules, fallback: reader.sign(), ..theme.route_shields };
    Ok(theme)
}

/// The palette of a style.
#[wasm_bindgen]
pub struct TilePalette {
    palette: Palette,
}

#[wasm_bindgen]
impl TilePalette {
    /// The palette of a built-in style: the night's, or the day's.
    #[wasm_bindgen(constructor)]
    pub fn new(night: bool) -> TilePalette {
        let theme = if night { ProtomapsBasemapTheme::night() } else { ProtomapsBasemapTheme::default() };
        // The theme's palette alone, not the style's rules (`AnyMapStyle`):
        // the module carries none of the parsing.
        TilePalette { palette: BasemapColor::palette(&theme) }
    }

    /// The palette of a theme of the app's own, from the values of it the
    /// palette reads: the ones `themeFields` names, in its order, then
    /// fourteen a route sign, every rule's and the fallback's last (whether
    /// the rule signs, whether the sign has a band, its fill, its number's
    /// colour, its border and its band).
    #[wasm_bindgen(js_name = ofTheme)]
    pub fn of_theme(values: &[f32]) -> Result<TilePalette, JsError> {
        let theme = theme_of(values).map_err(|message| JsError::new(&message))?;
        Ok(TilePalette { palette: BasemapColor::palette(&theme) })
    }

    /// The values of a theme `ofTheme` reads before the signs, in order: a
    /// line a value, its count of floats, a colon, its camelCase path in
    /// the theme. A count of `?` is one float, whether the value at the
    /// path is there, and a value under a null is sent as zeros.
    #[wasm_bindgen(js_name = themeFields)]
    pub fn theme_fields() -> String {
        theme_fields()
    }

    /// The colours, the engine's first.
    #[wasm_bindgen(getter, js_name = colorCount)]
    pub fn color_count(&self) -> u32 {
        self.palette.frame_color_count() as u32
    }

    /// Which colours are opaque and which the globe veils (the palette's
    /// layout fingerprint): what of the palette the tiles are prepared by.
    #[wasm_bindgen(getter, js_name = layoutFingerprint)]
    pub fn layout_fingerprint(&self) -> u32 {
        self.palette.layout_fingerprint()
    }

    /// Every colour's two looks, nine floats each, for a frame to resolve
    /// without a call into the module (`PaletteColor::resolved`): its
    /// colour on the plane (RGBA, straight alpha), its colour on the globe
    /// (RGB, the plane's where it has none), the share of its alpha it
    /// keeps on the globe, and the camera zoom it keeps its globe look up
    /// to, zero for a look handed over with the globe's air.
    pub fn looks(&self) -> Vec<f32> {
        let mut out = Vec::with_capacity(self.palette.frame_color_count() * 9);
        for look in self.palette.frame_colors() {
            let plane = [look.color[0], look.color[1], look.color[2]];
            out.extend(look.color);
            out.extend(look.globe_color.unwrap_or(plane));
            out.extend([look.globe_alpha, look.globe_look_until_zoom.unwrap_or(0.0).max(0.0)]);
        }
        out
    }

    /// Every colour for a frame, four floats each, straight alpha: the
    /// globe's look handed over to the plane's by `handover` (1 on the
    /// plane), a look switched at a camera zoom read at `zoom`.
    pub fn resolve(&self, handover: f32, zoom: f32) -> Vec<f32> {
        self.palette.resolve_frame(handover, zoom)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A theme's values as the TypeScript side sends them.
    fn values_of(theme: &ProtomapsBasemapTheme) -> Vec<f32> {
        let mut theme = theme.clone();
        let mut out = Vec::new();
        out.extend(theme.features.building_fill_color);
        out.push(theme.road_metrics.globe_opacity);
        for (_, field) in LAYER_COLORS {
            out.extend(*field(&mut theme.layers));
        }
        out.push(if theme.globe_layers.is_some() { 1.0 } else { 0.0 });
        for (_, field) in LAYER_COLORS {
            out.extend(theme.globe_layers.as_mut().map_or([0.0; 4], |layers| *field(layers)));
        }
        for (_, field) in LABEL_COLORS {
            out.extend(*field(&mut theme.labels));
        }
        out.push(if theme.globe_labels.is_some() { 1.0 } else { 0.0 });
        for (_, field) in LABEL_COLORS {
            out.extend(theme.globe_labels.as_mut().map_or([0.0; 3], |labels| *field(labels)));
        }
        let signs = theme.route_shields.rules.iter().map(|rule| rule.appearance).chain([theme.route_shields.fallback]);
        for sign in signs {
            match sign {
                Some(sign) => {
                    out.extend([1.0, if sign.header_color.is_some() { 1.0 } else { 0.0 }]);
                    for color in [sign.fill_color, sign.text_color, sign.border_color, sign.header_color.unwrap_or([0.0; 3])] {
                        out.extend(color);
                    }
                }
                None => out.extend([0.0; SIGN_FLOATS]),
            }
        }
        out
    }

    #[test]
    fn a_theme_sent_as_its_values_is_its_palette() {
        for theme in [ProtomapsBasemapTheme::default(), ProtomapsBasemapTheme::night()] {
            let values = values_of(&theme);
            assert_eq!(BasemapColor::palette(&theme_of(&values).unwrap()), BasemapColor::palette(&theme));
        }
        let night = TilePalette::new(true);
        assert_eq!(night.resolve(0.5, 3.0), BasemapColor::palette(&ProtomapsBasemapTheme::night()).resolve_frame(0.5, 3.0));
        let day = TilePalette::new(false);
        assert_eq!(night.color_count(), day.color_count(), "every style names the same colours");
        assert_eq!(day.resolve(1.0, 10.0).len(), day.color_count() as usize * 4);
    }

    /// Every value sent lands in its own place: a theme of colours all
    /// different comes back the same theme.
    #[test]
    fn every_value_is_read_into_its_own_field() {
        // The globe's own look over the default theme: what the palette does not read stays the default's.
        let mut theme = ProtomapsBasemapTheme::default();
        theme.globe_layers = Some(theme.layers);
        theme.globe_labels = Some(theme.labels);
        let mut next = 0.0f32;
        let mut shade = || {
            next += 1.0 / 1024.0;
            next
        };
        for layers in [&mut theme.layers, theme.globe_layers.as_mut().unwrap()] {
            for (_, field) in LAYER_COLORS {
                *field(layers) = [shade(), shade(), shade(), 1.0];
            }
        }
        for labels in [&mut theme.labels, theme.globe_labels.as_mut().unwrap()] {
            for (_, field) in LABEL_COLORS {
                *field(labels) = [shade(), shade(), shade()];
            }
        }
        let read = theme_of(&values_of(&theme)).unwrap();
        assert_eq!(read.layers, theme.layers);
        assert_eq!(read.globe_layers, theme.globe_layers);
        assert_eq!(read.labels, theme.labels);
        assert_eq!(read.globe_labels, theme.globe_labels);
        assert_eq!(BasemapColor::palette(&read), BasemapColor::palette(&theme));
    }

    #[test]
    fn the_fields_named_are_the_values_read() {
        let fields = theme_fields();
        let floats: usize = fields.lines().map(|line| line.split(':').next().unwrap().parse().unwrap_or(1)).sum();
        assert_eq!(floats, theme_field_floats());
        assert!(fields.contains("\n?:globeLayers\n4:globeLayers.land\n"));
        assert!(fields.ends_with("3:globeLabels.addressFillColor"));
        assert!(theme_of(&[0.0; 10]).is_err(), "a theme cut short is refused");
    }
}
