// ringPlaneCrossing (ringShadow.ts) in GLSL. The ring's alpha where the ray crosses is how much
// sunlight it blocks. Only direct light is dimmed; ambient stays, so the shadow matches the night
// side.
vec3 ringRay = vSunLocal - vLocalPosition;

if (ringRay.y != 0.0) {
  float t = -vLocalPosition.y / ringRay.y;

  if (t > 0.0 && t <= 1.0) {
    vec2 crossingXZ = vLocalPosition.xz + t * ringRay.xz;
    float r = length(crossingXZ);

    if (r > uRingInner && r <= uRingOuter) {
      float u = (r - uRingInner) / (uRingOuter - uRingInner);
      float ringAlpha = texture2D(uRingMap, vec2(u, 0.5)).a;
      float transmittance = 1.0 - ringAlpha;
      reflectedLight.directDiffuse *= transmittance;
      reflectedLight.directSpecular *= transmittance;
    }
  }
}
