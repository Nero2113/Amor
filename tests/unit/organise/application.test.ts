import { describe, expect, it } from "vitest";
import app from "../../../src/content/app.json";
import { applicationProblem, cleanApplication } from "../../../src/lib/organise/application";

const O = app.organise;
const ok = {
  name: "Tobi",
  organisation: "Lagos Vibes",
  phone: "08031234567",
  link: "https://instagram.com/lagosvibes",
  note: "",
};

describe("organiser applications", () => {
  it("accepts phone numbers written the usual Lagos ways", () => {
    for (const phone of ["0803-123-4567", "(0803) 123 4567", "+234 803 123 4567", "0803.123.4567"])
      expect(applicationProblem(cleanApplication({ ...ok, phone }))).toBeUndefined();
    expect(cleanApplication({ ...ok, phone: "(0803) 123-4567" }).phone).toBe("0803 1234567");
  });

  it("names the field that's wrong, not always the link", () => {
    expect(applicationProblem(cleanApplication({ ...ok, phone: "call me" }))).toBe(
      O.problems.phone,
    );
    expect(applicationProblem(cleanApplication({ ...ok, name: "  " }))).toBe(O.problems.name);
    expect(applicationProblem(cleanApplication({ ...ok, organisation: "" }))).toBe(
      O.problems.organisation,
    );
    expect(applicationProblem(cleanApplication({ ...ok, link: "http://x.example" }))).toBe(
      O.problems.link,
    );
    expect(applicationProblem(cleanApplication({ ...ok, note: "x".repeat(301) }))).toBe(
      O.problems.note,
    );
    expect(applicationProblem(cleanApplication(ok))).toBeUndefined();
  });
});
