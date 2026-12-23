/**
 * Etapa da entrada representada por cada rota: e-mail, senha e código.
 * `undefined` quando a tela não faz parte da entrada.
 */
export const stepForPath = (path: string): 0 | 1 | 2 | undefined => {
    if (path == "/login" || path == "/signup") return 0;
    if (path == "/credentials") return 1;
    if (path == "/verify") return 2;
    if (path.startsWith("/two-factor/") || path.startsWith("/passkeys/"))
        return 2;
    return undefined;
};

/** Estrelas do fundo, em frações da tela, sempre nas mesmas posições. */
export const skyStars = (count: number) => {
    let seed = 7;
    const next = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
    return Array.from({ length: count }, () => ({
        x: next(),
        y: next(),
        r: 0.4 + next(),
        phase: next() * 6,
    }));
};
