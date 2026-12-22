import { describe, expect, test } from "vitest";
import { codeFromURIString, generateOTPs } from "../services/code";
import {
    codeToDraft,
    draftError,
    draftToURI,
    emptyDraft,
    rawDisplay,
    sortCodes,
    withDisplay,
} from "./otp";

const draft = {
    ...emptyDraft(),
    issuer: "Serviço, #1",
    account: "a:b@exemplo.com",
    secret: "jbsw y3dp-ehpk 3pxp",
};

describe("URIs otpauth", () => {
    test("ida e volta preserva os campos", () => {
        const d = {
            ...draft,
            algorithm: "sha512" as const,
            digits: 8,
            period: 60,
            tags: ["Trabalho"],
            pinned: true,
            note: "x",
        };
        const back = codeToDraft(codeFromURIString("1", draftToURI(d)));
        expect(back).toEqual({
            ...d,
            secret: "JBSWY3DPEHPK3PXP",
            counter: undefined,
        });
    });

    test("editar mantém campos gravados por outro cliente", () => {
        const original = withDisplay(draftToURI(draft), {
            tapCount: 7,
            iconID: "github",
        });
        const edited = draftToURI(
            { ...codeToDraft(codeFromURIString("1", original)), issuer: "Novo" },
            original,
        );
        expect(rawDisplay(edited)).toMatchObject({
            tapCount: 7,
            iconID: "github",
        });
        expect(codeFromURIString("1", edited).issuer).toBe("Novo");
    });

    test("vetor do RFC 6238", () => {
        const code = codeFromURIString(
            "1",
            "otpauth://totp/T:a?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&digits=8",
        );
        const now = Date.now();
        expect(generateOTPs(code, 59_000 - now)[0]).toBe("94287082");
    });

    test("validação", () => {
        expect(draftError(draft)).toBeUndefined();
        expect(draftError({ ...draft, secret: "0189" })).toMatch("Base32");
        expect(draftError({ ...draft, digits: 4 })).toMatch("dígitos");
        expect(draftError({ ...draft, period: 1 })).toMatch("período");
    });

    test("ordenação manual e por categoria", () => {
        const make = (issuer: string, position: number, tags: string[]) =>
            codeFromURIString(
                issuer,
                withDisplay(draftToURI({ ...draft, issuer, tags }), {
                    position,
                }),
            );
        const list = [make("B", 0, []), make("A", 2, ["z"]), make("C", 1, ["a"])];
        const ids = (m: "alpha" | "manual" | "category") =>
            sortCodes(list, m).map((c) => c.id);
        expect(ids("alpha")).toEqual(["A", "B", "C"]);
        expect(ids("manual")).toEqual(["B", "C", "A"]);
        expect(ids("category")).toEqual(["C", "A", "B"]);
    });
});
