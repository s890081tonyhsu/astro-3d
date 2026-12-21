import { create } from "zustand";

import { bodies } from "@/astro/bodies";
import { VALID_JD_MAX, VALID_JD_MIN } from "@/astro/elements";
import { assertJulianDate, dateToJd } from "@/astro/time";

import type { Body } from "@/astro/bodies";
import type { JulianDate } from "@/astro/time";
import type { DisplayLayer, LabelLength, Shown } from "@/state/display";

export type FocusTarget = Body | "overview";

export const FOCUS_TARGETS: readonly FocusTarget[] = ["overview", ...bodies];

/** "illustrative" enlarges bodies so they show from afar; "real" draws them at true size. */
export type ScaleMode = "illustrative" | "real";

export const SCALE_MODES = ["illustrative", "real"] as const satisfies readonly ScaleMode[];

type State = {
  jd: JulianDate;
  /** Simulated days per real second; negative plays backwards. */
  rate: number;
  playing: boolean;
  setJd: (jd: JulianDate) => void;
  setRate: (rate: number) => void;
  togglePlaying: () => void;
  /** Advance one frame; `deltaSeconds` is the real time since the previous frame. */
  tick: (deltaSeconds: number) => void;
  focus: FocusTarget;
  /** Also leaves close-up: a new focus starts at its usual framing. */
  setFocus: (focus: FocusTarget) => void;
  /** The camera is up against the focused spacecraft's model (see scene/CloseUpModel). */
  closeUp: boolean;
  setCloseUp: (closeUp: boolean) => void;
  scale: ScaleMode;
  setScale: (scale: ScaleMode) => void;
  labelLength: LabelLength;
  setLabelLength: (labelLength: LabelLength) => void;
  shown: Shown;
  toggleLayer: (layer: DisplayLayer) => void;
};

export const MAX_FRAME_SECONDS = 0.1;

export const useStore = create<State>()((set) => ({
  jd: dateToJd(new Date()),
  rate: 1,
  playing: false,
  setJd: (jd) => {
    const clamped = Math.min(Math.max(jd, VALID_JD_MIN), VALID_JD_MAX);

    assertJulianDate(clamped);
    set({ jd: clamped });
  },
  setRate: (rate) => set({ rate }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  tick: (deltaSeconds) =>
    set((s) => {
      if (!s.playing) return s;

      const next = s.jd + s.rate * Math.min(deltaSeconds, MAX_FRAME_SECONDS);
      const clamped = Math.min(Math.max(next, VALID_JD_MIN), VALID_JD_MAX);
      assertJulianDate(clamped);
      const hitBound = clamped !== next;
      return { jd: clamped, playing: !hitBound };
    }),
  focus: "overview",
  setFocus: (focus) => set({ focus, closeUp: false }),
  closeUp: false,
  setCloseUp: (closeUp) => set({ closeUp }),
  scale: "illustrative",
  setScale: (scale) => set({ scale }),
  labelLength: "short",
  setLabelLength: (labelLength) => set({ labelLength }),
  // Probes start off: their paths cross the overview and draw the eye from the planets.
  shown: { labels: true, tracks: true, probes: false, smallBodies: true },
  toggleLayer: (layer) => set((s) => ({ shown: { ...s.shown, [layer]: !s.shown[layer] } })),
}));
