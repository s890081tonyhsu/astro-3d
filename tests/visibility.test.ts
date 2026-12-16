import { Object3D } from "three";
import { describe, expect, it } from "vitest";

import { isRendered } from "@/scene/visibility";

describe("isRendered", () => {
  it("is true for a visible object with visible ancestors", () => {
    const root = new Object3D();
    const mid = new Object3D();
    const leaf = new Object3D();
    root.add(mid);
    mid.add(leaf);

    expect(isRendered(leaf)).toBe(true);
  });

  it("is false when the object itself is hidden", () => {
    const parent = new Object3D();
    const child = new Object3D();
    child.visible = false;
    parent.add(child);

    expect(isRendered(child)).toBe(false);
  });

  it("is false when any ancestor is hidden, however far up", () => {
    const root = new Object3D();
    const mid = new Object3D();
    const leaf = new Object3D();
    root.add(mid);
    mid.add(leaf);

    root.visible = false;
    expect(isRendered(leaf)).toBe(false);
  });

  it("is true for a visible object with no parent", () => {
    const solo = new Object3D();
    expect(isRendered(solo)).toBe(true);
  });
});
