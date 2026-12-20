import type { Body } from "@/astro/bodies";
import type { LabelLength } from "@/state/display";

/** Display names. Ids stay the keys everywhere else; to translate, swap this for one map per locale. */
export const BODY_NAME: Record<Body, string> = {
  sun: "太陽",
  mercury: "水星",
  venus: "金星",
  earth: "地球",
  mars: "火星",
  jupiter: "木星",
  saturn: "土星",
  uranus: "天王星",
  neptune: "海王星",
  moon: "月球",
  io: "木衛一",
  europa: "木衛二",
  ganymede: "木衛三",
  callisto: "木衛四",
  ceres: "穀神星",
  halley: "哈雷彗星",
  pluto: "冥王星",
  voyager2: "航海家2號",
  voyager1: "航海家1號",
  newHorizons: "新視野號",
  soho: "太陽和太陽圈探測器",
  jwst: "詹姆斯·韋伯太空望遠鏡",
  euclid: "歐幾里得太空望遠鏡",
  roman: "南希·格蕾絲·羅曼太空望遠鏡",
};

/** Labels' short names, for the bodies whose article title crowds the view. */
const SHORT_NAME: Partial<Record<Body, string>> = {
  soho: "SOHO",
  jwst: "韋伯",
  euclid: "歐幾里得",
  roman: "羅曼",
};

/** A body's label text: its short name where one exists, if asked for; else its full name. */
export function labelName(body: Body, length: LabelLength): string {
  return (length === "short" && SHORT_NAME[body]) || BODY_NAME[body];
}

/** Traditional Chinese Wikipedia article; each display name is also its article title. */
export function wikiUrl(body: Body): string {
  return `https://zh.wikipedia.org/zh-tw/${encodeURIComponent(BODY_NAME[body])}`;
}
