import { useStore } from "@/state/store";

import { formatDay, MIN_DAY, MAX_DAY, parseDay } from "./day";
import { PauseIcon, PlayIcon } from "./icons";

/** Rate presets in simulated days per real second; negative plays backwards. */
const RATES = [-365, -30, -1, 1, 30, 365] as const;

type Props = {
  className?: string;
};

export function Timeline({ className }: Props) {
  const playing = useStore((store) => store.playing);
  const togglePlaying = useStore((store) => store.togglePlaying);
  const rate = useStore((store) => store.rate);
  const setRate = useStore((store) => store.setRate);
  const setJd = useStore((store) => store.setJd);
  // jd changes every frame, the day string once per simulated day. Zustand compares the
  // selector's result, so at 1 day/s this re-renders once a second, not every frame.
  const day = useStore((store) => formatDay(store.jd));

  return (
    <div className={className}>
      <input
        type="date"
        aria-label="date (UTC)"
        min={MIN_DAY}
        max={MAX_DAY}
        value={day}
        onChange={(event) => {
          const jd = parseDay(event.target.value);
          if (jd !== null) setJd(jd);
        }}
      />
      <button className="play" onClick={togglePlaying} aria-label="play toggle">
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      {RATES.map((preset) => (
        <button
          key={preset}
          aria-label={`${preset} days per second`}
          aria-pressed={rate === preset}
          onClick={() => setRate(preset)}
        >
          {preset > 0 ? `${preset}▶` : `◀${-preset}`}
        </button>
      ))}
    </div>
  );
}
