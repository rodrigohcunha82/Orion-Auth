/**
 * Orion Auth: pure inactivity-lock logic (no DOM, no crypto), so it can be
 * unit tested. `AutoLock.tsx` wires it to browser events.
 */

export const defaultAutoLockMinutes = 5;
export const autoLockWarningSeconds = 30;

/** Parses the configured timeout. Returns 0 (disabled) only for an explicit "0". */
export const parseAutoLockMinutes = (raw: string | undefined): number => {
    if (raw === undefined || raw.trim() === "") return defaultAutoLockMinutes;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return defaultAutoLockMinutes;
    return n;
};

export type AutoLockState = "active" | "warning" | "locked";

/**
 * @param lastActivityMs timestamp of the last user activity
 * @param nowMs current timestamp
 * @param timeoutMs inactivity limit; 0 disables locking
 */
export const autoLockState = (
    lastActivityMs: number,
    nowMs: number,
    timeoutMs: number,
    warningMs = autoLockWarningSeconds * 1000,
): AutoLockState => {
    if (timeoutMs <= 0) return "active";
    const idle = nowMs - lastActivityMs;
    // A clock that moved backwards must not extend the session forever.
    if (idle < 0) return "locked";
    if (idle >= timeoutMs) return "locked";
    if (idle >= timeoutMs - Math.min(warningMs, timeoutMs)) return "warning";
    return "active";
};
