import { useStore } from "@/state/store";

import type { ScaleMode } from "@/state/store";

const SCALE_MODES = ["illustrative", "real"] as const satisfies readonly ScaleMode[];

const SCALE_NAME: Record<ScaleMode, string> = {
  illustrative: "示意比例",
  real: "真實比例",
};

const ILLUSTRATIVE_NOTICE = "非真實比例";

const setScaleMode = (mode: ScaleMode) => useStore.getState().setScale(mode);

type Props = {
  className?: string;
};

/** Switches the scale mode and, in illustrative mode, says the sizes are not true to scale. */
export function ScaleToggle({ className }: Props) {
  const scaleMode = useStore((store) => store.scale);

  return (
    <div className={className}>
      {scaleMode === "illustrative" && <p>{ILLUSTRATIVE_NOTICE}</p>}
      <div role="group" aria-label="scale mode">
        {SCALE_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setScaleMode(mode)}
            aria-pressed={scaleMode === mode}
          >
            {SCALE_NAME[mode]}
          </button>
        ))}
      </div>
    </div>
  );
}
