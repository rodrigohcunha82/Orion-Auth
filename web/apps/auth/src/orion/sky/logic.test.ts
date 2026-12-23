import { describe, expect, test } from "vitest";
import { skyStars, stepForPath } from "./logic";

describe("stepForPath", () => {
    test("acende uma estrela por etapa da entrada", () => {
        expect(stepForPath("/login")).toBe(0);
        expect(stepForPath("/signup")).toBe(0);
        expect(stepForPath("/credentials")).toBe(1);
        expect(stepForPath("/verify")).toBe(2);
        expect(stepForPath("/two-factor/verify")).toBe(2);
        expect(stepForPath("/passkeys/recover")).toBe(2);
    });

    test("telas fora da entrada não mostram etapas", () => {
        expect(stepForPath("/change-password")).toBeUndefined();
        expect(stepForPath("/generate")).toBeUndefined();
        expect(stepForPath("/auth")).toBeUndefined();
    });
});

test("o céu é sempre o mesmo", () => {
    expect(skyStars(5)).toEqual(skyStars(5));
    for (const s of skyStars(50)) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x).toBeLessThan(1);
    }
});
