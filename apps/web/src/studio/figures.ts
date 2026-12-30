/**
 * Figuras para colorir, desenhadas aqui. Cada uma é uma pilha de partes, da de trás para a da
 * frente, num quadro de 100 × 100: a de cima esconde as linhas da de baixo. As linhas não fazem
 * parte do desenho; saem na hora, na largura pedida em mm, e por isso não engrossam nem somem
 * quando a figura muda de tamanho.
 */
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { cleanRing } from "../components/personalizer/engine";
import { boundsOf, intersect, mapPoints, normalize, offset, strokeLines, subtract, union, unite, type Point, type Poly } from "./geometry";

/** Texto SVG = parte cheia (vários elementos juntos viram uma só). `line` = risco. `ink` = mancha cheia, como um olho. */
type Part = string | { line: string } | { ink: string };

// ---- Traços básicos ----

const c = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const e = (x: number, y: number, rx: number, ry: number, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})"/>`;
const r = (x: number, y: number, w: number, h: number, round = 0, turn = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" ry="${round}" transform="rotate(${turn} ${x + w / 2} ${y + h / 2})"/>`;
const p = (d: string, turn = 0) => `<path d="${d}" transform="rotate(${turn} 50 50)"/>`;
/** Tira de largura constante e pontas redondas: rabo, tromba, braço. */
const tube = (d: string, width: number) => `<path d="${d}" fill="none" stroke-width="${width}"/>`;
const L = (d: string): Part => ({ line: `<path d="${d}" fill="none"/>` });
const I = (svg: string): Part => ({ ink: svg });
const flip = (svg: string) => `<g transform="translate(100 0) scale(-1 1)">${svg}</g>`;
/** A parte e o reflexo dela do outro lado do quadro. */
const both = (part: Part): Part[] =>
  typeof part === "string" ? [part, flip(part)] : "line" in part ? [part, { line: flip(part.line) }] : [part, { ink: flip(part.ink) }];
const dot = (x: number, y: number, size = 2.7) => I(c(x, y, size));
const eyes = (gap: number, y: number, size = 2.8) => both(dot(50 - gap, y, size));
const smile = (x: number, y: number, half: number) => L(`M${x - half} ${y} Q${x} ${y + half * 1.3} ${x + half} ${y}`);
const ring = (count: number, x: number, y: number, rx: number, ry: number, size: number, start = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((start + (i * 360) / count) * Math.PI) / 180;
    return c(+(x + Math.cos(angle) * rx).toFixed(2), +(y + Math.sin(angle) * ry).toFixed(2), size);
  });
/** Estrela de pontas macias. */
const softStar = (x: number, y: number, far: number, near: number, points = 5, start = -90) => {
  const tips = Array.from({ length: points * 2 }, (_, i) => {
    const angle = ((start + (i * 180) / points) * Math.PI) / 180;
    const reach = i % 2 ? near : far;
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
  });
  const cut = (a: number[], b: number[], t: number) => `${(a[0] + (b[0] - a[0]) * t).toFixed(2)} ${(a[1] + (b[1] - a[1]) * t).toFixed(2)}`;
  return p(
    tips
      .map((tip, i) => {
        const [before, after] = [tips[(i + tips.length - 1) % tips.length], tips[(i + 1) % tips.length]];
        return `${i ? "L" : "M"}${cut(tip, before, 0.28)} Q${tip[0].toFixed(2)} ${tip[1].toFixed(2)} ${cut(tip, after, 0.28)}`;
      })
      .join(" ") + "Z",
  );
};
const wheel = (x: number, y: number, size: number) => [c(x, y, size), c(x, y, size * 0.45)];

// ---- As figuras ----

export const FIGURE_THEMES = {
  safari: "Safári",
  dino: "Dinossauros",
  farm: "Fazenda",
  sea: "Fundo do mar",
  fruit: "Frutas",
  space: "Espaço",
  wheels: "Veículos",
  realm: "Reino encantado",
  easter: "Páscoa",
  town: "Vila",
} as const;
export type FigureTheme = keyof typeof FIGURE_THEMES;

export interface Figure {
  key: string;
  label: string;
  theme: FigureTheme;
  parts: Part[];
}

const figure = (theme: FigureTheme, key: string, label: string, ...parts: (Part | Part[])[]): Figure => ({ key, label, theme, parts: parts.flat() });

export const FIGURES: Figure[] = [
  // Safári
  figure("safari", "lion", "Leão",
    tube("M66 86 Q92 88 88 64", 5.5), c(88, 60, 7),
    e(50, 77, 20, 18), both(e(38, 92, 9.5, 6)),
    ring(12, 50, 37, 24, 24, 9.5), both(c(33, 20, 7)), c(50, 38, 21.5),
    e(50, 47, 10, 7.5), I(p("M45 41.5 H55 L50 47.5Z")), eyes(10, 35), L("M50 47 V50")),
  figure("safari", "elephant", "Elefante",
    both(e(21, 40, 19, 23)), both(L("M12 36 Q12 52 24 55")),
    e(50, 76, 23, 19), both(r(27, 81, 15, 15, 6)),
    c(50, 40, 25), tube("M50 48 Q48 66 56 74 Q64 80 74 73", 11), L("M45 55 H54"),
    eyes(12, 36)),
  figure("safari", "giraffe", "Girafa",
    tube("M28 60 Q16 64 18 78", 4.5), r(40, 68, 9, 26, 4), r(60, 68, 9, 26, 4),
    e(63, 16, 7, 4, 25), tube("M72 14 L69 5", 4), tube("M80 13 L80 4", 4),
    e(48, 64, 24, 15) + tube("M63 62 L72 26", 14) + r(27, 66, 9.5, 28, 4) + r(52, 68, 9.5, 26, 4) + e(79, 20, 15, 10.5, 12),
    e(36, 60, 5.5, 4.5), e(50, 66, 5.5, 4.5), e(52, 54, 4.5, 4), e(66, 46, 4, 5), e(70, 33, 4, 4.5),
    dot(78, 17), L("M83 25 Q88 26 91 22")),
  figure("safari", "monkey", "Macaco",
    tube("M64 82 Q92 88 88 64 Q84 52 76 60", 6.5),
    both(tube("M36 66 Q18 72 20 86", 9)), e(50, 76, 19, 18), e(50, 76, 11, 11), both(e(37, 93, 10.5, 5.5)),
    both(c(23, 38, 10)), both(c(23, 38, 4)), c(50, 36, 25),
    c(41, 34, 11) + c(59, 34, 11) + e(50, 45, 19, 12), eyes(8, 34), smile(50, 45, 9)),
  figure("safari", "zebra", "Zebra",
    e(50, 78, 19, 17), both(r(34, 78, 12, 17, 5)), both(I(p("M31 74 L43 77 L32 81Z"))),
    both(e(33, 16, 6, 11, -22)), e(50, 14, 8, 11),
    e(50, 35, 20, 21) + e(50, 50, 16, 13), both(I(p("M31.5 27 L43 31 L31 34Z"))), both(I(p("M31.5 39 L41 41 L34.5 45Z"))), I(p("M46 15 H54 L50 28Z")),
    e(50, 54, 17, 10.5), both(I(e(44, 53, 2.2, 3))), L("M45 59.5 Q50 62 55 59.5"), eyes(8, 37)),
  figure("safari", "hippo", "Hipopótamo",
    e(50, 76, 25, 19), both(e(33, 92, 10.5, 6.5)), both(c(32, 18, 7.5)), both(c(32, 18, 2.8)),
    e(50, 32, 22, 19) + e(50, 48, 30, 17), L("M23 41 Q50 28 77 41"), both(I(e(40, 44, 2.6, 3.4))),
    both(r(39, 55, 6.5, 8, 2)), L("M30 53 Q50 60 70 53"), eyes(10, 26)),

  // Dinossauros
  figure("dino", "trex", "Tiranossauro",
    p("M48 8 L36 14 L46 24Z"), p("M44 24 L32 32 L44 38Z"), p("M36 38 L22 46 L34 54Z"), p("M26 54 L11 60 L24 68Z"),
    r(54, 74, 13, 20, 5) + e(62, 91, 9, 4.5),
    e(47, 60, 20, 22) + r(43, 9, 46, 28, 12) + r(43, 26, 23, 30, 9) + p("M32 50 Q14 60 4 86 Q28 88 46 76Z") + e(41, 76, 13, 13) + r(33, 78, 14, 16, 5) + e(43, 91, 10.5, 4.5),
    p("M66 32 L69.5 40 L73 32Z"), p("M76 32 L79.5 40 L83 32Z"), L("M89 30 Q76 34 60 31"),
    tube("M59 53 L71 56 L71 62", 6.5), L("M34 66 Q46 62 53 74"), dot(67, 20, 3.2), dot(83, 19, 1.8)),
  figure("dino", "triceratops", "Triceratope",
    e(50, 79, 23, 16), both(e(35, 92, 10, 6)),
    ring(11, 50, 38, 28, 28, 7.5, 90), c(50, 38, 28.5), e(50, 46, 22, 19),
    both(p("M35 35 L25 9 L45 29Z")), p("M44 49 L50 34 L56 49Z"), eyes(12, 45), smile(50, 56, 7)),
  figure("dino", "longneck", "Pescoçudo",
    r(38, 74, 11, 20, 4), r(62, 72, 11, 22, 4),
    e(46, 64, 27, 18) + tube("M62 60 Q78 48 73 24", 14) + e(79, 18, 15, 10.5) + p("M27 54 Q12 64 3 86 Q26 86 38 78Z") + r(25, 72, 12, 22, 5) + r(51, 72, 12, 22, 5),
    c(36, 58, 5), c(50, 53, 4), c(51, 66, 6), c(38, 71, 3.4), dot(81, 15, 3), L("M85 23 Q90 23 92 19")),
  figure("dino", "stegosaurus", "Estegossauro",
    p("M10 68 L2 56 L18 62Z"), p("M20 62 L14 48 L30 56Z"),
    p("M22 56 L27 32 L41 52Z"), p("M35 50 L43 22 L55 46Z"), p("M50 46 L60 22 L70 50Z"), p("M66 52 L78 34 L81 58Z"),
    r(44, 74, 11, 20, 4), r(68, 72, 10, 22, 4),
    e(52, 64, 28, 19) + e(84, 66, 14, 10) + r(64, 56, 20, 18, 7) + p("M30 54 Q14 60 3 76 Q22 82 36 78Z") + r(30, 72, 12, 22, 5) + r(57, 72, 12, 22, 5),
    c(40, 62, 4), c(54, 58, 5), c(64, 68, 3.8), dot(87, 63, 2.9), L("M88 71 Q93 71 95 67")),
  figure("dino", "pterodactyl", "Pterodáctilo",
    both(e(43, 81, 5.5, 6)), both(p("M46 48 Q28 16 2 30 Q14 40 10 58 Q21 51 27 63 Q37 56 46 68Z")), both(L("M43 52 Q28 34 14 36")),
    e(50, 63, 13, 18), L("M41 63 Q50 67 59 63"), L("M42 71 Q50 75 58 71"),
    p("M42 27 L26 4 L58 20Z"), e(50, 32, 16, 14), p("M39 36 Q50 29 61 36 L50 60Z"), eyes(8, 28)),
  figure("dino", "egg_baby", "Ovo de dinossauro",
    p("M36 22 L28 30 L38 36Z") + p("M64 22 L72 30 L62 36Z"), e(50, 44, 21, 22),
    p("M31 27 L38 34 L44 26 L50 34 L56 26 L62 34 L69 27 Q66 5 50 5 Q34 5 31 27Z"), c(50, 16, 4.5),
    p("M17 56 L28 65 L39 55 L50 66 L61 55 L72 65 L83 56 Q88 95 50 96 Q12 95 17 56Z"),
    c(34, 79, 6), c(56, 85, 5), c(66, 74, 5), eyes(9, 42, 3), smile(50, 47, 6)),

  // Fazenda
  figure("farm", "cow", "Vaca",
    e(50, 78, 23, 17), both(r(31, 82, 13, 13, 5)),
    both(e(20, 31, 12, 7, 18)), both(p("M33 20 Q24 10 31 2 Q40 8 44 17Z")),
    r(28, 11, 44, 44, 19), p("M55 11 Q71 13 72 31 L71.5 39 Q50 48 51 27 Q51 18 55 11Z"),
    e(50, 51, 23, 13), both(I(e(42, 49, 2.7, 3.4))), L("M43 57 Q50 61 57 57"), eyes(11, 31)),
  figure("farm", "pig", "Porco",
    tube("M70 78 Q86 82 85 71 Q81 64 77 71", 4.5), e(50, 76, 24, 18), both(r(30, 82, 13, 13, 5)),
    both(p("M28 32 Q18 12 22 6 Q38 8 46 18Z")), c(50, 38, 27), e(50, 45, 13, 9.5), both(I(e(45, 45, 2.3, 3.6))), eyes(14, 33), smile(50, 57.5, 6)),
  figure("farm", "sheep", "Ovelha",
    both(r(35, 78, 9.5, 17, 4)), ring(11, 50, 58, 27, 19, 12, 12).join("") + e(50, 58, 28, 20),
    L("M26 66 q5 5 10 0"), L("M64 66 q5 5 10 0"), L("M45 76 q5 5 10 0"),
    both(e(29, 41, 10, 5.5, -18)), e(50, 47, 17, 19), c(39, 31, 8) + c(50, 27, 9.5) + c(61, 31, 8) + c(50, 34, 8), eyes(7, 46), smile(50, 53, 5)),
  figure("farm", "hen", "Galinha",
    tube("M38 82 V93 H31 M38 93 H46", 4), tube("M53 82 V93 H46 M53 93 H61", 4),
    c(58, 15, 6) + c(66, 11, 6.5) + c(74, 15, 5.5), e(75, 48, 5, 7),
    p("M80 30 L95 36 L80 42Z"),
    e(44, 63, 28, 23) + c(66, 33, 17) + p("M50 42 L83 38 Q84 66 60 80Z") + p("M22 66 Q2 56 6 32 Q14 34 18 40 Q18 30 24 28 Q32 38 38 46Z"),
    p("M24 58 Q42 48 56 60 Q52 78 38 76 Q26 74 24 58Z"), L("M34 65 q5 4 10 0"), dot(70, 30, 3.2)),
  figure("farm", "duck", "Pato",
    p("M75 33 Q95 32 96 41 Q92 49 74 47Z"),
    e(44, 68, 34, 21) + p("M18 66 L4 42 Q20 44 34 54Z") + c(63, 34, 20) + p("M44 40 L80 42 Q84 60 76 76 L44 72Z"),
    p("M24 64 Q42 50 60 66 Q48 84 32 78 Q25 74 24 64Z"), L("M36 69 q5 5 11 0"), dot(68, 30, 3.2), L("M76 40 L89 40.5")),
  figure("farm", "barn", "Celeiro",
    p("M73 32 Q74 18 84 18 Q94 18 95 32Z") + r(73, 30, 22, 62, 1), L("M75 46 H95"), L("M75 62 H95"),
    r(14, 40, 58, 52, 1), p("M7 45 L18 23 L43 9 L68 23 L79 45 L72 46 L64 28 L43 17 L22 28 L14 46Z"),
    c(43, 34, 7), r(28, 56, 30, 36, 1), L("M28 56 L58 92 M58 56 L28 92")),

  // Fundo do mar
  figure("sea", "fish", "Peixe",
    p("M28 50 Q18 28 4 24 Q12 50 4 76 Q18 72 28 50Z"), p("M34 32 Q48 8 72 30Z"), p("M44 70 Q50 90 66 86 Q64 78 66 70Z"),
    e(56, 50, 35, 25), L("M41 29 Q33 50 41 71"), L("M54 26 Q46 50 54 74"), p("M52 52 Q66 46 68 56 Q60 66 52 52Z"),
    c(76, 42, 6.5), dot(77, 42, 2.8), L("M80 58 Q86 60 88 55")),
  figure("sea", "octopus", "Polvo",
    both(tube("M36 50 Q10 56 9 76 Q10 90 21 84", 10.5)), both(tube("M42 56 Q26 72 27 90", 10.5)), both(tube("M46 58 Q42 78 43 92", 10.5)),
    e(50, 36, 28, 30), c(36, 18, 4.5), c(62, 15, 5.5), c(50, 23, 3.4), eyes(11, 41, 3.6), smile(50, 48, 8)),
  figure("sea", "whale", "Baleia",
    tube("M38 34 V20 Q38 10 27 13 M38 20 Q38 10 49 13", 6),
    p("M4 62 Q4 32 38 31 Q66 31 74 54 Q82 52 82 40 Q70 38 68 24 Q80 21 86 32 Q90 20 99 22 Q101 36 91 42 Q96 88 46 89 Q6 88 4 62Z"),
    L("M5 67 Q26 74 44 66 Q58 60 74 84"), L("M20 73 V83"), L("M32 73 V86"), L("M45 67 V87"), p("M46 62 Q58 60 64 72 Q54 78 46 62Z"), dot(22, 56, 3.2)),
  figure("sea", "turtle", "Tartaruga",
    p("M12 66 L2 74 L18 72Z"), e(26, 77, 9.5, 9), e(64, 77, 9.5, 9), e(83, 50, 15, 14), p("M10 68 Q10 24 45 24 Q80 24 80 68Z"),
    p("M45 34 L57 42 V55 L45 62 L33 55 V42Z"), L("M45 24 V34"), L("M57 42 L69 34"), L("M33 42 L21 34"), L("M57 55 L71 61"), L("M33 55 L19 61"),
    r(6, 62, 78, 10, 5), dot(87, 46, 3), L("M87 56 Q92 57 95 53")),
  figure("sea", "crab", "Caranguejo",
    both(tube("M28 66 Q12 66 8 76", 5.5)), both(tube("M30 73 Q16 76 15 87", 5.5)), both(tube("M34 78 Q26 84 27 93", 5.5)),
    both(tube("M30 54 Q16 54 17 40", 7)), both(p("M14 42 Q0 32 8 14 L18 27 L24 11 Q37 25 27 39 Q21 46 14 42Z")),
    both(tube("M41 46 V32", 5)), e(50, 62, 29, 21), both(c(41, 27, 8)), eyes(9, 27, 3), smile(50, 64, 10), both(c(31, 60, 3.4))),
  figure("sea", "starfish", "Estrela-do-mar",
    softStar(50, 53, 50, 25), both(c(26, 42, 3.4)), c(50, 21, 3.6), both(c(33, 80, 3.4)), eyes(8, 48, 3.2), smile(50, 56, 7)),

  // Frutas
  figure("fruit", "apple", "Maçã",
    tube("M50 32 Q49 18 55 9", 5.5), p("M54 20 Q62 3 84 9 Q77 27 54 20Z"), L("M60 17 Q68 14 74 13"),
    p("M50 28 Q34 17 20 27 Q5 42 16 70 Q28 97 44 93 Q50 90 56 93 Q72 97 84 70 Q95 42 80 27 Q66 17 50 28Z"),
    L("M23 46 Q25 37 33 34"), eyes(12, 55, 3.3), smile(50, 62, 7)),
  figure("fruit", "banana", "Banana",
    p("M20 9 Q26 4 32 8 L35 21 Q40 54 84 62 L94 66 Q97 72 92 77 L84 82 Q18 104 13 40 Q13 28 20 19Z"),
    L("M19 20 Q26 24 35 20"), L("M84 62 Q80 72 84 82"), L("M26 31 Q28 42 33 50"), L("M56 73 Q64 76 74 75"),
    dot(31, 62, 3.1), dot(47, 72, 3.1), L("M32 72 Q36 79 43 78")),
  figure("fruit", "strawberry", "Morango",
    p("M50 24 Q80 14 88 38 Q90 66 50 96 Q10 66 12 38 Q20 14 50 24Z"),
    p("M50 34 L40 27 L26 34 Q26 22 36 18 Q30 12 32 6 Q44 8 50 14 Q56 8 68 6 Q70 12 64 18 Q74 22 74 34 L60 27Z"),
    ...[[24, 45], [76, 45], [50, 42], [31, 66], [69, 66], [50, 80]].map(([x, y]) => I(e(x, y, 1.9, 3))), eyes(11, 54, 3.3), smile(50, 60, 7)),
  figure("fruit", "pineapple", "Abacaxi",
    p("M50 38 Q22 36 20 14 Q38 16 50 38Z"), p("M50 38 Q78 36 80 14 Q62 16 50 38Z"), p("M50 40 Q32 26 36 6 Q50 14 50 40Z"), p("M50 40 Q68 26 64 6 Q50 14 50 40Z"), p("M50 42 Q40 22 50 1 Q60 22 50 42Z"),
    e(50, 66, 26, 31), L("M31 48 L39 55 L50 46 L61 55 L69 48"), L("M27 78 L38 86 L50 78 L62 86 L73 78"), eyes(10, 65, 3.2), smile(50, 71, 6)),
  figure("fruit", "watermelon", "Melancia",
    p("M4 32 Q50 24 96 32 Q94 84 50 86 Q6 84 4 32Z"), p("M14 34 Q50 28 86 34 Q82 74 50 76 Q18 74 14 34Z"),
    ...[[26, 43], [74, 43], [50, 38], [33, 62], [67, 62]].map(([x, y]) => I(e(x, y, 2.1, 3.3))), eyes(10, 51, 3.2), smile(50, 57, 7)),
  figure("fruit", "grapes", "Uvas",
    tube("M50 26 Q50 12 58 5", 5), p("M52 20 Q58 4 80 8 Q90 14 86 26 Q74 32 66 26 Q58 28 52 20Z"), L("M61 19 Q70 15 77 16"),
    c(50, 86, 11), c(39, 71, 11.5), c(61, 71, 11.5), c(22, 38, 11.5), c(78, 38, 11.5), c(30, 55, 11.5), c(70, 55, 11.5), c(40, 36, 11.5), c(60, 36, 11.5), c(50, 53, 14), eyes(5.5, 51, 2.6), smile(50, 56, 4.5)),

  // Espaço
  figure("space", "rocket", "Foguete",
    p("M37 76 Q30 90 41 88 Q50 104 59 88 Q70 90 63 76Z"), both(p("M37 50 Q16 60 18 86 L40 76Z")),
    p("M50 2 Q74 22 69 60 L64 79 H36 L31 60 Q26 22 50 2Z"), L("M33.5 27 Q50 34 66.5 27"), c(50, 48, 11.5), c(50, 48, 6), L("M33 68 Q50 74 67 68")),
  figure("space", "astronaut", "Astronauta",
    r(24, 50, 52, 30, 7), both(tube("M36 62 Q20 64 19 78", 11)), both(r(35, 76, 14, 19, 6)), r(32, 52, 36, 32, 11), r(41, 66, 18, 10, 2.5),
    both(r(20, 24, 8, 16, 3)), c(50, 32, 27), r(29, 18, 42, 28, 13), eyes(9, 31, 3), smile(50, 36, 6)),
  figure("space", "planet", "Planeta",
    p("M2 50 A48 15 0 0 1 98 50 H87 A37 7 0 0 0 13 50Z", -16), c(50, 50, 29), e(62, 31, 5, 4), c(39, 72, 4),
    p("M2 50 A48 15 0 0 0 98 50 H87 A37 7 0 0 1 13 50Z", -16), eyes(9, 40, 3), smile(50, 45, 6)),
  figure("space", "ufo", "Disco voador",
    p("M34 60 L20 95 H80 L66 60Z"), L("M42 68 L36 95"), L("M58 68 L64 95"),
    tube("M50 14 V6", 4), c(50, 5, 4), p("M27 46 Q27 12 50 12 Q73 12 73 46Z"), e(50, 35, 15, 14), both(I(e(44, 31, 3, 4.4, -15))), smile(50, 37, 4),
    e(50, 55, 47, 14.5), both(c(17, 54, 4.6)), both(c(38, 60, 4.6))),
  figure("space", "comet", "Estrela cadente",
    tube("M52 40 Q28 58 5 66", 9), tube("M62 52 Q40 78 16 90", 9), tube("M56 46 Q30 72 8 82", 9),
    softStar(64, 35, 38, 19), dot(57, 32, 3), dot(71, 32, 3), smile(64, 39, 6)),
  figure("space", "moon", "Lua",
    p("M66 4 A47 47 0 1 0 95 72 A41 41 0 0 1 66 4Z"), c(33, 26, 5), c(26, 68, 4), c(52, 86, 5), L("M27 47 Q32 52 37 47"), L("M42 60 Q45 67 53 66")),

  // Veículos
  figure("wheels", "car", "Carro",
    p("M4 62 Q4 49 19 47 L28 46 Q35 24 50 24 H61 Q75 24 82 46 Q96 49 96 62 V70 Q96 76 90 76 H10 Q4 76 4 70Z"),
    p("M37 45 Q41 32 50 32 H53 V45Z"), p("M60 45 V32 H62 Q69 32 73 45Z"), L("M56.5 50 V72"), L("M62 55 H69"), e(90, 58, 4, 5), wheel(27, 76, 13), wheel(74, 76, 13)),
  figure("wheels", "bus", "Ônibus",
    r(3, 20, 94, 58, 11), r(11, 29, 16, 16, 3), r(31, 29, 16, 16, 3), r(51, 29, 16, 16, 3), r(74, 29, 16, 41, 3), L("M82 29 V70"), L("M3 54 H69"), L("M3 62 H69"), wheel(24, 78, 12), wheel(62, 78, 12)),
  figure("wheels", "plane", "Avião",
    p("M46 42 L36 16 H49 L66 42Z"), p("M12 48 L2 16 H16 L36 42Z"),
    p("M4 48 Q10 38 32 37 H70 Q95 38 97 53 Q94 67 70 67 H36 Q12 65 4 48Z"),
    p("M74 39 Q90 41 94 50 H77Z"), c(66, 47, 3.8), c(54, 47, 3.8), c(42, 47, 3.8), p("M38 57 H64 L42 90 H28Z"), L("M84 59 Q89 60 92 57")),
  figure("wheels", "train", "Trem",
    c(22, 13, 7) + c(33, 9, 8) + c(44, 13, 6.5),
    p("M19 44 V33 L14 22 H36 L31 33 V44Z"), r(41, 32, 9, 12, 4), r(9, 40, 50, 30, 9), L("M24 41 V68"), L("M40 41 V68"),
    r(55, 25, 35, 45, 2), r(50, 17, 45, 10, 4), r(63, 34, 19, 17, 3), p("M10 66 H92 V77 H4Z"), wheel(23, 80, 11), wheel(46, 80, 11), wheel(75, 76, 16)),
  figure("wheels", "boat", "Barco",
    r(47, 8, 5, 56, 1), p("M52 6 L68 12 L52 18Z"), p("M54 21 Q84 38 86 58 H54Z"), p("M45 18 Q20 36 16 58 H45Z"), L("M62 45 Q72 44 78 45"),
    p("M4 62 H96 Q88 94 70 94 H30 Q12 94 4 62Z"), L("M8 71 H92"), c(32, 82, 4.8), c(50, 82, 4.8), c(68, 82, 4.8)),
  figure("wheels", "tractor", "Trator",
    r(71, 24, 7, 26, 2), p("M24 48 L28 16 H58 L62 48Z"), p("M33 44 L35 24 H51 L54 44Z"), r(21, 10, 44, 9, 3),
    r(44, 44, 50, 28, 6), L("M72 53 H86"), L("M72 61 H86"), c(30, 70, 25), c(30, 70, 14), c(30, 70, 5), wheel(80, 79, 15)),

  // Reino encantado
  figure("realm", "castle", "Castelo",
    r(38, 30, 24, 32, 0), p("M34 33 L50 6 L66 33Z"), c(50, 44, 4.5),
    p("M26 58 V50 H34 V55 H42 V50 H58 V55 H66 V50 H74 V58 V95 H26Z"), both(r(9, 42, 22, 53, 0)), both(p("M4 45 L20 14 L36 45Z")), both(r(16, 54, 8, 13, 4)),
    p("M39 95 V80 Q39 68 50 68 Q61 68 61 80 V95Z"), L("M50 69 V95"), both(L("M12 80 H20"))),
  figure("realm", "princess", "Princesa",
    e(50, 34, 27, 28) + r(23, 34, 54, 34, 12), 
    p("M41 53 H59 Q62 68 86 90 Q68 98 50 98 Q32 98 14 90 Q38 68 41 53Z"), both(tube("M40 58 Q27 62 24 73", 8)), L("M22 87 Q29 78 36 87 Q43 78 50 87 Q57 78 64 87 Q71 78 78 87"),
    c(50, 36, 20), p("M29 37 Q28 14 50 14 Q72 14 71 37 Q62 34 56 23 Q46 35 29 37Z"), p("M34 18 L31 2 L42 9 L50 0 L58 9 L69 2 L66 18 Q50 13 34 18Z"), eyes(8, 40, 3), smile(50, 45, 6)),
  figure("realm", "knight", "Cavaleiro",
    p("M48 14 Q44 -2 62 2 Q80 4 78 26 Q68 14 48 14Z"), both(r(35, 78, 13, 17, 5)), r(31, 54, 38, 30, 9),
    r(79, 64, 6.5, 19, 3), p("M82 22 L89 32 V62 H75.5 V32Z"), r(69, 60, 27, 6.5, 3), tube("M62 62 Q70 72 80 73", 9.5),
    c(50, 34, 25), r(30, 26, 40, 19, 8), eyes(9, 35, 3), L("M50 9.5 V26"),
    p("M6 54 Q22 56 26 50 Q32 56 46 54 Q48 82 26 92 Q4 82 6 54Z"), L("M26 60 V82"), L("M15 68 H37")),
  figure("realm", "dragon", "Dragão",
    both(p("M42 60 Q28 30 3 32 Q12 42 7 56 Q17 53 20 64 Q30 60 42 72Z")), tube("M62 86 Q88 92 90 76", 7), p("M82 78 L91 62 L98 79Z"),
    e(50, 74, 21, 20), e(50, 77, 12.5, 15.5), L("M40 71 H60"), L("M39 80 H61"), both(e(36, 92, 10, 5.5)),
    p("M43 18 L50 4 L57 18Z"), both(p("M36 25 Q24 16 27 4 Q38 8 45 19Z")), e(50, 34, 22, 19) + e(50, 43, 19, 12), both(I(e(44, 42, 2, 2.6))), eyes(11, 31, 3.2), smile(50, 47.5, 7)),
  figure("realm", "unicorn", "Unicórnio",
    e(50, 79, 20, 16), both(r(33, 80, 13, 15, 5)), both(e(31, 22, 6, 11, -24)), p("M43 21 L50 -4 L57 21Z"), L("M46 12 L54.5 9"),
    c(74, 36, 10), c(77, 52, 10), c(72, 67, 9), e(50, 40, 21, 21) + e(50, 53, 17, 12),
    c(38, 22, 9), c(62, 22, 9), c(50, 20, 10), both(L("M35 45 Q40 37 45 45")), both(I(e(44, 56, 2, 2.6))), smile(50, 59, 4)),
  figure("realm", "crown", "Coroa",
    p("M11 74 L4 30 L28 50 L50 14 L72 50 L96 30 L89 74Z"), both(c(6, 27, 6)), c(50, 12, 7), r(9, 69, 82, 18, 5), both(c(25, 78, 4.6)), p("M50 71 L57 78 L50 85 L43 78Z"),
    p("M50 62 Q36 53 40 45 Q46 40 50 47 Q54 40 60 45 Q64 53 50 62Z")),

  // Páscoa
  figure("easter", "bunny", "Coelho",
    both(e(37, 19, 9, 19, -8)), both(e(37, 21, 3.8, 12, -8)), e(50, 78, 21, 18), both(e(34, 92, 11, 6)), c(50, 48, 22),
    I(p("M46.5 49 H53.5 L50 53Z")), L("M50 53 V55 M43 55 Q46.5 60 50 55 Q53.5 60 57 55"), eyes(10, 45, 3),
    e(50, 79, 11, 13.5), L("M39.5 76 L44 80 L50 75 L56 80 L60.5 76"), both(e(37, 77, 5, 6.5))),
  figure("easter", "basket", "Cesta de ovos",
    p("M10 58 Q8 6 50 6 Q92 6 90 58 H81 Q82 15 50 15 Q18 15 19 58Z"),
    e(50, 44, 13, 17), L("M37.5 40 L44 45 L50 39 L56 45 L62.5 40"), e(29, 50, 12, 16, -14), L("M18 48 Q28 52 39 43"), e(71, 50, 12, 16, 14), c(72, 45, 4),
    p("M10 60 H90 L82 95 H18Z"), L("M13 72 H87 M16 84 H84"), L("M30 60 V72 M50 60 V72 M70 60 V72 M40 72 V84 M60 72 V84 M32 84 V95 M50 84 V95 M68 84 V95"), r(5, 53, 90, 10, 5)),
  figure("easter", "chick", "Pintinho",
    both(tube("M42 88 V95 M36 95 H46", 4)), tube("M50 16 Q46 6 40 6 M50 16 Q54 4 61 6", 4.5), e(50, 54, 34, 37), both(p("M18 50 Q6 62 14 76 Q26 74 27 58Z")), p("M41 50 Q50 43 59 50 L50 60Z"), eyes(13, 44, 3.4), L("M36 72 q4.5 5 9 0 q4.5 5 9 0 q4.5 5 9 0")),
  figure("easter", "egg", "Ovo enfeitado",
    p("M50 2 Q74 6 82 44 Q90 94 50 98 Q10 94 18 44 Q26 6 50 2Z"), L("M23 28 L32 36 L41 28 L50 36 L59 28 L68 36 L77 28"), L("M17.5 48 Q34 40 50 48 Q66 56 82.5 48"), L("M16 64 Q34 56 50 64 Q66 72 84 64"),
    c(50, 17, 5), c(32, 78, 5.5), c(50, 83, 5.5), c(68, 80, 5.5)),

  // Vila
  figure("town", "house", "Casa",
    r(66, 14, 12, 26, 1), r(16, 44, 68, 50, 1), p("M4 48 L50 8 L96 48 L88 54 H12Z"), L("M23 43 H77"), L("M35 32 H65"),
    p("M41 94 V72 Q41 63 50 63 Q59 63 59 72 V94Z"), both(r(22, 62, 13, 15, 2)), both(L("M28.5 62 V77"))),
  figure("town", "tower", "Casarão",
    r(24, 34, 52, 62, 1), p("M17 38 L50 3 L83 38Z"), c(50, 25, 6), both(r(31, 45, 14, 15, 2)), both(L("M38 45 V60")), L("M24 66 H76"), p("M41 96 V80 Q41 72 50 72 Q59 72 59 80 V96Z")),
  figure("town", "crescent", "Lua minguante", p("M62 4 A47 47 0 1 0 95 70 A42 42 0 0 1 62 4Z")),
  figure("town", "pine", "Pinheiro",
    r(44, 80, 12, 16, 1), p("M50 44 Q68 72 88 78 Q70 90 50 85 Q30 90 12 78 Q32 72 50 44Z"), p("M50 24 Q64 48 80 54 Q66 64 50 60 Q34 64 20 54 Q36 48 50 24Z"), p("M50 2 Q60 24 71 31 Q60 40 50 37 Q40 40 29 31 Q40 24 50 2Z")),
  figure("town", "tree", "Árvore",
    p("M44 96 Q47 76 44 60 H56 Q53 76 56 96Z"), c(28, 46, 18) + c(72, 46, 18) + c(38, 26, 18) + c(62, 26, 18) + c(50, 50, 20) + c(50, 36, 18), c(34, 36, 4.5), c(58, 26, 4.5), c(66, 46, 4.5), c(46, 52, 4.5)),
];

const byKey = new Map(FIGURES.map((item) => [item.key, item]));
export const figureLabel = (key: string): string => byKey.get(key)?.label ?? "Figura";

// ---- De partes a polígonos ----

type Layer = { solid: Poly[] } | { ink: Poly[] } | { lines: Point[][] };
interface Shape {
  /** Tudo na largura 1, centrado. */
  layers: Layer[];
  silhouette: Poly[];
  /** Altura, com a largura valendo 1. */
  height: number;
}

const loader = () => new SVGLoader();

/** Lê um trecho de SVG: áreas cheias e tiras viram polígono; `lines` devolve os riscos soltos. */
function read(svg: string): { polys: Poly[]; lines: Point[][] } {
  const polys: Poly[] = [];
  const lines: Point[][] = [];
  const turn = (points: { x: number; y: number }[]): Point[] => points.map((point) => [point.x, -point.y]);
  for (const path of loader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><g fill="#fff">${svg}</g></svg>`).paths) {
    const style = (path.userData as { style: { fill?: string; strokeWidth?: number }; node: Element }).style;
    if (style.fill === "none") {
      const strips = path.subPaths.map((sub) => turn(sub.getPoints(16)));
      const width = Number((path.userData as { node: Element }).node.getAttribute("stroke-width"));
      if (width) polys.push(...strokeLines(strips, width));
      else lines.push(...strips);
      continue;
    }
    for (const item of SVGLoader.createShapes(path)) {
      const { shape: outer, holes } = item.extractPoints(16);
      const outline = turn(cleanRing(outer));
      if (outline.length >= 3) polys.push(normalize(outline, holes.map((hole) => turn(cleanRing(hole))).filter((hole) => hole.length >= 3)));
    }
  }
  return { polys: union(polys), lines };
}

const shapes = new Map<string, Shape>();

function shapeOf(key: string): Shape {
  const known = shapes.get(key);
  if (known) return known;
  const raw: Layer[] = (byKey.get(key)?.parts ?? []).map((part) =>
    typeof part === "string" ? { solid: read(part).polys } : "ink" in part ? { ink: read(part.ink).polys } : { lines: read(part.line).lines },
  );
  const whole = union(raw.flatMap((layer) => ("solid" in layer ? layer.solid : [])));
  const bounds = boundsOf(whole);
  let made: Shape = { layers: [], silhouette: [], height: 1 };
  if (bounds) {
    const scale = 1 / (bounds.maxX - bounds.minX);
    const move = ([x, y]: Point): Point => [(x - (bounds.minX + bounds.maxX) / 2) * scale, (y - (bounds.minY + bounds.maxY) / 2) * scale];
    const fit = (polys: Poly[]) => mapPoints(polys, move);
    made = {
      layers: raw.map((layer) => ("solid" in layer ? { solid: fit(layer.solid) } : "ink" in layer ? { ink: fit(layer.ink) } : { lines: layer.lines.map((line) => line.map(move)) })),
      silhouette: fit(whole),
      height: (bounds.maxY - bounds.minY) * scale,
    };
  }
  shapes.set(key, made);
  return made;
}

/** A silhueta cheia, na largura 1. */
export const figureSilhouette = (key: string): Poly[] => shapeOf(key).silhouette;

/** O tamanho (largura) para a figura caber numa caixa, em mm. */
export const figureFit = (key: string, width: number, height: number): number => Math.round(Math.min(width, height / shapeOf(key).height) * 10) / 10;

const lineCache = new Map<string, Poly[]>();

/** As linhas que se veem, na largura 1. `width` é a da linha, na mesma escala. */
export function figureLines(key: string, width: number): Poly[] {
  const id = `${key} ${width.toFixed(4)}`;
  const known = lineCache.get(id);
  if (known) return known;
  let covered: Poly[] = [];
  const drawn: Poly[] = [];
  for (const layer of [...shapeOf(key).layers].reverse()) {
    const own = "solid" in layer ? subtract(offset(layer.solid, width / 2), offset(layer.solid, -width / 2)) : "ink" in layer ? layer.ink : strokeLines(layer.lines, width);
    drawn.push(...(covered.length ? subtract(own, covered) : own));
    if ("solid" in layer) covered = unite(covered, offset(layer.solid, -width / 2));
  }
  const lines = intersect(union(drawn), offset(figureSilhouette(key), width / 2));
  if (lineCache.size > 300) lineCache.clear();
  lineCache.set(id, lines);
  return lines;
}

const carvedCache = new Map<string, Poly[]>();

/** A figura numa cor só, com as linhas de dentro vazadas: é como ela entra num chaveiro ou numa placa. */
export function figureCarved(key: string): Poly[] {
  let carved = carvedCache.get(key);
  if (!carved) {
    const width = 0.032;
    const silhouette = figureSilhouette(key);
    const inside = offset(silhouette, -width * 0.9);
    // O que sobra solto e fino demais entre duas linhas não imprime: some.
    carved = offset(offset(subtract(silhouette, intersect(figureLines(key, width), inside)), -width * 0.3), width * 0.3);
    carvedCache.set(key, carved);
  }
  return carved;
}
