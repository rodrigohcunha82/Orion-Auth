// O céu das telas de entrada: fundo parado que só cintila, a constelação que
// acende a cada etapa e o escudo ao abrir o cofre. Nada se desloca, de
// propósito: movimento atrás do formulário causa enjoo.
import { useEffect, useRef } from "react";
import { skyStars } from "./logic";

export interface SkyProps {
    /** Etapa atual da entrada; sem valor, a tela não mostra as etapas. */
    step?: 0 | 1 | 2;
    /** Desenha o escudo no lugar da constelação. */
    shield?: boolean;
}

type Point = [number, number];

const names = ["e-mail", "senha", "código"];
const sky = skyStars(140);

/** Constelação decorativa, em frações da tela. */
const spots: Point[] = [
    [0.07, 0.14], [0.22, 0.08], [0.27, 0.27], [0.11, 0.25], [0.06, 0.7],
    [0.18, 0.86], [0.31, 0.93], [0.69, 0.92], [0.83, 0.82], [0.94, 0.66],
    [0.93, 0.16], [0.75, 0.08],
];
const links: Point[] = [
    [0, 3], [3, 1], [1, 2], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11],
];
const shieldPoints: Point[] = [
    [-105, -128], [0, -162], [105, -128], [99, 8], [0, 105], [-99, 8],
    [0, -68], [-42, -102], [42, -102], [0, -14], [-36, 27], [36, 27],
];
const shieldLinks: Point[] = [[6, 7], [6, 8], [6, 9], [9, 10], [9, 11]];

export const SkyCanvas: React.FC<SkyProps> = ({ step, shield }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const props = useRef<SkyProps>({ step, shield });
    const redraw = useRef<() => void>(() => undefined);
    // Intensidade do brilho (sobe ao digitar) e das linhas já acesas.
    const glow = useRef(0);
    const lit = useRef([0, 0]);

    useEffect(() => {
        props.current = { step, shield };
        redraw.current();
    }, [step, shield]);

    useEffect(() => {
        const canvas = canvasRef.current!;
        const x = canvas.getContext("2d")!;
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
        let width = 0;
        let height = 0;
        let aim = 0;
        let shieldAlpha = 0;
        let frame = 0;
        const mouse = { x: -999, y: -999 };

        const line = (a: Point, b: Point, color: string, size = 1) => {
            x.strokeStyle = color;
            x.lineWidth = size;
            x.beginPath();
            x.moveTo(...a);
            x.lineTo(...b);
            x.stroke();
        };
        const dot = (p: Point, r: number, color: string) => {
            x.fillStyle = color;
            x.beginPath();
            x.arc(p[0], p[1], r, 0, 7);
            x.fill();
        };
        const halo = (p: Point, r: number, rgb: string, alpha: number) => {
            const g = x.createRadialGradient(...p, 0, ...p, r);
            g.addColorStop(0, `rgba(${rgb},${alpha})`);
            g.addColorStop(1, `rgba(${rgb},0)`);
            x.fillStyle = g;
            x.beginPath();
            x.arc(p[0], p[1], r, 0, 7);
            x.fill();
        };

        const draw = (now: number) => {
            const { step, shield } = props.current;
            const still = calm.matches;
            const ease = (from: number, to: number, speed: number) =>
                still ? to : from + (to - from) * speed;
            const time = still ? 0 : now / 1000;

            glow.current = ease(glow.current, aim, 0.03);
            aim *= 0.985;
            shieldAlpha = ease(shieldAlpha, shield ? 1 : 0, 0.04);
            lit.current = lit.current.map((v, k) =>
                ease(v, (step ?? 0) > k ? 1 : 0, 0.04),
            );

            x.clearRect(0, 0, width, height);
            for (const s of sky) {
                const p: Point = [s.x * width, s.y * height];
                x.globalAlpha = 0.3 + 0.15 * Math.sin(time * 0.4 + s.phase);
                dot(p, s.r, "#F1F5F9");
                // Passar o mouse liga as estrelas próximas a ele.
                const d = Math.hypot(p[0] - mouse.x, p[1] - mouse.y);
                if (d < 120) {
                    x.globalAlpha = (1 - d / 120) * 0.7;
                    line(p, [mouse.x, mouse.y], "#5988FF");
                }
            }

            const fade = 1 - shieldAlpha;
            const at = ([px, py]: Point): Point => [px * width, py * height];
            x.globalAlpha = fade;
            const deco = spots.map(at);
            for (const [a, b] of links) line(deco[a]!, deco[b]!, "#293C58");
            for (const p of deco) dot(p, 2.8, "#91A4C3");

            if (step !== undefined) {
                // Em telas estreitas as etapas ficam em linha, acima do cartão.
                const narrow = width < 900;
                const stages = (
                    narrow
                        ? [[0.2, 0], [0.5, 0], [0.8, 0]]
                        : [[0.14, 0.5], [0.5, 0], [0.86, 0.5]]
                ).map(
                    ([px, py]): Point => [
                        px! * width,
                        py ? py * height : narrow ? 66 : 56,
                    ],
                );
                for (let k = 0; k < 2; k++) {
                    x.globalAlpha = fade;
                    line(stages[k]!, stages[k + 1]!, "#293C58");
                    x.globalAlpha = fade * lit.current[k]!;
                    line(stages[k]!, stages[k + 1]!, "#7CE0D3", 2);
                }
                x.font = "12px 'Inter Variable', system-ui, sans-serif";
                x.textAlign = "center";
                stages.forEach((p, k) => {
                    const done = k < step;
                    const current = k == step;
                    x.globalAlpha = fade;
                    if (current)
                        halo(p, 44, "89,136,255", 0.18 + 0.22 * glow.current);
                    dot(p, 9, done ? "#7CE0D3" : current ? "#5988FF" : "#0B1220");
                    if (!done && !current) {
                        x.strokeStyle = "#91A4C3";
                        x.lineWidth = 1;
                        x.stroke();
                    }
                    x.fillStyle = current ? "#F1F5F9" : "#91A4C3";
                    x.fillText(names[k]!, p[0], p[1] + 30);
                });
            }

            if (shieldAlpha > 0.01) {
                const cx = width / 2;
                const cy = height * 0.45;
                const s = shieldPoints.map(
                    ([px, py]): Point => [cx + px, cy + py],
                );
                x.globalAlpha = shieldAlpha;
                halo([cx, cy - 20], 190, "124,224,211", 0.16);
                x.beginPath();
                [0, 1, 2, 3, 4, 5, 0].forEach((n, j) =>
                    j ? x.lineTo(...s[n]!) : x.moveTo(...s[n]!),
                );
                x.fillStyle = "#162338";
                x.fill();
                x.strokeStyle = "#7CE0D3";
                x.lineWidth = 3;
                x.stroke();
                for (const [a, b] of shieldLinks)
                    line(s[a]!, s[b]!, "#7CE0D3", 2);
                s.forEach((p, j) =>
                    dot(p, j == 6 ? 9 : 5, j == 6 ? "#5988FF" : "#F1F5F9"),
                );
            }
            x.globalAlpha = 1;
        };

        const loop = (now: number) => {
            draw(now);
            frame = calm.matches ? 0 : requestAnimationFrame(loop);
        };
        redraw.current = () => {
            if (!frame) draw(performance.now());
        };

        const resize = () => {
            const ratio = window.devicePixelRatio || 1;
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            canvas.width = width * ratio;
            canvas.height = height * ratio;
            x.setTransform(ratio, 0, 0, ratio, 0, 0);
            redraw.current();
        };
        const onPointer = (e: PointerEvent) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
            redraw.current();
        };
        const onType = () => {
            aim = 1;
            redraw.current();
        };

        resize();
        window.addEventListener("resize", resize);
        window.addEventListener("pointermove", onPointer);
        window.addEventListener("input", onType);
        loop(performance.now());
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("resize", resize);
            window.removeEventListener("pointermove", onPointer);
            window.removeEventListener("input", onType);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            style={{
                position: "fixed",
                inset: 0,
                width: "100%",
                height: "100%",
                background: "#0B1220",
            }}
        />
    );
};
