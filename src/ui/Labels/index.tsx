import { bodies } from "@/astro/bodies";
import { useStore } from "@/state/store";
import { BODY_NAME } from "@/ui/bodyNames";

import type { Body } from "@/astro/bodies";

import { labelElements } from "./elements";

type Props = {
  className?: string;
};

const focusOn = (id: Body) => useStore.getState().setFocus(id);

/**
 * Body names as plain DOM over the canvas, so any script renders with system fonts. They render
 * once; `<LabelTracker>` inside the Canvas moves them every frame.
 */
export function Labels({ className }: Props) {
  return (
    <div className={className}>
      {bodies.map((id) => (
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
          {BODY_NAME[id]}
        </button>
      ))}
    </div>
  );
}
