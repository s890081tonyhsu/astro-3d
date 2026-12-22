import { useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";

import { AU_KM } from "@/astro/constants";
import { toSpherical } from "@/astro/frames";
import { getPlanetPosition } from "@/astro/kepler";
import { isLagrangeCraft, LAGRANGE_RECORDS } from "@/astro/lagrange";
import { isMoon, MOON_PARENT } from "@/astro/moons";
import { hasDataAt, isProbe, PROBE_RECORDS } from "@/astro/probes";
import { isSmallBody } from "@/astro/smallBodies";
import { hasModel } from "@/scene/closeUp";
import {
  LAGRANGE_SAMPLERS,
  loadCount,
  MOON_SAMPLERS,
  PROBE_SAMPLERS,
  SMALL_BODY_SAMPLERS,
  subscribeLoads,
} from "@/scene/ephemerisCache";
import { sampleProbe } from "@/scene/probePosition";
import { useStore } from "@/state/store";
import { BODY_NAME, wikiUrl } from "@/ui/bodyNames";

import type { Body } from "@/astro/bodies";
import type { Position } from "@/astro/kepler";
import type { JulianDate } from "@/astro/time";
import type { ModelCraft } from "@/scene/closeUp";

type Props = {
  className?: string;
};

/** Scratch sampled position (km), reused on every read. */
const sampled: Position = [0, 0, 0];

/**
 * Heliocentric position in au; null while a body's ephemeris loads, and for a probe or a
 * Lagrange-point spacecraft outside its data. A planet's is its system barycenter: for Earth, the
 * Earth-Moon barycenter, under 0.00004 au from Earth, below the digits shown. A moon's is that
 * barycenter plus its own offset, and a Lagrange-point spacecraft's Earth's plus its true offset,
 * without the scene's k. A probe's is the position the scene shows (sampleProbe).
 */
function heliocentric(body: Body, jd: JulianDate): Position | null {
  if (body === "sun") return [0, 0, 0];
  if (isSmallBody(body) || isProbe(body)) {
    const loaded = isProbe(body)
      ? sampleProbe(PROBE_SAMPLERS[body], jd, sampled)
      : SMALL_BODY_SAMPLERS[body](jd, sampled);
    if (!loaded) return null;
    return [sampled[0] / AU_KM, sampled[1] / AU_KM, sampled[2] / AU_KM];
  }
  if (!isMoon(body) && !isLagrangeCraft(body)) return getPlanetPosition(body, jd);

  const [sampler, parent] = isMoon(body)
    ? [MOON_SAMPLERS[body], MOON_PARENT[body]]
    : [LAGRANGE_SAMPLERS[body], "earth" as const];
  if (!sampler(jd, sampled)) return null;

  const [x, y, z] = getPlanetPosition(parent, jd);
  return [x + sampled[0] / AU_KM, y + sampled[1] / AU_KM, z + sampled[2] / AU_KM];
}

/** `toFixed` without the "-0.00" it gives for tiny negatives, such as Earth's β. */
function fixed(value: number, digits: number): string {
  const text = value.toFixed(digits);
  return Number(text) === 0 ? (0).toFixed(digits) : text;
}

/** λ, β and r as display strings; λ and β have no direction at the origin, so they read "—". */
function formatCoordinates(body: Body, jd: JulianDate): [string, string, string] {
  const position = heliocentric(body, jd);
  if (!position) return ["—", "—", "—"];

  const { lon, lat, r } = toSpherical(position);
  if (r === 0) return ["—", "—", "0 AU"];

  return [`${fixed(lon, 2)}°`, `${fixed(lat, 2)}°`, `${fixed(r, 4)} AU`];
}

const toggleCloseUp = () => {
  const { closeUp, setCloseUp } = useStore.getState();
  setCloseUp(!closeUp);
};

/**
 * Flies up to the spacecraft's model at true size, and back to its usual framing. Disabled outside
 * the spacecraft's data, where the model hides with its point; leaving stays possible.
 */
function CloseUpButton({ craft }: { craft: ModelCraft }) {
  const closeUp = useStore((store) => store.closeUp);
  const record = isProbe(craft) ? PROBE_RECORDS[craft] : LAGRANGE_RECORDS[craft];
  const available = useStore((store) => hasDataAt(record, store.jd));

  return (
    <button type="button" onClick={toggleCloseUp} disabled={!closeUp && !available}>
      {closeUp ? "離開近看" : "近看"}
    </button>
  );
}

function BodyInfo({ body, className }: { body: Body; className?: string }) {
  // An ephemeris file can arrive while time is paused; re-read then, not only when the JD changes.
  useSyncExternalStore(subscribeLoads, loadCount);
  // Strings, compared shallowly: the panel renders when a shown digit changes, not every frame.
  const [lon, lat, r] = useStore(useShallow((store) => formatCoordinates(body, store.jd)));

  return (
    <section className={className} aria-label="body info">
      <h2>{BODY_NAME[body]}</h2>
      <dl>
        <dt>λ</dt>
        <dd>{lon}</dd>
        <dt>β</dt>
        <dd>{lat}</dd>
        <dt>r</dt>
        <dd>{r}</dd>
      </dl>
      <p className="frame">日心黃道座標（J2000）</p>
      <a href={wikiUrl(body)} target="_blank" rel="noreferrer">
        維基百科
      </a>
      {hasModel(body) && <CloseUpButton craft={body} />}
    </section>
  );
}

/** Name, heliocentric position and a Wikipedia link for the focused body; hidden in overview. */
export function InfoPanel({ className }: Props) {
  const focus = useStore((store) => store.focus);
  if (focus === "overview") return null;

  return <BodyInfo body={focus} className={className} />;
}
