/** Topo de bolo com bonequinhos: casal, família, aniversariante. Cada pessoa é montada na bancada. */
import { rr, sheet, soft } from "./bits";
import { designRegion, type DesignPreset } from "./design";
import { area, boundsOf, fitWidth, intersect, normalize, offset, rect, shape, subtract, transform, union, unite, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, num, on, paint, railBase, stroke, textAt, type Built, type Field, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER } from "./models-mug";
import { outlineOf, person, personFields, personOf, reliefOf, standing, type Layer } from "./people";

const CUT = "Parte do nome passa da faixa e foi cortada. Diminua no editor.";
const CLOTH = {
  white: ["Branco", "#FFFFFF"], black: ["Preto", "#23242C"], navy: ["Azul-marinho", "#24345F"], blue: ["Azul", "#3F7FD0"], sky: ["Azul-bebê", "#A9CDEB"], green: ["Verde", "#3F8F5E"], sage: ["Verde-sálvia", "#A3B899"],
  yellow: ["Amarelo", "#F3C13F"], orange: ["Laranja", "#EE8240"], red: ["Vermelho", "#C6313A"], wine: ["Vinho", "#7A2038"], pink: ["Rosa", "#EE8FB0"], blush: ["Rosé", "#EBC4BC"], lilac: ["Lilás", "#B79BDD"], purple: ["Roxo", "#6C3FD1"], beige: ["Bege", "#D9C2A0"],
} as const;
const cloth = (params: Params, key: string) => (CLOTH[String(params[key]) as keyof typeof CLOTH] ?? CLOTH.blue)[1] as SlabColor;
const colorNames = Object.fromEntries(Object.entries(CLOTH).map(([key, [name]]) => [key, name]));
const BACKS = { none: "Sem fundo", heart: "Coração", rings: "Alianças", arch: "Arco", circle: "Círculo" } as const;
/** Altura de um adulto. A mesa do editor tem os pés em y = 0. */
const TALL = 66;
const ROLES = [
  { at: "p1", name: "Primeira pessoa", kid: false, need: 1 },
  { at: "p2", name: "Segunda pessoa", kid: false, need: 2 },
  { at: "k1", name: "Criança 1", kid: true, need: 1 },
  { at: "k2", name: "Criança 2", kid: true, need: 2 },
  { at: "k3", name: "Criança 3", kid: true, need: 3 },
] as const;
const shown = (role: (typeof ROLES)[number], params: Params) => num(params, role.kid ? "kids" : "adults") >= role.need;
const roleGroup = (role: (typeof ROLES)[number]): StudioModel["groups"][number] => {
  const when = (params: Params) => shown(role, params);
  const fields: Field[] = [...personFields(role.at, role.kid ? "Criança" : "Pessoa", when), choice(`${role.at}Cloth`, "Cor da roupa", colorNames, { when }), choice(`${role.at}Detail`, "Cor do detalhe", colorNames, { when })];
  return { label: role.name, open: role.at === "p1" || role.at === "p2", fields: fields.map((item) => ({ ...item, label: item.label.replace(/^(Criança|Pessoa): (.)/, (_, __, first: string) => first.toUpperCase()) })) };
};
const who = (at: string, clothes: string, hair: string, tone: string, skin: string, color: string, detail: string, more: Params = {}): Params => ({ [`${at}Clothes`]: clothes, [`${at}Hair`]: hair, [`${at}Tone`]: tone, [`${at}Skin`]: skin, [`${at}Cloth`]: color, [`${at}Detail`]: detail, [`${at}Beard`]: false, [`${at}Glasses`]: false, ...more });

const caption = (label: string, make: (text: string) => string, small = ""): DesignPreset => ({
  key: label,
  label,
  objects: ({ text }) => captionOf(make(text), small),
});
const captionOf = (text: string, small: string) => (small ? [textAt(LOBSTER, text, 0, -8.5, fitText(text, 92, 14)), textAt(ANTON, small, 0, -19, fitText(small, 76, 5.4))] : [textAt(LOBSTER, text, 0, -10.5, fitText(text, 92, 17))]);

export const familyTopper: StudioModel = {
  label: "Topo de bolo com bonecos",
  summary: "Monte o casal ou a família: roupa, cabelo, pele, barba e óculos de cada pessoa, com nomes embaixo.",
  formats: null,
  usesBorder: false,
  styled: false,
  elevation: 0.05,
  azimuth: -0.3,
  canvas: 190,
  presets: {
    size: 110,
    keep: () => false,
    own: [caption("Só os nomes", (text) => text), caption("Com a data", (text) => text, "12 DE JUNHO DE 2027"), caption("Bodas", (text) => text, "BODAS DE PRATA"), caption("Noivado", (text) => text, "NOIVAMOS!"), caption("Família", (text) => `Família ${text}`), caption("Parabéns", (text) => text, "FELIZ ANIVERSÁRIO")],
  },
  defaults: {
    scene: "", adults: 2, kids: 0, back: "heart", mount: "stakes", height: 105, stakes: 60, depth: 2.4, relief: 0.4, hearts: true,
    ...who("p1", "suit", "side", "brown", "tan", "navy", "wine", { p1Beard: true }),
    ...who("p2", "bride", "wavy", "brown", "light", "white", "blush"),
    ...who("k1", "dress", "tails", "brown", "light", "pink", "white"),
    ...who("k2", "overall", "curly", "brown", "tan", "blue", "yellow"),
    ...who("k3", "casual", "short", "black", "tan", "green", "white"),
    colorA: "#FFFFFF", colorB: "#8A2840", colorC: "#F3C9CF", colorD: "#D4A23F",
  },
  groups: [
    {
      label: "Quem está no bolo",
      open: true,
      fields: [
        {
          kind: "mood", key: "scene", label: "Cenas prontas", hint: "Um ponto de partida. Depois mude cada pessoa.",
          options: [
            { key: "wedding", label: "Casamento", set: { adults: 2, kids: 0, back: "heart", colorA: "#FFFFFF", colorB: "#8A2840", colorC: "#F3C9CF", colorD: "#D4A23F", ...who("p1", "suit", "side", "brown", "tan", "navy", "wine", { p1Beard: true }), ...who("p2", "bride", "wavy", "brown", "light", "white", "blush") } },
            { key: "brides", label: "Duas noivas", set: { adults: 2, kids: 0, back: "arch", colorA: "#FFFFFF", colorB: "#5E7257", colorC: "#C9D6C1", colorD: "#D4A23F", ...who("p1", "bride", "bun", "black", "brown", "white", "sage"), ...who("p2", "bride", "long", "blond", "light", "white", "sage") } },
            { key: "grooms", label: "Dois noivos", set: { adults: 2, kids: 0, back: "rings", colorA: "#FFFFFF", colorB: "#24345F", colorC: "#C7D6EC", colorD: "#D4A23F", ...who("p1", "suit", "short", "black", "dark", "beige", "green"), ...who("p2", "suit", "side", "red", "light", "navy", "sky", { p2Beard: true }) } },
            { key: "family", label: "Família", set: { adults: 2, kids: 2, back: "circle", colorA: "#FFFFFF", colorB: "#3F5E8C", colorC: "#CFE3F3", colorD: "#F3C13F", ...who("p1", "casual", "short", "black", "brown", "green", "white", { p1Glasses: true }), ...who("p2", "dress", "curly", "black", "brown", "orange", "yellow"), ...who("k1", "dress", "tails", "black", "brown", "pink", "white"), ...who("k2", "overall", "afro", "black", "brown", "blue", "yellow") } },
            { key: "girl", label: "Aniversário dela", set: { adults: 0, kids: 1, back: "circle", colorA: "#FFFFFF", colorB: "#C2477A", colorC: "#FBD3E1", colorD: "#F3C13F", ...who("k1", "dress", "tails", "honey", "light", "pink", "purple") } },
            { key: "boy", label: "Aniversário dele", set: { adults: 0, kids: 1, back: "circle", colorA: "#FFFFFF", colorB: "#24528F", colorC: "#CBE3F7", colorD: "#F3C13F", ...who("k1", "overall", "curly", "brown", "tan", "blue", "yellow") } },
            { key: "silver", label: "Bodas", set: { adults: 2, kids: 0, back: "rings", colorA: "#FFFFFF", colorB: "#55565E", colorC: "#DADCE3", colorD: "#B9BCC6", ...who("p1", "suit", "bald", "gray", "tan", "black", "red", { p1Beard: true, p1Glasses: true }), ...who("p2", "gown", "bun", "gray", "light", "wine", "blush", { p2Glasses: true }) } },
          ],
        },
        field("adults", "Adultos", [0, 2, 1], undefined, { unit: "" }),
        field("kids", "Crianças", [0, 3, 1], undefined, { unit: "" }),
      ],
    },
    ...ROLES.map(roleGroup),
    {
      label: "Topo",
      open: true,
      fields: [
        choice("back", "Fundo", BACKS),
        { kind: "toggle", key: "hearts", label: "Corações em volta" },
        choice("mount", "Como fica no bolo", { stakes: "Palitos junto", base: "Base de mesa", none: "Só a placa" }),
        field("height", "Altura sem os palitos", [70, 180, 1]),
        field("stakes", "Comprimento dos palitos", [30, 90, 1], undefined, { when: (params) => params.mount === "stakes" }),
        field("depth", "Espessura da placa", [1.6, 4, 0.2]),
        field("relief", "Altura de cada camada", [0.2, 0.8, 0.1], "Roupa, rosto e cabelo sobem em degraus."),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Placa e faixa", hint: "O contorno das pessoas." },
        { kind: "color", key: "colorB", label: "Nomes", hint: "As letras da faixa." },
        { kind: "color", key: "colorC", label: "Fundo", hint: "Atrás das pessoas.", when: (params) => params.back !== "none" },
        { kind: "color", key: "colorD", label: "Filetes e corações", hint: "Dourado fica bonito." },
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: captionOf(text, ""), border: { enabled: false, width: 1.6 } }),
  printNotes: ["Imprime deitado, sem suporte, em camadas de cor. Com camada de 0,2 mm o rosto sai mais nítido.", "Use PLA ou PETG e lave antes. Entre o palito e o bolo, um canudo ou filme plástico evita o contato direto."],
  build(design, params): Built {
    const unit = TALL / 100;
    const cast = ROLES.filter((role) => shown(role, params)).map((role) => {
      const layers = person(personOf(params, role.at, cloth(params, `${role.at}Cloth`), cloth(params, `${role.at}Detail`)), role.kid);
      const box = boundsOf(layers.flatMap((layer) => layer.region))!;
      return { ...role, layers, half: Math.max(-box.minX, box.maxX) * unit };
    });
    if (!cast.length) return { objects: [], warnings: ["Escolha pelo menos uma pessoa."], ground: 0 };
    // Casal no meio, crianças nas pontas e entre os dois.
    const order = (() => {
      const [adults, kids] = [cast.filter((one) => !one.kid), cast.filter((one) => one.kid)];
      if (!adults.length) return kids;
      if (kids.length === 1) return adults.length > 1 ? [adults[0], kids[0], adults[1]] : [...adults, ...kids];
      return [kids[0], ...adults.slice(0, 1), ...(kids[2] ? [kids[2]] : []), ...adults.slice(1), kids[1]].filter(Boolean);
    })();
    const xs: number[] = [];
    order.forEach((one, i) => xs.push(i ? xs[i - 1] + (order[i - 1].half + one.half) * 0.84 : 0));
    const shift = (xs[0] - order[0].half + xs[xs.length - 1] + order[order.length - 1].half) / 2;
    const placed = order.map((one, i) => ({ kid: one.kid, layers: standing(one.layers, xs[i] - shift, 0, unit) }));
    // Quem está na frente recorta quem está atrás.
    const front = [...placed].sort((a, b) => Number(b.kid) - Number(a.kid));
    let covered: Poly[] = [];
    const visible: Layer[][] = front.map(({ layers }) => {
      const mine = layers.map((layer) => ({ ...layer, region: subtract(layer.region, offset(covered, 0.5)) })).filter((layer) => layer.region.length);
      covered = unite(covered, union(layers.flatMap((layer) => layer.region)));
      return mine;
    });
    const crowd = outlineOf(placed.flatMap(({ layers }) => layers), 2);
    const group = boundsOf(crowd)!;
    const top = group.maxY;

    // ---- Faixa ----
    const drawn = designRegion(design);
    const letters = boundsOf(drawn);
    // Com base, a faixa desce mais: o fim dela some dentro do rasgo.
    const low = Math.min(-18, (letters?.minY ?? -14) - 3.4) - (params.mount === "base" ? 5 : 0);
    const wide = Math.max(group.maxX - group.minX - 2, (letters ? Math.max(-letters.minX, letters.maxX) * 2 : 40) + 12);
    const bandH = 1 - low;
    const band = rr(wide, bandH, Math.min(6, bandH / 2 - 0.1), 0, (1 + low) / 2);
    const kept = intersect(drawn, offset(band, -1));

    // ---- Fundo ----
    const kind = String(params.back);
    const spread = Math.max(group.maxX - group.minX, 40);
    const back = (() => {
      if (kind === "heart") {
        const w = Math.max(spread * 1.3, 92);
        const heart = fitWidth(shape("heart"), w);
        const box = boundsOf(heart)!;
        return transform(heart, 1, 0, -(box.minX + box.maxX) / 2, -box.minY - 16 - (w - 92) * 0.12);
      }
      if (kind === "circle") return circle(Math.max(spread * 1.12, top * 1.24), 0, top * 0.5);
      if (kind === "arch") return unite(circle(spread * 1.02, 0, Math.max(top + 5 - spread * 0.51, 0)), [rect(-spread * 0.51, -4, spread * 0.51, Math.max(top + 5 - spread * 0.51, 0))]);
      if (kind === "rings") {
        const r = Math.max(top * 0.56, spread * 0.36);
        return [-1, 1].flatMap((side) => circle(r * 2, side * r * 0.62, top * 0.5)).reduce<Poly[]>((all, poly) => unite(all, [poly]), []);
      }
      return [];
    })();
    const behind = intersect(back, [rect(-200, low + 3, 200, 300)]);
    const edge = kind === "rings"
      ? [-1, 1].flatMap((side) => { const r = Math.max(top * 0.56, spread * 0.36); return subtract(circle(r * 2 - 2, side * r * 0.62, top * 0.5), circle(r * 2 - 6, side * r * 0.62, top * 0.5)); }).reduce<Poly[]>((all, poly) => unite(all, [poly]), [])
      : subtract(offset(behind, -1.4), offset(behind, -2.6));
    const free = subtract(offset(behind, -4), unite(offset(crowd, 1), offset(band, 1)));
    const marks = on(params, "hearts") && behind.length
      ? [[-0.36, 0.86, 6], [0.36, 0.86, 6], [-0.42, 0.66, 4.4], [0.42, 0.66, 4.4], [0, 1.1, 7], [-0.2, 1.02, 4.4], [0.2, 1.02, 4.4], [-0.46, 0.45, 5], [0.46, 0.45, 5]].flatMap(([x, y, size]) => {
          const box = boundsOf(behind)!;
          const heart = transform(shape("heart"), size, 0, x * (box.maxX - box.minX), y * top);
          return area(subtract(heart, free)) < 0.05 ? heart : [];
        })
      : [];

    // ---- Montagem ----
    const T = num(params, "depth");
    const rise = num(params, "relief");
    const full = boundsOf([...crowd, ...band, ...behind])!;
    const scale = num(params, "height") / (full.maxY - full.minY);
    const sized = (region: Poly[]) => transform(region, scale, 0, 0, 0);
    const stakes = params.mount === "stakes"
      ? [-1, 1].map((side) => { const x = side * Math.min(wide * 0.3, 32) * scale; const end = (low + 2) * scale - num(params, "stakes"); return normalize([[x - 2.1, (low + 6) * scale], [x + 2.1, (low + 6) * scale], [x + 2.1, end + 7], [x, end], [x - 2.1, end + 7]]); })
      : [];
    const body = unite(soft(sized(unite(crowd, unite(band, behind))), 0.6), stakes);
    const plateTop = T + (behind.length ? 0.6 : 0);
    const white = sized(unite(crowd, band));
    const slabs = clean([
      ...sheet("Placa", behind.length ? "c" : "a", body, 0, T, { edge: 0 }),
      ...(behind.length ? [{ part: "Contorno", color: "a" as SlabColor, region: white, z0: T, z1: plateTop }] : []),
      { part: "Filete", color: "d", region: sized(subtract(edge, unite(offset(crowd, 0.6), offset(band, 0.6)))), z0: T, z1: T + 0.6 },
      { part: "Corações", color: "d", region: sized(marks), z0: T, z1: T + 0.6 },
      { part: "Filete da faixa", color: "d", region: sized(subtract(stroke(offset(band, -1.5), 0.7), offset(kept, 0.7))), z0: plateTop, z1: plateTop + 0.4 },
      ...visible.flatMap((layers) => reliefOf(layers.map((layer) => ({ ...layer, region: sized(layer.region) })), plateTop, rise)),
      ...paint("Nomes", sized(kept), plateTop, plateTop + 0.8, { ...design, objects: design.objects.map((object) => ({ ...object, x: object.x * scale, y: object.y * scale, size: object.size * scale })) }),
    ] as Slab[]);
    const floor = full.minY * scale;
    const based = params.mount === "base";
    const down = params.mount === "stakes" ? (low + 2) * scale - num(params, "stakes") : floor;
    const flatWide = boundsOf(intersect(sized(band), [rect(-300, floor - 1, 300, floor + 5)]))!;
    return {
      objects: [{ name: "Topo de bolo", slabs, print: { thinWalls: true } }, ...(based ? [railBase(flatWide.maxX - flatWide.minX, T, floor, "a", 44)] : [])],
      warnings: area(drawn) - area(kept) > 1 ? [CUT] : [],
      ground: based ? floor - 5 : down,
      size: { width: (full.maxX - full.minX) * scale, height: num(params, "height") + (floor - down) + (based ? 5 : 0), depth: based ? 44 : plateTop + 6 * rise },
      flat: slabs.map((slab) => ({ ...slab, region: transform(slab.region, 1 / scale, 0, 0, 0) })),
    };
  },
};
