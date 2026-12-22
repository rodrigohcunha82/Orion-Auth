export interface CatalogIcon {
    title: string;
    source: "simpleIcon" | "customIcon";
    hex?: string;
    fill: boolean;
    svg: string;
}
export interface Catalog {
    icons: CatalogIcon[];
    lookup: Record<string, number>;
}
export const providerKey: (raw: string) => string;
export const simpleStem: (key: string) => string;
export const buildCatalog: (
    simple: { title: string; slug?: string; hex?: string }[],
    custom: { title: string; slug?: string; hex?: string; fill?: boolean; altNames?: string[] }[],
    readSVG: (source: CatalogIcon["source"], stem: string) => string | undefined,
) => Catalog;
export const resolveIcon: (catalog: Catalog, provider: string) => CatalogIcon | undefined;
