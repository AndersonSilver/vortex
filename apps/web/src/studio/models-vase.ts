/**
 * Vasos esculpidos. O desenho de cada um está no vases.ts; aqui entram o tamanho, a parede, o dreno
 * e o nome, que sai em relevo acompanhando a superfície da frente.
 */
import type { PreviewTemplate } from "@vortex/shared";
import { designRegion } from "./design";
import { area, intersect, subtract, transform, type Poly } from "./geometry";
import { field, num, on, paint, type Built, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { shade } from "./models-mug";
import type { Shell } from "./mug";
import { sculpture, type Sculpture } from "./sculptor";
import { contours } from "./skins";
import { VASES, type Vase, type VaseKey } from "./vases";

const drawn = new Map<VaseKey, Vase>();
const vaseOf = (key: VaseKey): Vase => {
  if (!drawn.has(key)) drawn.set(key, VASES[key]());
  return drawn.get(key)!;
};

/** A mesma malha em outro tamanho. */
const scaled = ({ points, faces, normals }: Shell, scale: number): Shell => ({ points: Float32Array.from(points, (value) => value * scale), faces, normals });

/** Impressão digital do desenho, para não refazer o relevo quando só a cor muda. */
const mark = (region: Poly[]) => region.map((poly) => [poly.outer, ...poly.holes].map((ring) => `${ring.length}:${ring[0]}:${ring[ring.length >> 1]}`).join()).join("|");

// ---- Desenho plano ----

interface Portrait {
  outline: Poly[];
  /** Do mais escuro para o mais claro: quanto escurece a cor e onde. */
  tones: { factor: number; region: Poly[] }[];
}
const portraits = new Map<VaseKey, Portrait>();

/** O vaso visto de frente, em tons, para a mesa do editor. No tamanho de desenho. */
function portraitOf(key: VaseKey): Portrait {
  const ready = portraits.get(key);
  if (ready) return ready;
  const { body, box } = vaseOf(key);
  const cell = 1.2;
  const [left, low] = [box.x[0] - 2, -2];
  const columns = Math.ceil((box.x[1] - left) / cell) + 3;
  const rows = Math.ceil((box.z[1] - low) / cell) + 3;
  const depth = new Float32Array(columns * rows);
  const light = new Float32Array(columns * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const [x, z] = [left + i * cell, low + j * cell];
      let nearest = Infinity;
      let lit = 0;
      let hit = false;
      for (let y = box.y[0] - 2; y < box.y[1]; ) {
        const d = z < 0 ? Math.max(body(x, y, 0), -z) : body(x, y, z);
        nearest = Math.min(nearest, d);
        if (d < 0.08 && !hit) {
          hit = true;
          const e = 0.5;
          const n = [body(x + e, y, z) - d, body(x, y + e, z) - d, body(x, y, z + e) - d];
          const size = Math.hypot(...n) || 1;
          lit = 0.5 + 0.5 * ((n[0] * -0.46 + n[1] * -0.6 + n[2] * 0.65) / size);
        }
        if (nearest < -1.2) break;
        y += Math.max(0.5, Math.abs(d) * 0.95);
      }
      depth[j * columns + i] = nearest;
      light[j * columns + i] = lit;
    }
  }
  const at = (grid: Float32Array) => (x: number, z: number) => grid[Math.round((z - low) / cell) * columns + Math.round((x - left) / cell)];
  const [near, bright] = [at(depth), at(light)];
  const trace = (value: (x: number, z: number) => number) => contours(value, [left, left + (columns - 1) * cell], [low, low + (rows - 1) * cell], cell);
  const made: Portrait = {
    outline: trace((x, z) => -near(x, z)),
    tones: [
      [0.5, 0.82],
      [0.68, 0.91],
      [0.82, 1],
    ].map(([level, factor]) => ({ factor, region: trace((x, z) => Math.min(-near(x, z) + 0.2, (bright(x, z) - level) * 6)) })),
  };
  portraits.set(key, made);
  return made;
}

// ---- Modelos ----

interface Entry {
  label: string;
  summary: string;
  /** Altura no tamanho de desenho. */
  tall: number;
  /** Altura com que abre, quando a de desenho passa da mesa de 180 mm. */
  opens?: number;
  color: string;
  /** Tem parte no ar que pede suporte. */
  support?: string;
  azimuth?: number;
}

function vase(key: VaseKey, entry: Entry): StudioModel {
  const scaleOf = (params: Params) => num(params, "height") / entry.tall;
  return {
    label: entry.label,
    summary: entry.summary,
    formats: null,
    usesBorder: false,
    elevation: 0.34,
    azimuth: entry.azimuth ?? -0.42,
    canvas: 260,
    maxNames: 4,
    defaults: { height: entry.opens ?? Math.round(entry.tall), wall: 2.4, floor: 3, drain: false, raise: 1.2, colorA: entry.color, colorB: "#F4F1EA" },
    groups: [
      {
        label: "Tamanho",
        open: true,
        fields: [field("height", "Altura total", [50, 220, 1], "A largura acompanha, sem deformar.")],
      },
      {
        label: "Uso",
        open: true,
        fields: [
          { kind: "toggle", key: "drain", label: "Furos no fundo", hint: "Para plantar direto na terra. Sem eles, serve para flores secas ou para esconder outro vaso." },
          field("wall", "Parede", [1.6, 5, 0.2]),
          field("floor", "Fundo", [2, 8, 0.5]),
        ],
      },
      { label: "Nome", fields: [field("raise", "Altura do relevo", [0.6, 3, 0.2], "Escreva em Criar seu design. O nome sai na frente e acompanha a curva do vaso.")] },
      {
        label: "Cores",
        open: true,
        fields: [
          { kind: "color", key: "colorA", label: "Vaso", hint: "A peça inteira" },
          { kind: "color", key: "colorB", label: "Nome", hint: "Só se houver desenho" },
        ],
      },
    ],
    defaultDesign: () => ({ format: { kind: "circle", size: 100 }, objects: [], border: { enabled: false, width: 1.6 } }),
    build: (design, params): Built => {
      const scale = scaleOf(params);
      const middle = vaseOf(key).name.z * scale;
      // Em passos de décimo, no tamanho de desenho: é o que a memória da tela distingue.
      const [wall, floor, drain] = [num(params, "wall") / scale, num(params, "floor") / scale, on(params, "drain") ? 1 / scale : 0];
      const body = sculpture({ kind: "body", key, wall: Number(wall.toFixed(1)), floor: Number(floor.toFixed(1)), drain: Number(drain.toFixed(1)) });
      // A malha é cara: só é pedida por quem for mostrar ou medir a peça.
      const shellOf = (piece: Sculpture, factor: number) => ({
        shell: (fine: boolean) => scaled(fine ? piece.exact() : piece.shown(), factor),
        ready: piece.ready,
        pending: piece.pending,
        order: piece.order,
      });

      const warnings: string[] = [];
      const { outline, tones } = portraitOf(key);
      const place = (polys: Poly[]) => transform(polys, scale, 0, 0, -middle);
      const front = place(outline);
      const all = designRegion(design);
      const kept = intersect(all, front);
      if (area(subtract(all, kept)) > 1) warnings.push("Parte do desenho passa da frente do vaso e foi cortada. Diminua ou mude de lugar no editor.");
      const height = num(params, "raise");
      const names = paint("Nome", kept, 0, height, design).filter((slab) => area(slab.region) > 0.5);

      const slabs: Slab[] = [
        {
          part: "Vaso",
          color: "a",
          region: [],
          z0: 0,
          z1: 1,
          ...shellOf(body, scale),
        },
        ...names.map((slab): Slab => {
          const region = transform(slab.region, 1, 0, 0, middle);
          return { part: slab.part, color: slab.color, region: [], z0: 1, z1: 2, ...shellOf(sculpture({ kind: "relief", key, scale: Number(scale.toFixed(4)), region, height }, mark(region)), 1) };
        }),
      ];
      const base = String(params.colorA);
      return {
        objects: [{ name: entry.label, slabs, lay: { y: 0, z: 0 }, support: Boolean(entry.support) }],
        warnings,
        ground: 0,
        get size() {
          const [width, depth, height] = body.size();
          return { width: width * scale, height: height * scale, depth: depth * scale };
        },
        flat: [
          { part: "Vaso", color: shade(base, 0.7), region: front, z0: 0, z1: 1 },
          ...tones.map((tone, i): Slab => ({ part: "Vaso", color: tone.factor === 1 ? "a" : (shade(base, tone.factor) as SlabColor), region: place(tone.region), z0: 0, z1: 1 + (i + 1) / 10 })),
          ...names.map((slab) => ({ ...slab, z0: 2, z1: 3 })),
        ],
      };
    },
    printNotes: [
      entry.support ? `Suporte ligado no arquivo: ${entry.support}. Use o tipo árvore, que sai mais fácil.` : "Imprime em pé, sem suporte.",
      "Preenchimento de 10% a 15% basta: a forma já é firme. Três paredes deixam o vaso mais resistente à água.",
      "Impressão em camadas pode vazar. Para água, use um copo por dentro ou passe verniz no vão.",
    ],
  };
}

const CREAM = "#EFE6D6";
const STONE = "#8E9196";
const CLAY = "#C4714B";
const SAGE = "#8FA58A";
const NIGHT = "#3C3F46";
const SAND = "#D8BE98";
const SEA = "#4F8290";

export const VASE_MODELS = {
  vase_nautilus: vase("vase_nautilus", { label: "Vaso náutilo", summary: "Concha em espiral que sobe e vira a boca do vaso.", tall: 122, color: CREAM, support: "a barriga da espiral fica no ar" }),
  vase_ribbon: vase("vase_ribbon", { label: "Vaso redemoinho", summary: "Ampulheta de dobras que giram da base à boca.", tall: 128, color: SAGE }),
  vase_dunes: vase("vase_dunes", { label: "Vaso dunas", summary: "Lâminas onduladas, como areia no vento.", tall: 127, color: SAND }),
  vase_basalt: vase("vase_basalt", { label: "Vaso basalto", summary: "Colunas de pedra em alturas diferentes, torcendo ao subir.", tall: 128, color: NIGHT }),
  vase_origami: vase("vase_origami", { label: "Vaso origami", summary: "Facetas planas, como papel dobrado.", tall: 123, color: CLAY }),
  vase_rock: vase("vase_rock", { label: "Vaso rocha partida", summary: "Placas de pedra, cada uma um pouco fora do lugar.", tall: 128, color: STONE }),
  vase_crystals: vase("vase_crystals", { label: "Vaso drusa", summary: "Pontas de cristal brotando em volta da boca.", tall: 122, color: "#8A6FC0" }),
  vase_artichoke: vase("vase_artichoke", { label: "Vaso alcachofra", summary: "Folhas carnudas em fileiras, abertas na ponta.", tall: 126, color: SAGE }),
  vase_shell: vase("vase_shell", { label: "Vaso babado", summary: "Taça de gomos que se abre em onda, mais alta atrás.", tall: 107, color: CREAM }),
  vase_stones: vase("vase_stones", { label: "Vaso seixos", summary: "Pedras de rio empilhadas em equilíbrio.", tall: 125, color: STONE }),
  vase_stump: vase("vase_stump", { label: "Vaso toco", summary: "Tronco com casca, raízes e galhos cortados.", tall: 127, color: "#8A6242" }),
  vase_pineapple: vase("vase_pineapple", { label: "Vaso abacaxi", summary: "Casca de gomos com a coroa de folhas na boca.", tall: 132, color: "#E0AE3F" }),
  vase_turtle: vase("vase_turtle", { label: "Vaso tartaruga", summary: "Tartaruga marinha com a planta no casco.", tall: 67, opens: 60, color: SEA, support: "a cabeça e a beirada do casco ficam no ar" }),
  vase_owl: vase("vase_owl", { label: "Vaso coruja", summary: "Coruja de olhos grandes, coberta de penas.", tall: 145, color: CLAY }),
  vase_octopus: vase("vase_octopus", { label: "Vaso polvo", summary: "A cabeça é o vaso e os oito braços se espalham na mesa.", tall: 120, opens: 92, color: "#B5533C" }),
  vase_elephant: vase("vase_elephant", { label: "Vaso elefante", summary: "Elefante sentado, de orelhas abertas.", tall: 119, color: STONE, support: "as presas e a barra das orelhas ficam no ar" }),
  vase_snake: vase("vase_snake", { label: "Vaso cobra", summary: "Cobra enrolada, com escamas, de cabeça na boca do vaso.", tall: 120, color: "#5F7A4A", support: "a cabeça fica no ar" }),
  vase_armadillo: vase("vase_armadillo", { label: "Vaso tatu", summary: "Tatu de perfil, com o casco em cintas.", tall: 74, opens: 62, color: SAND, support: "o focinho e o rabo ficam no ar" }),
  vase_whale: vase("vase_whale", { label: "Vaso baleia", summary: "As flores saem pelo respiro, como o esguicho.", tall: 95, opens: 84, color: SEA, support: "o queixo e a cauda ficam no ar" }),
  vase_capybara: vase("vase_capybara", { label: "Vaso capivara", summary: "Capivara deitada, com a tangerina na cabeça.", tall: 110, color: "#A5744A", support: "o focinho fica no ar" }),
  vase_cat: vase("vase_cat", { label: "Vaso gato", summary: "Gato sentado, com o rabo em volta dos pés.", tall: 138, color: NIGHT }),
  vase_castle: vase("vase_castle", { label: "Vaso castelo", summary: "Quatro torres, ameias e portão com grade.", tall: 116, color: STONE }),
  vase_padlock: vase("vase_padlock", { label: "Vaso cadeado", summary: "Cadeado antigo, com as flores passando pela alça.", tall: 142, color: "#7A5A3A", support: "o arco da alça fica no ar" }),
  vase_camera: vase("vase_camera", { label: "Vaso câmera", summary: "Câmera de filme com a boca saindo do visor.", tall: 106, color: NIGHT, support: "a lente fica no ar" }),
  vase_helmet: vase("vase_helmet", { label: "Vaso escafandro", summary: "Capacete de mergulho com vigias e parafusos.", tall: 114, color: "#B0793C", support: "as vigias ficam no ar" }),
  vase_teapot: vase("vase_teapot", { label: "Vaso bule", summary: "Bule de gomos torcidos, com bico e alça em curva.", tall: 121, opens: 108, color: CREAM, support: "a alça e o bico ficam no ar" }),
  vase_robot: vase("vase_robot", { label: "Vaso robô", summary: "Robô de brinquedo: a planta é o cabelo.", tall: 146, color: "#7FA8B8", support: "a tela, as mãos e o queixo ficam no ar" }),
} satisfies Partial<Record<PreviewTemplate, StudioModel>>;
