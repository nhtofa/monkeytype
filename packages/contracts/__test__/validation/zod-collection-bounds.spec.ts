import { expect, it, vi } from "vitest";
import { z } from "zod";

it.each([false, true])(
  "checks declared collection upper bounds before transforming items (async: %s)",
  async (asyncMode) => {
    const transform = vi.fn((value: string) => value);
    const item = z.string().transform(transform);
    const valid = ["a", "b"];
    const oversized = [...valid, "c"];
    const cases = [
      { schema: z.array(item).max(2), valid, oversized },
      { schema: z.array(item).length(2), valid, oversized },
      {
        schema: z.set(item).max(2),
        valid: new Set(valid),
        oversized: new Set(oversized),
      },
      {
        schema: z.set(item).size(2),
        valid: new Set(valid),
        oversized: new Set(oversized),
      },
    ];

    for (const entry of cases) {
      transform.mockClear();
      const parse = async (
        value: unknown,
      ): Promise<z.SafeParseReturnType<unknown, unknown>> =>
        asyncMode
          ? entry.schema.safeParseAsync(value)
          : entry.schema.safeParse(value);
      const result = await parse(entry.oversized);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.code).toBe("too_big");
      }
      expect(transform).not.toHaveBeenCalled();
      expect((await parse(entry.valid)).success).toBe(true);
      expect(transform).toHaveBeenCalledTimes(2);
    }
  },
);
