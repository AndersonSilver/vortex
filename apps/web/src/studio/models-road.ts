/** Na estrada: chaveiro placa de carro, tag de mala, plaquinha de para-brisa, adaptador de porta-copos e suporte de capacete. */
import { rr, soft } from "./bits";
import { chatLink, crisp, facade, filled, HEAT, PALE, phoneText, phrase, qrContrast, qrInk, sideways, slate, text } from "./daily-bits";
import { designRegion, type Design, type DesignPreset, type TextObject } from "./design";
import { boundsOf, intersect, normalize, offset, rect, strokeLines, subtract, union, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fitText, moods, NO_SUPPORT, num, on, paint, patternGroup, PATTERN_DEFAULTS, railBase, textAt, type Built, type BuiltObject, type Params, type Slab, type StudioModel } from "./model-kit";
import { named, printOn } from "./models-class";
import { ANTON } from "./models-mug";
import { art, color, cutWarning, pair, standing, turnedPart } from "./models-school";
import { HOOK_WIDE, hookSide, TANG } from "./models-wall";
import { stitch } from "./mug";
import { edgeAt, hangCuts, plateField, plateOutline, plateSlabs } from "./plates";
import { BASE, noBorder, RAIL, seated, slidingPlate, UPPER, write } from "./school-bits";
import { renameBeside } from "./snug";

// ---- Chaveiro placa de carro ----

const PLATES = { car: "Carro", bike: "Moto" } as const;
const plateSize = (kind: string, size: number): [number, number] => (kind === "bike" ? [size * 0.7, size * 0.6] : [size, size * 0.34]);
/** Placa de moto tem duas linhas: as três letras em cima e o resto embaixo. */
const plateText = (raw: string, kind: string): TextObject[] => {
  const all = UPPER(raw);
  const line = (value: string, y: number, h: number) => textAt(ANTON, value, 0, y, fitText(value, 92, h)) as TextObject;
  if (kind !== "bike") return [line(all, 0, 19)];
  const packed = all.replace(/[\s-]/g, "");
  const words = all.split(" ");
  const [top, low] = packed.length === 7 && /\d/.test(packed) ? [packed.slice(0, 3), packed.slice(3)] : words.length > 1 ? [words[0], words.slice(1).join(" ")] : [all, ""];
  return low ? [line(top, 11, 19), line(low, -11, 19)] : [line(top, 0, 19)];
};
const textsOf = (design: Design) => design.objects.filter((object): object is TextObject => object.kind === "text");
const plateIdea = (label: string, value: string): DesignPreset => ({ key: label, label, objects: () => plateText(value, "car") });
/** A bandeira num retângulo de `w` por `h`: o losango e o círculo saem vazados um no outro. */
const flag = (w: number, h: number, x: number, y: number): Poly[] => subtract(rr(w, h, 0.4, x, y), subtract([normalize([[x - w * 0.4, y], [x, y + h * 0.38], [x + w * 0.4, y], [x, y - h * 0.38]])], circle(h * 0.36, x, y)));

export const plateKeychain: StudioModel = {
  ...BASE,
  label: "Chaveiro placa de carro com nome",
  summary: "Miniatura de placa no padrão Mercosul, com o nome, o apelido ou a placa de verdade. De carro ou de moto.",
  elevation: 0.24,
  azimuth: -0.3,
  canvas: 110,
  maxNames: 30,
  presets: { size: 92, keep: () => false, own: [{ key: "name", label: "O nome", objects: ({ text: value }) => plateText(value, "car") }, plateIdea("Placa nova", "BRA2E27"), plateIdea("Primeiro carro", "1º CARRO"), plateIdea("Habilitado", "CNH OK"), plateIdea("Amor", "AMO VC"), plateIdea("Pai", "SUPER PAI")] },
  defaults: {
    body: "car", top: "BRASIL", flag: true, verso: "", eye: "left", flip: false, size: 82, depth: 2.6, relief: 0.8, ...PATTERN_DEFAULTS,
    colorA: "#F7F7F5", colorB: "#15161A", colorC: "#1F4FA8", colorP: "#DADCE2",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        choice("body", "Tipo", art(PLATES, (kind) => { const [w, h] = plateSize(kind, 50); return subtract(rr(w, h, 2), rr(w - 5, h - 9, 1, 0, -2)); }), { hint: "A de moto parte a placa em duas linhas." }),
        { kind: "text", key: "top", label: "Faixa de cima", placeholder: "BRASIL", most: 16, hint: "Troque pela cidade ou pelo sobrenome." },
        { kind: "toggle", key: "flag", label: "Bandeira na faixa" },
        { kind: "text", key: "verso", label: "Recado atrás", hint: "Telefone ou data. Sai rente e liso.", placeholder: "(11) 90000-0000", most: 26 },
        choice("eye", "Argola", { left: "Do lado", top: "Em cima", none: "Sem furo" }),
        { kind: "toggle", key: "flip", label: "Mostrar o verso", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC"], { Particular: ["#F7F7F5", "#15161A", "#1F4FA8"], Comercial: ["#F7F7F5", "#C3272F", "#1F4FA8"], Oficial: ["#F7F7F5", "#1F4FA8", "#1F4FA8"], Especial: ["#F7F7F5", "#1E8A4C", "#1F4FA8"], Coleção: ["#15161A", "#E6E8EC", "#1F4FA8"], Uva: ["#F4EFFF", "#3A1F7A", "#7A4FD0"], Chiclete: ["#FFF3F7", "#B32763", "#F0558C"] }, "No Mercosul, a cor da letra diz o uso do veículo."), color("colorA", "Fundo"), color("colorB", "Letras e contorno"), color("colorC", "Faixa")] },
    { label: "Medidas", fields: [field("size", "Tamanho", [60, 120, 1]), field("depth", "Espessura", [2, 4, 0.2]), field("relief", "Altura das letras", [0.4, 1.4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 92 }, objects: plateText(value, "car"), border: noBorder }),
  rename: (design, name) => ({ ...design, objects: [...plateText(name, textsOf(design).length > 1 ? "bike" : "car"), ...design.objects.filter((object) => object.kind !== "text")] }),
  redraw: (design, before, after) => (before.body === after.body ? design : { ...design, objects: [...plateText(textsOf(design).map((object) => object.text).join(before.body === "bike" && /\d/.test(textsOf(design)[1]?.text ?? "") ? "" : " "), String(after.body)), ...design.objects.filter((object) => object.kind !== "text")] }),
  printNotes: ["É um brinde, em miniatura: não serve como placa de veículo.", "Para vender com a placa de verdade do cliente, confirme o número por escrito antes de imprimir.", HEAT, NO_SUPPORT],
  build(design0, params): Built {
    const [W, H] = plateSize(String(params.body), num(params, "size"));
    const [T, rise] = [num(params, "depth"), num(params, "relief")];
    const k = W / (params.body === "bike" ? 58 : 82);
    const plate = rr(W, H, 2.6 * k);
    const hole = 4.6;
    const at: Point = params.eye === "left" ? [-W / 2 - 2.6, 0] : [0, H / 2 + 2.6];
    const tab = params.eye === "none" ? [] : unite(circle(hole + 5, ...at), params.eye === "left" ? [rect(at[0], -4.8, -W / 2 + 1, 4.8)] : [rect(-4.8, H / 2 - 1, 4.8, at[1])]);
    const outline = subtract(params.eye === "none" ? plate : soft(unite(plate, tab), 0, 1.6), params.eye === "none" ? [] : circle(hole, ...at));
    const bandH = H * (params.body === "bike" ? 0.17 : 0.235);
    const inner = offset(plate, -1.5 * k);
    const strip = intersect(inner, [rect(-W, H / 2 - 1.5 * k - bandH, W, H)]);
    const bandY = H / 2 - 1.5 * k - bandH / 2;
    const mark = on(params, "flag") ? flag(bandH * 1.05, bandH * 0.68, W / 2 - 1.5 * k - bandH * 0.95, bandY) : [];
    const head = write(UPPER(text(params, "top")), W - bandH * 4.4, bandH * 0.56, 0, bandY);
    const band = subtract(strip, [...mark, ...head]);
    const frame = subtract(offset(plate, -0.5 * k), inner);
    const low = H / 2 - 1.5 * k - bandH;
    const design = filled(design0, W - 9 * k, low + H / 2 - 4.4 * k, 0, (low - H / 2 + 1.5 * k) / 2);
    const drawn = designRegion(design);
    const field0 = subtract(inner, strip);
    const kept = intersect(drawn, offset(field0, -0.5));
    const print = printOn(offset(field0, 0.6), params, kept);
    const slabs = clean([
      ...slate("Placa", "a", outline, T, [{ part: "Recado", color: "b", region: phrase(text(params, "verso"), W - 10, H * 0.5) }]),
      { part: "Faixa", color: "c", region: band, z0: T, z1: T + 0.4 },
      { part: "Contorno", color: "b", region: frame, z0: T, z1: T + rise },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Letras", kept, T, T + rise, design),
    ] as Slab[]);
    const box = boundsOf(outline)!;
    return { objects: [{ name: "Chaveiro", slabs, turn: on(params, "flip") ? 180 : 0 }], warnings: drawn.length ? cutWarning(drawn, kept) : [EMPTY], ground: box.minY, size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + rise }, flat: slabs };
  },
};

// ---- Tag de mala ----

const TAGS = { case: "Mala", soft: "Retangular", ticket: "Passagem", cloud: "Nuvem" } as const;
/** Contorno, o furo da cinta e o lugar livre: largura, altura e centro. */
function caseShape(kind: string, W: number): { plate: Poly[]; slot: Poly[]; room: [number, number, number] } {
  const H = W * 0.62;
  if (kind === "case") {
    const body = union([...rr(W, H, 8), ...[-1, 1].flatMap((side) => rr(W * 0.13, 5, 1.6, side * W * 0.3, -H / 2 - 1.4))]);
    const handle = rr(W * 0.4, 21, 7, 0, H / 2 + 3);
    return { plate: soft(unite(body, handle), 0.4, 2), slot: rr(W * 0.4 - 12, 6.4, 3, 0, H / 2 + 4.4), room: [W - 12, H - 10, 0] };
  }
  if (kind === "ticket") {
    const plate = soft(subtract(rr(W, H, 5), [-1, 1].flatMap((side) => circle(9, W * 0.22 * -1 - W * 0.06, side * H * 0.5))), 0.8, 0.4);
    return { plate, slot: rr(4.4, 22, 2, -W / 2 + 8, 0), room: [W - 24, H - 10, 5] };
  }
  const plate = kind === "cloud" ? plateOutline("cloud", W, H * 1.12) : rr(W, H, 7);
  return { plate, slot: kind === "cloud" ? rr(4.4, 17, 2, -W / 2 + 10.4, -H * 0.2) : rr(4.4, 22, 2, -W / 2 + 7.4, 0), room: kind === "cloud" ? [W - 34, H - 20, 5] : [W - 22, H - 10, 5] };
}
const tripText = (value: string, icon: string) => pair(value, icon, 0, 84, 19, 19);
const TRIPS: [string, string][] = [["Avião", "plane"], ["Estrela", "star"], ["Coração", "heart"], ["Planeta", "planet"], ["Sol", "sun"], ["Câmera", "camera"], ["Patinha", "paw"], ["Caminhão", "truck"], ["Só o nome", ""]];

export const luggageTag: StudioModel = {
  ...BASE,
  label: "Tag de mala com QR de contato",
  summary: "Nome na frente; atrás, telefone, e-mail e um QR que abre a conversa com quem perdeu a mala.",
  elevation: 0.18,
  azimuth: -0.3,
  canvas: 130,
  maxNames: 20,
  presets: { size: 92, keep: () => false, own: TRIPS.map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => tripText(value, icon) })) },
  defaults: {
    body: "case", line: "ESTA MALA É MINHA", title: "ENCONTROU? ME AVISE", phone: "(11) 90000-0000", mail: "", code: "chat", trim: true, flip: false, size: 100, depth: 3, ...PATTERN_DEFAULTS,
    colorA: "#F2622E", colorB: "#FFFFFF", colorC: "#2B2350", colorP: "#F58A62",
  },
  groups: [
    {
      label: "Tag",
      open: true,
      fields: [
        choice("body", "Formato", art(TAGS, (kind) => { const one = caseShape(kind, 46); return subtract(one.plate, one.slot); })),
        { kind: "text", key: "line", label: "Frase da frente", hint: "Deixe vazio para não sair.", placeholder: "ESTA MALA É MINHA", most: 28 },
        { kind: "toggle", key: "trim", label: "Filete em volta" },
        { kind: "toggle", key: "flip", label: "Mostrar o verso", hint: "Só na tela." },
      ],
    },
    {
      label: "Verso",
      open: true,
      fields: [
        { kind: "text", key: "title", label: "Título", placeholder: "ENCONTROU? ME AVISE", most: 26 },
        { kind: "text", key: "phone", label: "Telefone com DDD", placeholder: "(11) 90000-0000", most: 20 },
        { kind: "text", key: "mail", label: "E-mail ou outra linha", placeholder: "nome@exemplo.com", most: 30 },
        choice("code", "QR code", { chat: "Abre o WhatsApp", none: "Sem QR" }, { hint: "Quem ler o código vê o telefone." }),
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Laranja: ["#F2622E", "#FFFFFF", "#2B2350", "#F58A62"], Limão: ["#C6E03A", "#1F2430", "#1F2430", "#D9EC74"], Uva: ["#6B3FD1", "#FFFFFF", "#FFC94D", "#8A66E0"], Céu: ["#2F8FE0", "#FFFFFF", "#FFD34E", "#6DB4EE"], Chiclete: ["#F0558C", "#FFFFFF", "#FFE08A", "#F985AE"], Carbono: ["#23252D", "#FFFFFF", "#F2B632", "#3A3D49"] }, "Cor viva se acha de longe na esteira."), color("colorA", "Tag"), color("colorB", "Nome e verso"), color("colorC", "Filete e frase")] },
    { label: "Medidas", fields: [field("size", "Largura", [84, 130, 1], "Com QR, use 96 mm ou mais."), field("depth", "Espessura", [2.4, 4, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 92 }, objects: tripText(value, "plane"), border: noBorder }),
  rename: renameBeside(59, 19),
  printNotes: ["Passe uma cinta de silicone, uma tira de couro ou uma abraçadeira de nylon pelo rasgo.", "O QR sai na primeira camada: limpe a mesa antes e teste com a câmera do celular antes de viajar.", "PETG aguenta mais pancada de esteira que PLA.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, T] = [num(params, "size"), num(params, "depth")];
    const { plate, slot, room: [rw, rh, rx] } = caseShape(String(params.body), W);
    const outline = subtract(plate, slot);
    const line = UPPER(text(params, "line"));
    const low = params.body === "cloud" ? -5 : 0;
    const motto = line ? write(line, rw - 6, 5.6, rx, low - rh / 2 + 6) : [];
    const design = filled(design0, rw - 4, line ? rh - 21 : rh - 10, rx, low + (line ? 5.5 : 0), 1.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(outline, -1.4));
    const rim = on(params, "trim") ? subtract(subtract(offset(outline, -1.5), offset(outline, -2.5)), offset([...kept, ...motto], 0.8)) : [];
    const print = printOn(offset(outline, on(params, "trim") ? -2.4 : -0.4), params, kept, [...motto, ...slot]);
    // ---- Verso, como se lê por trás: o rasgo passa para o outro lado. ----
    const link = params.code === "chat" ? chatLink(text(params, "phone")) : "";
    const side = Math.min(rh - 5, 40);
    const bx = -rx;
    const qx = bx - rw / 2 + side / 2 + 2;
    const [tx, tw] = link ? [(qx + side / 2 + 5 + bx + rw / 2) / 2, rw - side - 9] : [bx, rw - 6];
    const rows = [phrase(UPPER(text(params, "title")), tw, 11, tx, low + 11), write(phoneText(text(params, "phone")), tw, 8, tx, low - 2), write(text(params, "mail"), tw, 6, tx, low - 12)];
    const ink = [...qrInk(link, side, qx, low, params, "b", "a"), ...rows.flat()];
    const slabs = clean([
      ...slate("Tag", "a", outline, T, [{ part: "Contato", color: "b", region: ink }]),
      { part: "Filete", color: "c", region: [...rim, ...motto], z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      ...paint("Nome", kept, T, T + 1, design),
    ] as Slab[]);
    const box = boundsOf(outline)!;
    return {
      objects: [{ name: "Tag de mala", slabs, turn: on(params, "flip") ? 180 : 0 }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(params.code === "chat" && !link ? ["Escreva o telefone com DDD para o QR sair."] : []), ...(link && !qrContrast(params, "b", "a") ? [PALE] : [])],
      ground: box.minY,
      size: { width: box.maxX - box.minX, height: box.maxY - box.minY, depth: T + 1 },
      flat: slabs.map((slab) => ({ ...slab, region: slab.region })),
    };
  },
};

// ---- Plaquinha de para-brisa ----

const parkText = (value: string, icon: string) => pair(value, icon, 0, 84, 12, 12);

export const parkingSign: StudioModel = {
  ...BASE,
  label: "Plaquinha de para-brisa com telefone",
  summary: "“Precisa sair? Me ligue”: número grande, QR do WhatsApp e um verso para virar quando o carro anda.",
  elevation: 0.2,
  azimuth: -0.32,
  canvas: 170,
  maxNames: 12,
  presets: { size: 90, keep: () => false, own: ([["Carro", "car"], ["Estrela", "star"], ["Coração", "heart"], ["Patinha", "paw"], ["Casa", "house"], ["Só o nome", ""]] as const).map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => parkText(value, icon) })) },
  defaults: {
    plate: "rounded", ask: "PRECISA SAIR? ME LIGUE", phone: "(11) 90000-0000", code: "chat", verso: "JÁ VOLTO", flip: false, width: 168, height: 66, ...PATTERN_DEFAULTS,
    colorA: "#FFC93C", colorB: "#1D1F27", colorC: "#1D1F27", colorP: "#FFDB7D",
  },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        plateField(["rounded", "ticket", "arch"], [100, 42]),
        { kind: "text", key: "ask", label: "Frase", placeholder: "PRECISA SAIR? ME LIGUE", most: 34 },
        { kind: "text", key: "phone", label: "Telefone com DDD", placeholder: "(11) 90000-0000", most: 20 },
        choice("code", "QR code", { chat: "Abre o WhatsApp", none: "Sem QR" }),
        { kind: "text", key: "verso", label: "Frase do verso", hint: "Vire a placa e o número some de vista.", placeholder: "JÁ VOLTO", most: 30 },
        { kind: "toggle", key: "flip", label: "Mostrar o verso", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Placa: ["#FFC93C", "#1D1F27", "#1D1F27", "#FFDB7D"], Noite: ["#2A2D37", "#FFFFFF", "#FFC93C", "#3C404D"], Uva: ["#4B2A9E", "#FFFFFF", "#FFC94D", "#6B47C4"], Azul: ["#1F4FA8", "#FFFFFF", "#9FD3EF", "#3E6BC0"], Claro: ["#F7F7F5", "#1D1F27", "#D6453D", "#E4E5EA"] }), color("colorA", "Placa e pé"), color("colorB", "Número e nome"), color("colorC", "Frase e filete")] },
    { label: "Medidas", fields: [field("width", "Largura", [130, 220, 1], "Até 168 mm o pé cabe na mesa de 180 mm."), field("height", "Altura", [54, 90, 1])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 90 }, objects: parkText(value, "car"), border: noBorder }),
  rename: renameBeside(66, 12),
  printNotes: [HEAT, "Confira o QR com a câmera, de fora do carro, antes de deixar no painel.", "Não deixe a placa onde ela atrapalhe a visão de quem dirige.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T] = [num(params, "width"), num(params, "height"), 3];
    const plate = plateOutline(String(params.plate), W, H);
    const foot = W * 0.72;
    const outline = unite(plate, [rect(-foot / 2, -H / 2 - 5, foot / 2, -H / 2 + 8)]);
    const link = params.code === "chat" ? chatLink(text(params, "phone")) : "";
    const arch = params.plate === "arch" ? H * 0.06 : 0;
    const side = H - 22 - arch * 2;
    const [left, right] = [-W / 2 + 10, W / 2 - 10];
    const qx = right - side / 2 - 1;
    const end = link ? qx - side / 2 - 6 : right;
    const [cx, cw] = [(left + end) / 2, end - left];
    const ask = phrase(UPPER(text(params, "ask")), cw, 12, cx, H / 2 - 12 - arch * 1.4);
    const number = write(phoneText(text(params, "phone")), cw, H * 0.27, cx, 0);
    const design = seated(design0, cw - 10, H * 0.19, cx, -H / 2 + 12.4);
    const drawn = designRegion(design);
    const kept = intersect(drawn, offset(plate, -2));
    const code = qrInk(link, side, qx, -arch, params, "b", "a");
    const inks = [...ask, ...number, ...code];
    const rim = subtract(subtract(offset(plate, -2), offset(plate, -3)), [rect(-foot / 2 - 1, -H, foot / 2 + 1, -H / 2 + 1.4)]);
    const print = printOn(offset(plate, -2.6), params, kept, inks);
    const slabs = clean([
      ...slate("Placa", "a", outline, T, [{ part: "Verso", color: "b", region: phrase(UPPER(text(params, "verso")), W - 30, H * 0.56) }]),
      { part: "Filete", color: "c", region: rim, z0: T, z1: T + 0.6 },
      { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
      { part: "Frase", color: "c", region: ask, z0: T, z1: T + 0.8 },
      { part: "Número", color: "b", region: [...number, ...code], z0: T, z1: T + 0.8 },
      ...paint("Nome", kept, T, T + 0.8, design),
    ] as Slab[]);
    const base = railBase(foot, T, -H / 2 - 5, "a", 46);
    return {
      objects: [{ name: "Placa", slabs, turn: on(params, "flip") ? 180 : 0, shiftZ: on(params, "flip") ? T : 0, tray: "placa" }, { ...base, slabs: clean(base.slabs), tray: "pé" }],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(params.code === "chat" && !link ? ["Escreva o telefone com DDD para o QR sair."] : []), ...(link && !qrContrast(params, "b", "a") ? [PALE] : []), ...(W > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: -H / 2 - 10,
      size: { width: W, height: H + 10, depth: 46 },
      largest: { width: W, height: H + 5 },
      flat: slabs,
    };
  },
};

// ---- Adaptador de porta-copos ----

const cupText = (value: string, icon: string) => pair(value, icon, 0, 56, 13, 13);

export const cupAdapter: StudioModel = {
  ...BASE,
  label: "Adaptador de porta-copos do carro",
  summary: "O copo térmico grande passa a caber no porta-copos de fábrica. Você dá as duas medidas.",
  elevation: 0.3,
  azimuth: -0.34,
  canvas: 90,
  maxNames: 4,
  presets: { size: 62, keep: () => false, own: named(cupText) },
  defaults: {
    car: 72, deep: 58, cup: 80, grip: 46, notch: 0, ribs: true, wall: 2, loose: 0.8, ghost: false, ...PATTERN_DEFAULTS,
    colorA: "#2E313C", colorB: "#FFFFFF", colorC: "#7A4FD0", colorP: "#9D7AE2",
  },
  groups: [
    {
      label: "Medidas",
      open: true,
      fields: [
        field("car", "Diâmetro do porta-copos", [60, 95, 0.5], "Por dentro, na parte mais estreita. Meça o do seu carro."),
        field("deep", "Profundidade do porta-copos", [35, 90, 1]),
        field("cup", "Diâmetro do fundo do copo", [64, 112, 0.5], "O copo de 1,18 L mais vendido tem uns 79 mm."),
        field("grip", "Altura que abraça o copo", [40, 80, 1]),
        field("notch", "Vão para a alça", [0, 45, 1], "0 deixa fechado. Use se a alça começa baixo."),
        { kind: "toggle", key: "ribs", label: "Nervuras de aperto", hint: "Seis filetes que tiram a folga no carro." },
        { kind: "toggle", key: "ghost", label: "Mostrar o copo", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorP"], { Carbono: ["#2E313C", "#FFFFFF", "#7A4FD0", "#9D7AE2"], Areia: ["#CDBBA0", "#4A3A28", "#F4EBDD", "#E4D5BD"], Rosa: ["#E9A8BC", "#FFFFFF", "#B7476E", "#CC6C8D"], Menta: ["#8CCDB9", "#1F5A4B", "#FFFFFF", "#D9F0E8"], Vermelho: ["#23252D", "#FFFFFF", "#C3272F", "#DB5A60"] }), color("colorA", "Adaptador"), color("colorC", "Placa"), color("colorB", "Nome")] },
    { label: "Ajuste", fields: [field("loose", "Folga do copo", [0.2, 2, 0.1]), field("wall", "Parede", [1.6, 3.6, 0.2])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 62 }, objects: cupText(value, "star"), border: noBorder }),
  rename: renameBeside(39, 13),
  printNotes: [HEAT, "Meça com o copo na mão. Se ficar em dúvida, imprima só os 10 mm de baixo para provar no carro.", "Confira se o copo alto não encosta no câmbio nem no freio de mão.", "Quatro paredes e 20% de preenchimento. " + NO_SUPPORT],
  build(design0, params): Built {
    const wall = num(params, "wall");
    const r1 = num(params, "car") / 2 - (on(params, "ribs") ? 1.1 : 0.4);
    const inner = (num(params, "cup") + num(params, "loose")) / 2;
    const r2 = inner + wall;
    const [deep, grip] = [num(params, "deep"), num(params, "grip")];
    const ring = (out: number, into: number) => subtract(circle(out * 2), circle(into * 2));
    // O cone liga um diâmetro ao outro em 45 graus, para imprimir sem suporte.
    const slope = Math.max(3, Math.abs(r2 - r1));
    const ledge = 3;
    const z1 = deep + slope;
    const top = z1 + ledge + grip;
    const notch = num(params, "notch") ? [rect(-num(params, "notch") / 2, 0, num(params, "notch") / 2, r2 * 2)] : [];
    const steps = Math.ceil(slope / 0.4);
    const ribs = on(params, "ribs") ? Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3 + 0.3; return circle(2.6, Math.cos(a) * (r1 - 0.3), Math.sin(a) * (r1 - 0.3)); }).flat() : [];
    const pw = Math.min(64, r2 * 1.36);
    const face = facade("Adaptador", "a", r2, pw, z1 + 1, top);
    const ph = face.high - 0.4;
    const slabs = clean([
      { part: "Adaptador", color: "a", region: circle((r1 - 1.4) * 2), z0: 0, z1: 0.6 },
      { part: "Adaptador", color: "a", region: circle((r1 - 0.7) * 2), z0: 0.6, z1: 1.2 },
      { part: "Adaptador", color: "a", region: circle(r1 * 2), z0: 1.2, z1: 2 },
      { part: "Adaptador", color: "a", region: unite(ring(r1, r1 - wall), ribs), z0: 2, z1: deep - 4 },
      { part: "Adaptador", color: "a", region: ring(r1, r1 - wall), z0: deep - 4, z1: deep },
      ...Array.from({ length: steps }, (_, i): Slab => { const r = r1 + ((r2 - r1) * (i + 1)) / steps; return { part: "Adaptador", color: "a", region: ring(Math.max(r, r1 + ((r2 - r1) * i) / steps), Math.min(r, r1 + ((r2 - r1) * i) / steps) - wall - 0.6), z0: deep + (slope * i) / steps, z1: deep + (slope * (i + 1)) / steps }; }),
      // O copo apoia num anel; no meio, a água que escorre tem para onde ir.
      { part: "Adaptador", color: "a", region: ring(r2, Math.min(inner, Math.max(r1, r2 - 2)) - 7), z0: z1, z1: z1 + ledge },
      { part: "Adaptador", color: "a", region: subtract(ring(r2, inner), notch), z0: z1 + ledge, z1: top - 1 },
      { part: "Adaptador", color: "a", region: subtract(ring(r2 - 0.4, inner + 0.5), notch), z0: top - 1, z1: top },
      ...face.slabs,
    ] as Slab[]);
    // O anel de apoio avança para dentro em 45 graus, por baixo.
    const shelf = Array.from({ length: 14 }, (_, i): Slab => ({ part: "Adaptador", color: "a", region: ring(Math.min(r1, r2) - wall + 0.4, Math.min(r1, r2) - wall - (i + 1) * 0.5), z0: z1 - 7 + i * 0.5, z1: z1 - 6.5 + i * 0.5 })).filter((slab) => slab.z0 >= 2);
    const plate = rr(pw, ph, 2);
    const design = seated(design0, pw - 9, ph - 5);
    const drawn = designRegion(design);
    const kept = intersect(drawn, [rect(-pw / 2 + 2.6, -ph / 2 + 1, pw / 2 - 2.6, ph / 2 - 1)]);
    const print = printOn(intersect(plate, [rect(-pw / 2 + 1.6, -ph, pw / 2 - 1.6, ph)]), params, kept);
    const center = face.floor + ph / 2 + 0.1;
    const cup = num(params, "cup") / 2;
    const mug: BuiltObject = { name: "Copo", lay: { y: -center + z1 + ledge, z: 0 }, slabs: [turnedPart("Copo", "#C9CED8", standing(crisp([[0.2, cup - 2], [2, cup], [90, cup + 1], [112, cup + 9], [205, cup + 12], [207, cup + 11]]))), turnedPart("Tampa", "#8D94A3", standing(crisp([[207, cup + 11], [216, cup + 10.4], [217, cup + 9], [217.1, 1]])))] };
    return {
      objects: [
        { name: "Placa do nome", slabs: slidingPlate(pw, ph, design, kept, print, params), shiftZ: -face.front + RAIL.loose * 0.6, tray: "placa" },
        { name: "Adaptador", slabs: [...slabs, ...clean(shelf)], lay: { y: -center, z: 0 }, tray: "corpo" },
      ],
      ghosts: on(params, "ghost") ? [mug] : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(num(params, "cup") > num(params, "car") + 34 ? ["O copo é bem mais largo que o porta-copos e pode tombar na curva. Aumente a profundidade."] : [])],
      ground: -center,
      size: { width: r2 * 2, height: top, depth: r2 * 2 + RAIL.thick + 1 },
      largest: { width: r2 * 2, height: r2 * 2 + 4 },
      flat: [{ part: "Placa", color: "c", region: plate, z0: 0, z1: 1 }, { part: "Estampa", color: "p", region: print, z0: 1, z1: 1.2 }, ...paint("Nome", kept, 1, 2, design)],
    };
  },
};

// ---- Suporte de capacete ----

const ARM = { wide: 26, half: 11, flange: 17, thick: 3 };
/** O braço visto de lado: atravessa a placa, sobe na ponta e se apoia nela por baixo. */
function armSide(depth: number, reach: number): Poly[] {
  const root = depth + 0.2;
  const bar = strokeLines([[[root, 0], [root + reach * 0.5, 3], [root + reach - 14, 9], [root + reach - 3, 17], [root + reach, 29]]], 15);
  const brace = [normalize([[root, 4], [root, -46], [root + 10, -44], [root + reach * 0.62, 0], [root + reach * 0.62, 8]])];
  const window = offset([normalize([[root + 9, -7.5], [root + 9, -31], [root + reach * 0.4, -5.4]])], -1.5);
  const outside = intersect(soft(subtract(unite(bar, brace), window), 2, 3), [rect(root, -80, 300, 80)]);
  return unite(outside, [rect(ARM.thick - 0.1, -ARM.half, root + 2, ARM.half), rect(0, -ARM.flange, ARM.thick, ARM.flange)]);
}
/** Capacete liso, só para a tela. */
function helmetGhost(y: number, z: number, hex: string): BuiltObject {
  const [a, b, c] = [118, 122, 142];
  const at = (phi: number, theta: number, k: number): [number, number, number] => [Math.sin(theta) * Math.cos(phi) * a * k, Math.sin(phi) * b * k + y, Math.cos(theta) * Math.cos(phi) * c * k + z];
  const ring = (phi: number, k: number) => Array.from({ length: 64 }, (_, i) => at(phi, (i / 64) * Math.PI * 2, k));
  const phis = Array.from({ length: 30 }, (_, i) => -0.92 + (i / 29) * (Math.PI / 2 + 0.92 - 0.02));
  const shell = stitch(phis.map((phi) => ring(phi, 1)), false);
  const glass = stitch(Array.from({ length: 33 }, (_, i) => { const theta = -1.16 + (i / 32) * 2.32; const cut = Math.abs(theta) > 0.9 ? 0.8 : 1; return [...Array.from({ length: 9 }, (_, j) => at((-0.2 + (j / 8) * 0.62) * cut, theta, 1.02)), ...Array.from({ length: 9 }, (_, j) => at((0.42 - (j / 8) * 0.62) * cut, theta, 0.97))]; }), false);
  return { name: "Capacete", slabs: [turnedPart("Casco", hex as "a", shell), turnedPart("Viseira", "#14161C", glass)] };
}
const riderText = (value: string, icon: string) => pair(value, icon, 0, 128, 24, 24);

export const helmetHook: StudioModel = {
  ...BASE,
  label: "Suporte de parede para capacete",
  summary: "Braço firme para o capacete, com o nome em destaque e ganchos para jaqueta, luva e chave.",
  elevation: 0.16,
  azimuth: -0.5,
  canvas: 180,
  maxNames: 3,
  presets: { size: 130, keep: () => false, own: ([["Raio", "bolt"], ["Estrela", "star"], ["Caveira", "skull"], ["Coroa", "crown"], ["Coração", "heart"], ["Só o nome", ""]] as const).map(([label, icon]) => ({ key: label, label, objects: ({ text: value }) => riderText(value, icon) })) },
  defaults: {
    plate: "rounded", line: "", extra: 2, reach: 120, width: 168, height: 104, depth: 6, clearance: 0.25, ghost: false, hang: "front", ...PATTERN_DEFAULTS,
    colorA: "#2A2D37", colorB: "#FFFFFF", colorC: "#D6453D", colorD: "#D6453D", colorP: "#3C404D",
  },
  groups: [
    {
      label: "Suporte",
      open: true,
      fields: [
        plateField(["rounded", "ticket", "colonial", "arch"], [100, 62]),
        { kind: "text", key: "line", label: "Linha de baixo", hint: "Deixe vazio para não sair.", placeholder: "DESDE 2019", most: 26 },
        choice("extra", "Ganchos do lado", { "2": "Dois", "0": "Nenhum" }, { hint: "Para jaqueta, luva ou chave." }),
        { kind: "toggle", key: "ghost", label: "Mostrar o capacete", hint: "Só na tela." },
      ],
    },
    { label: "Cores", open: true, fields: [moods(["colorA", "colorB", "colorC", "colorD", "colorP"], { Garagem: ["#2A2D37", "#FFFFFF", "#D6453D", "#D6453D", "#3C404D"], Laranja: ["#23252D", "#F4F4F2", "#F2762E", "#F2762E", "#383B46"], Uva: ["#2B2350", "#FFFFFF", "#7A4FD0", "#7A4FD0", "#40356F"], Verde: ["#1E2B25", "#F2F5EE", "#4FAE5B", "#4FAE5B", "#31453B"], Claro: ["#F4F4F2", "#1D1F27", "#1D1F27", "#1D1F27", "#DDDEE3"] }), color("colorA", "Placa"), color("colorB", "Nome"), color("colorC", "Filete e linha"), color("colorD", "Braço e ganchos")] },
    { label: "Medidas", fields: [field("reach", "Comprimento do braço", [90, 150, 1], "120 mm serve para capacete fechado."), field("width", "Largura da placa", [150, 220, 1]), field("height", "Altura da placa", [96, 150, 1]), field("depth", "Espessura da placa", [5, 9, 0.5]), field("clearance", "Folga do encaixe", [0.1, 0.6, 0.05])] },
    patternGroup(),
  ],
  defaultDesign: (_, value) => ({ format: { kind: "bar", size: 130 }, objects: riderText(value, "bolt"), border: noBorder }),
  rename: renameBeside(96, 24),
  printNotes: ["O braço entra por trás da placa antes de ela ir para a parede: a própria parede o trava.", "Quatro parafusos de 4 mm com bucha. Em drywall, use bucha própria para ele.", "O braço imprime deitado, com as camadas no sentido da força. PETG, 5 paredes e 40% de preenchimento.", "Pendure e solte devagar na primeira vez, com a mão por baixo.", NO_SUPPORT],
  build(design0, params): Built {
    const [W, H, T, reach] = [num(params, "width"), num(params, "height"), num(params, "depth"), num(params, "reach")];
    const loose = num(params, "clearance");
    const outline = plateOutline(String(params.plate), W, H);
    const row = -H / 2 + 46;
    const hole = (half: number, wide: number, high: number, y: number, x = 0) => rect(x - wide / 2 - half, y - high - half, x + wide / 2 + half, y + high + half);
    const rack = String(params.extra) === "0" ? [] : [-1, 1].map((side) => side * (W / 2 - 46));
    const line = UPPER(text(params, "line"));
    const inset = offset(outline, -10);
    const high = H / 2 - (params.plate === "colonial" ? 30 : params.plate === "arch" ? 34 : 13);
    const spots: Point[] = [[edgeAt(inset, high, -1), high], [edgeAt(inset, high, 1), high], [edgeAt(inset, row - 10, -1), row - 10], [edgeAt(inset, row - 10, 1), row - 10]];
    const cuts = [
      ...hangCuts({ hang: "front" } as Params, spots, T),
      { region: [hole(loose, ARM.wide, ARM.half, row), ...rack.map((x) => hole(loose, HOOK_WIDE, TANG.half, row, x))], from: 0, to: T },
      { region: [hole(0.3, ARM.wide, ARM.flange, row)], from: 0, to: ARM.thick + 0.1 },
      { region: rack.map((x) => hole(0.3, HOOK_WIDE, TANG.flange, row, x)), from: 0, to: TANG.thick + 0.1 },
    ];
    const slots = [hole(loose, ARM.wide, ARM.half, row), ...rack.map((x) => hole(loose, HOOK_WIDE, TANG.half, row, x))];
    const heads = spots.flatMap(([x, y]) => circle(11, x, y));
    const roof = params.plate === "colonial" || params.plate === "arch" ? 10 : 0;
    const [low, up] = [row + ARM.half + (line ? 14 : 4), H / 2 - 7 - roof];
    const motto = line ? write(line, W * 0.6, 6, 0, row + ARM.half + 7.6) : [];
    const design = filled(design0, W - 46, Math.min(34, up - low), 0, (low + up) / 2, 1.3);
    const drawn = designRegion(design);
    const kept = intersect(drawn, subtract(offset(outline, -3), heads));
    const rim = subtract(offset(outline, -2.6), offset(outline, -3.8));
    const print = printOn(subtract(offset(outline, -3.4), [...heads, ...offset(slots, 2)]), params, kept, motto);
    const plate = [
      ...clean(plateSlabs("Placa", "a", outline, T, cuts)),
      ...clean([
        { part: "Filete", color: "c", region: [...rim, ...motto], z0: T, z1: T + 0.8 },
        { part: "Estampa", color: "p", region: print, z0: T, z1: T + num(params, "patternHeight") },
        ...paint("Nome", kept, T, T + 1.2, design),
      ] as Slab[]),
    ];
    const lifted = (side: Poly[]) => side.map((poly) => ({ outer: poly.outer.map(([x, y]): Point => [x, y + row]), holes: poly.holes.map((ring) => ring.map(([x, y]): Point => [x, y + row])) }));
    const box = boundsOf(outline)!;
    const show = on(params, "ghost");
    return {
      objects: [{ name: "Placa", slabs: plate, tray: "placa" }, sideways("Braço", lifted(armSide(T, reach)), ARM.wide, 0, "d", "braço"), ...rack.map((x, i) => sideways(`Gancho ${i + 1}`, lifted(hookSide("curve", T)), HOOK_WIDE, x, "d", "braço"))],
      ghosts: show ? [helmetGhost(row - 100, 142 + T + 4, hexGhost(params))] : [],
      warnings: [...(drawn.length ? cutWarning(drawn, kept) : [EMPTY]), ...(W > 177 ? ["Passa da mesa de 180 mm. Use a de 256 mm."] : [])],
      ground: show ? row - 205 : Math.min(box.minY, row - 48),
      size: { width: W, height: H, depth: T + reach + 7 },
      largest: { width: W, height: H },
      flat: plate,
    };
  },
};
const hexGhost = (params: Params) => String(params.colorD);
