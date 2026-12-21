import { describe, expect, test } from "vitest";
import { autoLockState, parseAutoLockMinutes } from "./autolock-logic";

describe("parseAutoLockMinutes", () => {
    test("uses the default for missing or invalid values", () => {
        expect(parseAutoLockMinutes(undefined)).toBe(5);
        expect(parseAutoLockMinutes("")).toBe(5);
        expect(parseAutoLockMinutes("abc")).toBe(5);
        expect(parseAutoLockMinutes("-3")).toBe(5);
    });
    test("accepts explicit values, 0 disables", () => {
        expect(parseAutoLockMinutes("10")).toBe(10);
        expect(parseAutoLockMinutes("0")).toBe(0);
    });
});

describe("autoLockState", () => {
    const timeout = 5 * 60_000;
    test("active, warning, locked thresholds", () => {
        expect(autoLockState(0, 60_000, timeout)).toBe("active");
        expect(autoLockState(0, timeout - 30_000, timeout)).toBe("warning");
        expect(autoLockState(0, timeout, timeout)).toBe("locked");
        expect(autoLockState(0, timeout * 10, timeout)).toBe("locked");
    });
    test("disabled never locks", () => {
        expect(autoLockState(0, 10 ** 12, 0)).toBe("active");
    });
    test("a clock moving backwards locks", () => {
        expect(autoLockState(1000, 0, timeout)).toBe("locked");
    });
});
