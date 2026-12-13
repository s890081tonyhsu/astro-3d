// sunRayClosestApproach (planetShadow.ts) in GLSL; Saturn's center is the local origin.
// No branching, since fwidth is undefined where neighbouring pixels may skip a branch: t clamps to
// 0 instead, so a point on the Sun's side gets d = |p|, beyond the ring's inner edge, and stays lit.
vec3 rayDir = vSunLocal - vLocalPosition;
float dDotD = dot(rayDir, rayDir);

float t = max(0.0, -dot(vLocalPosition, rayDir) / dDotD);

vec3 closest = vLocalPosition + t * rayDir;
float d = length(closest);

// The penumbra's half-width (small angles), but at least a pixel of anti-aliasing.
float w = max(t * uSunRadius, fwidth(d));

float lit = smoothstep(uPlanetRadius - w, uPlanetRadius + w, d);
// Shadowed ring is as dark as the night side.
outgoingLight *= mix(uNightLevel, 1.0, lit);
