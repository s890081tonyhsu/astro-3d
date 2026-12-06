import { DAYS_PER_JULIAN_CENTURY, J2000_JD } from "./constants";
import { elements, rates } from "./elements";

import type { Element, Planet } from "./elements";
import type { JulianDate } from "./time";

function normalize180(angle: number): number {
    const a = ((angle % 360) + 360) % 360;

    if (a > 180) return a - 360;
    return a;
}

const MAX_ATTEMPT = 30;
const DEG_TO_RAD = Math.PI / 180;
const KEPLER_TOLERANCE = DEG_TO_RAD * 0.000001;

function solveKepler(mean: number, e: number): number {
    let e_n = mean + e * Math.sin(mean);
    
    for (let _attempt = 0; _attempt < MAX_ATTEMPT; _attempt += 1) {
        const delta_mean = mean - (e_n - e * Math.sin(e_n));
        const delta_e = delta_mean / (1 - e * Math.cos(e_n));
        if (Math.abs(delta_e) <= KEPLER_TOLERANCE) return e_n;

        e_n += delta_e;
    }

    throw new Error('Still over tolerance, cannot solve.');
}

type Position = [number, number, number];

export function getPlanetPosition(planet: Planet, jd: JulianDate): Position {
    const element = elements[planet];
    const rate = rates[planet];

    const t = (jd - J2000_JD) / DAYS_PER_JULIAN_CENTURY;
    const { a, e, I, L, longPeri, longNode }: Element = {
        a: element.a + rate.a * t,
        e: element.e + rate.e * t,
        I: element.I + rate.I * t,
        L: element.L + rate.L * t,
        longPeri: element.longPeri + rate.longPeri * t,
        longNode: element.longNode + rate.longNode * t,
    };

    const perihelionDeg = longPeri - longNode;
    const meanDeg = normalize180(L - longPeri); // MVP: without b, c, s, f

    const M = meanDeg * DEG_TO_RAD;
    const perihelion = perihelionDeg * DEG_TO_RAD;
    const node = longNode * DEG_TO_RAD;
    const inc = I * DEG_TO_RAD;
    const E = solveKepler(M, e);

    const [x, y, ]: Position = [
        a * (Math.cos(E) - e),
        a * Math.sqrt(1 - Math.pow(e, 2)) * Math.sin(E),
        0,
    ];

    return [
        (Math.cos(perihelion) * Math.cos(node) - Math.sin(perihelion) * Math.sin(node) * Math.cos(inc)) * x
            + (-Math.sin(perihelion) * Math.cos(node) - Math.cos(perihelion) * Math.sin(node) * Math.cos(inc)) * y,
        (Math.cos(perihelion) * Math.sin(node) + Math.sin(perihelion) * Math.cos(node) * Math.cos(inc)) * x
            + (-Math.sin(perihelion) * Math.sin(node) + Math.cos(perihelion) * Math.cos(node) * Math.cos(inc)) * y,
        (Math.sin(perihelion) * Math.sin(inc)) * x
            + (Math.cos(perihelion) * Math.sin(inc)) * y,
    ];
}
