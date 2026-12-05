import { parseJsonQueryObject } from "@ts-rest/core";
import type { NextFunction, Request, Response } from "express";
import MonkeyError from "../utils/error";

const maxDepth = 16;
const maxObjectKeys = 512;
// A result can carry two full key-timing series for a 122-second test.
const maxArrayLength = 8192;
const maxNodes = 24576;

function withinLimits(...roots: unknown[]): boolean {
  const pending = roots.map((value) => ({ value, depth: 0 }));
  let nodes = roots.length;
  while (pending.length > 0) {
    const entry = pending.pop();
    if (!entry || entry.value === null || typeof entry.value !== "object") {
      continue;
    }

    const value = entry.value;
    const isArray = Array.isArray(value);
    if (isArray && value.length > maxArrayLength) return false;
    const maxChildren = isArray ? maxArrayLength : maxObjectKeys;
    let children = 0;
    for (const key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      if (
        ++children > maxChildren ||
        ++nodes > maxNodes ||
        entry.depth >= maxDepth
      ) {
        return false;
      }

      const child = (value as Record<string, unknown>)[key];
      if (child !== null && typeof child === "object") {
        pending.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
  return true;
}

export function limitRequestComplexity(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const query = req.query;
  // The routes enable jsonQuery. Bound raw repeated parameters before decoding,
  // then check the same query representation that ts-rest passes to Zod.
  if (
    !withinLimits(query) ||
    !withinLimits(
      req.body,
      parseJsonQueryObject(query as Record<string, string>),
    )
  ) {
    next(
      new MonkeyError(413, "Request exceeds the permitted size or nesting."),
    );
    return;
  }
  next();
}
