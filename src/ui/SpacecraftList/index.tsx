import { useShallow } from "zustand/react/shallow";

import { LAGRANGE_RECORDS, lagrangeCraft } from "@/astro/lagrange";
import { hasDataAt, PROBE_RECORDS, probes } from "@/astro/probes";
import { assertJulianDate, jdToDate } from "@/astro/time";
import { useStore } from "@/state/store";
import { labelName } from "@/ui/bodyNames";

import type { LagrangeCraft } from "@/astro/lagrange";
import type { Probe, ProbeRecord } from "@/astro/probes";

type Spacecraft = Probe | LagrangeCraft;

const GROUPS: readonly { name: string; craft: readonly Spacecraft[] }[] = [
  { name: "探測器", craft: probes },
  { name: "拉格朗日點", craft: lagrangeCraft },
];

const SPACECRAFT: readonly Spacecraft[] = [...probes, ...lagrangeCraft];

const RECORDS: Record<Spacecraft, ProbeRecord> = { ...PROBE_RECORDS, ...LAGRANGE_RECORDS };

function launchYear({ first }: ProbeRecord): number {
  assertJulianDate(first);
  return jdToDate(first).getUTCFullYear();
}

const focusOn = (id: Spacecraft) => useStore.getState().setFocus(id);

/**
 * Every spacecraft by group, with its launch year: one click focuses it, whatever the display
 * toggles. A spacecraft without data at the current date is disabled.
 */
export function SpacecraftList() {
  const focus = useStore((store) => store.focus);
  const labelLength = useStore((store) => store.labelLength);
  const unavailable = useStore(
    useShallow((store) => SPACECRAFT.filter((id) => !hasDataAt(RECORDS[id], store.jd))),
  );

  return GROUPS.map(({ name, craft }) => (
    <div key={name} className="spacecraft-group">
      <p>{name}</p>
      <div role="group" aria-label={name}>
        {craft.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => focusOn(id)}
            aria-pressed={focus === id}
            disabled={unavailable.includes(id)}
          >
            {labelName(id, labelLength)} <small>{launchYear(RECORDS[id])}</small>
          </button>
        ))}
      </div>
    </div>
  ));
}
