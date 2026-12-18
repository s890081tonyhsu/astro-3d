// Fetches heliocentric J2000-ecliptic positions from JPL Horizons and writes
// tests/fixtures/horizons-planets.json, the reference for tests/positions.test.ts.
// Rerun: pnpm fixtures:horizons

import { writeFile } from "node:fs/promises";

const API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const OUT = new URL("../tests/fixtures/horizons-planets.json", import.meta.url);

// Barycenter IDs: JPL's approximate elements describe system barycenters,
// and for Earth explicitly the Earth-Moon barycenter (3), not Earth (399).
const BODIES = {
  mercury: "1",
  venus: "2",
  earth: "3",
  mars: "4",
  jupiter: "5",
  saturn: "6",
  uranus: "7",
  neptune: "8",
} as const;

// 2000-01-01, 2026-12-05, 2050-01-01 at 00:00 TDB (docs/project/acceptance.md dates).
const EPOCHS_JD_TDB = [2451544.5, 2461379.5, 2469807.5];

type Vec3 = [number, number, number];

const QUERY = {
  format: "json",
  EPHEM_TYPE: "'VECTORS'",
  CENTER: "'500@10'",
  REF_PLANE: "'ECLIPTIC'",
  REF_SYSTEM: "'ICRF'",
  OUT_UNITS: "'AU-D'",
  VEC_TABLE: "'1'",
  CSV_FORMAT: "'YES'",
  TIME_TYPE: "'TDB'",
  TLIST_TYPE: "'JD'",
  TLIST: EPOCHS_JD_TDB.map((jd) => `'${jd}'`).join(" "),
};

async function fetchBody(id: string): Promise<{ version: string; rows: Map<number, Vec3> }> {
  const params = new URLSearchParams({ ...QUERY, COMMAND: `'${id}'` });
  const res = await fetch(`${API}?${params.toString()}`);
  if (!res.ok) throw new Error(`Horizons HTTP ${res.status} for body ${id}`);
  const body = (await res.json()) as {
    signature: { version: string };
    result: string;
    error?: string;
  };
  if (body.error) throw new Error(`Horizons error for body ${id}: ${body.error}`);

  const block = body.result.match(/\$\$SOE\s*([\s\S]*?)\s*\$\$EOE/);
  if (!block) throw new Error(`No $$SOE/$$EOE block for body ${id}:\n${body.result}`);

  const rows = new Map<number, Vec3>();
  for (const line of block[1].trim().split("\n")) {
    // JDTDB, Calendar Date (TDB), X, Y, Z,
    const [jd, , x, y, z] = line.split(",").map((s) => s.trim());
    rows.set(Number(jd), [Number(x), Number(y), Number(z)]);
  }
  if (rows.size !== EPOCHS_JD_TDB.length) {
    throw new Error(`Body ${id}: expected ${EPOCHS_JD_TDB.length} rows, got ${rows.size}`);
  }
  return { version: body.signature.version, rows };
}

const results = new Map<string, Map<number, Vec3>>();
let apiVersion = "";
for (const [name, id] of Object.entries(BODIES)) {
  const { version, rows } = await fetchBody(id);
  apiVersion = version;
  results.set(name, rows);
  console.log(`fetched ${name} (${id})`);
}

const fixture = {
  source: `JPL Horizons API v${apiVersion}`,
  frame: "heliocentric (500@10), J2000 ecliptic (REF_PLANE=ECLIPTIC, REF_SYSTEM=ICRF), au",
  timeScale: "TDB",
  bodies: BODIES,
  epochs: EPOCHS_JD_TDB.map((jdTdb) => ({
    jdTdb,
    positions: Object.fromEntries(
      Object.keys(BODIES).map((name) => [name, results.get(name)!.get(jdTdb)!]),
    ),
  })),
};

await writeFile(OUT, JSON.stringify(fixture, null, 2) + "\n");
console.log(`wrote ${OUT.pathname}`);
