/**
 * Caixa de presente para a caneca: corpo com faixas de cor, tampa presa atrás por dobradiça, com uma
 * aba que entra por dentro da frente, e um berço que segura a base e a alça.
 *
 * O corpo é impresso em pé e a tampa, de cabeça para baixo. As faixas trocam de cor só na altura,
 * então cada uma custa uma troca de filamento e não uma por camada.
 *
 * No editor aparecem duas áreas em tamanho real: a frente da caixa à esquerda e a tampa à direita.
 */
import { crestObjects, teamCrest, type CrestSpot } from "./crests";
import { designRegion, objectOutline, type Design, type DesignObject, type TextObject } from "./design";
import { area, boundsOf, intersect, normalize, offset, rect, shape, subtract, transform, union, type Poly } from "./geometry";
import { circle, clean, field, fillHoles, fitText, iconAt, INLAY, num, on, paint, textAt, type BuiltObject, type Params, type Slab, type SlabColor, type StudioModel } from "./model-kit";
import { ANTON, LOBSTER, mugGhost, TEAMS } from "./models-mug";

/** Centro da frente e da tampa na mesa do editor. */
const FRONT_X = -64;
const LID_X = 64;

const FLOOR = 1.2;
const LID = 1.6;
/** A aba da tampa: espessura, quanto desce e a folga até a parede da frente. */
const FLAP = 1.6;
const FLAP_DROP = 24;
const FLAP_GAP = 0.35;
/** O ressalto da aba estala num rasgo da parede, a esta distância da borda. */
const CLICK = 14;
/** Dobradiça: raio do gomo, furo para um pedaço de filamento e folga entre os gomos. */
const BARREL = 3.2;
const PIN = 2.2;
const BARREL_GAP = 0.4;
/** Do lado de fora da parede de trás até o eixo. */
const AXIS_OUT = BARREL + 0.35;
const CORNER = 4;
const NOTCH = 13;
/** Rebaixo que marca o lugar de cada aplique. */
const POCKET = 0.4;
/** Friso que marca, na tampa, o lugar do aplique: quanto entra por baixo dele e quanto sobra em volta. */
const GROOVE = { under: 0.5, around: 0.2 };
/** Altura das guias da alça. */
const RAIL = 62;
const PRINT = 0.6;

const mm = (value: number) => (Math.round(value * 10) / 10).toString().replace(".", ",");

const rounded = (width: number, depth: number, corner: number, y = 0): Poly[] =>
  offset([rect(-width / 2 + corner, -depth / 2 + corner + y, width / 2 - corner, depth / 2 - corner + y)], corner);

const isText = (object: DesignObject): object is TextObject => object.kind === "text";
const onLid = (object: DesignObject) => object.x > 0;

/** A borda de cima, da cor da tampa. */
const RIM = 9;

/** Folga de fábrica: o que a caixa tem por dentro a mais que a caneca, somando os dois lados. */
const ROOM = { width: 10, depth: 10, height: 6 };
/** Menos que isto de cada lado e a caneca entra raspando. */
const TIGHT = 2;

/** `boxDepth` é o vão livre para a caneca com a alça; o espaço da aba da tampa vai por fora dele. */
const sizesOf = (params: Params) => {
  const [mugWidth, mugDepth, mugHeight, boxWidth, boxDepth, boxHeight] = ["mugWidth", "mugDepth", "mugHeight", "boxWidth", "boxDepth", "boxHeight"].map((key) => num(params, key));
  const wall = num(params, "wall");
  const [innerW, innerD] = [boxWidth, boxDepth + FLAP + FLAP_GAP];
  // Onde o corpo acaba e a tampa se apoia.
  const shoulder = FLOOR + boxHeight;
  const room = { width: (boxWidth - mugWidth) / 2, depth: (boxDepth - mugDepth) / 2, height: boxHeight - mugHeight };
  return { mugWidth, mugDepth, mugHeight, room, wall, innerW, innerD, width: innerW + wall * 2, depth: innerD + wall * 2, shoulder, total: shoulder + LID };
};

/** Rearruma a frente; a tampa fica como está. */
const arrange =
  (place: (name: TextObject, logo: DesignObject) => DesignObject[]) =>
  (design: Design): Design => {
    const front = design.objects.filter((object) => !onLid(object));
    const name = front.find(isText) ?? (textAt(LOBSTER, "Nome", 0, 0, 16) as TextObject);
    const logo = front.find((object) => !isText(object)) ?? iconAt("ball", 0, 0, 60);
    return { ...design, objects: [...place({ ...name, arc: undefined, rotation: 0 }, { ...logo, rotation: 0 }), ...design.objects.filter(onLid)] };
  };

const CREST: CrestSpot = { xs: [FRONT_X], y: 7, width: 60, height: 52, inside: (object) => !onLid(object) };

export const giftBox: StudioModel = {
  label: "Caixa de presente para caneca",
  summary: "Caixa que abre para trás, nas cores da caneca. Um berço por dentro segura a base e a alça.",
  formats: null,
  usesBorder: false,
  elevation: 0.32,
  azimuth: 0.5,
  canvas: 256,
  crest: CREST,
  presets: { size: 84, x: FRONT_X, keep: onLid },
  defaults: {
    mugWidth: 99,
    mugDepth: 134,
    mugHeight: 152,
    boxWidth: 99 + ROOM.width,
    boxDepth: 134 + ROOM.depth,
    boxHeight: 152 + ROOM.height,
    cradle: true,
    open: false,
    plain: false,
    wall: 1.2,
    fast: true,
    low: 26,
    high: 24,
    direct: false,
    lidFlat: false,
    plate: 1.6,
    edge: 1.8,
    back: false,
    sides: false,
    team: TEAMS[0].label,
    ...TEAMS[0].colors,
  } as Params,
  groups: [
    {
      label: "Cores",
      open: true,
      fields: [
        { kind: "palettes", key: "team", label: "Time ou tema", hint: "Os mesmos da caneca, para o par combinar. Troca as cores e o escudo.", options: TEAMS },
        { kind: "color", key: "colorA", label: "Meio da caixa", hint: "Atrás do desenho." },
        { kind: "color", key: "colorC", label: "Faixas", hint: "Em cima e embaixo do corpo." },
        { kind: "color", key: "colorD", label: "Tampa e borda", hint: "A tampa inteira, com a aba, e a beirada de cima." },
        { kind: "color", key: "colorB", label: "Letras e desenho", hint: "Na frente e na tampa." },
        { kind: "color", key: "colorE", label: "Contorno dos apliques", hint: "A chapinha que aparece em volta do nome e do escudo." },
      ],
    },
    {
      label: "Tamanho da caixa",
      open: true,
      fields: [
        field("boxWidth", "Largura por dentro", [60, 120, 1], "De lado a lado."),
        field("boxDepth", "Profundidade por dentro", [60, 163, 1], "Da frente até atrás, onde vai a alça."),
        field("boxHeight", "Altura por dentro", [60, 172, 1]),
      ],
    },
    {
      label: "Caixa",
      open: true,
      fields: [
        { kind: "toggle", key: "open", label: "Ver aberta, com a caneca", hint: "Só na tela. A caneca não vai no arquivo da caixa." },
        { kind: "toggle", key: "plain", label: "Caixa lisa", hint: "Sem escudo, nome nem nada na tampa. O desenho fica guardado." },
        field("wall", "Espessura da parede", [1.2, 2.6, 0.2], "1,2 mm gasta menos da metade do filamento de 2,6 mm. Aumente se quiser a caixa mais dura."),
        { kind: "toggle", key: "fast", label: "Impressão rápida", hint: "Camada de 0,28 mm só no corpo da caixa. Desligue para 0,20 mm, mais lisa e mais demorada." },
        field("low", "Faixa de baixo", [0, 60, 1]),
        field("high", "Faixa de cima", [0, 60, 1]),
      ],
    },
    {
      label: "Nome e escudo",
      fields: [
        { kind: "toggle", key: "back", label: "Repetir atrás" },
        { kind: "toggle", key: "sides", label: "Repetir dos lados" },
        field("edge", "Contorno", [0, 5, 0.2], "Quanto a chapinha passa do desenho."),
        { kind: "toggle", key: "direct", label: "Frente: relevo direto na parede", hint: "Sem colar nada, mas a impressora troca de cor em quase toda camada do desenho." },
        field("plate", "Espessura do aplique", [1, 3, 0.2], "Na frente ele entra 0,4 mm num rebaixo da parede; na tampa, um friso marca o lugar.", { when: (params) => !on(params, "direct") || !on(params, "lidFlat") }),
        { kind: "toggle", key: "lidFlat", label: "Tampa: desenho embutido", hint: "Sai liso na primeira camada da tampa, sem peça separada para colar." },
      ],
    },
    {
      label: "Caneca que vai dentro",
      fields: [
        field("mugWidth", "Largura da caneca", [70, 118, 0.5], "De lado a lado, sem a alça. Estas três não mudam a caixa: servem para o berço e para avisar se a caneca não couber."),
        field("mugDepth", "Largura com a alça", [70, 161, 0.5], "Da frente até o fim da alça."),
        field("mugHeight", "Altura da caneca", [80, 171, 0.5]),
        { kind: "toggle", key: "cradle", label: "Berço para a caneca", hint: "Anel no fundo para a base e duas guias para a alça. Desligue para guardar outra coisa." },
      ],
    },
  ],
  // Antes a caixa saía das medidas da caneca mais uma folga pequena. Projeto salvo assim ganha a folga de hoje.
  upgrade: (design, params) => {
    if (!("gap" in params)) return { design, params };
    const { gap: _gap, ...rest } = params;
    const size = (key: string, extra: number, most: number) => Math.min(most, Math.ceil(num(params, key) + extra));
    return {
      design,
      params: { ...rest, boxWidth: size("mugWidth", ROOM.width, 120), boxDepth: size("mugDepth", ROOM.depth, 163), boxHeight: size("mugHeight", ROOM.height, 172) } as Params,
    };
  },
  defaultDesign: (_font, text) => ({
    format: { kind: "square", size: 100 },
    objects: [
      textAt(LOBSTER, text, FRONT_X, -34, fitText(text, 74, 17)),
      ...crestObjects(teamCrest(TEAMS[0].label, TEAMS[0].crest), CREST),
      textAt(LOBSTER, text, LID_X, -8, fitText(text, 80, 27)),
      textAt(ANTON, "UM PRESENTE PARA", LID_X, 24, 7.5),
    ],
    border: { enabled: false, width: 1.6 },
  }),
  layouts: [
    { label: "Escudo e nome", apply: arrange((name, logo) => [{ ...name, x: FRONT_X, y: -34, size: fitText(name.text, 74, 17) }, { ...logo, x: FRONT_X, y: 7, size: 48 }]) },
    { label: "Só o escudo, grande", apply: arrange((_name, logo) => [{ ...logo, x: FRONT_X, y: -6, size: 78 }]) },
    { label: "Só o nome, grande", apply: arrange((name) => [{ ...name, x: FRONT_X, y: -10, size: fitText(name.text, 84, 34) }]) },
  ],
  // O nome aparece na frente e na tampa: os dois trocam juntos.
  rename: (design, name) => {
    const old = design.objects.find(isText)?.text;
    return { ...design, objects: design.objects.map((object) => (isText(object) && object.text === old ? { ...object, text: name } : object)) };
  },
  printNotes: [
    "Tudo sai separado: corpo em pé, tampa de cabeça para baixo e cada nome e escudo como uma peça própria, para colar.",
    "Para pôr a tampa: 1) encaixe os dois gomos dela entre os três do corpo, atrás; 2) atravesse um pedaço de filamento de 1,75 mm pelos cinco furos; 3) corte rente e derreta as pontas com ferro de solda ou isqueiro, para não escapar.",
    "A aba da tampa entra por dentro da frente e estala num rasgo. Se ficar dura, lixe o ressalto da aba.",
    "Dobradiça e estalo ainda não foram testados impressos.",
    "De fábrica a caixa serve na Caneca com alça do estúdio, com 5 mm livres de cada lado. Se mudar o copo lá, copie em “Caneca que vai dentro” as medidas que aparecem embaixo da prévia dela e aumente a caixa se aparecer o aviso.",
    "A meia-lua da frente é para o polegar puxar a aba.",
    "Não precisa de suporte.",
  ],
  build(design, params) {
    const { mugWidth, mugDepth, mugHeight, room, wall: thick, innerW, innerD, width, depth, shoulder, total } = sizesOf(params);
    const warnings: string[] = [];
    const cradle = on(params, "cradle");
    if (cradle) {
      const short = [
        room.width < TIGHT && `largura para ${Math.ceil(mugWidth + TIGHT * 2)}`,
        room.depth < TIGHT && `profundidade para ${Math.ceil(mugDepth + TIGHT * 2)}`,
        room.height < TIGHT && `altura para ${Math.ceil(mugHeight + TIGHT)}`,
      ].filter(Boolean);
      if (short.length) warnings.push(`A caneca não cabe ou entra apertada. Aumente por dentro: ${short.join(", ")} mm.`);
    }
    const outline = rounded(width, depth, CORNER);
    const inside = rounded(innerW, innerD, Math.max(0.6, CORNER - thick));
    const half = total / 2;

    // Alturas em que a cor muda.
    const low = Math.min(num(params, "low"), shoulder / 2 - 4);
    const rim = shoulder - RIM;
    const high = rim - Math.min(num(params, "high"), shoulder / 2 - 4);
    const levels = [0, FLOOR, low, high, rim, shoulder].filter((z, i, all) => all.indexOf(z) === i).sort((a, b) => a - b);
    const banded = (z: number): { part: string; color: SlabColor } => (z >= rim ? { part: "Borda", color: "d" } : z < low || z >= high ? { part: "Faixa", color: "c" } : { part: "Caixa", color: "a" });
    /** Uma coluna reta, partida nas alturas em que a cor muda. */
    const column = (region: Poly[], z0: number, z1: number): Slab[] =>
      [z0, ...levels.filter((z) => z > z0 && z < z1), z1].slice(0, -1).map((from, i, all): Slab => ({ ...banded(from), region, z0: from, z1: all[i + 1] ?? z1 }));

    // ---- Desenho da frente ----
    const part = (test: (object: DesignObject) => boolean): Design => ({ ...design, objects: on(params, "plain") ? [] : design.objects.filter(test) });
    const frontDesign = part((object) => !onLid(object));
    const lidDesign = part(onLid);
    const notch = circle(NOTCH * 2, 0, shoulder);
    // Na mesa o y = 0 é o meio da caixa fechada; na parede, a altura conta do chão.
    const free = subtract([rect(-width / 2 + CORNER + 1.5, 3, width / 2 - CORNER - 1.5, shoulder - 1.5)], offset(notch, 2));
    const toWall = (polys: Poly[]) => transform(polys, 1, 0, -FRONT_X, half);
    const all = toWall(designRegion(frontDesign));
    const drawn = intersect(all, free);
    if (area(subtract(all, drawn)) > 0.5) warnings.push("Parte do desenho da frente passa da parede ou cai na meia-lua e foi cortada.");
    const direct = on(params, "direct");
    const glued = num(params, "plate");
    const plate = direct ? PRINT * 2 : glued;
    const edge = Math.max(num(params, "edge"), 0.01);
    const backs = drawn.length ? intersect(fillHoles(offset(drawn, edge)), offset(free, 0.8)) : [];
    const colored: Design = { ...frontDesign, objects: frontDesign.objects.map((object) => ({ ...object, x: object.x - FRONT_X, y: object.y + half })) };
    const top = clean(paint("Desenho", drawn, plate - PRINT, plate, colored));

    // ---- Corpo ----
    interface Face {
      turn: number;
      /** Meia largura da parte plana e distância do centro até ela. */
      flat: number;
      reach: number;
      art: boolean;
    }
    const faces: Face[] = [
      { turn: 0, flat: width / 2 - CORNER, reach: depth / 2, art: true },
      { turn: 180, flat: width / 2 - CORNER, reach: depth / 2, art: on(params, "back") },
      { turn: 90, flat: depth / 2 - CORNER, reach: width / 2, art: on(params, "sides") },
      { turn: 270, flat: depth / 2 - CORNER, reach: width / 2, art: on(params, "sides") },
    ];
    const strip = ({ turn, flat, reach }: Face, from: number, to: number, over = 0): Poly[] => transform([rect(-flat - over, -to, flat + over, -from)], 1, turn, 0, 0);
    const core = subtract(outline, faces.flatMap((face) => strip(face, face.reach - POCKET, face.reach + 1)));
    const wall = subtract(core, inside);
    // Rasgo por dentro da frente, dos dois lados da meia-lua, onde o ressalto da aba estala.
    const slot = Math.min(0.7, thick - 0.85);
    const clicks = [-1, 1].map((side) => rect(side * (NOTCH + 14) - 8, -innerD / 2 - slot, side * (NOTCH + 14) + 8, -innerD / 2 + 0.1));
    const [clickLow, clickHigh] = [shoulder - CLICK - 1.4, shoulder - CLICK + 1.4];
    // Onde fica a meia-lua, a parede da frente vira uma placa em pé, já com o recorte.
    const door = [rect(-NOTCH - 3, -depth / 2 - 1, NOTCH + 3, -innerD / 2 + 0.01)];
    const doorLow = shoulder - NOTCH - 3;
    const body: Slab[] = [
      ...column(outline, 0, FLOOR),
      ...column(wall, FLOOR, doorLow),
      ...column(subtract(wall, door), doorLow, clickLow),
      ...column(subtract(wall, [...door, ...clicks]), clickLow, clickHigh),
      ...column(subtract(wall, door), clickHigh, shoulder),
      ...levels.slice(0, -1).flatMap((z0, i): Slab[] => {
        const z1 = levels[i + 1];
        const from = Math.max(z0, doorLow);
        return from < z1
          ? [{ ...banded(z0), region: subtract([rect(-NOTCH - 3.1, from, NOTCH + 3.1, z1)], notch), z0: 0, z1: thick - POCKET, upright: { distance: innerD / 2, turn: 0 } }]
          : [];
      }),
      // A pele de cada face, com o lugar dos apliques vazado.
      ...faces.flatMap((face) =>
        levels.slice(0, -1).flatMap((z0, i): Slab[] => {
          if (levels[i + 1] <= FLOOR) return [];
          const from = Math.max(z0, FLOOR);
          const holes = [...(face.art && !direct ? offset(backs, 0.15) : []), ...(face.turn === 0 ? notch : [])];
          return [{ ...banded(z0), region: subtract([rect(-face.flat - 0.1, from, face.flat + 0.1, levels[i + 1])], holes), z0: -0.2, z1: POCKET, upright: { distance: face.reach - POCKET, turn: face.turn } }];
        }),
      ),
    ];

    // ---- Dobradiça ----
    // Os gomos são perfis vistos de lado: na região, x é a profundidade e y a altura.
    const [axisY, axisZ] = [depth / 2 + AXIS_OUT, total - BARREL];
    const barrel = transform(shape("circle"), BARREL * 2, 0, axisY, axisZ);
    const pin = transform(shape("circle"), PIN, 0, axisY, axisZ);
    const slope = BARREL * Math.SQRT1_2;
    // O gomo do corpo nasce da parede em 45 graus e não precisa de suporte.
    const foot = normalize([
      [depth / 2 - 0.3, axisZ - AXIS_OUT - BARREL * Math.SQRT2 - 0.3],
      [axisY + slope, axisZ - slope],
      [axisY, axisZ],
      [depth / 2 - 0.3, Math.min(axisZ, shoulder)],
    ]);
    const span = width - CORNER * 2 - 6;
    const piece = span / 5;
    const knuckle = (region: Poly[], index: number): Pick<Slab, "region" | "z0" | "z1" | "upright"> => ({
      region,
      z0: 0,
      z1: piece - BARREL_GAP,
      upright: { distance: -span / 2 + index * piece + BARREL_GAP / 2, turn: 90 },
    });
    const bodyKnuckle = subtract(union([...barrel, foot]), pin);
    for (const index of [0, 2, 4]) {
      // Partido nas mesmas alturas da parede, para não custar troca de cor na camada.
      for (const [i, z0] of levels.slice(0, -1).entries()) {
        const z1 = i === levels.length - 2 ? total + 1 : levels[i + 1];
        body.push({ ...banded(z0), ...knuckle(intersect(bodyKnuckle, [rect(0, z0, depth, z1)]), index) });
      }
    }

    // ---- Berço ----
    // A caneca fica no meio do vão livre, com a mesma sobra na frente e atrás da alça.
    const mugY = -innerD / 2 + FLAP + FLAP_GAP + room.depth + mugWidth / 2;
    if (cradle) {
      const seat = subtract(circle(mugWidth + 3 + 3.2, 0, mugY), circle(mugWidth + 3, 0, mugY));
      body.push(...column(intersect(seat, offset(inside, 0.1)), FLOOR, FLOOR + 6));
      const hold = Math.min(16, mugDepth - mugWidth - 6);
      const guide = hold + room.depth;
      if (hold > 4 && room.depth >= 0) {
        const rails = [-1, 1].map((side) => rect(side * 16.6 - 0.6, innerD / 2 - guide, side * 16.6 + 0.6, innerD / 2 + 0.1));
        body.push(...column(rails, FLOOR, Math.min(high, RAIL)));
      }
    }

    // ---- Apliques ou relevo ----
    const relief: Slab[] = [{ part: "Contorno", color: "e", region: backs, z0: direct ? -0.2 : 0, z1: plate - PRINT }, ...top];
    const artFaces = faces.filter((face) => face.art);
    const raised = (face: Face, sink: number): Slab[] => clean(relief).map((slab) => ({ ...slab, upright: { distance: face.reach - sink, turn: face.turn } }));
    if (direct) body.push(...artFaces.flatMap((face) => raised(face, 0)));

    // ---- Tampa ----
    const lidArea = rounded(width - 7, depth - 7, CORNER - 1);
    const lidAll = transform(designRegion(lidDesign), 1, 0, -LID_X, 0);
    const lidDrawn = intersect(lidAll, lidArea);
    if (area(subtract(lidAll, lidDrawn)) > 0.5) warnings.push("Parte do desenho da tampa passa da borda e foi cortada.");
    const lidColored: Design = { ...lidDesign, objects: lidDesign.objects.map((object) => ({ ...object, x: object.x - LID_X })) };
    // Montada: a chapa cobre a borda e a aba desce por dentro da frente. `flip` a vira para imprimir.
    const flat = (z: number) => total - z;
    const lidFlat = on(params, "lidFlat");
    const lidBacks = lidDrawn.length && !lidFlat ? intersect(fillHoles(offset(lidDrawn, edge)), offset(lidArea, 1.5)) : [];
    const lidRelief: Slab[] = clean([{ part: "Contorno", color: "e", region: lidBacks, z0: 0, z1: glued - PRINT }, ...paint("Desenho", lidDrawn, glued - PRINT, glued, lidColored)]);
    const top0 = offset(outline, -0.4);
    const lid: Slab[] = clean([
      ...(lidFlat
        ? [{ part: "Tampa", color: "d", region: subtract(top0, lidDrawn), z0: flat(INLAY), z1: total } as Slab, ...paint("Desenho da tampa", lidDrawn, flat(INLAY), total, lidColored)]
        : [
            { part: "Tampa", color: "d", region: subtract(top0, subtract(offset(lidBacks, GROOVE.around), offset(lidBacks, -GROOVE.under))), z0: flat(POCKET), z1: total } as Slab,
            { part: "Tampa", color: "d", region: top0, z0: flat(INLAY), z1: flat(POCKET) } as Slab,
          ]),
      { part: "Tampa", color: "d", region: outline, z0: shoulder, z1: flat(INLAY) },
    ]);
    // Ao abrir, a ponta da aba anda para a frente antes de subir. Por isso ela recua com a descida,
    // acompanhando o arco que faz em volta da dobradiça.
    const arm = axisY + innerD / 2 - FLAP_GAP;
    const steps = Math.round(FLAP_DROP / 0.8);
    for (let i = 0; i < steps; i++) {
      const [high, low] = [(i * FLAP_DROP) / steps, ((i + 1) * FLAP_DROP) / steps];
      const deep = Math.max(0, low - (shoulder - axisZ));
      const front = axisY - Math.sqrt(arm ** 2 - deep ** 2);
      // Cantos de baixo arredondados.
      const corner = Math.max(0, low - (FLAP_DROP - 9));
      const half = innerW / 2 - 1 - (9 - Math.sqrt(Math.max(0, 81 - corner ** 2)));
      const click = low > CLICK - 0.8 && high < CLICK + 0.8;
      lid.push({ part: "Tampa", color: "d", region: [rect(-half, front, half, front + FLAP)], z0: shoulder - low, z1: shoulder - high });
      if (click) lid.push({ part: "Tampa", color: "d", region: [-1, 1].map((side) => rect(side * (NOTCH + 14) - 7, front - 0.6, side * (NOTCH + 14) + 7, front + 0.2)), z0: shoulder - low, z1: shoulder - high });
    }
    // O gomo da tampa tem o canto de cima reto: é o lado que encosta na mesa.
    const lidKnuckle = subtract(union([...barrel, rect(depth / 2 - 1, shoulder, axisY + BARREL * 0.414, total)]), pin);
    for (const index of [1, 3]) lid.push({ part: "Tampa", color: "d", ...knuckle(lidKnuckle, index) });
    const lidPrint = lid.map((slab): Slab => ({ ...slab, flip: total }));

    const open = on(params, "open");
    const swing = open ? { swing: { y: axisZ, z: -axisY, degrees: 105 } } : {};
    const objects: BuiltObject[] = [
      { name: "Caixa", slabs: clean(body), lay: { y: 0, z: 0 }, print: { layerHeight: on(params, "fast") ? 0.28 : 0.2, thinWalls: true } },
      { name: "Tampa", slabs: lidPrint, lid: { y: total }, ...swing },
    ];
    const ghosts: BuiltObject[] = [];
    /** Um aplique por ilha do contorno, com o nome do que ele traz. */
    const cut = (slabs: Slab[], islands: Poly[], art: Design, where: string) => {
      const texts = designRegion({ ...art, objects: art.objects.filter(isText) });
      const icons = designRegion({ ...art, objects: art.objects.filter((object) => !isText(object)) });
      for (const island of islands) {
        const own = slabs.map((slab) => ({ ...slab, region: intersect(slab.region, [island]) })).filter((slab) => slab.region.length > 0);
        const what = intersect(icons, [island]).length ? "Escudo" : intersect(texts, [island]).length ? "Nome" : "Aplique";
        objects.push({ name: `${what} ${where}`, slabs: own, hidden: true });
      }
    };
    if (!direct && backs.length) {
      artFaces.forEach((face, i) => {
        cut(clean(relief), backs, colored, { 0: "da frente", 180: "de trás", 90: "do lado direito", 270: "do lado esquerdo" }[face.turn]!);
        ghosts.push({ name: `Aplique ${i + 1}`, slabs: raised(face, POCKET), lay: { y: 0, z: 0 } });
      });
    }
    if (lidBacks.length) {
      cut(lidRelief, lidBacks, lidColored, "da tampa");
      ghosts.push({ name: "Aplique da tampa", slabs: lidRelief.map((slab) => ({ ...slab, z0: slab.z0 + total, z1: slab.z1 + total })), lay: { y: 0, z: 0 }, ...swing });
    }
    if (open && cradle) ghosts.push(...mugGhost(params, { width: mugWidth, height: mugHeight }, FLOOR + 40, -mugY));

    // ---- Tela ----
    const show = (polys: Poly[]) => transform(polys, 1, 0, FRONT_X, -half);
    const frontFace = rounded(width, total, 1.5);
    const frontBands = (z0: number, z1: number) => intersect(show([rect(-width, z0, width, z1)]), transform(frontFace, 1, 0, FRONT_X, 0));
    const lidFace = transform(outline, 1, 0, LID_X, 0);
    const front: Slab[] = [
      { part: "Caixa", color: "a", region: frontBands(0, rim), z0: 0, z1: 1 },
      { part: "Faixa", color: "c", region: [...frontBands(-1, low), ...frontBands(high, rim)], z0: 0, z1: 1.1 },
      { part: "Borda", color: "d", region: frontBands(rim, total), z0: 0, z1: 1.1 },
      { part: "Meia-lua", color: "d", region: show(intersect(notch, [rect(-width, 0, width, shoulder)])), z0: 0, z1: 1.2 },
      { part: "Divisa", color: "#101014", region: show([rect(-width / 2, shoulder - 0.25, width / 2, shoulder + 0.25)]), z0: 0, z1: 1.2 },
      { part: "Contorno", color: "e", region: show(backs), z0: 1, z1: 1.5 },
      ...top.map((slab): Slab => ({ ...slab, region: show(slab.region), z0: 1.5, z1: 2 })),
    ];
    // Na miniatura a tampa aparece deitada em cima da frente, em perspectiva simples.
    const tilt = (polys: Poly[]) =>
      polys.map((poly) => {
        const bend = ([x, y]: [number, number]): [number, number] => {
          const t = (y + depth / 2) / depth;
          return [FRONT_X + (x - LID_X) * (1 - 0.16 * t), half + t * depth * 0.3];
        };
        return { outer: poly.outer.map(bend), holes: poly.holes.map((hole) => hole.map(bend)) };
      });
    const lidTop: Slab[] = [
      { part: "Tampa", color: "d", region: lidFace, z0: 0, z1: 1 },
      { part: "Contorno da tampa", color: "e", region: transform(lidBacks, 1, 0, LID_X, 0), z0: 1, z1: 1.2 },
      ...paint("Desenho da tampa", transform(lidDrawn, 1, 0, LID_X, 0), 1.2, 2, lidDesign),
    ];
    return {
      objects,
      ghosts,
      warnings,
      ground: 0,
      size: { width, height: total, depth: depth + AXIS_OUT + BARREL },
      flat: [...front, ...lidTop],
      thumb: [...front, ...lidTop.map((slab) => ({ ...slab, region: tilt(slab.region) }))].filter((slab) => boundsOf(union(slab.region))),
      notes: [
        ...(cradle && Math.min(room.width, room.depth, room.height) >= TIGHT ? [`Sobra para a caneca: ${mm(room.width)} mm de cada lado, ${mm(room.depth)} mm na frente e atrás da alça, ${mm(room.height)} mm em cima.`] : []),
        ...(!direct && backs.length ? ["Nome e escudo da frente saem deitados. Cole cada um no rebaixo que já vem na parede."] : []),
        ...(lidBacks.length ? ["O nome da tampa sai deitado. Cole por cima do friso, que fica aparecendo como um fio em volta."] : []),
      ],
    };
  },
};
