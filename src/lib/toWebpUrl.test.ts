import { describe, expect, it } from "vitest";
import { toWebpCandidateUrl, toWebpUrl } from "./toWebpUrl";

describe("toWebpUrl", () => {
  it("returns null for remote URLs", () => {
    expect(toWebpUrl("https://cdn.example.com/a.png")).toBeNull();
  });

  it("rewrites local png/jpeg paths", () => {
    expect(toWebpUrl("/foo/bar.png")).toBe("/foo/bar.webp");
    expect(toWebpUrl("/x/photo.jpg?v=1")).toBe("/x/photo.webp?v=1");
  });
});

describe("toWebpCandidateUrl", () => {
  it("only allows known prefixes with a webp variant", () => {
    expect(toWebpCandidateUrl("/media/hero-banners/x.png")).toBe("/media/hero-banners/x.webp");
    expect(toWebpCandidateUrl("/media/other/x.png")).toBeNull();
  });
});
