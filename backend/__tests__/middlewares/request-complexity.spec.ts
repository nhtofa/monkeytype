import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { limitRequestComplexity } from "../../src/middlewares/request-complexity";

function check(
  body: unknown,
  query: Record<string, unknown> = {},
): ReturnType<typeof vi.fn> {
  const next = vi.fn();
  limitRequestComplexity({ body, query } as Request, {} as Response, next);
  expect(next).toHaveBeenCalledOnce();
  return next;
}

function nested(levels: number): unknown {
  let value: unknown = 1;
  for (let i = 0; i < levels; i++) value = { child: value };
  return value;
}

const tooLarge = expect.objectContaining({ status: 413 });

describe("request complexity middleware", () => {
  it("accepts ordinary typing results and JSON-encoded query filters", () => {
    const timings = Array<number>(4096).fill(80);
    const result = {
      keySpacing: timings,
      keyDuration: timings,
      chartData: { wpm: [85, 89] },
    };
    expect(
      check({ result }, { filter: '{"language":"english"}' }),
    ).toHaveBeenCalledWith();
  });

  it("bounds array length independently of total size", () => {
    expect(check(Array<number>(8192).fill(1))).toHaveBeenCalledWith();
    expect(check(Array<number>(8193).fill(1))).toHaveBeenCalledWith(tooLarge);
  });

  it("bounds object width", () => {
    const fields = Object.fromEntries(
      Array.from({ length: 512 }, (_, i) => [i, true]),
    );
    expect(check(fields)).toHaveBeenCalledWith();
    expect(check({ ...fields, extra: true })).toHaveBeenCalledWith(tooLarge);
  });

  it("bounds nesting in the parsed body and decoded query", () => {
    expect(check(nested(16))).toHaveBeenCalledWith();
    expect(check(nested(17))).toHaveBeenCalledWith(tooLarge);
    expect(
      check({}, { filter: JSON.stringify(nested(16)) }),
    ).toHaveBeenCalledWith(tooLarge);
  });

  it("retains plain query strings and repeated parameters", () => {
    expect(
      check({}, { language: "english", tag: ["one", "two"] }),
    ).toHaveBeenCalledWith();
  });

  it("shares a node budget across objects, body, and query", () => {
    const samples = Array<number>(8192).fill(2);
    expect(
      check({ a: samples, b: samples }, { c: JSON.stringify(samples) }),
    ).toHaveBeenCalledWith(tooLarge);
  });
});
