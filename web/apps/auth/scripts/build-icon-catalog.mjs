// Gera public/icons.json com o mesmo catálogo de ícones do aplicativo Android.
// Um arquivo único: o navegador baixa tudo de uma vez e o servidor não fica
// sabendo quais serviços o usuário usa.
// Uso: node scripts/build-icon-catalog.mjs <simple-icons> <custom-icons>
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildCatalog } from "./icon-catalog-lib.mjs";

const [simpleDir, customDir] = process.argv.slice(2);
const read = (dir, file) => readFileSync(path.join(dir, file), "utf-8");
const catalog = buildCatalog(
    JSON.parse(read(simpleDir, "_data/simple-icons.json")),
    JSON.parse(read(customDir, "_data/custom-icons.json")).icons,
    (source, stem) => {
        try {
            return read(source == "simpleIcon" ? simpleDir : customDir, `icons/${stem}.svg`);
        } catch {
            return undefined;
        }
    },
);
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/icons.json");
writeFileSync(out, JSON.stringify(catalog));
console.log(`icons.json: ${catalog.icons.length} ícones, ${Object.keys(catalog.lookup).length} nomes`);
