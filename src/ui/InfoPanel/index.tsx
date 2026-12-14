import { useShallow } from "zustand/react/shallow";

import { toSpherical } from "@/astro/frames";
import { getPlanetPosition } from "@/astro/kepler";
import { useStore } from "@/state/store";
import { BODY_NAME, wikiUrl } from "@/ui/bodyNames";

import type { Body } from "@/astro/bodies";
import type { Position } from "@/astro/kepler";
import type { JulianDate } from "@/astro/time";

type Props = {
  className?: string;
};

function heliocentric(body: Body, jd: JulianDate): Position {
  return body === "sun" ? [0, 0, 0] : getPlanetPosition(body, jd);
}

/** `toFixed` without the "-0.00" it gives for tiny negatives, such as Earth's β. */
function fixed(value: number, digits: number): string {
  const text = value.toFixed(digits);
  return Number(text) === 0 ? (0).toFixed(digits) : text;
}

/** λ, β and r as display strings; λ and β have no direction at the origin, so they read "—". */
function formatCoordinates(body: Body, jd: JulianDate): [string, string, string] {
  const { lon, lat, r } = toSpherical(heliocentric(body, jd));
  if (r === 0) return ["—", "—", "0 AU"];

  return [`${fixed(lon, 2)}°`, `${fixed(lat, 2)}°`, `${fixed(r, 4)} AU`];
}

function BodyInfo({ body, className }: { body: Body; className?: string }) {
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
    </section>
  );
}

/** Name, heliocentric position and a Wikipedia link for the focused body; hidden in overview. */
export function InfoPanel({ className }: Props) {
  const focus = useStore((store) => store.focus);
  if (focus === "overview") return null;

  return <BodyInfo body={focus} className={className} />;
}
