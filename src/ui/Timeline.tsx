// Practice: DOM controls for time: play/pause, rate, and the current date.
//   - Read with selectors, e.g. useStore((s) => s.playing), so a change re-renders only its reader.
//   - The date changes every frame. A selector that returns the formatted day string re-renders
//     only when that string changes (Zustand compares with Object.is): once per simulated day.

import { useStore } from "@/state/store";

function PlayIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );
}

type Props = {
  className?: string;
};

export function Timeline({ className }: Props) {
  const playing = useStore((store) => store.playing);
  const togglePlaying = useStore((store) => store.togglePlaying);

  return (
    <div className={className}>
      <button onClick={togglePlaying} aria-label="play toggle">
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
    </div>
  );
}
