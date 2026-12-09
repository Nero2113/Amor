import { describe, expect, it } from "vitest";
import { matchCity } from "@/lib/cities/match";

describe("matchCity", () => {
  it("recognises Abuja however it's typed", () => {
    for (const t of ["Abuja", " FCT ", "F.C.T", "Abuja city", "abuja fct"])
      expect(matchCity(t)).toBe("abuja");
  });
  it("recognises Port Harcourt however it's typed", () => {
    for (const t of ["PH", "Port-Harcourt", "portharcourt", "Port Harcourt City", "P.H", "PHC"])
      expect(matchCity(t)).toBe("port-harcourt");
  });
  it("recognises Lagos", () => {
    expect(matchCity("Lagos State")).toBe("lagos");
    expect(matchCity("eko")).toBe("lagos");
  });
  it("leaves every other city alone", () => {
    for (const t of ["Ibadan", "", "Phoenix", "Enugu", "Abeokuta", "Philadelphia"])
      expect(matchCity(t)).toBeNull();
  });
});
