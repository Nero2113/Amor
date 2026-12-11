import { describe, expect, it } from "vitest";
import { matchCity } from "@/lib/cities/match";
import { byCity } from "@/lib/cities/types";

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

describe("byCity", () => {
  it("puts Lagos first, then Abuja and Port Harcourt, each by name", () => {
    const areas = [
      { name: "Wuse", cityId: "abuja" },
      { name: "Abuja (other)", cityId: "abuja" },
      { name: "Yaba", cityId: "lagos" },
      { name: "GRA", cityId: "port-harcourt" },
      { name: "Ikeja", cityId: "lagos" },
    ];
    expect([...areas].sort(byCity).map((a) => a.name)).toEqual([
      "Ikeja",
      "Yaba",
      "Abuja (other)",
      "Wuse",
      "GRA",
    ]);
  });
});
