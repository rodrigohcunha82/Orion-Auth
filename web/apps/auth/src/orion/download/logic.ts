export const apkPath = "/downloads/orion-auth.apk";

/** O que dizer sobre o APK, a partir da resposta HEAD; undefined = não publicado. */
export const apkInfo = (res: Response) => {
    if (!res.ok || !res.headers.get("content-type")?.startsWith("application/vnd.android")) return undefined;
    const bytes = Number(res.headers.get("content-length"));
    const modified = res.headers.get("last-modified");
    const parts = [
        bytes > 0 && `${Math.round(bytes / 1024 / 1024)} MB`,
        modified && `atualizado em ${new Date(modified).toLocaleDateString("pt-BR")}`,
    ].filter(Boolean);
    return { detail: parts.join(" · ") };
};
