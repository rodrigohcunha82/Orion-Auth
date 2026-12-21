import { Alert, Snackbar } from "@mui/material";
import { savedLocalUser } from "ente-accounts/services/accounts-db";
import { useBaseContext } from "ente-base/context";
import { t } from "i18next";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    autoLockState,
    autoLockWarningSeconds,
    parseAutoLockMinutes,
} from "./autolock-logic";

const lockedFlagKey = "orionAutoLocked";
const activityEvents = [
    "pointerdown",
    "pointermove",
    "keydown",
    "wheel",
    "touchstart",
] as const;

/**
 * Orion Auth: signs out (clearing the stored session and keys, via the
 * upstream logout) after a period of inactivity. Reuses the upstream logout;
 * it does not touch any cryptography.
 */
export const AutoLock: React.FC = () => {
    const { logout } = useBaseContext();
    const timeoutMs =
        parseAutoLockMinutes(process.env.NEXT_PUBLIC_ORION_AUTOLOCK_MINUTES) *
        60_000;
    const lastActivity = useRef(Date.now());
    const [message, setMessage] = useState<"warning" | "locked" | undefined>();
    const [secondsLeft, setSecondsLeft] = useState(autoLockWarningSeconds);

    useEffect(() => {
        if (window.name === lockedFlagKey) {
            window.name = "";
            setMessage("locked");
        }
    }, []);

    const check = useCallback(() => {
        if (timeoutMs <= 0 || !savedLocalUser()) return;
        const now = Date.now();
        const state = autoLockState(lastActivity.current, now, timeoutMs);
        if (state === "locked") {
            // The upstream logout clears web storage (and may reload), so
            // the flag is written after it and the message is also shown
            // directly in case the component stays mounted.
            // window.name survives the logout's location.replace and holds
            // no secret (only a marker).
            window.name = lockedFlagKey;
            void Promise.resolve(logout()).finally(() => {
                setMessage("locked");
            });
        } else if (state === "warning") {
            setSecondsLeft(
                Math.max(
                    0,
                    Math.ceil((timeoutMs - (now - lastActivity.current)) / 1000),
                ),
            );
            setMessage("warning");
        } else {
            setMessage((m) => (m === "warning" ? undefined : m));
        }
    }, [timeoutMs, logout]);

    useEffect(() => {
        if (timeoutMs <= 0) return;
        const onActivity = () => {
            // Once the warning is shown, only an explicit action resets it.
            lastActivity.current = Date.now();
        };
        for (const e of activityEvents)
            document.addEventListener(e, onActivity, { passive: true });
        const onVisible = () => {
            if (document.visibilityState === "visible") check();
        };
        document.addEventListener("visibilitychange", onVisible);
        const id = window.setInterval(check, 1000);
        return () => {
            for (const e of activityEvents)
                document.removeEventListener(e, onActivity);
            document.removeEventListener("visibilitychange", onVisible);
            window.clearInterval(id);
        };
    }, [timeoutMs, check]);

    return (
        <Snackbar
            open={!!message}
            onClose={() => message === "locked" && setMessage(undefined)}
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        >
            <Alert
                severity={message === "locked" ? "info" : "warning"}
                variant="filled"
            >
                {message === "locked"
                    ? t("orion_autolock_message")
                    : t("orion_autolock_warning", { seconds: secondsLeft })}
            </Alert>
        </Snackbar>
    );
};
