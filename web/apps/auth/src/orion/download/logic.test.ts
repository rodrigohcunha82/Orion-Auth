import { describe, expect, test } from "vitest";
import { apkInfo } from "./logic";

const res = (status: number, headers: Record<string, string> = {}) => new Response(null, { status, headers });

describe("apkInfo", () => {
    test("mostra tamanho e data do arquivo publicado", () => {
        const info = apkInfo(res(200, {
            "content-type": "application/vnd.android.package-archive",
            "content-length": "76204951",
            "last-modified": "Tue, 22 Dec 2026 20:00:10 GMT",
        }));
        expect(info).toEqual({ detail: "73 MB · atualizado em 22/12/2026" });
    });

    test("sem arquivo publicado não oferece download", () => {
        expect(apkInfo(res(404))).toBeUndefined();
    });

    test("uma página HTML no lugar do arquivo não conta", () => {
        expect(apkInfo(res(200, { "content-type": "text/html; charset=utf-8" }))).toBeUndefined();
    });
});
