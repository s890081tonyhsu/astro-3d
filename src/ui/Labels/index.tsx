import { planets } from "@/astro/elements";

import type { Planet } from "@/astro/elements";

import { labelElements } from "./elements";
import { useStore } from "@/state/store";

/** Display names. Ids stay the keys everywhere else; to translate, swap this for one map per locale. */
const PLANET_NAME: Record<Planet, string> = {
  mercury: "水星",
  venus: "金星",
  earth: "地球",
  mars: "火星",
  jupiter: "木星",
  saturn: "土星",
  uranus: "天王星",
  neptune: "海王星",
};

type Props = {
  className?: string;
};

const focusOn = (id: Planet) => useStore.getState().setFocus(id);

/**
 * Planet names as plain DOM over the canvas, so any script renders with system fonts. They render
 * once; `<LabelTracker>` inside the Canvas moves them every frame.
 */
export function Labels({ className }: Props) {
  return (
    <div className={className}>
      {planets.map((id) => (
        <button
          key={id}
          type="button"
          className="planet-label"
          ref={(element) => {
            if (element) labelElements.set(id, element);
            return () => {
              labelElements.delete(id);
            };
          }}
          onClick={() => focusOn(id)}
        >
          {PLANET_NAME[id]}
        </button>
      ))}
    </div>
  );
}
