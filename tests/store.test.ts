import { beforeEach, describe, expect, it } from "vitest";

import { J2000_JD } from "@/astro/constants";
import { assertJulianDate } from "@/astro/time";
import { MAX_FRAME_SECONDS, useStore } from "@/state/store";

const START = J2000_JD;
assertJulianDate(START);

type Case = {
  name: string;
  rate: number;
  playing: boolean;
  offset: number;
};

const cases: Case[] = [
  { name: "advances jd by rate × seconds while playing", rate: 2, playing: true, offset: 0.125 },
  { name: "leaves jd unchanged while paused", rate: 2, playing: false, offset: 0 },
  { name: "moves jd backwards with a negative rate", rate: -3, playing: true, offset: -0.1875 },
];

describe("tick", () => {
  beforeEach(() => {
    useStore.setState(useStore.getInitialState(), true);
  });

  it.each(cases)("$name", ({ rate, playing, offset }) => {
    useStore.setState({ jd: START, rate, playing });
    const { tick } = useStore.getState();

    tick(0.0625);

    expect(useStore.getState().jd).toBe(START + offset);
  });

  // A hidden tab pauses rAF; the first frame back has a delta of the whole hidden time.
  it("caps a long frame so time does not jump", () => {
    const rate = 2;
    useStore.setState({ jd: START, rate, playing: true });
    const { tick } = useStore.getState();

    tick(10);

    expect(useStore.getState().jd).toBeCloseTo(START + rate * MAX_FRAME_SECONDS);
  });
});
