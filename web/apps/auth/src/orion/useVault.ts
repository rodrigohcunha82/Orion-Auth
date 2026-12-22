import { masterKeyFromSession } from "@/services/account-keys";
import { savedLocalUser } from "ente-accounts/services/accounts-db";
import { useBaseContext } from "ente-base/context";
import { isHTTP401Error } from "ente-base/http";
import log from "ente-base/log";
import { savedAuthToken } from "ente-base/token";
import { sessionExpiredDialogAttributes } from "ente-accounts/components/utils/dialog";
import { stashRedirect } from "ente-accounts/services/redirect";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadVault, type Snapshot } from "./vault";

const pollMs = 30_000;

/**
 * A conta foi encerrada em outra aba: descarta o que esta aba tem em memória
 * (códigos e chave) e volta para a entrada.
 */
const leaveIfSignedOut = async () => {
    if (savedLocalUser() && (await savedAuthToken())) return false;
    sessionStorage.clear();
    window.location.replace("/");
    return true;
};

export interface Sync {
    state: "syncing" | "ok" | "offline" | "error";
    /** Momento da última leitura bem-sucedida do servidor. */
    at?: number;
}

export const useVault = () => {
    const { logout, showMiniDialog } = useBaseContext();
    const router = useRouter();
    const [snapshot, setSnapshot] = useState<Snapshot>();
    const [masterKey, setMasterKey] = useState<string>();
    const [sync, setSync] = useState<Sync>({ state: "syncing" });
    const busy = useRef(false);

    const refresh = useCallback(async () => {
        if (busy.current) return;
        busy.current = true;
        try {
            if (await leaveIfSignedOut()) return;
            const key = await masterKeyFromSession();
            if (!key) {
                stashRedirect("/auth");
                void router.push("/");
                return;
            }
            setMasterKey(key);
            setSync((s) => ({ ...s, state: "syncing" }));
            setSnapshot(await loadVault(key));
            setSync({ state: "ok", at: Date.now() });
        } catch (e) {
            log.error("Failed to sync", e);
            if (isHTTP401Error(e)) {
                showMiniDialog(sessionExpiredDialogAttributes(logout));
            }
            setSync((s) => ({
                ...s,
                state: navigator.onLine ? "error" : "offline",
            }));
        } finally {
            busy.current = false;
        }
    }, [router, logout, showMiniDialog]);

    useEffect(() => {
        void refresh();
        const id = window.setInterval(() => {
            if (document.visibilityState == "visible") void refresh();
        }, pollMs);
        const onChange = () => void refresh();
        const onOffline = () => setSync((s) => ({ ...s, state: "offline" }));
        // Sair em outra aba limpa o localStorage e dispara este evento aqui.
        const onStorage = () => {
            if (!savedLocalUser()) void leaveIfSignedOut();
        };
        window.addEventListener("storage", onStorage);
        window.addEventListener("focus", onChange);
        window.addEventListener("online", onChange);
        window.addEventListener("offline", onOffline);
        return () => {
            window.clearInterval(id);
            window.removeEventListener("storage", onStorage);
            window.removeEventListener("focus", onChange);
            window.removeEventListener("online", onChange);
            window.removeEventListener("offline", onOffline);
        };
    }, [refresh]);

    return { snapshot, masterKey, sync, refresh };
};
