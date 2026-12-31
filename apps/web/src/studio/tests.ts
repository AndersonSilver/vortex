/**
 * Arquivos de teste: peças pequenas para acertar a impressora antes de imprimir as de verdade. As
 * marcas são medidas, então aqui não há o que personalizar.
 */
import { normalize, subtract, transform, type Point, type Poly } from "./geometry";
import { rr, word } from "./bits";
import { circle, clean, COLORS, NUMBER_FONT, type Built, type BuiltObject, type Params } from "./model-kit";

export interface TestFile {
  key: string;
  name: string;
  description: string;
  /** Como ler o resultado. */
  how: string[];
  /** Modelo do estúdio, quando o teste é um deles e tem medidas para ajustar. */
  model?: string;
  build?: () => Built;
  params: Params;
  view: { elevation: number; azimuth: number };
}

const box = (w: number, h: number, x = 0, y = 0): Poly[] => transform([normalize([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as Point[])], 1, 0, x, y);
const label = (text: string, w: number, h: number, x: number, y: number) => word(NUMBER_FONT, text, w, h, x, y);
const flat = { y: 0, z: 0 };
const comma = (value: number, digits = 1) => value.toFixed(digits).replace(".", ",");
const made = (objects: BuiltObject[]): Built => ({ objects, warnings: [], ground: 0 });

/** Cubo de 20 mm com os eixos gravados em cima, onde não atrapalham a medida. */
function cube(): Built {
  const arrow = (degrees: number, x: number, y: number) => transform([normalize([[-3.4, -0.5], [1.2, -0.5], [1.2, -1.7], [3.4, 0], [1.2, 1.7], [1.2, 0.5], [-3.4, 0.5]] as Point[])], 1, degrees, x, y);
  const engraved = [...label("X", 4.4, 5, -4.6, -5), ...arrow(0, 3.2, -5), ...label("Y", 4.4, 5, -5, 5), ...arrow(90, 4, 4.4)];
  return made([
    {
      name: "Cubo",
      slabs: clean([
        { part: "Cubo", color: "a", region: box(20, 20), z0: 0, z1: 19.2 },
        { part: "Cubo", color: "a", region: subtract(box(20, 20), engraved), z0: 19.2, z1: 20 },
      ]),
      lay: flat,
    },
  ]);
}

const STEP = 5;
const TICKS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

/** Régua de vernier: os dentes de uma cor andam 0,1 mm a cada passo em relação aos da outra. */
function vernier(): Built {
  const scale = (color: 0 | 1) => TICKS.flatMap((n) => box(1.2, n === 0 ? 8 : 5.4, n * (STEP + color * 0.1), color ? (n === 0 ? 4 : 2.7) : n === 0 ? -4 : -2.7));
  const side = (polys: Poly[], turned: boolean) => (turned ? transform(polys, 1, 90, -36, 5) : transform(polys, 1, 0, 0, -30));
  const both = (color: 0 | 1) => [...side(scale(color), false), ...side(scale(color), true)];
  // Um L: a régua deitada mede o eixo X e a em pé, o Y.
  const plate = [...rr(94, 24, 4, -4, -30), ...rr(24, 84, 4, -39, 0)];
  const names = [...label("X", 6, 7, 36, -30), ...label("Y", 6, 7, -36, 37)];
  return made([
    {
      name: "Alinhamento",
      slabs: clean([
        { part: "Placa", color: "a", region: rr(94, 24, 4, -4, -30), z0: 0, z1: 1.2 },
        { part: "Placa", color: "a", region: subtract([plate[1]], rr(94, 24, 4, -4, -30)), z0: 0, z1: 1.2 },
        { part: "Escala 1", color: "c", region: [...both(0), ...names], z0: 1.2, z1: 1.8 },
        { part: "Escala 2", color: "b", region: both(1), z0: 1.2, z1: 1.8 },
      ]),
      lay: flat,
    },
  ]);
}

const WIDTHS = [0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2];
const HEIGHTS = [3, 4, 5, 6, 8];

/** Traços, vãos e letras cada vez menores. */
function thin(): Built {
  const at = (index: number) => -39 + index * 13;
  const raised = WIDTHS.flatMap((width, i) => [...box(width, 20, at(i), 20), ...label(comma(width), 9, 3.6, at(i), 5.4)]);
  const gaps = WIDTHS.flatMap((width, i) => [...box(3, 14, at(i) - 1.5 - width / 2, -8), ...box(3, 14, at(i) + 1.5 + width / 2, -8)]);
  let x = -42;
  const letters = HEIGHTS.flatMap((height) => {
    const w = height * 2.7;
    const polys = label("Abc", w, height, x + w / 2, -23);
    x += w + 3;
    return polys;
  });
  return made([
    {
      name: "Detalhe mínimo",
      slabs: clean([
        { part: "Placa", color: "a", region: rr(98, 66, 4, 0, 1), z0: 0, z1: 1.6 },
        { part: "Relevo", color: "b", region: [...raised, ...gaps, ...letters], z0: 1.6, z1: 2.6 },
      ]),
      lay: flat,
    },
  ]);
}

const ANGLES = [30, 40, 50, 60, 70];

/** Cones de boca para cima: até que inclinação a parede sai lisa sem suporte. */
function slopes(): Built {
  const [base, tall] = [5, 6];
  const tops = ANGLES.map((angle) => base + tall * Math.tan((angle * Math.PI) / 180));
  const wide = tops.reduce((sum, top) => sum + top * 2 + 4, -4);
  return made(
    ANGLES.map((angle, index): BuiltObject => {
      const top = tops[index];
      return {
        name: `${angle} graus`,
        slabs: clean([
          { part: "Cone", color: "a", region: circle(base * 2), z0: 0, z1: 2 },
          { part: "Cone", color: "a", region: circle(base * 2), z0: 2, z1: 2 + tall, taper: top / base },
          { part: "Cone", color: "a", region: circle(top * 2), z0: 2 + tall, z1: 4 + tall },
          { part: "Número", color: "b", region: label(String(angle), top * 1.1, top * 0.9, 0, 0), z0: 4 + tall, z1: 4.8 + tall },
        ]),
        lay: flat,
        shiftX: -wide / 2 + top + tops.slice(0, index).reduce((sum, other) => sum + other * 2 + 4, 0),
      };
    }),
  );
}

/** Cinco quadrados de uma camada só, ligados por um fio, do tamanho da mesa pequena. */
function firstLayer(): Built {
  const far = 65;
  const spots: Point[] = [[-far, -far], [far, -far], [0, 0], [-far, far], [far, far]];
  const squares = spots.flatMap(([x, y]) => rr(30, 30, 3, x, y));
  const link = (degrees: number) => transform(box(far * 2.83, 1.6), 1, degrees, 0, 0);
  const cross = subtract([...link(45)], squares);
  const other = subtract(subtract([...link(-45)], squares), link(45));
  return made([
    {
      name: "Primeira camada",
      slabs: clean([
        { part: "Quadrados", color: "a", region: squares, z0: 0, z1: 0.2 },
        { part: "Quadrados", color: "a", region: cross, z0: 0, z1: 0.2 },
        { part: "Quadrados", color: "a", region: other, z0: 0, z1: 0.2 },
      ]),
      lay: flat,
    },
  ]);
}

const params: Params = { ...COLORS, colorC: "#22232B" };

export const TESTS: TestFile[] = [
  {
    key: "encaixe-e-rosca",
    name: "Encaixe e rosca",
    description: "Cinco furos com folgas de 0,1 a 0,5 mm, um pino e um parafuso com porca.",
    how: ["A menor folga em que o pino entra sem força é a sua.", "Use esse número nas caixas, tampas e peças de encaixe."],
    model: "teste-de-encaixe-e-rosca",
    params,
    view: { elevation: 0.7, azimuth: 0 },
  },
  {
    key: "alinhamento-de-cores",
    name: "Alinhamento de cores",
    description: "Duas réguas em duas cores que mostram, em décimos de milímetro, se uma cor sai fora do lugar da outra.",
    how: ["Ache o par de traços que está alinhado. No meio, está certo.", "Cada traço para o lado é 0,1 mm de desvio naquele eixo.", "Desvio de 0,2 mm ou mais: refaça a calibração da impressora."],
    build: vernier,
    params: { ...params, colorA: "#F4F4F2", colorB: "#7B3FE4" },
    view: { elevation: 1.1, azimuth: 0 },
  },
  {
    key: "cubo-de-20-mm",
    name: "Cubo de 20 mm",
    description: "O clássico para conferir medida: 20 mm certos em X, Y e Z.",
    how: ["Meça com paquímetro no meio de cada lado, longe da primeira camada.", "Até 0,1 mm de diferença é normal.", "X e Y sempre maiores: diminua o fluxo do filamento."],
    build: cube,
    params,
    view: { elevation: 0.55, azimuth: -0.6 },
  },
  {
    key: "detalhe-minimo",
    name: "Detalhe mínimo",
    description: "Traços e vãos de 0,3 a 1,2 mm e letras de 3 a 8 mm de altura.",
    how: ["O traço mais fino que saiu inteiro é o seu limite de relevo.", "O vão mais estreito que ficou aberto é o limite entre letras.", "Com bico de 0,4 mm, o comum é parar em 0,4 mm."],
    build: thin,
    params,
    view: { elevation: 0.95, azimuth: 0 },
  },
  {
    key: "inclinacao-sem-suporte",
    name: "Inclinação sem suporte",
    description: "Cinco cones que abrem de 30 a 70 graus da vertical, para achar até onde a parede sai lisa sem suporte.",
    how: ["Olhe por baixo: o último cone liso é o seu ângulo.", "Fio solto a partir de 50 graus pede mais ventilação ou menos temperatura."],
    build: slopes,
    params,
    view: { elevation: 0.25, azimuth: 0 },
  },
  {
    key: "primeira-camada",
    name: "Primeira camada",
    description: "Cinco quadrados de uma camada só, nos cantos e no meio da mesa de 180 mm.",
    how: ["Todos precisam sair lisos e com a mesma cara.", "Canto riscado ou transparente: a mesa está perto demais ali. Fios separados: longe demais."],
    build: firstLayer,
    params,
    view: { elevation: 1.05, azimuth: 0 },
  },
  {
    key: "botton",
    name: "Medida de botton",
    description: "Anéis para descobrir o diâmetro certo do seu botton antes de imprimir chaveiro ou enfeite.",
    how: ["O anel em que o botton entra firme, sem forçar, é a medida que você usa nos modelos."],
    model: "teste-de-botton",
    params,
    view: { elevation: 0.7, azimuth: 0 },
  },
];
