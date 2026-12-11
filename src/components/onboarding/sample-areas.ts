import type { AreaOption } from "./AreaForm";

/** A few areas per city for design previews (ids are made up; nothing is saved). */
const NAMES: [AreaOption["cityId"], string[]][] = [
  ["lagos", ["Ikeja", "Ikorodu", "Lekki Phase 1", "Surulere", "Victoria Island", "Yaba"]],
  [
    "abuja",
    ["Garki", "Gwarinpa", "Jabi", "Kubwa", "Lugbe", "Maitama", "Wuse", "Wuse 2", "Abuja (other)"],
  ],
  [
    "port-harcourt",
    [
      "Choba",
      "D-Line",
      "GRA",
      "Old Port Harcourt Township",
      "Rumuokoro",
      "Trans-Amadi",
      "Woji",
      "Port Harcourt (other)",
    ],
  ],
];
export const SAMPLE_AREAS: AreaOption[] = NAMES.flatMap(([cityId, names], c) =>
  names.map((name, i) => ({ id: 1000 * (c + 1) + i, name, cityId })),
);
