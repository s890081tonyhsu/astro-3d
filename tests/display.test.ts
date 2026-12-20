import { describe, expect, it } from "vitest";

import { DISPLAY_LAYERS, isShown } from "@/state/display";

import type { Body } from "@/astro/bodies";
import type { BodyPart, DisplayLayer, Shown } from "@/state/display";
import type { FocusTarget } from "@/state/store";

const ALL_ON: Shown = {
  labels: true,
  tracks: true,
  probes: true,
  smallBodies: true,
};

const ALL_OFF: Shown = {
  labels: false,
  tracks: false,
  probes: false,
  smallBodies: false,
};

const PARTS: readonly BodyPart[] = ["point", "label", "track"];

const SAMPLE_BODIES = {
  sun: "sun",
  planet: "earth",
  moon: "moon",
  smallBody: "ceres",
  probe: "voyager2",
  lagrange: "jwst",
} as const;

const ALL_BODIES: Body[] = Object.values(SAMPLE_BODIES);
const NO_FOCUS: FocusTarget = "overview";

function shownWith(overrides: Partial<Record<DisplayLayer, boolean>>): Shown {
  return { ...ALL_ON, ...overrides };
}

// practice: import isShown from "@/state/display" and turn each todo into a test. Cover one body
// from each group: a planet, a moon, a small body, a probe and a Lagrange craft.
describe("isShown", () => {
  function expectParts(
    body: Body,
    shown: Shown,
    expected: Record<BodyPart, boolean>,
    focus: FocusTarget = NO_FOCUS,
  ) {
    PARTS.forEach((part) => {
      expect(
        isShown(body, part, shown, focus),
        `${body}.${part} with ${JSON.stringify(shown)}`,
      ).toBe(expected[part]);
    });
  }

  it("shows every part of every body with all layers on", () => {
    const expected: Record<BodyPart, boolean> = { point: true, label: true, track: true };
    ALL_BODIES.forEach((body) => expectParts(body, ALL_ON, expected));
  });

  it("hides a probe's and a Lagrange craft's point, label and track with probes off", () => {
    const bodies = [SAMPLE_BODIES.probe, SAMPLE_BODIES.lagrange];
    const shown = shownWith({ probes: false });
    const expected: Record<BodyPart, boolean> = { point: false, label: false, track: false };
    bodies.forEach((body) => expectParts(body, shown, expected));
  });

  it("hides a small body's point, label and track with small bodies off", () => {
    const shown = shownWith({ smallBodies: false });
    const expected: Record<BodyPart, boolean> = { point: false, label: false, track: false };
    expectParts(SAMPLE_BODIES.smallBody, shown, expected);
  });

  it("hides labels but not points with labels off", () => {
    const shown = shownWith({ labels: false });
    ALL_BODIES.forEach((body) => {
      expect(isShown(body, "label", shown, NO_FOCUS)).toBe(false);
      expect(isShown(body, "point", shown, NO_FOCUS)).toBe(true);
    });
  });

  it("hides tracks but not points with tracks off", () => {
    const shown = shownWith({ tracks: false });
    ALL_BODIES.forEach((body) => {
      expect(isShown(body, "track", shown, NO_FOCUS)).toBe(false);
      expect(isShown(body, "point", shown, NO_FOCUS)).toBe(true);
    });
  });

  it("never hides the Sun, a planet or a moon's point", () => {
    const coreBodies = [SAMPLE_BODIES.sun, SAMPLE_BODIES.planet, SAMPLE_BODIES.moon];
    const maskCount = 1 << DISPLAY_LAYERS.length;
    for (let mask = 0; mask < maskCount; mask += 1) {
      const shown = DISPLAY_LAYERS.reduce<Shown>(
        (acc, key, idx) => ({ ...acc, [key]: Boolean(mask & (1 << idx)) }),
        { ...ALL_OFF },
      );

      coreBodies.forEach((body) => {
        expect(isShown(body, "point", shown, NO_FOCUS)).toBe(true);
      });
    }
  });

  it("shows every part of the focused body with every layer off", () => {
    ALL_BODIES.forEach((body) => {
      const focus = body;
      const expected: Record<BodyPart, boolean> = { point: true, label: true, track: true };
      expectParts(body, ALL_OFF, expected, focus);
    });
  });
});
