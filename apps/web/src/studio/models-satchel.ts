/** Volta às aulas, no caderno, na mochila e no estojo: lápis preso ao caderno, porta-cartão e sol de lápis de cor. */
import { moved, rr, soft, turned } from "./bits";
import { designRegion } from "./design";
import { boundsOf, intersect, normalize, offset, rect, subtract, unite, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, inlaidFace, mirror, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, railBase, type Built, type BuiltObject, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { RAINBOW } from "./models-learn";
import { art, band, bored, CLASS, CLASSROOM, color, cutWarning, EDGES, pair, pencilGhost, tones } from "./models-school";
import { BASE, noBorder, seated } from "./school-bits";
import { renameBeside } from "./snug";

// ---- Lápis preso ao caderno ----

const loopText = (text: string, icon: string) => pair(text, icon, 0, 60, 11, 11.4);

export const pencilKeeper: StudioModel = {
  ...BASE,
  label: "Prende-lápis de caderno",
  summary: "Um clipe na capa e um tubo com o nome: o lápis vai e volta junto com o caderno.",
  elevation: 0.46,
  azimuth: -0.3,
  canvas: 90,
  maxNames: CLASSROOM,
  presets: { size: 64, keep: () => false, own: named(loopText) },
  defaults: {
    body: "bar", pencil: 7.4, loose: 0.35, long: 70, clip: 42, relief: 0.8, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#7A4FD0", colorB: "#FFFFFF", colorC: "#FFC94D", colorP: "#9D7AE2",
  },
  groups: [
    { label: "Prende-lápis", open: true, fields: [choice("body", "Borda", art(EDGES, (kind) => band(kind, 44, 14, 3).plate)), { kind: "toggle", key: "ghost", label: "Mostrar o lápis e a capa", hint: "Só na tela." }] },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Corpo"), color("colorB", "Nome"), color("colorC", "Espinhos", "A crista do Dino.", (params) => params.body === "dino")] },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("pencil", "Grossura do lápis", [6, 12, 0.1], "Comum: 7,4 mm. Caneta: 8 a 10 mm."),
        field("loose", "Folga", [0.1, 1, 0.05], "O lápis entra justo e sai com um puxão."),
        field("long", "Comprimento", [50, 110, 1]),
        field("clip", "Comprimento do clipe", [30, 60, 1], "Mais comprido segura capa mais grossa sem forçar."),
        field("relief", "Altura do nome", [0.4, 1.6, 0.2]),
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 64 }, objects: loopText(text, "star"), border: noBorder }),
  rename: renameBeside(45, 11),
  printNotes: ["A capa entra entre a moldura e a lingueta, como num clipe de papel. Serve em capa de até uns 2,5 mm.", "PETG dobra mais vezes que PLA sem quebrar.", CLASS, "Imprime deitado, com o nome para cima. " + NO_SUPPORT],
  build(design0, params): Built {
    const r = (num(params, "pencil") + num(params, "loose")) / 2;
    const [L, clip] = [num(params, "long"), num(params, "clip")];
    const T = r * 2 + 2.8;
    const high = Math.max(13.4, r * 2 + 3.6);
    const one = band(String(params.body), L, high, 3.2);
    const plateT = 1.8;
    // A moldura do clipe nasce na beira de baixo do tubo.
    const wide = Math.min(48, L - 8);
    const frame = soft(unite(moved(rr(wide, clip + 8, 6), 0, -high / 2 - clip / 2 + 2), rr(L - 4, high - 1, 3)), 0, 2);
    const tongueW = wide - 20;
    const reach = clip - 9;
    const tongue = moved(rr(tongueW, reach + 6, tongueW / 2 - 0.5), 0, -high / 2 - reach / 2 + 2);
    const around = subtract(offset(tongue, 0.9), [...tongue, rect(-50, -high / 2 - 1.6, 50, 50)]);
    const body = unite(one.plate, subtract(frame, around));
    const low = subtract(body, around);
    const design = seated(design0, L - 8, high - 2.4);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(one.plate, -0.6));
    const print = printOn(subtract(one.plate, one.trim), params, kept);
    const box = boundsOf(one.plate)!;
    const bore = { r, z: T / 2, from: box.minX - 1, to: box.maxX + 1 };
    const split = bored("Corpo", "a", one.plate, 0.4, T - (one.trim.length ? 0.6 : 0), bore);
    const slabs = clean([
      { part: "Corpo", color: "a", region: offset(low, -0.25), z0: 0, z1: 0.4 },
      ...split.flatMap((slab): Slab[] => (slab.z1 <= plateT ? [{ ...slab, region: unite(slab.region, subtract(low, one.plate)) }] : slab.z0 >= plateT ? [slab] : [{ ...slab, region: unite(slab.region, subtract(low, one.plate)), z1: plateT }, { ...slab, z0: plateT }])),
      ...(one.trim.length ? [{ part: "Corpo", color: "a", region: subtract(one.plate, one.trim), z0: T - 0.6, z1: T } as Slab, { part: "Espinhos", color: "c", region: one.trim, z0: T - 0.6, z1: T } as Slab] : []),
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + num(params, "relief"), design),
    ] as Slab[]);
    const whole = boundsOf(body)!;
    const cover: BuiltObject = { name: "Capa", shiftZ: -2.1, slabs: [{ part: "Capa", color: "#3A4A6B", region: [rect(-L * 0.9, -high / 2 - 78, L * 0.9, -high / 2 - 1)], z0: 0, z1: 1.6 }] };
    return {
      objects: [{ name: "Prende-lápis", slabs }],
      ghosts: on(params, "ghost") ? [pencilGhost(box.minX - 20, box.maxX + 62, num(params, "pencil") / 2, T / 2, true), cover] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: on(params, "ghost") ? -high / 2 - 78 : whole.minY,
      size: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY, depth: T + num(params, "relief") },
      flat: [{ part: "Corpo", color: "a", region: low, z0: 0, z1: 1 }, { part: "Espinhos", color: "c", region: one.trim, z0: 1, z1: 1.2 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Porta-cartão ----

const passText = (text: string, icon: string) => pair(text, icon, 0, 70, 17, 18);

export const passHolder: StudioModel = {
  ...BASE,
  label: "Porta-cartão de ônibus e carteirinha",
  summary: "Capa rígida com o nome para o bilhete, a carteirinha ou o crachá. O cartão passa na catraca sem sair.",
  elevation: 0.2,
  azimuth: -0.3,
  canvas: 110,
  maxNames: 20,
  presets: { size: 76, keep: () => false, own: named(passText) },
  defaults: {
    way: "wide", hang: "ring", cards: 1, frame: true, ghost: true, slack: 0.5, ...PATTERN_DEFAULTS,
    colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#FFD34E", colorP: "#7FC1F0",
  },
  groups: [
    {
      label: "Porta-cartão",
      open: true,
      fields: [
        choice("way", "Posição", { wide: ["Deitado", () => subtract(rr(44, 29, 4), rr(38, 23, 2))], tall: ["Em pé", () => subtract(rr(29, 44, 4), rr(23, 38, 2))] }),
        choice("hang", "Como prende", { ring: "Argola", strap: "Fita de crachá", none: "Nada" }),
        field("cards", "Cartões", [1, 3, 1], "Dois cartões de aproximação juntos confundem a catraca.", { unit: "" }),
        { kind: "toggle", key: "frame", label: "Filete na borda" },
        { kind: "toggle", key: "ghost", label: "Mostrar o cartão", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [tones, color("colorA", "Capa"), color("colorB", "Nome"), color("colorC", "Filete", "", (params) => on(params, "frame"))] },
    { label: "Medidas", fields: [field("slack", "Folga do cartão", [0.2, 1.4, 0.1], "Cartão preso? Aumente.")] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 76 }, objects: passText(text, "star"), border: noBorder }),
  rename: renameBeside(46, 17),
  printNotes: ["Imprime com a frente na mesa: a face sai lisa, com o nome embutido na cor.", "Feito para cartão padrão, de 85,6 × 54 mm. Empurre com o dedo pelo recorte para tirar.", "Plástico não atrapalha a aproximação. Filamento com metal ou carbono, sim.", NO_SUPPORT],
  build(design0, params): Built {
    const slack = num(params, "slack");
    const tall = params.way === "tall";
    const [cw, ch] = tall ? [54 + slack, 85.6 + slack] : [85.6 + slack, 54 + slack];
    const wall = 2;
    const [W, H] = [cw + wall, ch + wall * 2];
    // O cartão entra pela direita. Os outros três lados têm parede e aba.
    const room = [rect(-W / 2 + wall, -ch / 2, W / 2 + 5, ch / 2)];
    const plate = rr(W, H, 4);
    const strap = params.hang === "strap";
    const tab = params.hang === "none" ? [] : tall ? rr(strap ? 24 : 13, 20, 5, 0, H / 2) : rr(20, strap ? 24 : 13, 5, -W / 2, 0);
    const eye = params.hang === "none" ? [] : strap ? (tall ? rr(16, 3.6, 1.6, 0, H / 2 + 5) : rr(3.6, 16, 1.6, -W / 2 - 5, 0)) : tall ? circle(5.4, 0, H / 2 + 5) : circle(5.4, -W / 2 - 5, 0);
    const notch = circle(19, W / 2 + 2, 0);
    const outline = subtract(soft(unite(plate, tab), 0, 2), [...eye, ...notch]);
    // O recorte do dedo come um pedaço da direita: o nome anda para a esquerda.
    const design = seated(design0, cw - 20, tall ? 40 : ch - 12, -3.6, 0);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(subtract(plate, notch), -2));
    const rim = on(params, "frame") ? subtract(intersect(subtract(offset(plate, -1.6), offset(plate, -2.6)), offset(outline, -1)), offset(kept, 0.8)) : [];
    const print = printOn(intersect(offset(plate, on(params, "frame") ? -2.4 : -0.6), outline), params, kept, notch);
    const face = inlaidFace("Capa", outline, kept, 1.4, design, [...print]);
    const ink = mirror(rim);
    const deep = num(params, "cards") * 0.86 + 0.5;
    const back = mirror(subtract(outline, room));
    const top = 1.4 + deep;
    const steps = 6;
    const lipAt = (into: number) => mirror(subtract(intersect(outline, plate), [rect(-W / 2 + wall + into, -ch / 2 + into, W / 2 + 5, ch / 2 - into)]));
    const slabs = clean([
      ...face.map((slab) => (slab.part === "Capa" && slab.z0 === 0 ? { ...slab, region: subtract(slab.region, ink) } : slab)),
      { part: "Filete", color: "c", region: ink, z0: 0, z1: 0.6 },
      { part: "Capa", color: "a", region: back, z0: 1.4, z1: top },
      // Dois carocinhos na boca: o cartão passa por cima e não volta sozinho.
      { part: "Capa", color: "a", region: mirror([-1, 1].flatMap((side) => circle(3, W / 2 - 2.2, side * (ch / 2 - 9)))), z0: 1.4, z1: 1.8 },
      ...Array.from({ length: steps }, (_, i): Slab => ({ part: "Capa", color: "a", region: lipAt((2.2 * (i + 1)) / steps), z0: top + (2.2 * i) / steps, z1: top + (2.2 * (i + 1)) / steps })),
    ] as Slab[]);
    const whole = boundsOf(outline)!;
    const card: BuiltObject = { name: "Cartão", faceDown: true, slabs: [{ part: "Cartão", color: "#F2F4F8", region: mirror(rr(tall ? 54 : 85.6, tall ? 85.6 : 54, 3.2, W / 2 - cw / 2 + 16, 0)), z0: 1.6, z1: 2.4 }, { part: "Faixa", color: "#2FA36B", region: mirror([rect(W / 2 + 4, -20, W / 2 + 9, 20)]), z0: 1.5, z1: 1.6 }] };
    return {
      objects: [{ name: "Porta-cartão", slabs, faceDown: true }],
      ghosts: on(params, "ghost") ? [card] : [],
      warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY],
      ground: whole.minY,
      size: { width: whole.maxX - whole.minX, height: whole.maxY - whole.minY, depth: top + 2.2 },
      flat: [{ part: "Capa", color: "a", region: outline, z0: 0, z1: 1 }, { part: "Filete", color: "c", region: rim, z0: 1, z1: 1.2 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Sol de lápis de cor ----

const SUNS = { plain: "Liso", puffs: "Nuvem", rays: "Pontas" } as const;
const sunText = (text: string, icon: string) => pair(text, icon, 0, 74, 22, 20);
/** Meio disco de raio `R`, com a beira lisa, de gomos ou de pontas. Cada gomo fica na frente de um lápis. */
function halfSun(kind: string, R: number, angles: number[]): Poly[] {
  const disk = circle(R * 2);
  const at = (a: number, r: number): [number, number] => [Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r];
  const step = angles[1] - angles[0];
  const each = R * ((step * Math.PI) / 180);
  const edge = kind === "puffs" ? angles.flatMap((a) => circle(each * 1.08, ...at(a, R - each * 0.18))) : kind === "rays" ? angles.map((a) => normalize([at(a - step * 0.5, R - 2), at(a, R + each * 0.5), at(a + step * 0.5, R - 2)])) : [];
  return intersect(soft(unite(kind === "puffs" ? circle((R - each * 0.3) * 2) : disk, edge), 0.8, 1), [rect(-R * 2, 0, R * 2, R * 2)]);
}

export const pencilSun: StudioModel = {
  ...BASE,
  label: "Sol de lápis de cor",
  summary: "Os lápis de cor viram os raios. Abre em leque na mesa e mostra todas as cores de uma vez.",
  elevation: 0.14,
  azimuth: -0.24,
  canvas: 110,
  maxNames: 4,
  presets: { size: 76, keep: () => false, own: named(sunText) },
  defaults: {
    body: "puffs", count: 12, pencil: 7.4, loose: 0.5, arc: true, relief: 1, ghost: true, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#2B2350", colorC: "#FF8A3D", colorP: "#FFE08A",
  },
  groups: [
    {
      label: "Sol",
      open: true,
      fields: [
        choice("body", "Beirada", art(SUNS, (kind) => halfSun(kind, 24, [15, 45, 75, 105, 135, 165]))),
        field("count", "Lápis", [6, 16, 1], "A caixa mais comum tem 12.", { unit: "" }),
        { kind: "toggle", key: "arc", label: "Arco em outra cor", hint: "Uma faixa em relevo entre o nome e os lápis." },
        { kind: "toggle", key: "ghost", label: "Mostrar os lápis", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Sol: ["#FFC93C", "#2B2350", "#FF8A3D", "#FFE08A"], Pavão: ["#1E7FA8", "#FFFFFF", "#2FB59B", "#4AA3C7"], Uva: ["#7A4FD0", "#FFFFFF", "#FFC94D", "#9D7AE2"], Chiclete: ["#F0558C", "#FFFFFF", "#FFD1E0", "#F985AE"], Noite: ["#232A55", "#FFFFFF", "#FF8A3D", "#3F4A86"] }), color("colorA", "Sol"), color("colorB", "Nome"), color("colorC", "Arco e pé")] },
    { label: "Medidas", fields: [field("pencil", "Grossura do lápis", [6, 11, 0.1], "Comum: 7,4 mm. Jumbo: 10 mm."), field("loose", "Folga do furo", [0.3, 1.2, 0.05]), field("relief", "Altura do nome", [0.4, 2, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 76 }, objects: sunText(text, ""), border: noBorder }),
  rename: renameBeside(50, 22),
  printNotes: ["O sol imprime deitado, com o nome para cima, e encaixa no pé. Os furos ficam deitados e não pedem suporte.", "Preenchimento de 10% basta: a peça não faz força.", NO_SUPPORT],
  build(design0, params): Built {
    const count = num(params, "count");
    const r = (num(params, "pencil") + num(params, "loose")) / 2;
    const T = r * 2 + 3.2;
    const first = 13;
    const step = (180 - first * 2) / (count - 1);
    // O raio de dentro é o que deixa 1,6 mm entre um furo e o outro.
    const inner = Math.max(30, (r * 2 + 1.6) / (2 * Math.sin((step * Math.PI) / 360)));
    const R = inner + 26;
    const angles = Array.from({ length: count }, (_, i) => first + i * step);
    const sun = halfSun(String(params.body), R, angles);
    const box = boundsOf(sun)!;
    const foot = 5;
    const half = R - 8;
    const outline = unite(sun, [rect(-half, -foot, half, 1)]);
    const room = inner - 5;
    const design = seated(design0, room * 1.6, room * 0.66, 0, room * 0.4);
    const drawn = designRegion(design);
    const ring = on(params, "arc") ? intersect(subtract(circle(inner * 2 - 0.6), circle(inner * 2 - 6)), [rect(-R, 1.6, R, R)]) : [];
    const kept = subtract(intersect(drawn, offset(sun, -1)), offset(ring, 0.8));
    const print = printOn(sun, params, kept, ring);
    const slots = (w: number) => angles.flatMap((a) => turned([rect(inner, -w, R + 30, w)], a));
    const slabs: Slab[] = [{ part: "Sol", color: "a", region: offset(outline, -0.3), z0: 0, z1: 0.4 }, { part: "Sol", color: "a", region: outline, z0: 0.4, z1: T / 2 - r }];
    const levels = 18;
    for (let i = 0; i < levels; i++) {
      const [z0, z1] = [T / 2 - r + (i * r * 2) / levels, T / 2 - r + ((i + 1) * r * 2) / levels];
      slabs.push({ part: "Sol", color: "a", region: subtract(outline, slots(Math.sqrt(Math.max(0.01, r ** 2 - ((z0 + z1) / 2 - T / 2) ** 2)))), z0, z1 });
    }
    slabs.push(
      { part: "Sol", color: "a", region: outline, z0: T / 2 + r, z1: T - 0.4 },
      { part: "Sol", color: "a", region: offset(outline, -0.4), z0: T - 0.4, z1: T },
      { part: "Arco", color: "c", region: ring, z0: T, z1: T + 0.8 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + num(params, "relief"), design),
    );
    const base = railBase(half * 2, T, -foot, "c", 62);
    const hues = [...RAINBOW["Arco-íris"], "#2B2350", "#F29A94", "#9FD3EF", "#8FBF5A", "#5A3920", "#C3AEEB", "#1B1F3B"];
    const pencils = angles.map((a, i): BuiltObject => {
      const one = pencilGhost(0, 112, num(params, "pencil") / 2, T / 2, false);
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      return {
        name: `Lápis ${i + 1}`,
        slabs: one.slabs.map((slab) => {
          const shell = slab.shell!(false);
          const points = Array.from(shell.points);
          for (let n = 0; n < points.length; n += 3) { const [x, y] = [points[n] + inner + 0.6, points[n + 1]]; points[n] = x * c - y * s; points[n + 1] = x * s + y * c; }
          return { ...slab, color: (slab.part === "Madeira" ? slab.color : hues[i % hues.length]) as SlabColor, shell: () => ({ ...shell, points }) };
        }),
      };
    });
    const wide = half * 2 + 18;
    return {
      objects: [{ name: "Sol", slabs: clean(slabs) }, { ...base, slabs: clean(base.slabs), tray: "pé" }],
      ghosts: on(params, "ghost") ? pencils : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(Math.max(box.maxX - box.minX, wide) > 177 ? ["Passa da mesa de 180 mm. Use menos lápis ou a mesa de 256 mm."] : [])],
      ground: -foot - 5,
      size: { width: Math.max(box.maxX - box.minX, wide), height: box.maxY + foot + 5, depth: 62 },
      largest: { width: Math.max(box.maxX - box.minX, wide), height: box.maxY + foot },
      flat: [{ part: "Sol", color: "a", region: sun, z0: 0, z1: 1 } as Slab, { part: "Arco", color: "c", region: ring, z0: 1, z1: 1.4 } as Slab, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 } as Slab, ...paint("Nome", kept, 1, 2, design)].map((slab) => ({ ...slab, region: moved(slab.region, 0, -room * 0.4) })),
    };
  },
};
