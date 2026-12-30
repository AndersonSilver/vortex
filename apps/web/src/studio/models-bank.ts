/** Cofrinho de bichinho com nome. O corpo é esculpido (forms.ts); a tampa de baixo é de rosca. */
import { carved, embossed, frontOf } from "./carved";
import { designRegion } from "./design";
import { BANK, BUDDIES, COATS, EXTRAS, EYES, type Spec } from "./forms";
import { area, intersect, offset, rect, subtract, transform, type Poly } from "./geometry";
import { choice, circle, clean, field, fitText, num, on, paint, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { LOBSTER } from "./models-mug";
import { bandSamples } from "./samples";

/** O desenho é feito para o cofrinho deste tamanho e cresce junto com ele. */
const DRAWN = 110;
const THREAD = { high: 20, depth: 1.2, pitch: 3.6, starts: 2 };

const specOf = (params: Params, part: string): Spec => {
  const kind = String(params.buddy);
  const base: Spec = { part, kind, height: num(params, "height") };
  // Só o que muda a parte: trocar o olho não refaz o corpo.
  if (part === "body") return { ...base, wall: num(params, "wall") };
  if (part === "coat") return { ...base, coat: String(params.coat) };
  if (part === "extra") return { ...base, extra: String(params.extra) };
  if (part === "pale") return { ...base, eyes: String(params.eyes), extra: params.extra === "flower" ? "flower" : "none" };
  return { ...base, eyes: String(params.eyes) };
};
const full = (spec: Spec): Spec => ({ eyes: "dot", extra: "none", coat: "none", wall: 2.6, ...spec });

export const piggyBank: StudioModel = {
  label: "Cofrinho com nome",
  summary: "Bichinho gordinho com nome na barriga, vão para moeda nas costas e tampa de rosca embaixo.",
  formats: null,
  usesBorder: false,
  elevation: 0.2,
  azimuth: -0.36,
  canvas: 220,
  maxNames: 4,
  presets: {
    size: 60,
    keep: () => false,
    own: bandSamples({ y: 0, width: 60, tall: 19, icons: [["heart", "Entre corações"], ["star", "Entre estrelas"]], lines: ["VIAGEM", "COFRE DA", "COFRE DO", "1º CARRO"] }),
  },
  defaults: {
    buddy: "pig", eyes: "dot", extra: "bow", coat: "none", height: DRAWN, wall: 2.6, raise: 1.4, clearance: 0.35, plug: true,
    colorA: "#F4A7B9", colorC: "#F9D3DB", colorD: "#1F1B24", colorE: "#7C3AED", colorB: "#FFFFFF", colorP: "#E2809A",
  },
  groups: [
    {
      label: "Bichinho",
      open: true,
      fields: [
        choice("buddy", "Qual bichinho", BUDDIES),
        choice("eyes", "Olhos", EYES),
        choice("extra", "Enfeite", EXTRAS),
        choice("coat", "Pelo", COATS, { hint: "Manchas e listras trocam de cor em quase toda camada: gastam mais tempo e filamento." }),
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "color", key: "colorA", label: "Corpo", hint: "O bichinho inteiro." },
        { kind: "color", key: "colorC", label: "Focinho e bochechas", hint: "E o lado de dentro das orelhas." },
        { kind: "color", key: "colorD", label: "Olhos e boca", hint: "Os traços do rosto." },
        { kind: "color", key: "colorB", label: "Nome", hint: "As letras da barriga." },
        { kind: "color", key: "colorE", label: "Enfeite", hint: "O laço, a coroa, o chapéu.", when: (params) => params.extra !== "none" },
        { kind: "color", key: "colorP", label: "Pelo", hint: "A barriguinha, as bolinhas, as manchas ou as listras.", when: (params) => params.coat !== "none" },
      ],
    },
    {
      label: "Medidas",
      open: true,
      fields: [
        field("height", "Altura do corpo", [90, 165, 1], "Sem contar orelhas e chapéu."),
        field("wall", "Parede", [2, 4, 0.2]),
        field("raise", "Altura do nome", [0.6, 2.4, 0.2], "Quanto as letras saem da barriga."),
      ],
    },
    {
      label: "Tampa de baixo",
      open: true,
      fields: [
        { kind: "toggle", key: "plug", label: "Incluir a tampa", hint: "Abre com uma moeda. Sem ela, o furo de baixo fica aberto." },
        field("clearance", "Folga da rosca", [0.15, 0.8, 0.05], "Dura para girar, aumente.", { when: (params) => on(params, "plug") }),
      ],
    },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "circle", size: 100 }, objects: [textAt(LOBSTER, text, 0, 0, fitText(text, 60, 19))], border: { enabled: false, width: 1.6 } }),
  printNotes: [
    "Imprime em pé, sem suporte por dentro: o teto do cofre é um cone. Ligue o suporte em árvore só se as orelhas ou o enfeite saírem com fio solto.",
    "Preenchimento de 10% e três paredes bastam.",
    "O vão tem 35 × 4,4 mm: passa qualquer moeda e nota dobrada.",
    "A tampa sai à parte, na mesma mesa. Imprima antes o Teste de encaixe e rosca e acerte a folga.",
  ],
  build(design, params) {
    const height = num(params, "height");
    const [scale, grow] = [height / BANK.tall, height / DRAWN];
    const middle = BANK.name * scale;
    const body = full(specOf(params, "body"));
    const slabs: Slab[] = [carved("Corpo", "a", "buddy", body, { cell: Math.max(0.9, 0.95 * Math.sqrt(grow)), storeys: 8 })];
    const [ring, low] = [BANK.hole + 0.15, THREAD.high - THREAD.depth];
    slabs.push({
      part: "Rosca",
      color: "a",
      region: subtract(circle(ring * 2), circle(low * 2)),
      z0: 0,
      z1: BANK.neck,
      thread: { side: "inner", wall: ring, low, high: THREAD.high, pitch: THREAD.pitch, starts: THREAD.starts },
    });
    const parts: [string, string, SlabColor][] = [
      ...(params.coat === "none" ? [] : [["coat", "Pelo", "p"] as [string, string, SlabColor]]),
      ["rosy", "Focinho e bochechas", "c"],
      ...(params.extra === "none" ? [] : [["extra", "Enfeite", "e"] as [string, string, SlabColor]]),
      ["dark", "Olhos e boca", "d"],
    ];
    const hasPale = params.eyes === "dot" || params.eyes === "lashes" || params.eyes === "wink" || params.buddy === "rabbit" || params.extra === "flower";
    if (hasPale) parts.push(["pale", "Brilho", "#FFFFFF" as SlabColor]);
    for (const [part, name, color] of parts) slabs.push(carved(name, color, "buddy", full(specOf(params, part)), { cell: part === "coat" ? 0.8 : 0.5, storeys: part === "coat" || part === "extra" ? 4 : 2, pieces: true }));

    // Na mesa do editor tudo aparece no tamanho de desenho.
    const small = (part: string) => full({ ...specOf(params, part), height: DRAWN });
    const drawnMiddle = (BANK.name * DRAWN) / BANK.tall;
    const seen = (part: string): Poly[] => transform(frontOf("buddy", small(part), part === "body" ? 1.6 : 0.9), 1, 0, 0, -drawnMiddle);
    const front = seen("body");
    const all = designRegion(design);
    const kept = intersect(all, intersect(offset(front, -5), [rect(-90, -drawnMiddle + 6, 90, 200)]));
    const warnings = area(all) - area(kept) > 1 ? ["Parte do desenho passa da frente do cofrinho e foi cortada. Diminua ou mude de lugar no editor."] : [];
    const names = paint("Nome", kept, 0, 1, design).filter((slab) => area(slab.region) > 0.5);
    slabs.push(...names.map((slab) => embossed(slab.part, slab.color, "buddy", body, transform(slab.region, grow, 0, 0, middle), num(params, "raise"))));

    const objects: BuiltObject[] = [{ name: `Cofrinho ${BUDDIES[params.buddy as keyof typeof BUDDIES] ?? ""}`.trim(), slabs, lay: { y: 0, z: 0 }, print: { layerHeight: 0.24 } }];
    if (on(params, "plug")) {
      const high = THREAD.high - num(params, "clearance");
      objects.push({
        name: "Tampa de rosca",
        hidden: true,
        print: { layerHeight: 0.24 },
        slabs: [
          { part: "Tampa", color: "a", region: circle(high * 2), z0: 0, z1: BANK.neck - 0.4, thread: { side: "outer", wall: 0, low: high - THREAD.depth, high, pitch: THREAD.pitch, starts: THREAD.starts } },
          { part: "Rasgo para a moeda", color: "a", region: [rect(-12.5, -1.5, 12.5, 1.5)], z0: -0.1, z1: 2.2, hole: true },
        ],
      });
    }
    return {
      objects,
      warnings,
      ground: 0,
      get size() {
        const box = frontBox(frontOf("buddy", small("body"), 1.6));
        const top = params.extra === "none" ? box.top : Math.max(box.top, frontBox(frontOf("buddy", small("extra"), 0.9)).top);
        return { width: box.width * grow, height: top * grow, depth: (params.buddy === "frog" ? 98 : 106) * scale };
      },
      flat: [
        { part: "Corpo", color: "a", region: front, z0: 0, z1: 1 },
        ...parts.map(([part, name, color], i): Slab => ({ part: name, color, region: seen(part), z0: 0, z1: 1.1 + i / 10 })),
        ...clean(names.map((slab) => ({ ...slab, z0: 2, z1: 3 }))),
      ],
    };
  },
};

function frontBox(polys: Poly[]) {
  let [left, right, top] = [0, 0, 0];
  for (const { outer } of polys) for (const [x, z] of outer) [left, right, top] = [Math.min(left, x), Math.max(right, x), Math.max(top, z)];
  return { width: right - left, top };
}
