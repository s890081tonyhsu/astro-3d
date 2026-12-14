import { describe, expect, it } from "vitest";

import { DEG_TO_RAD } from "@/astro/constants";
import { focusDistance, minPixelScale, verticalFovFromDiagonal } from "@/scene/lens";

const rad = (deg: number) => deg * DEG_TO_RAD;

describe("verticalFovFromDiagonal", () => {
  it("gives 2·atan(tan(d / 2) / √2) on a square view", () => {
    const vfov = verticalFovFromDiagonal(65, 1);
    const expected = 2 * Math.atan(Math.tan(rad(65) / 2) / Math.sqrt(2));

    expect(rad(vfov)).toBeCloseTo(expected, 10);
  });

  it("narrows as the view gets wider", () => {
    const squareVFov = verticalFovFromDiagonal(65, 1);
    const landscapeVFov = verticalFovFromDiagonal(65, 16 / 9);

    expect(landscapeVFov).toBeLessThan(squareVFov);
  });

  // tan(d / 2) = tan(v / 2) · √(1 + aspect²): rebuild the diagonal from the result.
  it("gives back the diagonal from the vertical fov and aspect", () => {
    const diagonalDeg = 65;
    const diagonalRad = rad(diagonalDeg);
    const aspect = 16 / 9;

    const vFov = verticalFovFromDiagonal(diagonalDeg, aspect);
    const vFovRad = rad(vFov);

    expect(Math.tan(vFovRad / 2) * Math.hypot(1, aspect)).toBeCloseTo(
      Math.tan(diagonalRad / 2),
      10,
    );
  });
});

describe("focusDistance", () => {
  it("spans `fill` of the vertical fov on a landscape view", () => {
    const d = focusDistance(1, 40, 16 / 9, 0.5);
    expect(2 * Math.asin(1 / d)).toBeCloseTo(0.5 * rad(40), 10);
  });

  // On a portrait view the horizontal fov is the narrower one.
  it("spans `fill` of the horizontal fov on a portrait view", () => {
    const d = focusDistance(1, 40, 9 / 16, 0.5);
    const h = 2 * Math.atan(Math.tan(rad(40) / 2) * (9 / 16));
    expect(2 * Math.asin(1 / d)).toBeCloseTo(0.5 * h, 10);
  });

  it("scales linearly with the radius", () => {
    const d1 = focusDistance(1, 40, 16 / 9, 0.5);
    const d2 = focusDistance(2, 40, 16 / 9, 0.5);

    expect(d2 / d1).toBe(2);
  });
});

describe("minPixelScale", () => {
  const normalCaseParams = { radius: 1, verticalDeg: 90, viewportHeight: 1000 };

  it("is 1 when the sphere already spans more than minPixels", () => {
    const { radius, verticalDeg, viewportHeight } = normalCaseParams;
    const distance = 10;
    const minPixels = 20;
    expect(minPixelScale(radius, distance, verticalDeg, viewportHeight, minPixels)).toBe(1);
  });

  it("lifts a sphere spanning half of minPixels by 2", () => {
    const { radius, verticalDeg, viewportHeight } = normalCaseParams;
    const distance = 25;
    const minPixels = 40;

    expect(minPixelScale(radius, distance, verticalDeg, viewportHeight, minPixels)).toBeCloseTo(2);
  });

  it("is 1 when minPixels is 0", () => {
    const { radius, verticalDeg, viewportHeight } = normalCaseParams;
    const distance = 10000;
    const minPixels = 0;

    expect(minPixelScale(radius, distance, verticalDeg, viewportHeight, minPixels)).toBe(1);
  });

  it("grows linearly with distance once the minimum applies", () => {
    const { radius, verticalDeg, viewportHeight } = normalCaseParams;
    const distances = [50, 150];
    const minPixels = 100;

    const result = distances.map((distance) =>
      minPixelScale(radius, distance, verticalDeg, viewportHeight, minPixels),
    );
    expect(result[1] / result[0]).toBeCloseTo(3);
  });
});
