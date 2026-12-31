/** Balcão e profissão: expositor de brincos, porta-cartão, aberto e fechado, porta-jaleco e troféu. */
import { dot, fitted, moved, picked, ringOf, rr, sheet, soft } from "./bits";
import { designRegion, iconOutline, type Design, type DesignObject, type DesignPreset } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, strokeLines, subtract, transform, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, iconAt, moods, num, on, paint, patternGroup, patternRegion, PATTERN_DEFAULTS, plural, textAt, type Built, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { outlineOf, person, personFields, personOf, reliefOf, standing } from "./people";
import { edgeAt, hangCuts, hangField, plateField, plateOutline, plateSlabs } from "./plates";

const CUT = "Parte do desenho passa da peça e foi cortada. Diminua ou mude de lugar no editor.";
const RAD = Math.PI / 180;
const shifted = (design: Design, x: number, y: number, scale = 1): Design => ({ ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale + x, y: object.y * scale + y, size: object.size * scale })) });
const cutOff = (all: Poly[], kept: Poly[], limit = 1) => (area(all) - area(kept) > limit ? [CUT] : []);
const noBorder = { enabled: false, width: 1.6 };

// ---- Expositor de brincos ----

const logo = (label: string, icon: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => logoText(text, icon, line) });
const logoText = (text: string, icon: string, line: string): DesignObject[] => [...(icon ? [iconAt(icon, 0, 15, 13)] : []), textAt(LOBSTER, text, 0, icon ? -2 : 4, fitText(text, 104, 19)), ...(line ? [textAt(ANTON, line, 0, icon ? -15.5 : -11, fitText(line, 92, 5))] : [])];
const PAIRS = { line: "Moldurinha", dots: "Só os furos", petal: "Florzinha" } as const;

export const earringStand: StudioModel = {
  label: "Expositor de brincos",
  summary: "Painel com a marca da loja, furos para os pares e uma bandeja na base para anéis e cartões.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.16,
  azimuth: -0.35,
  canvas: 170,
  presets: { size: 120, keep: () => false, own: [logo("Joia", "gem", "SEMIJOIAS"), logo("Borboleta", "butterfly", "ACESSÓRIOS"), logo("Flor", "flower", "FEITO À MÃO"), logo("Coração", "heart", "COM AMOR"), logo("Lua", "moon", "PRATA E PEDRAS"), logo("Só a marca", "", ""), logo("Marca e frase", "", "ESCOLHA O SEU")] },
  defaults: {
    plate: "arch", width: 150, height: 176, rows: 3, pairs: 4, spot: "line", tray: true, sample: true, ...PATTERN_DEFAULTS,
    colorA: "#F6EDE6", colorB: "#8A4B5C", colorC: "#E9C9C3", colorD: "#D4AF37", colorE: "#8A4B5C",
  },
  groups: [
    {
      label: "Painel",
      open: true,
      fields: [
        plateField(["arch", "rounded", "colonial", "ticket", "house", "oval"], [60, 70]),
        field("width", "Largura", [100, 176, 1]),
        field("height", "Altura", [130, 178, 1]),
        field("rows", "Fileiras", [1, 5, 1], undefined, { unit: "" }),
        field("pairs", "Pares por fileira", [2, 6, 1], undefined, { unit: "" }),
        choice("spot", "Em volta dos furos", PAIRS),
        { kind: "toggle", key: "tray", label: "Bandeja na base", hint: "Um rebaixo na frente para anéis, tarraxas ou cartões." },
        { kind: "toggle", key: "sample", label: "Mostrar brincos", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Rosé: ["#F6EDE6", "#8A4B5C", "#E9C9C3", "#D4AF37", "#8A4B5C"], Preto: ["#1C1B20", "#E7C766", "#2B2A31", "#D4AF37", "#1C1B20"], Sálvia: ["#DDE5D6", "#40583F", "#B9C8AE", "#C9A85A", "#40583F"], Lilás: ["#EEE6FA", "#5B2BC9", "#D3C2F2", "#B79BEA", "#5B2BC9"], Terracota: ["#F7E8DC", "#A34A2C", "#EBC3A8", "#D98E4A", "#A34A2C"],
        }),
        { kind: "color", key: "colorA", label: "Painel" },
        { kind: "color", key: "colorB", label: "Marca" },
        { kind: "color", key: "colorC", label: "Faixa de cima", hint: "O fundo da marca." },
        { kind: "color", key: "colorD", label: "Filete e enfeites" },
        { kind: "color", key: "colorE", label: "Base" },
      ].map((item) => ({ hint: "", ...item })) as StudioModel["groups"][number]["fields"],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: logoText(text, "gem", "SEMIJOIAS"), border: noBorder }),
  printNotes: ["Painel e base imprimem deitados, sem suporte. O painel entra no rasgo da base.", "O furo tem 1,8 mm: passa pino e gancho. Se fechar na impressão, abra com uma agulha quente."],
  build(design, params): Built {
    const [w, h] = [num(params, "width"), num(params, "height")];
    const T = 3;
    const board = moved(plateOutline(String(params.plate), w, h), 0, h / 2);
    // Pé reto: é ele que entra na base, seja qual for o contorno.
    const foot = Math.min(w * 0.7, 120);
    const panel = soft(unite(board, [rect(-foot / 2, 0, foot / 2, 16)]), 0.6, 3);
    const headH = 50;
    const headY = h - (params.plate === "house" ? 40 : params.plate === "arch" || params.plate === "oval" ? 34 : 30);
    const cut = headY - headH / 2;
    const head = intersect(offset(panel, -2.6), [rect(-200, cut, 200, 400)]);
    const local = shifted(design, 0, headY);
    const all = designRegion(local);
    const drawn = intersect(all, offset(head, -1));
    const [rows, pairs] = [num(params, "rows"), num(params, "pairs")];
    const low = 12;
    const step = (cut - low) / rows;
    const spots = Array.from({ length: rows }, (_, r) => {
      const y = cut - r * step - Math.min(9, step * 0.26);
      const half = Math.min(edgeAt(panel, y, 1), edgeAt(panel, Math.max(y - 14, 8), 1)) - 7;
      return Array.from({ length: pairs }, (_, i): Point => [-half + ((i + 0.5) * half * 2) / pairs, y]);
    }).flat();
    const GAP = Math.min(8.5, ((w - 20) / pairs) * 0.26);
    const holes = spots.flatMap(([x, y]) => [dot(0.9, x - GAP, y, 20), dot(0.9, x + GAP, y, 20)]);
    const kind = String(params.spot);
    const around = kind === "line" ? spots.flatMap(([x, y]) => ringOf(rr(GAP * 2 + 6.4, 6.4, 3.1, x, y), 0, 0.8)) : kind === "petal" ? spots.flatMap(([x, y]) => [-GAP, GAP].flatMap((at) => subtract(transform(fitted(iconOutline("flower"), 6.4, 6.4), 1, 0, x + at, y), circle(2.8, x + at, y)))) : [];
    const free = intersect(offset(panel, -4), [rect(-200, low - 4, 200, cut - 1.2)]);
    const print = patternRegion(free, params, offset(spots.flatMap(([x, y]) => rr(GAP * 2 + 6.4, 6.4, 3.1, x, y)), 1));
    const solid = (region: Poly[]) => subtract(region, holes);
    const slabs: Slab[] = clean([
      ...sheet("Painel", "a", panel, 0, T, { edge: 0 }).map((slab) => ({ ...slab, region: solid(slab.region) })),
      { part: "Faixa", color: "c", region: head, z0: T, z1: T + 0.4 },
      { part: "Filete", color: "d", region: subtract(intersect(ringOf(offset(panel, -1.3), 0, 0.9), [rect(-200, low, 200, 400)]), offset(drawn, 0.5)), z0: T, z1: T + 0.6 },
      { part: "Filete", color: "d", region: intersect([rect(-200, cut - 0.9, 200, cut)], offset(panel, -2.2)), z0: T, z1: T + 0.6 },
      { part: "Enfeite", color: "d", region: solid(around), z0: T, z1: T + 0.4 },
      { part: "Estampa", color: "p", region: solid(print), z0: T, z1: T + 0.4 },
      ...paint("Marca", drawn, T + 0.4, T + 1.4, local),
    ] as Slab[]);
    // ---- Base ----
    const [bw, bd, bh] = [Math.min(178, Math.max(foot + 30, w * 0.92)), 66, 11];
    const [slotY, deep] = [16, 6];
    const base = rr(bw, bd, 9);
    const slot = [rect(-foot / 2 - 0.25, slotY - T / 2 - 0.15, foot / 2 + 0.25, slotY + T / 2 + 0.15)];
    const well = on(params, "tray") ? rr(bw - 14, 32, 5, 0, -10.5) : [];
    const stand: Slab[] = clean([
      { part: "Base", color: "e", region: offset(base, -0.3), z0: 0, z1: 0.4 },
      { part: "Base", color: "e", region: base, z0: 0.4, z1: bh - deep },
      { part: "Base", color: "e", region: subtract(base, unite(slot, well)), z0: bh - deep, z1: bh - 0.5 },
      { part: "Base", color: "e", region: subtract(offset(base, -0.5), unite(slot, well)), z0: bh - 0.5, z1: bh },
      { part: "Filete da base", color: "d", region: well.length ? ringOf(offset(well, 1.6), 0, 0.9) : [], z0: bh, z1: bh + 0.4 },
    ] as Slab[]);
    // ---- Brincos de mostra ----
    const gold = ["#E2B93B", "#D9DCE2", "#E8A48C"] as SlabColor[];
    const gems = ["#3FA7D6", "#E4577E", "#35B08A", "#7B4FD6"] as SlabColor[];
    const hang = spots.flatMap(([x, y], i): Slab[] => {
      if (!on(params, "sample") || (i * 7) % 5 === 4) return [];
      const metal = gold[i % 3];
      return [-GAP, GAP].flatMap((side): Slab[] => {
        const at = x + side;
        const size = Math.min(12, step * 0.5, GAP * 1.5);
        const link: Slab = { part: `Gancho ${i}`, color: metal, region: union([dot(1.5, at, y, 16), rect(at - 0.35, y - 3.4, at + 0.35, y)]), z0: T + 0.5, z1: T + 1.6 };
        const cy = y - 3 - size / 2;
        if (i % 4 === 0) return [link, { part: `Argola ${i}`, color: metal, region: ringOf(circle(size, at, cy), 0, 1), z0: T + 0.6, z1: T + 1.8 }];
        if (i % 4 === 1) return [link, { part: `Gota ${i}`, color: metal, region: fitted(iconOutline("drop"), size, size, at, cy), z0: T + 0.6, z1: T + 1.6 }, { part: `Pedra ${i}`, color: gems[i % 4], region: offset(fitted(iconOutline("drop"), size, size, at, cy), -1), z0: T + 1.6, z1: T + 2.6 }];
        return [link, { part: `Pingente ${i}`, color: i % 4 === 2 ? metal : gems[(i + 1) % 4], region: fitted(iconOutline(i % 4 === 2 ? "star" : "heart"), size, size, at, cy), z0: T + 0.6, z1: T + 2 }];
      });
    });
    return {
      objects: [{ name: "Painel", slabs, print: { thinWalls: true } }, { name: "Base", slabs: stand, lay: { y: deep - bh, z: T / 2 + slotY } }],
      ghosts: hang.length ? [{ name: "Brincos", slabs: hang }] : [],
      warnings: [...cutOff(all, drawn), ...(step < 17 ? ["As fileiras ficaram juntas: brinco comprido vai encostar no de baixo."] : [])],
      ground: deep - bh,
      size: { width: Math.max(w, bw), height: h + bh - deep, depth: bd },
      largest: { width: Math.max(w, bw), height: h },
      flat: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -headY) })),
      notes: [`Cabem ${plural(spots.length, "par", "pares")}.`],
    };
  },
};

// ---- Porta-cartão de visita ----

const brand = (label: string, icon: string, line: string): DesignPreset => ({ key: label, label, objects: ({ text }) => brandText(text, icon, line) });
const brandText = (text: string, icon: string, line: string): DesignObject[] => [...(icon ? [iconAt(icon, 0, 15, 17)] : []), textAt(LOBSTER, text, 0, icon ? -4 : 3, fitText(text, 78, 15)), ...(line ? [textAt(ANTON, line, 0, icon ? -16 : -10, fitText(line, 76, 5))] : [])];

export const cardStand: StudioModel = {
  label: "Porta-cartão de visita",
  summary: "Cartões na frente, a marca atrás numa placa e lugar para a caneta. Cabe QR code do Instagram.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.3,
  azimuth: -0.4,
  canvas: 130,
  presets: { size: 86, keep: () => false, own: [brand("Salão", "scissors", "CABELO E BARBA"), brand("Clínica", "stethoscope", "AGENDE SUA CONSULTA"), brand("Advocacia", "scales", "ADVOCACIA"), brand("Dentista", "tooth", "ODONTOLOGIA"), brand("Confeitaria", "chefhat", "DOCES E BOLOS"), brand("Fotografia", "camera", "FOTOGRAFIA"), brand("Café", "coffee", "CAFÉ E PROSA"), brand("Pet shop", "paw", "BANHO E TOSA"), brand("Só a marca", "", "@SEUPERFIL")] },
  defaults: {
    plate: "rounded", tall: 88, pens: true, deep: 16, sample: true, ...PATTERN_DEFAULTS,
    colorA: "#23263A", colorB: "#FFFFFF", colorC: "#5B2BC9", colorD: "#E2B93B", colorE: "#E2B93B",
  },
  groups: [
    {
      label: "Porta-cartão",
      open: true,
      fields: [
        plateField(["rounded", "arch", "ticket", "colonial", "cloud", "oval"], [70, 50]),
        field("tall", "Altura da placa", [60, 120, 1]),
        field("deep", "Fundo para cartões", [8, 30, 1], "16 mm guardam uns 40 cartões."),
        { kind: "toggle", key: "pens", label: "Furos para canetas", hint: "Dois, do lado direito." },
        { kind: "toggle", key: "sample", label: "Mostrar cartões e caneta", hint: "Só na tela." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Noite: ["#23263A", "#FFFFFF", "#5B2BC9", "#E2B93B", "#E2B93B"], Barbearia: ["#1C1B1E", "#F4E9D8", "#7A2424", "#D9A441", "#D9A441"], Clínica: ["#FFFFFF", "#FFFFFF", "#1F8A9C", "#BFE4E8", "#FFFFFF"], Doce: ["#FFF3EC", "#FFFFFF", "#E8648C", "#F3C13F", "#FFFFFF"], Natureza: ["#EDE6D6", "#FFFFFF", "#40693F", "#C9A85A", "#EAD9A8"],
        }),
        { kind: "color", key: "colorA", label: "Base", hint: "Onde ficam os cartões." },
        { kind: "color", key: "colorC", label: "Placa", hint: "O fundo da marca." },
        { kind: "color", key: "colorB", label: "Marca", hint: "Texto e figura." },
        { kind: "color", key: "colorD", label: "Filete", hint: "A linha em volta." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 80 }, objects: brandText(text, "scissors", "CABELO E BARBA"), border: noBorder }),
  printNotes: ["Base em pé e placa deitada, sem suporte. A placa entra no rasgo de trás.", "Serve em cartão de até 92 mm de largura."],
  build(design, params): Built {
    const pens = on(params, "pens");
    const deep = num(params, "deep");
    const [H, wall, T] = [30, 2.8, 3];
    const inner = 93;
    const extra = pens ? 24 : 0;
    const W = inner + wall * 2 + extra;
    const front = -(deep + wall + 6);
    const D = deep + wall * 2 + 14;
    const body = rr(W, D, 6, extra / 2, front + D / 2);
    const room = rr(inner, deep, 1.2, 0, front + wall + deep / 2);
    const slotY = front + wall + deep + 6.4;
    const SLOT = 9;
    const slotW = 80;
    const slot = [rect(-slotW / 2 - 0.25, slotY - T / 2 - 0.15, slotW / 2 + 0.25, slotY + T / 2 + 0.15)];
    const holes = pens ? [front + D * 0.3, front + D * 0.72].flatMap((y) => circle(12.4, inner / 2 + wall + 8.6, y)) : [];
    // A boca da frente: por onde o dedo empurra o cartão.
    const mouth = (z: number) => { const half = z > H - 5 ? 18 + ((z - H + 5) / 5) * 3 : z > 16 ? 18 : z > 8 ? Math.sqrt(Math.max(0, 1 - ((16 - z) / 8) ** 2)) * 18 : 0; return half > 1 ? [rect(-half, front - 1, half, front + wall + 0.6)] : []; };
    const levels = [0, 0.4, 4, 8, ...Array.from({ length: 16 }, (_, i) => 8.5 + i * 0.5), H - SLOT, H - 5, H - 4, H - 3, H - 2, H - 1, H - 0.5, H].filter((z, i, list) => list.indexOf(z) === i).sort((a, b) => a - b);
    const base: Slab[] = clean(levels.slice(0, -1).map((z0, i): Slab => {
      const z1 = levels[i + 1];
      const middle = (z0 + z1) / 2;
      const gone = [...(middle > 4 ? unite(room, holes) : []), ...(middle > H - SLOT ? slot : []), ...mouth(middle)];
      return { part: "Base", color: "a", region: subtract(middle < 0.4 ? offset(body, -0.3) : middle > H - 0.5 ? offset(body, -0.5) : body, gone), z0, z1 };
    }));
    // ---- Placa ----
    const tall = num(params, "tall");
    const board = soft(unite(plateOutline(String(params.plate), 96, tall), [rect(-slotW / 2, -tall / 2 - SLOT, slotW / 2, -tall / 2 + 10)]), 0.6, 2);
    const seen = intersect(board, [rect(-100, -tall / 2 + 0.6, 100, 100)]);
    const all = designRegion(design);
    const drawn = intersect(all, offset(seen, -2.6));
    const print = patternRegion(offset(seen, -3.2), params, drawn);
    const plate: Slab[] = clean([
      ...sheet("Placa", "c", board, 0, T, { edge: 0 }),
      { part: "Filete", color: "d", region: subtract(ringOf(offset(seen, -1.4), 0, 0.9), offset(drawn, 0.5)), z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + 0.4 },
      ...paint("Marca", drawn, T, T + 1, design),
    ] as Slab[]);
    // ---- De mostra ----
    const ghosts: BuiltObject[] = [];
    if (on(params, "sample")) {
      const many = Math.max(3, Math.floor(deep / 2.2));
      const cards = Array.from({ length: many }, (_, i): Slab[] => {
        const place = { distance: -(front + wall + deep - 1 - i * ((deep - 2) / many)), turn: 0 };
        const last = i === many - 1;
        const at = (region: Poly[]) => moved(region, 0, 4.2);
        return [
          { part: `Cartão ${i}`, color: "#FBFAF7", region: at([rect(-45, 0, 45, 50)]), z0: 0, z1: 0.5, upright: place },
          ...(last ? [
            { part: "Tarja", color: "c" as SlabColor, region: at([rect(-45, 0, -31, 50)]), z0: 0.5, z1: 0.6, upright: place },
            { part: "Linhas", color: "#2A2D3A" as SlabColor, region: at([rect(-24, 38, 14, 41.4), rect(-24, 32.4, 4, 34)]), z0: 0.5, z1: 0.6, upright: place },
          ] : []),
        ];
      }).flat();
      ghosts.push({ name: "Cartões", slabs: cards, lay: { y: 0, z: 0 } });
      if (pens) {
        const [px, py] = [inner / 2 + wall + 8.6, front + D * 0.72];
        ghosts.push({ name: "Caneta", lay: { y: 0, z: 0 }, slabs: [{ part: "Caneta", color: "c", region: circle(9.4, px, py), z0: 4, z1: 118 }, { part: "Anel", color: "d", region: circle(9.8, px, py), z0: 84, z1: 87 }, { part: "Botão", color: "d", region: circle(5, px, py), z0: 118, z1: 125 }, { part: "Clipe", color: "d", region: [rect(px - 1.2, py - 6.4, px + 1.2, py - 4.6)], z0: 88, z1: 116 }] });
      }
    }
    return {
      objects: [{ name: "Base", slabs: base, lay: { y: 0, z: 0 } }, { name: "Placa da marca", slabs: plate.map((slab) => ({ ...slab, region: moved(slab.region, 0, H + tall / 2) })), shiftZ: -slotY - T / 2 }],
      ghosts,
      warnings: cutOff(all, drawn),
      ground: 0,
      size: { width: W, height: H + tall, depth: D },
      flat: plate,
    };
  },
};

// ---- Aberto e fechado ----

const SIDE = 76;
const TOP = 82;
const signs = (label: string, open: string, more: string, closed: string, back: string): DesignPreset => ({ key: label, label, objects: ({ text }) => signText(text, open, more, closed, back) });
const signText = (text: string, open: string, more: string, closed: string, back: string): DesignObject[] => [
  textAt(LOBSTER, text, 0, TOP, fitText(text, 74, 14)),
  textAt(ANTON, open, -SIDE, more ? 5 : 0, fitText(open, 100, 27)),
  ...(more ? [textAt(LOBSTER, more, -SIDE, -19, fitText(more, 78, 12))] : []),
  textAt(ANTON, closed, SIDE, back ? 5 : 0, fitText(closed, 100, 27)),
  ...(back ? [textAt(LOBSTER, back, SIDE, -19, fitText(back, 78, 12))] : []),
];

export const openSign: StudioModel = {
  label: "Placa aberto e fechado",
  summary: "O miolo gira dentro da moldura: de um lado Aberto, do outro Fechado, com o nome da loja em cima.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.06,
  azimuth: -0.2,
  canvas: 310,
  presets: { size: 270, keep: () => false, own: [signs("Clássico", "ABERTO", "pode entrar!", "FECHADO", "já voltamos"), signs("Café", "ABERTO", "tem café fresquinho", "FECHADO", "até amanhã"), signs("Escritório", "LIVRE", "é só bater", "EM REUNIÃO", "volto logo"), signs("Quarto", "ENTRE", "seja bem-vindo", "AGORA NÃO", "estou jogando"), signs("Clínica", "ABERTO", "aguarde ser chamado", "EM CONSULTA", "um momento"), signs("Só as palavras", "ABERTO", "", "FECHADO", "")] },
  defaults: {
    shape: "circle", size: 122, show: "turning", cord: true, ...PATTERN_DEFAULTS,
    colorA: "#2A1D16", colorB: "#FFFFFF", colorC: "#2E8B57", colorD: "#E2B04A", colorE: "#B8322F",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        choice("shape", "Formato", { circle: ["Redonda", () => circle(60)], rounded: ["Retangular", () => rr(70, 48, 7)], oval: ["Oval", () => plateOutline("oval", 72, 50)], ticket: ["Cantos cavados", () => plateOutline("ticket", 70, 48)] }),
        field("size", "Largura do miolo", [90, 150, 1]),
        choice("show", "Lado à mostra", { turning: "Girando", open: "Aberto", closed: "Fechado" }, { hint: "Só na tela." }),
        { kind: "toggle", key: "cord", label: "Furos do cordão", hint: "Dois, na plaquinha de cima. Sem eles, cole uma ventosa ou fita." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Clássico: ["#2A1D16", "#FFFFFF", "#2E8B57", "#E2B04A", "#B8322F"], Roxo: ["#2B1A5A", "#FFFFFF", "#6C3FD1", "#F2C94C", "#3A3A46"], Doce: ["#FFFFFF", "#FFFFFF", "#F28AB2", "#F3C13F", "#8E6BD1"], Barbearia: ["#17171A", "#F4E9D8", "#1F4E79", "#D9A441", "#8E1F24"], Café: ["#4B2E1E", "#FFF1DC", "#7D9B62", "#E8C48E", "#9C5A34"],
        }),
        { kind: "color", key: "colorA", label: "Moldura", hint: "O aro e a plaquinha da loja." },
        { kind: "color", key: "colorB", label: "Letras", hint: "Dos dois lados." },
        { kind: "color", key: "colorC", label: "Lado aberto", hint: "O fundo da frente." },
        { kind: "color", key: "colorE", label: "Lado fechado", hint: "O fundo do verso." },
        { kind: "color", key: "colorD", label: "Filete", hint: "As linhas em volta." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: signText(text, "ABERTO", "pode entrar!", "FECHADO", "já voltamos"), border: noBorder }),
  rename: (design, name) => { const first = design.objects.findIndex((object) => object.kind === "text" && object.y > TOP - 22); return { ...design, objects: design.objects.map((object, i) => (i === first && object.kind === "text" ? { ...object, text: name } : object)) }; },
  printNotes: ["São quatro metades, todas deitadas e sem suporte: duas da moldura e duas do miolo.", "Corte dois pedaços de filamento de 16 mm. Eles são os eixos: ficam nos canais em cima e embaixo, presos entre as metades na hora de colar.", "Cole a moldura por fora dos canais: cola no eixo trava o giro."],
  build(design, params): Built {
    const W = num(params, "size");
    const k = W / 122;
    const kind = String(params.shape);
    const disk = kind === "circle" ? circle(W) : kind === "rounded" ? rr(W, W * 0.68, 11 * k) : plateOutline(kind, W, W * 0.68);
    const half = boundsOf(disk)!.maxY;
    const [GAP, RIM] = [2.2, 9];
    const hole = offset(disk, GAP);
    const ring = offset(disk, GAP + RIM);
    const tagH = 24 * k;
    const tagY = half + GAP + RIM + tagH / 2 - 7 * k;
    const tagW = 100 * k;
    const tag = rr(tagW, tagH, 7 * k, 0, tagY);
    const cords = on(params, "cord") ? [-1, 1].flatMap((side) => circle(4.6, side * (tagW / 2 - 6.4), tagY + tagH / 2 - 6.4)) : [];
    const frame = subtract(soft(unite(ring, tag), 0.6, 4), unite(hole, cords));
    // Canal do eixo: metade em cada metade.
    const channel = [-1, 1].flatMap((side) => [rect(-1.15, side > 0 ? half - 7 : -half - GAP - 6.6, 1.15, side > 0 ? half + GAP + 6.6 : -half + 7)]);
    const [FT, PT, CH] = [2.4, 1.8, 1.1];
    const half0 = (part: string, color: SlabColor, region: Poly[], top: number): Slab[] => [
      { part, color, region: subtract(offset(region, -0.3), channel), z0: 0, z1: 0.4 },
      { part, color, region: subtract(region, channel), z0: 0.4, z1: CH },
      { part, color, region, z0: CH, z1: top },
    ];
    const names = shifted(picked(design, (object) => object.y > TOP - 22), 0, tagY - TOP * k, k);
    const faceOf = (left: boolean) => shifted(picked(design, (object) => object.y <= TOP - 22 && object.x < 0 === left), (left ? SIDE : -SIDE) * k, 0, k);
    const nameAll = designRegion(names);
    const name = subtract(intersect(nameAll, offset(tag, -1.4)), offset(cords, 1));
    const frameHalf = (): Slab[] => clean([
      ...half0("Moldura", "a", frame, FT),
      { part: "Filete da moldura", color: "d", region: subtract(subtract(ringOf(offset(ring, -RIM / 2 + 0.6), 0, 1.2), offset(tag, 0.6)), []), z0: FT, z1: FT + 0.6 },
      { part: "Filete da moldura", color: "d", region: subtract(ringOf(offset(tag, -1.2), 0, 0.8), unite(offset(name, 0.5), offset(cords, 0.9))), z0: FT, z1: FT + 0.6 },
      ...paint("Loja", name, FT, FT + 0.8, names),
    ] as Slab[]);
    const lost: string[] = cutOff(nameAll, name);
    const face = (left: boolean): Slab[] => {
      const local = faceOf(left);
      const all = designRegion(local);
      const drawn = intersect(all, offset(disk, -3.4));
      lost.push(...cutOff(all, drawn));
      return clean([
        ...half0(left ? "Aberto" : "Fechado", left ? "c" : "e", disk, PT),
        { part: "Filete", color: "d", region: subtract(ringOf(offset(disk, -1.8), 0, 1), offset(drawn, 0.6)), z0: PT, z1: PT + 0.6 },
        { part: "Estampa", color: "p", region: patternRegion(offset(disk, -4), params, drawn), z0: PT, z1: PT + 0.4 },
        ...paint(left ? "Texto da frente" : "Texto do verso", drawn, PT, PT + 0.8, local),
      ] as Slab[]);
    };
    const [front, back] = [face(true), face(false)];
    const angle = { open: 0, closed: 180, turning: 32 }[String(params.show)] ?? 0;
    const lift = (tagY + tagH / 2) - 6.4;
    const rope: Slab[] = cords.length ? [{ part: "Cordão", color: "#C9A36A", region: strokeLines([[[-(tagW / 2 - 6.4), lift], [0, lift + 34 * k], [tagW / 2 - 6.4, lift]]], 2), z0: -1, z1: 1 }] : [];
    const place = (slabs: Slab[], x: number, y: number) => slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / k, 0, x, y) }));
    return {
      objects: [
        { name: "Moldura da frente", slabs: frameHalf() },
        { name: "Moldura de trás", slabs: frameHalf(), turn: 180 },
        { name: "Aberto", slabs: front, turn: angle },
        { name: "Fechado", slabs: back, turn: angle + 180 },
      ],
      ghosts: rope.length ? [{ name: "Cordão", slabs: rope }] : [],
      warnings: [...new Set(lost)],
      ground: -half - GAP - RIM,
      size: { width: W + (GAP + RIM) * 2, height: tagY + tagH / 2 + half + GAP + RIM, depth: FT * 2 + 1.6 },
      flat: [...place(front, -SIDE, 0), ...place(back, SIDE, 0), ...place(frameHalf().map((slab) => ({ ...slab, region: intersect(slab.region, tag) })), 0, TOP - tagY / k)],
      view: { key: String(params.show), elevation: 0.06, azimuth: -0.2 },
    };
  },
};

// ---- Porta-jaleco e estetoscópio ----

const HOLDS = { both: "Os dois", steth: "Estetoscópio", coat: "Jaleco" } as const;
const crewName = (label: string, icon: string, line: string, title = ""): DesignPreset => ({ key: label, label, objects: ({ text }) => crewText(`${title}${text}`, icon, line) });
const crewText = (text: string, icon: string, line: string): DesignObject[] => [...(icon ? [iconAt(icon, 0, 15.5, 13)] : []), textAt(LOBSTER, text, 0, icon ? -1.5 : 4, fitText(text, 104, 17)), ...(line ? [textAt(ANTON, line, 0, icon ? -14.5 : -10, fitText(line, 92, 5))] : [])];
const COAT = { wide: 12, half: 8, flange: 13, thick: 2.4 };
/** Gancho largo visto de lado, com a aba que fica atrás da placa. */
function coatSide(depth: number): Poly[] {
  const root = depth + 0.2;
  const arc = Array.from({ length: 25 }, (_, i): Point => { const a = Math.PI * (1.02 + (i / 24) * 0.98); return [root + 19 + Math.cos(a) * 15, 1 + Math.sin(a) * 15 + (i > 12 ? ((i - 12) / 12) ** 2 * 7 : 0)]; });
  const front = unite(unite(strokeLines([arc], 7), circle(10, root + 34, 9)), [rect(root - 0.2, -COAT.half, root + 7, COAT.half)]);
  const tang = [rect(0, -COAT.flange, COAT.thick, COAT.flange), rect(COAT.thick - 0.1, -COAT.half, root + 0.2, COAT.half)];
  return unite(union(tang), offset(offset(front, 1.4), -1.4));
}

export const clinicHook: StudioModel = {
  label: "Porta-jaleco e estetoscópio",
  summary: "Placa de parede com nome e profissão, apoio redondo que não marca o tubo e ganchos largos para o jaleco.",
  formats: null,
  usesBorder: false,
  styled: true,
  elevation: 0.12,
  azimuth: -0.45,
  canvas: 170,
  presets: { size: 112, keep: () => false, own: [crewName("Medicina", "stethoscope", "MEDICINA", "Dra. "), crewName("Doutor", "stethoscope", "CLÍNICA GERAL", "Dr. "), crewName("Enfermagem", "heart", "ENFERMAGEM"), crewName("Veterinária", "paw", "MEDICINA VETERINÁRIA", "Dra. "), crewName("Odontologia", "tooth", "ODONTOLOGIA", "Dra. "), crewName("Pediatria", "balloon", "PEDIATRIA", "Dr. "), crewName("Estudante", "gradcap", "FUTURA MÉDICA"), crewName("Só o nome", "", "")] },
  defaults: {
    holds: "both", plate: "rounded", width: 150, coats: 2, heart: true, hang: "hidden", sample: true, ...PATTERN_DEFAULTS,
    colorA: "#FFFFFF", colorB: "#1F6F7A", colorC: "#7CCAC6", colorD: "#1F6F7A", colorE: "#E4576B",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        choice("holds", "O que ela segura", HOLDS),
        plateField(["rounded", "ticket", "colonial", "arch"], [64, 72]),
        field("width", "Largura", [120, 176, 1]),
        field("coats", "Ganchos de jaleco", [1, 3, 1], undefined, { unit: "", when: (params) => params.holds !== "steth" }),
        { kind: "toggle", key: "heart", label: "Coração no meio do apoio", when: (params) => params.holds !== "coat" },
        hangField(),
        { kind: "toggle", key: "sample", label: "Mostrar o estetoscópio", hint: "Só na tela.", when: (params) => params.holds !== "coat" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorD", "colorE"], {
          Clínica: ["#FFFFFF", "#1F6F7A", "#7CCAC6", "#1F6F7A", "#E4576B"], Rosa: ["#FFF3F5", "#B23A62", "#F2A9BF", "#B23A62", "#B23A62"], Marinho: ["#1D2B4F", "#FFFFFF", "#D4AF37", "#D4AF37", "#E4576B"], Verde: ["#EAF3E6", "#2F6B4F", "#9CC59A", "#2F6B4F", "#E08A4F"], Lilás: ["#F3EDFC", "#5B2BC9", "#B79BEA", "#5B2BC9", "#E84FA6"],
        }),
        { kind: "color", key: "colorA", label: "Placa", hint: "O fundo." },
        { kind: "color", key: "colorB", label: "Nome", hint: "Texto e figura." },
        { kind: "color", key: "colorC", label: "Filete", hint: "A linha em volta." },
        { kind: "color", key: "colorD", label: "Apoio e ganchos", hint: "Imprimem à parte." },
        { kind: "color", key: "colorE", label: "Coração", hint: "O do meio do apoio." },
      ],
    },
    patternGroup(),
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: crewText(`Dra. ${text}`, "stethoscope", "MEDICINA"), border: noBorder }),
  printNotes: ["Os ganchos imprimem deitados: a força do jaleco puxa ao longo das camadas. Encaixe por trás antes de pôr na parede.", "O apoio do estetoscópio entra no rebaixo da frente com cola instantânea ou epóxi.", "Quatro paredes e 30% de preenchimento nos ganchos. Prefira PETG."],
  build(design, params): Built {
    const holds = String(params.holds);
    const [steth, coat] = [holds !== "coat", holds !== "steth"];
    const [W, T] = [num(params, "width"), 5];
    const [artH, wheelH, rowH] = [54, steth ? 72 : 0, coat ? 40 : 0];
    const H = artH + wheelH + rowH + 8;
    const outline = plateOutline(String(params.plate), W, H);
    const artY = H / 2 - artH / 2 - (params.plate === "arch" ? 12 : 4);
    const local = shifted(design, 0, artY);
    const wheel: Point = [0, H / 2 - artH - wheelH / 2 - 2];
    const RING = 30;
    const row = -H / 2 + 24;
    const count = coat ? num(params, "coats") : 0;
    const edge = W / 2 - 20;
    const hooks = Array.from({ length: count }, (_, i): Point => [count === 1 ? 0 : -edge + (i * edge * 2) / (count - 1), row]);
    const box = (half: number, tall: number) => hooks.map(([x, y]) => rect(x - half - 0.15, y - tall - 0.15, x + half + 0.15, y + tall + 0.15));
    const slots = box(COAT.wide / 2, COAT.half);
    const pocket = steth ? circle(RING * 2 + 0.4, ...wheel) : [];
    const core = steth ? circle(RING * 2 - 9.4, ...wheel) : [];
    const SINK = 1.4;
    const screws: Point[] = [[-W / 2 + 16, H / 2 - 18 - (params.plate === "arch" ? 24 : 0)], [W / 2 - 16, H / 2 - 18 - (params.plate === "arch" ? 24 : 0)]];
    const cuts = [...hangCuts(params, screws, T), { region: slots, from: 0, to: T }, { region: box(COAT.wide / 2, COAT.flange), from: 0, to: COAT.thick + 0.1 }, { region: subtract(pocket, core), from: T - SINK, to: T }];
    const heads = params.hang === "front" ? screws.flatMap(([x, y]) => circle(11, x, y)) : [];
    const busy = [...offset(slots, 2), ...offset(pocket, 1.6), ...offset(heads, 0.6)];
    const all = designRegion(local);
    const drawn = intersect(all, subtract(offset(outline, -2), busy));
    const hearts = steth && on(params, "heart") ? fitted(shape("heart"), 27, 27, ...wheel) : [];
    const slabs: Slab[] = [
      ...clean(plateSlabs("Placa", "a", outline, T, cuts)),
      ...clean([
        { part: "Filete", color: "c", region: subtract(ringOf(offset(outline, -3), 0, 1.4), unite(offset(drawn, 0.8), busy)), z0: T, z1: T + 0.8 },
        { part: "Coração", color: "e", region: hearts, z0: T, z1: T + 1.6 },
        { part: "Estampa", color: "p", region: patternRegion(subtract(offset(outline, -5.4), busy), params, drawn), z0: T, z1: T + 0.4 },
        ...paint("Nome", drawn, T, T + 1.2, local),
      ] as Slab[]),
    ];
    const objects: BuiltObject[] = [{ name: "Placa", slabs }];
    if (steth) {
      const LONG = 40;
      const tube = (out: number, z0: number, z1: number): Slab => ({ part: "Apoio", color: "d", region: moved(subtract(circle((RING + out) * 2), circle(RING * 2 - 9)), ...wheel), z0, z1 });
      // A beira abre em 45 graus: imprime sem suporte e o tubo não escorrega.
      objects.push({ name: "Apoio do estetoscópio", shiftZ: T - SINK, slabs: [tube(-0.3, 0, 0.4), tube(0, 0.4, LONG - 8), ...Array.from({ length: 12 }, (_, i) => tube((i + 1) * 0.45, LONG - 8 + i * 0.45, LONG - 7.55 + i * 0.45)), tube(5.4, LONG - 2.6, LONG - 0.6), tube(4.8, LONG - 0.6, LONG)] });
    }
    const side = coatSide(T);
    hooks.forEach(([x, y], i) => {
      const at = moved(side, 0, y);
      objects.push({ name: `Gancho ${i + 1}`, turn: -90, shiftX: x + COAT.wide / 2, slabs: clean([
        { part: "Gancho", color: "d", region: offset(at, -0.3), z0: 0, z1: 0.4 },
        { part: "Gancho", color: "d", region: at, z0: 0.4, z1: COAT.wide - 0.6 },
        { part: "Gancho", color: "d", region: offset(at, -0.6), z0: COAT.wide - 0.6, z1: COAT.wide },
      ]) });
    });
    const ghosts: BuiltObject[] = [];
    if (steth && on(params, "sample")) {
      const [cx, cy] = wheel;
      const r = RING + 3.6;
      const over = Array.from({ length: 25 }, (_, i): Point => { const a = Math.PI * (1 - i / 24); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
      const left: Point = [cx - r + 4, cy - 52];
      const right: Point = [cx + r - 2, cy - 78];
      const z = T + 14;
      const ear = (lean: number) => strokeLines([[left, [left[0] + lean * 6, left[1] - 14], [left[0] + lean * 13, left[1] - 38], [left[0] + lean * 8, left[1] - 46]]], 2.4);
      ghosts.push({ name: "Estetoscópio", slabs: [
        { part: "Tubo", color: "#23252E", region: strokeLines([[left, [cx - r, cy - 20], ...over, [cx + r, cy - 24], right]], 7), z0: z, z1: z + 7 },
        { part: "Hastes", color: "#C9CED8", region: union([...ear(-1), ...ear(1)]), z0: z + 2, z1: z + 5 },
        { part: "Olivas", color: "#23252E", region: [dot(3.2, left[0] - 8, left[1] - 47, 20), dot(3.2, left[0] + 8, left[1] - 47, 20)], z0: z, z1: z + 6 },
        { part: "Campânula", color: "#C9CED8", region: circle(24, right[0], right[1] - 13), z0: z, z1: z + 7 },
        { part: "Diafragma", color: "#EEF1F6", region: circle(18, right[0], right[1] - 13), z0: z + 7, z1: z + 8 },
      ] });
    }
    return {
      objects,
      ghosts,
      warnings: [...cutOff(all, drawn), ...(count > 1 && (edge * 2) / (count - 1) < 44 ? ["Os ganchos ficaram perto um do outro para jaleco. Alargue a placa ou tire um."] : [])],
      ground: -H / 2,
      size: { width: W, height: H, depth: T + 40 },
      largest: { width: W, height: H },
      flat: slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, -artY) })),
    };
  },
};

// ---- Troféu por profissão ----

const BACKS = { laurel: "Louros", star: "Estrela", sun: "Raios", shield: "Escudo", none: "Sem fundo" } as const;
/** O fundo, com o pé em y = 0 e uns 100 de altura. */
function backOf(kind: string): Poly[] {
  if (kind === "star") return soft(fitted(shape("star"), 128, 122, 0, 57), 3, 2);
  if (kind === "sun") return soft([normalize(Array.from({ length: 48 }, (_, i): Point => { const a = (i / 48) * Math.PI * 2; const r = i % 2 ? 47 : 60; return [Math.cos(a) * r, 54 + Math.sin(a) * r]; }))], 1.2, 0.4);
  if (kind === "shield") return soft(moved([normalize([[-46, 112], [0, 118], [46, 112], [46, 58], [38, 30], [22, 10], [0, 0], [-22, 10], [-38, 30], [-46, 58]])], 0, 0), 5, 1);
  if (kind === "none") return [];
  const leaf = (x: number, y: number, turn: number, size: number) => { const half = Array.from({ length: 11 }, (_, i): Point => { const t = i / 10; return [Math.sin(t * Math.PI) ** 0.8 * size * 0.24, t * size]; }); return transform([normalize([...half, ...[...half].reverse().map(([a, b]): Point => [-a, b])])], 1, turn, x, y); };
  const stem: Point[] = Array.from({ length: 30 }, (_, i) => { const a = (-86 + (i / 29) * 140) * RAD; return [Math.cos(a) * 47, 52 + Math.sin(a) * 50]; });
  const right = [...strokeLines([stem], 3.4), ...stem.flatMap(([x, y], i) => (i % 3 === 1 ? (() => { const turn = -86 + (i / 29) * 140; return [...leaf(x, y, turn - 38, 19), ...leaf(x, y, turn + 38, 17)]; })() : [])), ...leaf(stem[29][0], stem[29][1], 54, 18)];
  const all = union(right);
  return unite(all, transform(all, 1, 0, 0, 0).map((poly) => normalize(poly.outer.map(([x, y]): Point => [-x, y]))));
}
const job = (label: string, set: Params) => ({ key: label, label, set });
const JOBS = [
  job("Professora", { pClothes: "dress", pHair: "bun", pGlasses: true, pBeard: false, left: "book", right: "gradcap", colorC: "#3F7FD0", colorE: "#F2C230" }),
  job("Professor", { pClothes: "casual", pHair: "side", pGlasses: true, pBeard: true, left: "book", right: "ruler", colorC: "#3F8F5E", colorE: "#FFFFFF" }),
  job("Médica", { pClothes: "coat", pHair: "pony", pGlasses: false, pBeard: false, left: "stethoscope", right: "heart", colorC: "#3AA6A0", colorE: "#3AA6A0" }),
  job("Médico", { pClothes: "coat", pHair: "short", pGlasses: false, pBeard: true, left: "stethoscope", right: "heart", colorC: "#2C5FA8", colorE: "#2C5FA8" }),
  job("Barbeiro", { pClothes: "apron", pHair: "side", pGlasses: false, pBeard: true, left: "scissors", right: "star", colorC: "#8E1F24", colorE: "#26262C" }),
  job("Cabeleireira", { pClothes: "apron", pHair: "wavy", pGlasses: false, pBeard: false, left: "scissors", right: "polish", colorC: "#26262C", colorE: "#E8648C" }),
  job("Chef", { pClothes: "apron", pHair: "chef", pGlasses: false, pBeard: false, left: "chefhat", right: "coffee", colorC: "#C6313A", colorE: "#FFFFFF" }),
  job("Engenharia", { pClothes: "vest", pHair: "helmet", pGlasses: false, pBeard: false, left: "wrench", right: "ruler", colorC: "#2C5FA8", colorE: "#F4B81F" }),
  job("Advocacia", { pClothes: "suit", pHair: "short", pGlasses: false, pBeard: false, left: "scales", right: "book", colorC: "#26262C", colorE: "#8E1F24" }),
  job("Dentista", { pClothes: "coat", pHair: "bun", pGlasses: false, pBeard: false, left: "tooth", right: "heart", colorC: "#7A5BD0", colorE: "#7A5BD0" }),
  job("Veterinária", { pClothes: "coat", pHair: "tails", pGlasses: false, pBeard: false, left: "paw", right: "heart", colorC: "#3F8F5E", colorE: "#3F8F5E" }),
  job("Programação", { pClothes: "casual", pHair: "curly", pGlasses: true, pBeard: false, left: "laptop", right: "coffee", colorC: "#5B2BC9", colorE: "#F2C230" }),
  job("Personal", { pClothes: "casual", pHair: "cap", pGlasses: false, pBeard: false, left: "dumbbell", right: "bolt", colorC: "#EE8240", colorE: "#26262C" }),
];
const TOOLS = { none: "Nada", book: "Livro", gradcap: "Capelo", ruler: "Régua", stethoscope: "Estetoscópio", heart: "Coração", tooth: "Dente", paw: "Patinha", scissors: "Tesoura", polish: "Esmalte", chefhat: "Chapéu", coffee: "Café", wrench: "Chave", scales: "Balança", laptop: "Computador", dumbbell: "Halter", camera: "Câmera", palette: "Paleta", note: "Nota", ball: "Bola", car: "Carro", trophy: "Taça", star: "Estrela", bolt: "Raio" } as const;
const toolField = (key: string, label: string) => choice(key, label, Object.fromEntries(Object.entries(TOOLS).map(([icon, name]) => [icon, icon === "none" ? name : [name, () => fitted(iconOutline(icon), 20, 20)]])) as Record<string, string | [string, () => Poly[]]>);
const title = (label: string, line: string, first = ""): DesignPreset => ({ key: label, label, objects: ({ text }) => titleText(`${first}${text}`, line) });
const titleText = (text: string, line: string): DesignObject[] => [textAt(LOBSTER, text, 0, line ? 2.9 : 0, fitText(text, 74, line ? 10 : 13)), ...(line ? [textAt(ANTON, line, 0, -5.9, fitText(line, 76, 4))] : [])];

export const jobTrophy: StudioModel = {
  label: "Troféu por profissão",
  summary: "Bonequinho da profissão com as ferramentas dela, louros atrás e plaquinha com nome no pedestal.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.12,
  azimuth: -0.35,
  canvas: 110,
  presets: { size: 84, keep: () => false, own: [title("Melhor professora", "MELHOR PROFESSORA DO MUNDO"), title("Melhor do mundo", "O MELHOR DO MUNDO"), title("Médica", "OBRIGADA POR CUIDAR DE NÓS", "Dra. "), title("Médico", "OBRIGADO POR CUIDAR DE NÓS", "Dr. "), title("Barbeiro", "MESTRE DA NAVALHA"), title("Destaque", "DESTAQUE DO ANO"), title("Formatura", "TURMA DE 2027"), title("Só o nome", "")] },
  defaults: {
    job: "", back: "laurel", height: 128, left: "book", right: "gradcap", pClothes: "dress", pHair: "bun", pTone: "brown", pSkin: "tan", pBeard: false, pGlasses: true,
    colorA: "#FFFFFF", colorB: "#2A2420", colorC: "#3F7FD0", colorD: "#E2B33B", colorE: "#F2C230",
  },
  groups: [
    { label: "Profissão", open: true, fields: [{ kind: "mood", key: "job", label: "Profissões prontas", hint: "Um ponto de partida: roupa, cabelo e ferramentas. Depois mude o que quiser.", options: JOBS }, toolField("left", "De um lado"), toolField("right", "Do outro lado")] },
    { label: "Pessoa", open: true, fields: personFields("p", "Pessoa").map((item) => ({ ...item, label: item.label.replace(/^Pessoa: (.)/, (_, first: string) => first.toUpperCase()) })) },
    { label: "Troféu", open: true, fields: [choice("back", "Fundo", Object.fromEntries(Object.entries(BACKS).map(([kind, name]) => [kind, kind === "none" ? name : [name, () => backOf(kind)]])) as Record<string, string | [string, () => Poly[]]>), field("height", "Altura da figura", [90, 165, 1])] },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorC", label: "Roupa", hint: "A peça principal." },
        { kind: "color", key: "colorE", label: "Detalhe da roupa", hint: "Avental, gola, cinto." },
        { kind: "color", key: "colorD", label: "Fundo e filetes", hint: "Louros, estrela ou raios." },
        { kind: "color", key: "colorB", label: "Pedestal e letras", hint: "A base e o nome." },
        { kind: "color", key: "colorA", label: "Contorno e plaquinha", hint: "Em volta da pessoa." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 80 }, objects: titleText(text, "MELHOR PROFESSORA DO MUNDO"), border: noBorder }),
  printNotes: ["A figura e a plaquinha imprimem deitadas; o pedestal, em pé. Tudo sem suporte.", "A figura entra no rasgo do pedestal e a plaquinha cola no rebaixo da frente."],
  build(design, params): Built {
    const layers = standing(person(personOf(params, "p", "c", "e")), 0, 0, 1);
    const figure = outlineOf(layers, 2.6);
    const back = backOf(String(params.back));
    const icons = (["left", "right"] as const).flatMap((key, i) => {
      if (params[key] === "none") return [];
      const art = fitted(iconOutline(String(params[key])), 21, 21, (i ? 1 : -1) * 36, 24);
      return [{ art, pad: soft(circle(29, (i ? 1 : -1) * 36, 24), 1) }];
    });
    const pads = icons.reduce<Poly[]>((sum, { pad }) => unite(sum, pad), []);
    const strip = [rect(-36, -6, 36, 4)];
    const whole = soft(unite(unite(unite(figure, pads), intersect(back, [rect(-200, 0, 200, 300)])), strip), 0.6, 1.4);
    const top = boundsOf(whole)!.maxY;
    const k = num(params, "height") / top;
    const s = (region: Poly[]) => transform(region, k, 0, 0, 0);
    const T = 3;
    const front = unite(figure, pads);
    const veins = params.back === "none" ? [] : subtract(ringOf(offset(intersect(back, [rect(-200, 1, 200, 300)]), -1.2), 0, 0.8), offset(front, 0.8));
    const slotW = 72 * k;
    const flat: Slab[] = clean([
      ...sheet("Placa", "d", unite(subtract(s(whole), [rect(-300, -300, 300, 0)]), [rect(-slotW / 2, -6, slotW / 2, 0.1)]), 0, T, { edge: 0 }),
      { part: "Fio do fundo", color: "a", region: params.back === "laurel" ? [] : s(veins), z0: T, z1: T + 0.6 },
      { part: "Contorno", color: "a", region: s(intersect(front, [rect(-200, 0.6, 200, 300)])), z0: T, z1: T + 0.8 },
      ...icons.flatMap(({ art, pad }): Slab[] => [{ part: "Aro das ferramentas", color: "d", region: s(ringOf(offset(subtract(pad, figure), -1), 0, 1)), z0: T + 0.8, z1: T + 1.2 }, { part: "Ferramentas", color: "b", region: s(subtract(art, offset(figure, -1))), z0: T + 0.8, z1: T + 1.6 }]),
      ...reliefOf(layers.map((layer) => ({ ...layer, region: s(layer.region) })), T + 0.8, 0.4),
    ] as Slab[]);
    // ---- Pedestal ----
    const [w0, d0] = [Math.max(slotW + 22, 96), 52];
    const steps = [{ out: 6, z0: 0, z1: 5 }, { out: 3, z0: 5, z1: 8 }, { out: 0, z0: 8, z1: 33 }, { out: 2.4, z0: 35.4, z1: 39 }];
    const HP = 39;
    const block = (out: number) => rr(w0 + out * 2, d0 + out * 2, 4 + out);
    const slot = [rect(-slotW / 2 - 0.25, -T / 2 - 0.15, slotW / 2 + 0.25, T / 2 + 0.15)];
    const SINK = 0.8;
    const plaque = rr(w0 - 12, 21, 3);
    const mid = 20.5;
    const sink = [rect(-(w0 - 12) / 2 - 0.2, -d0 / 2 - 1, (w0 - 12) / 2 + 0.2, -d0 / 2 + SINK)];
    const [lowZ, highZ] = [mid - 10.7, mid + 10.7];
    const stand: Slab[] = clean([
      { part: "Pedestal", color: "b", region: offset(block(6), -0.3), z0: 0, z1: 0.4 },
      { part: "Pedestal", color: "b", region: block(6), z0: 0.4, z1: 4.4 },
      { part: "Pedestal", color: "b", region: offset(block(6), -0.6), z0: 4.4, z1: 5 },
      { part: "Filete do pedestal", color: "d", region: block(steps[1].out), z0: 5, z1: 7 },
      { part: "Pedestal", color: "b", region: block(0), z0: 7, z1: lowZ },
      { part: "Pedestal", color: "b", region: subtract(block(0), sink), z0: lowZ, z1: highZ },
      { part: "Pedestal", color: "b", region: block(0), z0: highZ, z1: 33 },
      ...Array.from({ length: 6 }, (_, i): Slab => ({ part: "Pedestal", color: "b", region: subtract(block((i + 1) * 0.4), i * 0.4 + 33 >= HP - 5.4 ? slot : []), z0: 33 + i * 0.4, z1: 33.4 + i * 0.4 })),
      { part: "Pedestal", color: "b", region: subtract(block(2.4), slot), z0: 35.4, z1: HP - 0.6 },
      { part: "Pedestal", color: "b", region: subtract(block(1.8), slot), z0: HP - 0.6, z1: HP },
    ] as Slab[]);
    const all = designRegion(design);
    const drawn = intersect(all, offset(plaque, -1.6));
    const label: Slab[] = clean([
      ...sheet("Plaquinha", "a", plaque, 0, 1.6, { edge: 0 }),
      { part: "Filete da plaquinha", color: "d", region: subtract(ringOf(offset(plaque, -0.8), 0, 0.8), offset(drawn, 0.5)), z0: 1.6, z1: 2.2 },
      ...paint("Nome", drawn, 1.6, 2.4, design),
    ] as Slab[]);
    const floor = -HP;
    return {
      objects: [
        { name: "Figura", slabs: flat, print: { thinWalls: true } },
        { name: "Pedestal", slabs: stand, lay: { y: floor, z: T / 2 } },
        { name: "Plaquinha", slabs: label.map((slab) => ({ ...slab, region: moved(slab.region, 0, floor + mid) })), shiftZ: T / 2 + d0 / 2 - SINK },
      ],
      warnings: cutOff(all, drawn),
      ground: floor,
      size: { width: Math.max(w0 + 12, (boundsOf(whole)!.maxX - boundsOf(whole)!.minX) * k), height: num(params, "height") + HP, depth: d0 + 12 },
      largest: { width: Math.max(w0 + 12, (boundsOf(whole)!.maxX - boundsOf(whole)!.minX) * k), height: num(params, "height") + 6 },
      thumb: flat,
      flat: label,
    };
  },
};
