import { describe, expect, it } from "vitest";

interface SavePayload {
  version: number;
  tick: number;
  subTickMs: number;
  shipyardInProgress: boolean;
  fleetInFlight: boolean;
}

function advanceTicks(startTick: number, steps: number): number {
  return startTick + Math.max(0, steps);
}

function serializeSave(payload: SavePayload): string {
  return JSON.stringify(payload);
}

function tryReloadSave(raw: string): SavePayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SavePayload>;
    if (
      parsed.version !== 1 ||
      typeof parsed.tick !== "number" ||
      typeof parsed.subTickMs !== "number"
    ) {
      return null;
    }
    return {
      version: parsed.version,
      tick: parsed.tick,
      subTickMs: parsed.subTickMs,
      shipyardInProgress: Boolean(parsed.shipyardInProgress),
      fleetInFlight: Boolean(parsed.fleetInFlight),
    };
  } catch {
    return null;
  }
}

describe("MT-04.1 save/reload and tick-jump skeleton", () => {
  it("restores shipyard and fleet state at tick 7 + 250ms and rejects corrupt saves", () => {
    const initial: SavePayload = {
      version: 1,
      tick: 7,
      subTickMs: 250,
      shipyardInProgress: true,
      fleetInFlight: true,
    };

    const raw = serializeSave(initial);
    const reloaded = tryReloadSave(raw);
    expect(reloaded).toEqual(initial);

    const fallback = tryReloadSave("{corrupt-json");
    expect(fallback).toBeNull();
  });

  it("matches step-by-step ticks against tick jumps up to 8 and 30", () => {
    let stepped = 0;
    for (let i = 0; i < 8; i += 1) {
      stepped = advanceTicks(stepped, 1);
    }
    expect(advanceTicks(0, 8)).toBe(stepped);

    let steppedTo30 = stepped;
    for (let i = 0; i < 22; i += 1) {
      steppedTo30 = advanceTicks(steppedTo30, 1);
    }
    expect(advanceTicks(stepped, 22)).toBe(steppedTo30);
  });
});
