import { beforeEach, describe, expect, it } from "vitest";

import { J2000_JD } from "@/astro/constants";
import { VALID_JD_MAX, VALID_JD_MIN } from "@/astro/elements";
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

describe("valid range", () => {
  it("stops on the upper bound and pauses when playing forward past it", () => {
    useStore.setState({ jd: VALID_JD_MAX, rate: 1, playing: true });
    const { tick } = useStore.getState();

    tick(0.0625);

    expect(useStore.getState().jd).toBeCloseTo(VALID_JD_MAX);
    expect(useStore.getState().playing).toBeFalsy();
  });

  it("stops on the lower bound and pauses when playing backwards past it", () => {
    useStore.setState({ jd: VALID_JD_MIN, rate: -1, playing: true });
    const { tick } = useStore.getState();

    tick(0.0625);

    expect(useStore.getState().jd).toBeCloseTo(VALID_JD_MIN);
    expect(useStore.getState().playing).toBeFalsy();
  });

  it("keeps playing when a frame lands exactly on a bound", () => {
    const beforeBound = VALID_JD_MAX - 0.0625;
    assertJulianDate(beforeBound);
    useStore.setState({ jd: beforeBound, rate: 1, playing: true });
    const { tick } = useStore.getState();

    tick(0.0625);

    expect(useStore.getState().jd).toBeCloseTo(VALID_JD_MAX);
    expect(useStore.getState().playing).toBeTruthy();
  });

  it("clamps setJd above the range to the upper bound", () => {
    useStore.setState({ jd: START, rate: 1, playing: true });
    const { setJd } = useStore.getState();

    const aboveJd = VALID_JD_MAX + 5;
    assertJulianDate(aboveJd);
    setJd(aboveJd);

    expect(useStore.getState().jd).toBeCloseTo(VALID_JD_MAX);
    expect(useStore.getState().playing).toBeTruthy();
  });

  it("clamps setJd below the range to the lower bound", () => {
    useStore.setState({ jd: START, rate: 1, playing: true });
    const { setJd } = useStore.getState();

    const belowJd = VALID_JD_MIN - 5;
    assertJulianDate(belowJd);
    setJd(belowJd);

    expect(useStore.getState().jd).toBeCloseTo(VALID_JD_MIN);
    expect(useStore.getState().playing).toBeTruthy();
  });
});

describe("close-up", () => {
  beforeEach(() => {
    useStore.setState(useStore.getInitialState(), true);
  });

  it("starts outside close-up and switches with setCloseUp", () => {
    const { setFocus, setCloseUp } = useStore.getState();
    expect(useStore.getState().closeUp).toBe(false);

    setFocus("voyager1");
    setCloseUp(true);
    expect(useStore.getState().closeUp).toBe(true);

    setCloseUp(false);
    expect(useStore.getState().closeUp).toBe(false);
  });

  it("leaves close-up on any focus change, back to overview included", () => {
    const { setFocus, setCloseUp } = useStore.getState();

    for (const next of ["jwst", "overview"] as const) {
      setFocus("voyager1");
      setCloseUp(true);
      setFocus(next);
      expect(useStore.getState()).toMatchObject({ focus: next, closeUp: false });
    }
  });
});
