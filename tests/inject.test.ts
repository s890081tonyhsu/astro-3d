import { describe, expect, it } from "vitest";

import { inject } from "@/scene/shaders/inject";

describe("inject", () => {
  it("inserts the code on the line after the anchor", () => {
    const source = "void main() {\n#include <begin_vertex>\n}";

    expect(inject(source, "#include <begin_vertex>", "x = 1;")).toBe(
      "void main() {\n#include <begin_vertex>\nx = 1;\n}",
    );
  });

  it("throws when the anchor is missing", () => {
    expect(() => inject("void main() {}", "#include <begin_vertex>", "x = 1;")).toThrow(
      "#include <begin_vertex>",
    );
  });
});
