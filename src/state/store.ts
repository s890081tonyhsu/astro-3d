import { create } from "zustand";

import { assertJulianDate, dateToJd } from "@/astro/time";

import type { Planet } from "@/astro/elements";
import type { JulianDate } from "@/astro/time";

export type FocusTarget = Planet | "overview";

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
  setFocus: (focus: FocusTarget) => void;
};

export const MAX_FRAME_SECONDS = 0.1;

export const useStore = create<State>()((set) => ({
  jd: dateToJd(new Date()),
  rate: 1,
  playing: false,
  setJd: (jd) => set({ jd }),
  setRate: (rate) => set({ rate }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  tick: (deltaSeconds) =>
    set((s) => {
      if (!s.playing) return s;

      const next = s.jd + s.rate * Math.min(deltaSeconds, MAX_FRAME_SECONDS);
      assertJulianDate(next);
      return { jd: next };
    }),
  focus: "overview",
  setFocus: (focus) => set({ focus }),
}));
