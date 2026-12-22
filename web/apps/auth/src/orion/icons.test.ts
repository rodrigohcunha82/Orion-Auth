import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { buildCatalog, resolveIcon } from "../../scripts/icon-catalog-lib.mjs";

const custom = JSON.parse(
    readFileSync(
        "../../../mobile/apps/auth/assets/custom-icons/_data/custom-icons.json",
        "utf-8",
    ),
) as { icons: Parameters<typeof buildCatalog>[1] };

const catalog = buildCatalog(
    [{ title: "GitHub", hex: "181717" }, { title: "Gmail", hex: "EA4335" }],
    custom.icons,
    () => "<svg/>",
);
const icon = (name: string) => resolveIcon(catalog, name)?.title;

describe("catálogo de ícones", () => {
    test("apelidos dos serviços comuns", () => {
        expect(icon("AWS")).toBe("amazon");
        expect(icon("Amazon Web Services")).toBe("amazon");
        expect(icon("Azure")).toBe("microsoft");
        expect(icon("Outlook")).toBe("microsoft");
        expect(icon("Office 365")).toBe("microsoft365");
        expect(icon("CloudFlare")).toBe("cloudflare");
        expect(icon("Facebook")).toBe("facebook");
        expect(icon("Gmail")).toBe("gmail");
        expect(icon("GitHub (trabalho)")).toBe("github");
        expect(icon("google.com")).toBe("google");
    });

    test("serviço desconhecido fica sem ícone", () => {
        expect(icon("Servidor interno")).toBeUndefined();
        expect(icon("constructor")).toBeUndefined();
        expect(icon("")).toBeUndefined();
    });
});
