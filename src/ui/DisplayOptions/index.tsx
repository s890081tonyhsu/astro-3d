import { DISPLAY_LAYERS, LABEL_LENGTHS } from "@/state/display";
import { useStore } from "@/state/store";

import type { DisplayLayer, LabelLength } from "@/state/display";

const LABEL_LENGTH_NAME: Record<LabelLength, string> = {
  short: "短名",
  full: "全名",
};

const LAYER_NAME: Record<DisplayLayer, string> = {
  labels: "標籤",
  tracks: "軌道",
  probes: "探測器",
  smallBodies: "小天體",
};

const setLabelLength = (length: LabelLength) => useStore.getState().setLabelLength(length);
const toggleLayer = (layer: DisplayLayer) => useStore.getState().toggleLayer(layer);

/** Label length, and toggles that hide groups of bodies or lines; the focused body still shows. */
export function DisplayOptions() {
  const labelLength = useStore((store) => store.labelLength);
  const shown = useStore((store) => store.shown);

  return (
    <>
      <div role="group" aria-label="label length">
        {LABEL_LENGTHS.map((length) => (
          <button
            key={length}
            type="button"
            onClick={() => setLabelLength(length)}
            aria-pressed={labelLength === length}
          >
            {LABEL_LENGTH_NAME[length]}
          </button>
        ))}
      </div>
      <div role="group" aria-label="shown layers">
        {DISPLAY_LAYERS.map((layer) => (
          <button
            key={layer}
            type="button"
            onClick={() => toggleLayer(layer)}
            aria-pressed={shown[layer]}
          >
            {LAYER_NAME[layer]}
          </button>
        ))}
      </div>
    </>
  );
}
