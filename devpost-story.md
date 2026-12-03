# Facade Ray

Change the sun angle or add a screen to see when a flat glass facade can reflect light toward a pedestrian.

## Inspiration

A street section can show the height of a glass panel, a screen and a person's eyes. It is harder to tell from the drawing which rays can pass between them. Facade Ray lets a visitor test that question by changing one dimension at a time.

## What it does

Place a pedestrian 8 m from a wall, with eyes 1.5 m above the ground and glazing between 5 and 6 m. At a solar elevation of 25°, the required reflection point is 5.230 m high. At 30°, the ray would need glass 6.119 m above the ground and misses the panel.

Now add a 3.5 m screen halfway along the street section. The incoming ray passes over it at 7.096 m. The reflected ray meets it at 3.365 m. The diagram stops the solid ray there. The screen still lets some solar elevations through. The lower threshold is about 26.565°, with the exact grazing angle blocked. The upper threshold is about 29.358°, with the panel's top edge included.

## How it works

The browser traces rays in an equal-scale vertical section using the law of reflection. A visitor can change the pane, screen, eye height, distance and sun elevation using the keyboard or pointer. The app runs from a local file. It uses no external runtime service. [Physics reference](https://openstax.org/books/university-physics-volume-3/pages/1-2-the-law-of-reflection)

## Verification and limits

A separate calculation reflects the observer across the wall and intersects a straight line with the facade and screen. It agreed with the app across 9,440 distinct valid input configurations. Browser checks included both ends of the visible interval, invalid inputs and four viewport widths. This idealized section assumes a flat vertical mirror and sunlight in the same plane. It predicts a possible path. Measuring brightness or assessing a real street would also require surface data and the sun's azimuth.

## AI contribution

OpenAI Codex designed and implemented the prototype, wrote the verification code, ran the checks and drafted this description. The examples use synthetic dimensions.
