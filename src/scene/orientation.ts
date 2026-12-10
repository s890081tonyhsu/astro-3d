type Euler = [number, number, number];

/**
 * SolarSystemRoot's rotation. Children use J2000 ecliptic coordinates (Z = north ecliptic pole);
 * −90° about X maps them to three.js Y-up: (x, y, z) → (x, z, −y).
 */
export const ECLIPTIC_TO_Y_UP: Euler = [-Math.PI / 2, 0, 0];

/**
 * Rotation for a sphere under SolarSystemRoot that turns its poles (three.js local Y) onto the
 * ecliptic pole (Z there). Without it the poles lie in the ecliptic plane.
 */
export const POLE_UP: Euler = [Math.PI / 2, 0, 0];
