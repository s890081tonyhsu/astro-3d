import { useState } from "react";

import { DisplayOptions } from "@/ui/DisplayOptions";
import { ScaleToggle } from "@/ui/ScaleToggle";
import { SpacecraftList } from "@/ui/SpacecraftList";

type Props = {
  className?: string;
};

/** Same width as the @media rule in global.css that halves the bottom corners */
const NARROW_QUERY = "(max-width: 919px)";

/**
 * Scale, display options and the spacecraft list in one card. It collapses to the scale row, which
 * stays at the bottom so the toggle does not move as the card grows upward. It starts collapsed on
 * narrow windows; resizing later does not change it.
 */
export function OptionsCard({ className }: Props) {
  const [open, setOpen] = useState(() => !window.matchMedia(NARROW_QUERY).matches);

  return (
    <div className={className}>
      {open && (
        <>
          <DisplayOptions />
          <SpacecraftList />
        </>
      )}
      <div className="scale-row">
        <ScaleToggle />
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "選項 ▾" : "選項 ▴"}
        </button>
      </div>
    </div>
  );
}
