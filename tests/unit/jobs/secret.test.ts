// @vitest-environment node
import { describe, expect, it } from "vitest";
import { jobAllowed } from "@/lib/jobs/secret";

const SECRET = "a-long-random-secret-for-tests-only-0123456789";

describe("jobAllowed: only the scheduler can run background jobs", () => {
  it("accepts the right secret as a bearer token", () => {
    expect(jobAllowed(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });
  it("refuses a missing, wrong, or almost-right secret", () => {
    expect(jobAllowed(null, SECRET)).toBe(false);
    expect(jobAllowed("Bearer nope", SECRET)).toBe(false);
    expect(jobAllowed(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(jobAllowed(SECRET, SECRET)).toBe(false); // must be "Bearer …"
  });
  it("refuses everything when no secret is configured, or it's too short to be safe", () => {
    expect(jobAllowed("Bearer ", "")).toBe(false);
    expect(jobAllowed("Bearer undefined", undefined)).toBe(false);
    expect(jobAllowed("Bearer short", "short")).toBe(false);
  });
});
