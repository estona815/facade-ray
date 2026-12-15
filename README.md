# Facade Ray

An offline street-section study of specular reflection. Open `index.html` in a modern browser. Select an example or edit the section geometry. The diagram uses the same length scale on both axes. A solid ray shows the portion that can travel. A dashed construction line shows the path an ideal, unobstructed mirror would need.

## Cases to try

The initial section uses 5–6 m glazing and places the eye 8 m from the wall at a height of 1.5 m.

| Input | Expected observation |
|---|---|
| Sun at 25° | Required reflection height 5.230 m. The ray reaches the eye. |
| Sun at 30° | Required reflection height 6.119 m, above the pane. The construction lines show the miss. |
| Sun at 25°, screen at 4 m and 3.5 m tall | Incoming height at the screen is 7.096 m. Reflected height is 3.365 m. The return path is blocked. |
| Raise that screen to 7.2 m | Incoming light now meets the screen first. |

## Geometry

The facade is the vertical line at x = 0. The eye is at (d, h). Sunlight comes from the observer's side and travels down toward the wall at elevation α above horizontal. The mirror normal is horizontal. Reflection reverses the horizontal velocity component and preserves the vertical component. Solving backwards from the eye gives the required point on the facade.

```text
slope = tan(α)
required reflection height = h + d × slope
incoming height at screen = required reflection height + s × slope
reflected height at screen = required reflection height − s × slope
```

The bottom and top of the glazing both count as hits. The unobstructed angle band is the interval from atan2(bottom − h, d) to atan2(top − h, d), intersected with the supported solar elevations of 0° to 85°. If the complete pane is below the eye there is no nonnegative angle. A screen stands on the ground strictly between the wall and eye. Equality with the screen top counts as interception. When both legs intersect the screen, sunlight reaches the incoming leg first.

For a nonnegative solar elevation, the outgoing leg is always the lower of the two at the screen. Light reaches the eye only when h + (d − s) × tan(α) is strictly above the screen. In the preset, the unrestricted interval is about 23.629° through 29.358°, inclusive. At 3.5 m screen height, only angles strictly above atan(0.5), about 26.565°, remain, up to the same upper end. Displayed thresholds are rounded; calculations use full precision. The model returns independent pane and visible intervals; a zero-width included interval represents one reachable angle.

This is a two-dimensional test in one vertical plane. It excludes surface scattering, sun azimuth, solar-disc extent, exposure and perceived brightness. It does not establish glare severity or pedestrian safety. All geometry is illustrative and editable.

## Reproduce the calculation

`model.js` exports `evaluate`, the three `presets`, and input `limits` for both CommonJS and the browser. Numerical fields must be finite numbers in metres or degrees. Disabled screen dimensions are ignored. Invalid geometry returns field-specific errors.

```sh
node -e "const m = require('./model.js'); for (const p of m.presets) { const r = m.evaluate(p); console.log(r.status, r.reflectionHeight.toFixed(3), r.angleBand.map(n => n.toFixed(2))); }"
```

External reference: [OpenStax, University Physics Volume 3, §1.2, The Law of Reflection](https://openstax.org/books/university-physics-volume-3/pages/1-2-the-law-of-reflection). OpenAI Codex assisted with the geometry implementation, interface, writing and verification. The example cases are synthetic. No online service, API key, external font or runtime AI is used.

## Replay a grazing ray

Select Screen interception, then Lower limit, Midpoint and Upper limit. The lower ray touches the screen and is blocked. The midpoint clears it. The upper ray touches the top of the pane and still reaches the eye. The buttons use the computed angles directly. Rounding a boundary before entering it can put the ray on the other side. For example, 29.36° exceeds the default upper limit of about 29.35775°. The slider moves in tenths of a degree.
