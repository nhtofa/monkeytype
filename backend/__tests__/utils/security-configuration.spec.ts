import { describe, expect, it } from "vitest";
import { checkDeploymentCredentials } from "../../src/init/deployment-credentials";
import { clientVersionLabel } from "../../src/utils/metric-labels";

describe("deployment credentials", () => {
  it("rejects published example credentials without including them in the error", () => {
    expect(() =>
      checkDeploymentCredentials({ EMAIL_PASS: "password" }),
    ).toThrow(/^EMAIL_PASS uses a published example credential/);
    expect(() =>
      checkDeploymentCredentials({
        EMAIL_PASS: "uniquely-created-for-this-test",
      }),
    ).not.toThrow();
    expect(() => checkDeploymentCredentials({})).not.toThrow();
  });
});

describe("client version metric labels", () => {
  const now = new Date("2026-01-01T00:00:00Z");

  it.each([
    [undefined, "unknown"],
    ["DEVELOPMENT_CLIENT", "development"],
    ["2026.01.01_00.00_abcdef0", "current-month"],
    ["2025.12.31_23.59_abcdef0", "previous-month"],
    ["2023.06.01_12.00_unknown-hash", "older"],
    ["2027.06.01_12.00_abcdef0", "other"],
    ["arbitrary request value", "other"],
  ])("groups %s as %s", (input, expected) => {
    expect(clientVersionLabel(input, now)).toBe(expected);
  });
});
