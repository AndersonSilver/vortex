/** Letras e números de traçar: o dedo ou o lápis corre no sulco, na ordem certa. */
import { fitted, moved, rr } from "./bits";
import { objectOutline, type DesignObject, type DesignPreset } from "./design";
import { boundsOf, intersect, offset, rect, strokeLines, subtract, transform, unite, type Point, type Poly } from "./geometry";
import { choice, circle, clean, EMPTY, field, fitText, moods, NO_SUPPORT, num, NUMBER_FONT, on, textAt, type Built, type BuiltObject, type Slab, type StudioModel } from "./model-kit";
import { FREDOKA } from "./models-school";
import { along, canTrace, glyphOf, pathLength } from "./strokes";

const noBorder = { enabled: false, width: 1.6 };
const lettersOf = (text: string) => [...text.replace(/\s+/g, "")].filter(canTrace);
export const traced = (text: string, word: string): DesignObject[] => [textAt(FREDOKA, text.toLocaleUpperCase("pt-BR"), 0, word ? 8 : 0, fitText(text, 90, 44)), ...(word ? [textAt(FREDOKA, word, 0, -30, fitText(word, 60, 11))] : [])];
const sample = (label: string, make: (text: string) => DesignObject[]): DesignPreset => ({ key: label, label, objects: ({ text }) => make(text) });

const TONES: Record<string, string[]> = {
  Recreio: ["#3E9BE0", "#FFFFFF", "#2B3A67", "#FF6B6B"],
  Sol: ["#FFC93C", "#FFFFFF", "#2B2350", "#F0558C"],
  Chiclete: ["#F0558C", "#FFFFFF", "#7A1F4A", "#2FB59B"],
  Menta: ["#2FB59B", "#FFFFFF", "#17494A", "#FF8A5C"],
  Uva: ["#7A4FD0", "#FFFFFF", "#35207A", "#FFC94D"],
  Lousa: ["#24513C", "#F7F4E8", "#24513C", "#F2B632"],
};

export const traceLetters: StudioModel = {
  label: "Letras e números de traçar",
  summary: "Sulco com seta e número em cada traço: a criança passa o dedo ou o lápis e aprende a ordem.",
  formats: null,
  usesBorder: false,
  elevation: 0.5,
  azimuth: -0.22,
  canvas: 130,
  maxNames: 6,
  keepsFirstFont: true,
  presets: { size: 90, keep: () => false, own: [sample("Nome", (text) => traced(text, "")), sample("Letra e palavra", () => traced("A", "abelha")), sample("Vogais", () => traced("AEIOU", "")), sample("0 a 9", () => traced("0123456789", "")), sample("Alfabeto", () => traced("ABCDEFGHIJKLMNOPQRSTUVWXYZ", ""))] },
  defaults: { tile: 62, join: "puzzle", groove: 9, deep: 1.6, arrows: true, numbers: true, colorA: "#3E9BE0", colorB: "#FFFFFF", colorC: "#2B3A67", colorE: "#FF6B6B" },
  groups: [
    {
      label: "Placas",
      open: true,
      fields: [
        choice("join", "Placas", { puzzle: "Encaixam na ordem", loose: "Soltas" }, { hint: "Encaixadas, o nome vira quebra-cabeça: cada letra só prende na vizinha." }),
        field("tile", "Altura da placa", [46, 90, 1], "Com 62 mm, seis letras cabem numa mesa de 180 mm."),
        { kind: "toggle", key: "numbers", label: "Número da ordem", hint: "Marca onde cada traço começa." },
        { kind: "toggle", key: "arrows", label: "Setas de direção" },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: [
        moods(["colorA", "colorB", "colorC", "colorE"], TONES),
        { kind: "color", key: "colorA", label: "Placa", hint: "" },
        { kind: "color", key: "colorB", label: "Fundo do sulco", hint: "Também a palavra embaixo." },
        { kind: "color", key: "colorC", label: "Setas", hint: "" },
        { kind: "color", key: "colorE", label: "Partida", hint: "A bolinha com o número." },
      ],
    },
    { label: "Sulco", fields: [field("groove", "Largura", [6, 13, 0.5], "9 mm recebe o dedo de criança. Para lápis, 6 bastam."), field("deep", "Profundidade", [1, 2.6, 0.2])] },
  ],
  defaultDesign: (_, text) => ({ format: { kind: "bar", size: 90 }, objects: traced(text, ""), border: noBorder }),
  printNotes: ["A letra é a bastão, com desenho próprio: trocar a fonte no editor não muda a placa.", "Se houver um segundo texto, ele vira a palavra embaixo de cada letra.", "Aceita acento, til e cedilha. Hífen e símbolo ficam de fora.", "Para placa solta, use as letras de um nome só: o alfabeto inteiro ocupa várias mesas.", NO_SUPPORT],
  build(design, params): Built {
    const texts = design.objects.flatMap((object) => (object.kind === "text" ? [object] : []));
    const letters = lettersOf(texts[0]?.text ?? "");
    const word = texts[1];
    const H = num(params, "tile");
    const wide = Math.max(4, num(params, "groove"));
    const deep = num(params, "deep");
    const joined = params.join === "puzzle" && letters.length > 1;
    const [floor, ink] = [1.6, 0.4];
    const seat = floor + ink * 2;
    const top = seat + deep;
    // Embaixo fica o lugar da palavra, quando há uma.
    const caption = word ? H * 0.17 : 0;
    const margin = wide / 2 + 5;
    const tall = H - margin * 2 - caption;
    const u = tall / 100;
    const pieces: { W: number; slabs: Slab[]; char: string }[] = letters.map((char, index) => {
      const glyph = glyphOf(char)!;
      const place = (line: Point[]) => line.map(([x, y]): Point => [(x - glyph.width / 2) * u, -tall / 2 + caption / 2 + y * u]);
      const [strokes, marks] = [glyph.strokes.map(place), glyph.marks.map(place)];
      const W = Math.max(H * 0.6, glyph.width * u + margin * 2 + 1, word ? H * 0.74 : 0);
      const body = rr(W, H, 7);
      // O dente sai à direita e entra na vizinha da esquerda; nas pontas do nome a borda é lisa.
      const knob = (x: number, grow: number): Poly[] => unite(circle(9 + grow * 2, x + 3.4, -H * 0.02), [rect(x - 2, -H * 0.02 - 2.6 - grow, x + 3, -H * 0.02 + 2.6 + grow)]);
      let tile = body;
      if (joined && index < letters.length - 1) tile = unite(tile, knob(W / 2, 0));
      if (joined && index > 0) tile = subtract(tile, knob(-W / 2, 0.22));
      // O acento é mais fino que a letra, senão os dois viram uma mancha só.
      const path = unite(strokeLines(strokes, wide), marks.length ? strokeLines(marks, wide * 0.64) : []);
      const starts: { point: Point; label: string }[] = [];
      const heads: { point: Point; angle: number }[] = [];
      const near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const ball = Math.min(wide - 1.2, 7.4);
      strokes.forEach((line, i) => {
        const total = pathLength(line);
        // Dois traços que nascem no mesmo ponto: a segunda bolinha escorrega até caber.
        let at = 0;
        while (at < total * 0.5 && starts.some(({ point }) => near(point, along(line, at).point) < ball + 0.8)) at += 0.5;
        if (on(params, "numbers")) starts.push({ point: along(line, at).point, label: String(i + 1) });
        else starts.push({ point: along(line, at).point, label: "" });
      });
      if (on(params, "arrows")) {
        const every = wide * 1.15;
        strokes.forEach((line) => {
          const total = pathLength(line);
          for (let at = every * 0.9; at < total - 0.6; at += every * 0.5) {
            const { point, angle } = along(line, at);
            // Na dobra a seta sairia torta.
            const [back, ahead] = [along(line, Math.max(0, at - 2.2)).angle, along(line, Math.min(total, at + 2.2)).angle];
            const bent = Math.abs(((ahead - back + 540) % 360) - 180) > 50;
            if (bent || starts.some((start) => near(start.point, point) < ball / 2 + 3.6) || heads.some((head) => near(head.point, point) < every * 0.98)) continue;
            heads.push({ point, angle });
          }
        });
      }
      const a = wide * 0.24;
      const chevrons = heads.flatMap(({ point: [x, y], angle }) => transform(strokeLines([[[-a * 0.7, a * 1.15], [a * 0.7, 0], [-a * 0.7, -a * 1.15]]], 1.3), 1, angle, x, y));
      const balls = on(params, "numbers") ? starts.flatMap(({ point }) => circle(ball, ...point)) : [];
      const digits = on(params, "numbers") ? starts.flatMap(({ point: [x, y], label }) => fitted(objectOutline(textAt(NUMBER_FONT, label, 0, 0, 10)), ball * 0.6, ball * 0.62, x, y)) : [];
      const inside = (region: Poly[]) => intersect(region, path);
      const caps = word ? fitted(objectOutline({ ...word, x: 0, y: 0, rotation: 0, arc: 0 }), W - 9, H * 0.15, 0, -H / 2 + 4 + H * 0.085) : [];
      const groove = intersect(path, offset(tile, -1.6));
      const slabs = clean([
        { part: "Placa", color: "a", region: offset(tile, -0.3), z0: 0, z1: 0.4 },
        { part: "Placa", color: "a", region: tile, z0: 0.4, z1: floor },
        { part: "Placa", color: "a", region: subtract(tile, groove), z0: floor, z1: top - 0.4 },
        { part: "Placa", color: "a", region: subtract(offset(tile, -0.4), offset(groove, 0.4)), z0: top - 0.4, z1: top },
        { part: "Sulco", color: "b", region: groove, z0: floor, z1: floor + ink },
        { part: "Sulco", color: "b", region: subtract(groove, [...balls, ...chevrons]), z0: floor + ink, z1: seat },
        { part: "Setas", color: "c", region: subtract(inside(chevrons), balls), z0: floor + ink, z1: seat },
        { part: "Partida", color: "e", region: subtract(inside(balls), digits), z0: floor + ink, z1: seat },
        { part: "Números", color: "b", region: intersect(digits, inside(balls)), z0: floor + ink, z1: seat },
        { part: "Palavra", color: "b", region: caps, z0: top, z1: top + 0.8 },
      ] as Slab[]);
      return { W, slabs, char };
    });
    // Na tela, até sete por fileira. Encaixadas, ficam todas encostadas.
    const gap = joined ? 0.22 : 6;
    const perRow = joined ? letters.length : Math.min(7, Math.ceil(Math.sqrt(letters.length * 1.8)));
    const rows: (typeof pieces)[] = [];
    for (let i = 0; i < pieces.length; i += perRow) rows.push(pieces.slice(i, i + perRow));
    const objects: BuiltObject[] = [];
    const flat: Slab[] = [];
    let width = 0;
    rows.forEach((row, r) => {
      const span = row.reduce((sum, { W }) => sum + W + gap, -gap);
      width = Math.max(width, span);
      const y = ((rows.length - 1) / 2 - r) * (H + 6);
      let x = -span / 2;
      for (const { W, slabs, char } of row) {
        const lift = y;
        objects.push({ name: `Placa ${char}`, shiftX: x + W / 2, slabs: lift ? slabs.map((slab) => ({ ...slab, region: moved(slab.region, 0, lift) })) : slabs });
        flat.push(...slabs.map((slab) => ({ ...slab, region: moved(slab.region, x + W / 2, lift) })));
        x += W + gap;
      }
    });
    const tallest = rows.length * (H + 6) - 6;
    const box = boundsOf(flat.flatMap((slab) => slab.region));
    const k = box ? Math.min(1, 120 / width) : 1;
    return {
      objects,
      warnings: letters.length ? [] : [EMPTY],
      ground: -tallest / 2,
      size: { width, height: tallest, depth: top },
      largest: { width: Math.max(0, ...pieces.map(({ W }) => W + 8)), height: H },
      // A mesa do editor é menor que um nome comprido.
      flat: flat.map((slab) => ({ ...slab, region: transform(slab.region, k, 0, 0, 0) })),
      thumb: flat,
    };
  },
};
