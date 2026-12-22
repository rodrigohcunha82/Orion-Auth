import { describe, expect, test } from "vitest";
import { codeFromURIString } from "../services/code";
import { isLastPassCsv, lastPassURIs } from "./lastpass";

const header = "url,username,password,totp,extra,name,grouping,fav";
const csv = [
    header,
    'https://www.exemplo.com,ana@exemplo.com,"se,nha""X",jbsw y3dp ehpk 3pxp,"nota\nem duas linhas",Exemplo,Trabalho,0',
    "https://sem-codigo.com,ana,senha,,,Sem código,,0",
    "https://ruim.com,ana,senha,###,,Ruim,,0",
].join("\r\n");

describe("CSV do LastPass", () => {
    test("importa só as linhas com código, sem a senha nem as notas", () => {
        const { uris, invalid } = lastPassURIs(csv);
        expect(invalid).toBe(1);
        expect(uris).toHaveLength(1);
        const code = codeFromURIString("1", uris[0]!);
        expect(code.issuer).toBe("Exemplo");
        expect(code.account).toBe("ana@exemplo.com");
        expect(code.secret).toBe("JBSWY3DPEHPK3PXP");
        expect(decodeURIComponent(uris[0]!)).not.toMatch(/nha|duas linhas/);
    });

    test("reconhece o cabeçalho do cofre", () => {
        expect(isLastPassCsv("\uFEFF" + header)).toBe(true);
        expect(isLastPassCsv("otpauth://totp/a?secret=AAAA")).toBe(false);
    });
});
