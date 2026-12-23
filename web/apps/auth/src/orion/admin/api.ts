// Chamadas da Administração. O servidor confere o administrador em cada uma.
import { authenticatedRequestHeaders, ensureOk } from "ente-base/http";
import { apiURL } from "ente-base/origins";

export interface AdminUser {
    id: number;
    email: string;
    createdAt: number;
    suspended: boolean;
    admin: boolean;
    self: boolean;
}

export interface Overview {
    users: AdminUser[];
    invites: { email: string; expiresAt: number }[];
    registration: { openByConfig: boolean; openUntil: number };
}

/** A sessão é antiga: a ação precisa do código enviado por e-mail. */
export class NeedsConfirmation extends Error {}

const call = async (
    method: string,
    path: string,
    body?: unknown,
    query?: Record<string, string>,
) => {
    const res = await fetch(await apiURL(path, query), {
        method,
        headers: await authenticatedRequestHeaders(),
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status == 400) {
        const data = (await res.clone().json().catch(() => ({}))) as { message?: string };
        if (data.message == "Token is too old") throw new NeedsConfirmation();
    }
    ensureOk(res);
    return res;
};

export const isAdmin = async () => {
    const res = await call("GET", "/orion/admin-status");
    return ((await res.json()) as { isAdmin: boolean }).isAdmin;
};

export const getOverview = async () =>
    (await (await call("GET", "/admin/orion/overview")).json()) as Overview;

export const invite = (email: string) => call("POST", "/admin/orion/invites", { email });
export const cancelInvite = (email: string) =>
    call("DELETE", "/admin/orion/invites", undefined, { email });
export const setRegistration = (open: boolean) =>
    call("PUT", "/admin/orion/registration", { open });
export const setSuspended = (userID: number, suspended: boolean) =>
    call("POST", `/admin/user/${suspended ? "suspend" : "unsuspend"}`, { userID });
export const deleteUser = (email: string) =>
    call("DELETE", "/admin/user/delete", undefined, { email });
export const sendConfirmationCode = () => call("POST", "/admin/orion/elevate/code", {});
export const confirmCode = (code: string) => call("POST", "/admin/orion/elevate", { code });
