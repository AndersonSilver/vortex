/**
 * Modelos de peça do estúdio: molduras, letreiros, placas, chaveiros e topos. Os que marcam,
 * cortam ou vão para colorir ficam em models-tools.ts.
 */
import { currentFontVersion, designRegion, formatOutline, newId, qrToPolys, type Design } from "./design";
import { recording, type Fit } from "./hand";
import { area, boundsOf, intersect, offset, rect, subtract, union, unite, type Poly } from "./geometry";
import {
  baseCutField,
  baseFields,
  clean,
  colorFields,
  decorate,
  field,
  fitText,
  iconAt,
  textAt,
  footprint,
  COLORS,
  cutBelow,
  num,
  on,
  paint,
  plural,
  ringTab,
  stand,
  textDesign,
  type Built,
  type BuiltObject,
  type Params,
  type Slab,
  type StudioModel,
  NUMBER_FONT,
} from "./model-kit";
import {
  coloringBoard,
  coloringDinos,
  coloringEaster,
  coloringFarm,
  coloringFruits,
  coloringKingdom,
  coloringMandala,
  coloringName,
  coloringPuzzle,
  coloringSafari,
  coloringSea,
  coloringSpace,
  coloringVehicles,
  coloringVillage,
} from "./models-coloring";
import { sculptVersion } from "./sculptor";
import { lithophane } from "./models-litho";
import { giftBox } from "./models-giftbox";
import { mug } from "./models-mug";
import { renameBeside, snug } from "./snug";
import { clickerKeychain, nameGyro } from "./models-fidget";
import { faithKeychain, logoBatch, nameEarrings, ringKeeper, schoolTag, shoeKeychain } from "./models-market";
import { maternitySign, monthPlaques } from "./models-baby";
import { neonSign } from "./models-neon";
import { articulatedDoll } from "./models-robot";
import { controllerWall } from "./models-wallgame";
import { schoolSet } from "./models-schoolset";
import { easterSet } from "./models-easter";
import { motherSet } from "./models-mother";
import { coupleSet } from "./models-couple";
import { bottleTag, nameRuler, pencilCase, pencilTopper, subjectClip, teacherStamp } from "./models-school";
import { bagHook, eraserSleeve, geometrySet, lunchTag, nameCup, notebookLabel, pencilTube, shapeStencil, zipperPull } from "./models-class";
import { bookStand, classSign, fractionSet, learningClock, openBookmark, pageHolder, placeAbacus, timesWheel } from "./models-learn";
import { readingStand } from "./models-reader";
import { countCards, letterTray, namePuzzle, numberBars } from "./models-abc";
import { cupAdapter, helmetHook, luggageTag, parkingSign, plateKeychain } from "./models-road";
import { capsuleHolder, filterHolder, glassCharms } from "./models-cafe";
import { infinityHeart, placeCard, saintTopper, toothBox } from "./models-feast";
import { foodScoop, pawCleaner } from "./models-petcare";
import { brushStand, makeupTidy } from "./models-bath";
import { hummingbirdFeeder, plantStake } from "./models-garden";
import { deckBox, medalRack } from "./models-hobby";
import { bowKeychain, brokenHeart, cableWrap, carKeychain, helmetKeychain, raceKeychain } from "./models-tags";
import { balloonWeight, candleBase, cupcakePick, drinkStirrer, gradSign, handFan, holyFamily } from "./models-partyware";
import { birthdayGarland, bowHanger, closetDivider, familyTree, feetMagnet, growthRuler, scanFrame, showerTag } from "./models-nursery";
import { bagSeal, capBoard, herbStripper, shelfLabel, spoonRest, tamperStation, tumblerHandle } from "./models-kitchenware";
import { baitBox, cardVault, diceVault, pacifierCase, passportCase, pickCase, pillBox, screwBox, wasteBags } from "./models-cases";
import { birdTable, catScratcher, leashRack, pawHand, scoopStand, slowFeeder, treatBarrel } from "./models-petroom";
import { brushCase, cottonBox, doorHook, hairRack, perfumeSteps, polishRack, shaveStand, soapTray } from "./models-vanity";
import { aquaClip, bottleDripper, cuttingBar, gardenRack, hoseRack, netPot, plantTrellis, seedTray } from "./models-yard";
import { bikeBasket, bikePlate, bootRack, bottleCage, cupBasket, seatTidy, visorClip } from "./models-ride";
import { batteryRack, bitRack, cableDock, flossCards, gearTidy, guitarHanger, laptopDock, paintRack, phoneCard, sewingTidy, toolRack, watchStand, yarnBowl } from "./models-bench";
import { backpackBox, classSpinner, deskTidy, firstDay, hallPass, markerRail, miniLocker, rewardCoins } from "./models-classroom";
import { brailleTag, brazilMap, dominoSet, memoryGame, readingGuide, slideTable, syllableWheel } from "./models-lesson";
import { passHolder, pencilKeeper, pencilSun } from "./models-satchel";
import { traceLetters } from "./models-trace";
import { decorGratitude, decorGod, decorFaith, decorHome, decorLove, decorPray, decorFamily, decorDesk, discreetDrawer } from "./models-decor";
import { gemPlanter, wickPlanter, wallPlanter, towerPlanter, framePlanter } from "./models-planter";
import { overlapKeychain, roundStamp } from "./models-overlap";
import { piggyBank } from "./models-bank";
import { petFeeder } from "./models-pets";
import { phoneStand } from "./models-phone";
import { flexiPet } from "./models-flexi";
import { jewelryBox } from "./models-jewel";
import { gamerStand } from "./models-gamer";
import { boardGame } from "./models-games";
import { medal } from "./models-medal";
import { houseNumber, keyHolder, wallClock } from "./models-wall";
import { teamCoaster, teamOpener } from "./models-teams";
import { jersey, perpetualCalendar, routineBoard, starMap } from "./models-keepsakes";
import { sceneLamp } from "./models-scene";
import { canHolder } from "./models-figures";
import { barrelMug, hoodieMug, jerseyMug, pufferMug, suitMug, varsityMug } from "./models-garment";
import { proposalBox } from "./models-proposal";
import { familyTopper } from "./models-topper";
import { babyRattle, candyNumber, photoBook } from "./models-party";
import { bookends, cloudShelf, paperHolder, remoteHolder, spiceRack } from "./models-home";
import { ballMaze, cardHolder, diceTower, gearName, spinTop } from "./models-play";
import { cardStand, clinicHook, earringStand, jobTrophy, openSign } from "./models-shop";
import { dadCaddy, easterBunny, flowerBouquet, juneParty, pumpkinLamp } from "./models-dates";
import { VASE_MODELS } from "./models-vase";
import {
  birthLetter,
  domeEjector,
  floralLetter,
  glitterLetter,
  lampLetter,
  lineArtPlaque,
  overlapSign,
  resinLetter,
  shellLetter,
  sideBookmark,
  sunkenLetter,
} from "./models-letters";
import {
  buttonTube,
  doughStamps,
  fitTest,
  lashCase,
  lipstickCase,
  screwPot,
  tissueBox,
} from "./models-screw";
import {
  buttonMagnet,
  coloringSunken,
  coloringTwo,
  cookieOrnament,
  doubleBookmark,
  evaStamp,
  fabricBookmark,
  fabricCard,
  fabricFrame,
  glitterTopper,
  layeredArt,
  layeredPlaque,
  layeredQr,
  multipartImage,
  radialArt,
  resinKeychain,
  roseKeychain,
  roseScrunchie,
  splitLetters,
  stainedBookmark,
  stickerBox,
  wallText,
} from "./models-gifts";
import {
  buttonTest,
  carrotKeychain,
  gridCutter,
  miniMic,
  miniTiles,
  rattanPanel,
  scratchCounter,
  stickStand,
  thermoMold,
} from "./models-craft";
import { isPixContent, isWifiContent, type PreviewTemplate } from "@vortex/shared";
import {
  canOpener,
  foldingBox,
  lamp,
  layeredSign,
  nameKeychain,
  nfcKeychain,
  penHolder,
  pot,
  puzzle,
  qrMissing,
  roller,
  tray,
} from "./models-goods";
import {
  animalKeychain,
  buttonKeychain,
  charm,
  color3Keychain,
  familyPendant,
  magnet,
  mirrorKeychain,
  overlayKeychain,
  paperClip,
  roseName,
  spoolKeychain,
  tubeCase,
  xmasButton,
} from "./models-keychains";
import {
  bowl,
  businessCard,
  cakeStand,
  deskSign,
  framedSign,
  garland,
  nailDisplay,
  napkinRing,
  photoFrame,
  photoHolder,
  rattanLetter,
  slatSign,
  socialSign,
  trophy,
} from "./models-more";
import { adventCalendar, countdown, giftTag, photoOrnament, snowflake, spinningSnowflake, xmasOrnament, xmasTree } from "./models-xmas";
import { bigLetter, bookmark, coloring, cookieCutter, ejector, stamp } from "./models-tools";

export { hexOf, type Built, type Field, type Params, type Slab, type StudioModel } from "./model-kit";

// ---- Moldura com fios ----

/** Quanto os fios e a borda do desenho entram na moldura para ficarem presos nela. */
const ANCHOR = 1.5;

const stringArt: StudioModel = {
  label: "Moldura com fios e base",
  summary: "O formato vira moldura, fios verticais atravessam o vão e o desenho fica apoiado neles.",
  formats: ["heart", "circle", "diamond", "square", "hexagon"],
  usesBorder: true,
  defaults: {
    frameWidth: 8,
    frameDepth: 8,
    designDepth: 8,
    topColorDepth: 2,
    stringSpacing: 5,
    stringWidth: 0.8,
    stringHeight: 1,
    withBase: true,
    baseDepth: 40,
    ...COLORS,
  },
  groups: [
    {
      label: "Moldura",
      open: true,
      fields: [
        { kind: "mm", key: "frameWidth", label: "Largura da moldura", hint: "Vista de frente.", range: [4, 16, 0.5] },
        {
          kind: "mm",
          key: "frameDepth",
          label: "Profundidade da moldura",
          hint: "Espessura da moldura, da mesa de impressão para cima.",
          range: [4, 20, 0.5],
        },
      ],
    },
    {
      label: "Desenho",
      open: true,
      fields: [
        {
          kind: "mm",
          key: "designDepth",
          label: "Profundidade total do desenho",
          hint: "Da mesa até o topo das letras.",
          range: [2, 20, 0.5],
        },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Profundidade da cor de cima",
          hint: "Quanto do topo sai na cor do fio. O resto, por baixo, sai na cor da moldura.",
          range: [0.2, 5, 0.2],
        },
      ],
    },
    {
      label: "Fios",
      open: true,
      fields: [
        { kind: "mm", key: "stringSpacing", label: "Espaçamento entre os fios", range: [3, 10, 0.5] },
        { kind: "mm", key: "stringWidth", label: "Largura do fio", hint: "Com bico 0,4, dois filetes dão 0,8.", range: [0.4, 1.6, 0.1] },
        { kind: "mm", key: "stringHeight", label: "Altura do fio", hint: "Os fios são as primeiras camadas da peça.", range: [0.4, 2, 0.2] },
      ],
    },
    { label: "Base", fields: baseFields },
    {
      label: "Cores",
      open: true,
      fields: colorFields(
        ["Cor da moldura", "Moldura, base e a borda do desenho."],
        ["Cor do fio", "Os fios e o topo do desenho."],
      ),
    },
  ],
  defaultDesign: textDesign("heart", 150, 34, 8),
  printNotes: [
    "Os fios são as primeiras camadas, direto na mesa: não há ponte nem suporte.",
    "Duas cores: a moldura com a borda, e os fios com o topo do desenho.",
    "Fio de 0,8 mm sai com dois filetes de bico 0,4. Ligue a detecção de paredes finas no fatiador.",
  ],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const frameWidth = Math.min(num(params, "frameWidth"), (bounds.maxX - bounds.minX) / 4);
    const sh = num(params, "stringHeight");
    const frameDepth = Math.max(num(params, "frameDepth"), sh + 0.4);
    const inner = offset(outline, -frameWidth);
    let frame = subtract(outline, inner);

    const objects: BuiltObject[] = [];
    let ground = bounds.minY;
    if (on(params, "withBase")) {
      const support = stand(bounds, frameDepth, num(params, "baseDepth"), true);
      frame = unite(frame, subtract(support.foot, inner));
      objects.push(support.base);
      ground = support.ground;
    }

    // Fios: faixas verticais, com uma passando pelo centro, cortadas no vão e entrando um pouco
    // na moldura para ancorar.
    const anchor = Math.min(ANCHOR, frameWidth / 2);
    const stringArea = offset(inner, anchor);
    const innerBounds = boundsOf(inner);
    const stripes: Poly[] = [];
    if (innerBounds) {
      const half = num(params, "stringWidth") / 2;
      const spacing = num(params, "stringSpacing");
      const reach = Math.floor((innerBounds.maxX - half) / spacing);
      for (let k = -reach; k <= reach; k++) {
        stripes.push(rect(k * spacing - half, innerBounds.minY - ANCHOR - 1, k * spacing + half, innerBounds.maxY + ANCHOR + 1));
      }
    }
    const strings = intersect(stripes, stringArea);

    // Desenho: só o que cabe no vão. A borda engorda o desenho e pode entrar na moldura, onde
    // funde com ela (mesma cor).
    const drawn = intersect(designRegion(design), inner);
    const bordered =
      design.border.enabled && design.border.width > 0 ? intersect(offset(drawn, design.border.width), stringArea) : drawn;
    const designDepth = Math.max(num(params, "designDepth"), sh + 0.4);
    const colorFloor = Math.max(sh, designDepth - num(params, "topColorDepth"));

    const slabs: Slab[] = [
      { part: "Fios", color: "b", region: strings, z0: 0, z1: sh },
      // Na altura dos fios a moldura abre caminho para eles; acima, é inteira.
      { part: "Moldura", color: "a", region: subtract(frame, strings), z0: 0, z1: sh },
      { part: "Moldura", color: "a", region: frame, z0: sh, z1: frameDepth },
      { part: "Borda do desenho", color: "a", region: bordered, z0: sh, z1: colorFloor },
      ...paint("Desenho", drawn, colorFloor, designDepth, design),
    ];

    const warnings: string[] = [];
    if (drawn.length === 0) {
      warnings.push("Não há desenho dentro da moldura. Abra o editor e coloque um texto ou uma forma no vão.");
    }
    // Cada pedaço do desenho (já com a borda) precisa de pelo menos um fio por baixo.
    const loose = bordered.filter((part) => area(intersect([part], strings)) < 0.05).length;
    if (loose > 0) {
      warnings.push(
        `${plural(loose, "pedaço do desenho não cruza", "pedaços do desenho não cruzam")} nenhum fio e ${
          loose === 1 ? "sairia solto" : "sairiam soltos"
        } da impressão. Aumente a borda do desenho, aproxime os fios ou mova o pedaço.`,
      );
    }
    return { objects: [{ name: "Moldura", slabs: clean(slabs) }, ...objects], warnings, ground };
  },
};

// ---- Letreiro: o desenho recortado, em pé pela própria espessura ----

const sign: StudioModel = {
  label: "Letreiro recortado",
  summary: "O desenho vira a própria peça, grossa o bastante para ficar em pé.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 15, topColorDepth: 2, joinBar: false, joinBarHeight: 5, baseCut: 0, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura", hint: "Com 15 mm ou mais o letreiro fica em pé sozinho.", range: [3, 40, 0.5] },
        baseCutField,
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Profundidade da cor de cima",
          hint: "Só vale com a borda do desenho ligada: as letras saem numa cor e o contorno em outra.",
          range: [0.2, 6, 0.2],
        },
      ],
    },
    {
      label: "Barra de ligação",
      fields: [
        { kind: "toggle", key: "joinBar", label: "Ligar as letras por uma barra", hint: "Para fonte de letras soltas virar uma peça só." },
        { kind: "mm", key: "joinBarHeight", label: "Altura da barra", range: [2, 15, 0.5], when: (params) => on(params, "joinBar") },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor do contorno", "A borda em volta das letras e a barra."], ["Cor das letras", "O topo do desenho."]),
    },
  ],
  defaultDesign: textDesign("square", 170, 60, 0, 2.4),
  printNotes: ["Sem borda, o arquivo sai numa cor só.", "Não precisa de suporte."],
  bottom: (design) => {
    const bounds = boundsOf(designRegion(design));
    return bounds && bounds.minY - (design.border.enabled ? design.border.width : 0);
  },
  build(design, params) {
    const whole = designRegion(design);
    const bounds = boundsOf(whole);
    if (!bounds) {
      return { objects: [], warnings: ["O desenho está vazio. Abra o editor e coloque um texto ou uma forma."], ground: 0 };
    }
    const depth = num(params, "depth");
    const bordered = design.border.enabled && design.border.width > 0;
    const line = bounds.minY - (bordered ? design.border.width : 0) + num(params, "baseCut");
    const drawn = cutBelow(whole, line);
    let body = bordered ? offset(whole, design.border.width) : whole;
    if (on(params, "joinBar")) {
      body = unite(body, [rect(bounds.minX, bounds.minY, bounds.maxX, bounds.minY + num(params, "joinBarHeight"))]);
    }
    body = cutBelow(body, line);
    const floor = bordered ? Math.max(0.6, depth - num(params, "topColorDepth")) : 0;
    const slabs: Slab[] = bordered
      ? [
          { part: "Contorno", color: "a", region: body, z0: 0, z1: floor },
          ...paint("Letras", drawn, floor, depth, design),
        ]
      : [
          ...paint("Letras", drawn, 0, depth, design),
          // A barra é da cor do contorno, e só o trecho dela que não é letra.
          { part: "Barra", color: "a", region: subtract(body, drawn), z0: 0, z1: depth },
        ];
    const warnings =
      body.length > 1
        ? [`O desenho sai em ${body.length} peças separadas. Ligue a barra ou a borda do desenho para virar uma só.`]
        : [];
    return { objects: [{ name: "Letreiro", slabs: clean(slabs) }], warnings, ground: boundsOf(body)!.minY };
  },
};

// ---- Em pé com base: o desenho recortado sobre uma base de encaixe ----

const standing: StudioModel = {
  label: "Recorte em pé sobre base",
  summary: "O desenho recortado ganha um pé e encaixa numa base. Bom para número de mesa.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 8, topColorDepth: 2, baseDepth: 35, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura", range: [3, 20, 0.5] },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Profundidade da cor de cima",
          hint: "Só vale com a borda do desenho ligada.",
          range: [0.2, 6, 0.2],
        },
      ],
    },
    { label: "Base", fields: [{ kind: "mm", key: "baseDepth", label: "Profundidade da base", hint: "Da frente para trás.", range: [25, 70, 1] }] },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da base", "A base, o pé e o contorno."], ["Cor do desenho", "O topo do desenho."]),
    },
  ],
  defaultDesign: textDesign("square", 110, 90, 0, 0),
  printNotes: ["O pé entra no rasgo da base com 0,3 mm de folga.", "Não precisa de suporte."],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) {
      return { objects: [], warnings: ["O desenho está vazio. Abra o editor e coloque um texto ou uma forma."], ground: 0 };
    }
    const depth = num(params, "depth");
    const bordered = design.border.enabled && design.border.width > 0;
    const support = stand(bounds, depth, num(params, "baseDepth"), false);
    const body = unite(bordered ? offset(drawn, design.border.width) : drawn, support.foot);
    const floor = bordered ? Math.max(0.6, depth - num(params, "topColorDepth")) : 0;
    const slabs: Slab[] = bordered
      ? [
          { part: "Contorno", color: "a", region: body, z0: 0, z1: floor },
          { part: "Contorno", color: "a", region: subtract(body, drawn), z0: floor, z1: depth },
          ...paint("Desenho", drawn, floor, depth, design),
        ]
      : [
          ...paint("Desenho", drawn, 0, depth, design),
          { part: "Pé", color: "a", region: subtract(body, drawn), z0: 0, z1: depth },
        ];
    const warnings =
      body.length > 1
        ? [`${plural(body.length - 1, "pedaço do desenho não toca", "pedaços do desenho não tocam")} o pé e ${body.length === 2 ? "sairia solto" : "sairiam soltos"}. Ligue a borda do desenho ou desça o pedaço.`]
        : [];
    return { objects: [{ name: "Recorte", slabs: clean(slabs) }, support.base], warnings, ground: support.ground };
  },
};

// ---- Placa com relevo ----

const plaque: StudioModel = {
  label: "Placa com relevo",
  summary: "O formato vira uma placa cheia e o desenho sai em relevo sobre ela.",
  formats: ["ticket", "arch", "rectangle", "pill", "scallop", "cloud", "oval", "square", "circle", "heart", "hexagon", "diamond"],
  usesBorder: false,
  defaults: { plateDepth: 3, reliefHeight: 1.2, withBase: true, baseDepth: 35, ...COLORS },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura da placa", range: [1.6, 8, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", hint: "Quanto o desenho sobe da placa.", range: [0.4, 4, 0.2] },
      ],
    },
    { label: "Base", fields: baseFields },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da placa", "A placa, o pé e a base."], ["Cor do relevo", "O desenho."]),
    },
  ],
  defaultDesign: textDesign("ticket", 150, 44, 0, 0),
  printNotes: ["A troca de cor acontece numa altura só: dá para fazer com pausa de troca de filamento.", "Não precisa de suporte."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const plateDepth = num(params, "plateDepth");
    let plate = outline;
    const objects: BuiltObject[] = [];
    let ground = bounds.minY;
    if (on(params, "withBase")) {
      const support = stand(bounds, plateDepth, num(params, "baseDepth"), ["heart", "diamond", "circle", "oval", "scallop"].includes(design.format.kind));
      plate = unite(plate, support.foot);
      objects.push(support.base);
      ground = support.ground;
    }
    const relief = intersect(designRegion(design), outline);
    const slabs: Slab[] = [
      { part: "Placa", color: "a", region: plate, z0: 0, z1: plateDepth },
      ...paint("Relevo", relief, plateDepth, plateDepth + num(params, "reliefHeight"), design),
    ];
    const warnings = relief.length === 0 ? ["Não há desenho sobre a placa. Abra o editor e coloque um texto ou uma forma."] : [];
    return { objects: [{ name: "Placa", slabs: clean(slabs) }, ...objects], warnings, ground };
  },
};

// ---- Chaveiro ----

const keychain: StudioModel = {
  label: "Chaveiro com relevo",
  summary: "Plaquinha com furo para a argola e o desenho em relevo.",
  formats: ["pill", "ticket", "scallop", "cloud", "rectangle", "circle", "oval", "heart", "square", "hexagon", "diamond", "bone"],
  usesBorder: false,
  defaults: { plateDepth: 2.4, reliefHeight: 1, holeDiameter: 4, holeLeft: true, ...COLORS },
  groups: [
    {
      label: "Plaquinha",
      open: true,
      fields: [
        { kind: "mm", key: "plateDepth", label: "Espessura da plaquinha", range: [1.2, 5, 0.2] },
        { kind: "mm", key: "reliefHeight", label: "Altura do relevo", range: [0.4, 3, 0.2] },
      ],
    },
    {
      label: "Furo da argola",
      open: true,
      fields: [
        { kind: "mm", key: "holeDiameter", label: "Diâmetro do furo", range: [2.5, 8, 0.5] },
        { kind: "toggle", key: "holeLeft", label: "Furo na lateral esquerda", hint: "Desligado, o furo fica no topo." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor da plaquinha", "O fundo do chaveiro."], ["Cor do relevo", "O desenho."]),
    },
  ],
  defaultDesign: textDesign("pill", 62, 16, 0, 0),
  printNotes: ["A argola não vem no arquivo: é de metal, comprada à parte.", "Não precisa de suporte."],
  build(design, params) {
    const outline = formatOutline(design);
    const bounds = boundsOf(outline);
    if (!bounds) return null;
    const { tab, hole } = ringTab(outline, num(params, "holeDiameter"), on(params, "holeLeft"));
    const plate = subtract(unite(outline, tab), hole);
    const plateDepth = num(params, "plateDepth");
    const relief = subtract(intersect(designRegion(design), outline), tab);
    const slabs: Slab[] = [
      { part: "Plaquinha", color: "a", region: plate, z0: 0, z1: plateDepth },
      ...paint("Relevo", relief, plateDepth, plateDepth + num(params, "reliefHeight"), design),
    ];
    const warnings = relief.length === 0 ? ["Não há desenho sobre a plaquinha. Abra o editor e coloque um texto ou uma forma."] : [];
    if (plate.length > 1) warnings.push("A aba da argola ficou solta da plaquinha. Mude o lado do furo ou o formato.");
    return { objects: [{ name: "Chaveiro", slabs: clean(slabs) }], warnings, ground: boundsOf(plate)!.minY };
  },
};

// ---- Topo de bolo ----

const topper: StudioModel = {
  label: "Topo de bolo",
  summary: "O desenho recortado, fino, com hastes para espetar.",
  formats: null,
  usesBorder: true,
  defaults: { depth: 2, topColorDepth: 0.6, stickLength: 80, stickWidth: 3.5, twoSticks: true, ...COLORS },
  groups: [
    {
      label: "Peça",
      open: true,
      fields: [
        { kind: "mm", key: "depth", label: "Espessura", range: [1.2, 5, 0.2] },
        {
          kind: "mm",
          key: "topColorDepth",
          label: "Altura da cor de cima",
          hint: "Só vale com a borda do desenho ligada: as letras sobem numa segunda cor.",
          range: [0.2, 2, 0.2],
        },
      ],
    },
    {
      label: "Hastes",
      open: true,
      fields: [
        { kind: "mm", key: "stickLength", label: "Comprimento da haste", hint: "Abaixo do desenho.", range: [30, 140, 5] },
        { kind: "mm", key: "stickWidth", label: "Largura da haste", range: [2, 6, 0.5] },
        { kind: "toggle", key: "twoSticks", label: "Duas hastes", hint: "Desligado, uma haste só, no centro." },
      ],
    },
    {
      label: "Cores",
      open: true,
      fields: colorFields(["Cor do topo", "O corpo e as hastes."], ["Cor das letras", "O relevo, quando a borda está ligada."]),
    },
  ],
  defaultDesign: textDesign("square", 150, 44, 0, 2.4),
  printNotes: ["Confira o comprimento: o desenho mais a haste precisam caber na mesa da impressora.", "Não precisa de suporte."],
  build(design, params) {
    const drawn = designRegion(design);
    const bounds = boundsOf(drawn);
    if (!bounds) {
      return { objects: [], warnings: ["O desenho está vazio. Abra o editor e coloque um texto ou uma forma."], ground: 0 };
    }
    const bordered = design.border.enabled && design.border.width > 0;
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const half = num(params, "stickWidth") / 2;
    const bottom = bounds.minY - num(params, "stickLength");
    const spread = Math.min(width * 0.28, 45);
    const sticks = (on(params, "twoSticks") ? [-spread, spread] : [0]).map((dx) =>
      rect(centerX + dx - half, bottom, centerX + dx + half, bounds.minY + height * 0.45),
    );
    const body = unite(bordered ? offset(drawn, design.border.width) : drawn, sticks);
    const depth = num(params, "depth");
    const slabs: Slab[] = [{ part: "Topo", color: "a", region: body, z0: 0, z1: depth }];
    if (bordered) slabs.push(...paint("Letras", drawn, depth, depth + num(params, "topColorDepth"), design));
    const warnings =
      body.length > 1
        ? [`${plural(body.length - 1, "pedaço do desenho não está preso", "pedaços do desenho não estão presos")} a nenhuma haste. Ligue a borda do desenho ou aproxime o pedaço.`]
        : [];
    return { objects: [{ name: "Topo de bolo", slabs: clean(slabs) }], warnings, ground: bottom };
  },
};

const SITE = "https://vortex3d.com.br";

/** Placa que já abre com um QR code. Escuro sobre claro: invertido, muito celular não lê. */
const qrPlaque: StudioModel = {
  ...plaque,
  label: "Placa de QR code",
  summary: "Placa com QR code em relevo e um texto de chamada. Troque o link no editor.",
  defaults: { ...plaque.defaults, colorA: "#F4F4F2", colorB: "#1D1D21" },
  defaultDesign: (font, text) => ({
    format: { kind: "square", size: 110 },
    objects: [
      { id: newId(), kind: "qr", text: SITE, polys: qrToPolys(SITE), x: 0, y: 9, rotation: 0, size: 72 },
      { id: newId(), kind: "text", text, fontUrl: font.url, fontName: font.name, x: 0, y: -42, rotation: 0, size: 8 },
    ],
    border: { enabled: false, width: 1.6 },
  }),
  printNotes: [
    "Mantenha o QR code escuro sobre fundo claro e teste a leitura com o celular antes de entregar.",
    ...plaque.printNotes,
  ],
};

/** Placa de QR code para um uso certo: abre com o texto da placa e avisa enquanto falta o conteúdo. */
const qrPurpose = (qr: "pix" | "wifi", label: string, matches: (text: string) => boolean, message: string): StudioModel => ({
  ...qrPlaque,
  label,
  qr,
  build(design, params) {
    const built = qrPlaque.build(design, params);
    return built && { ...built, warnings: [...qrMissing(design, matches, message), ...built.warnings] };
  },
});

const pixPlaque = qrPurpose(
  "pix",
  "Placa Pix",
  isPixContent,
  "O QR code ainda é de exemplo. No editor, clique nele, depois em “Trocar conteúdo do QR code”, e informe a chave Pix.",
);
const wifiPlaque = qrPurpose(
  "wifi",
  "Placa de Wi-Fi",
  isWifiContent,
  "O QR code ainda é de exemplo. No editor, clique nele, depois em “Trocar conteúdo do QR code”, e informe a rede e a senha.",
);

const petTag: StudioModel = {
  ...keychain,
  label: "Plaquinha de pet",
  summary: "Plaquinha de coleira em osso ou outro formato, com furo para a argola.",
  defaults: { ...keychain.defaults, holeLeft: false },
  defaultDesign: textDesign("bone", 52, 12, 0, 0),
};

/** Tira com um ícone de um lado e o nome do outro, para mochila e estojo. */
const iconKeychain: StudioModel = {
  ...keychain,
  label: "Chaveiro com ícone e nome",
  summary: "Tira comprida com um ícone e o nome. Boa para etiquetar mochila, estojo e mala.",
  formats: ["bar", "pill", "ticket", "rectangle"],
  defaultDesign: (font, text) => ({
    format: { kind: "bar", size: 84 },
    objects: [textAt(font, text, 9, 0, fitText(text, 62, 13)), iconAt("heart", -27, 0, 12)],
    border: { enabled: false, width: 1.6 },
  }),
  rename: renameBeside(62, 13),
  build: (design, params) => keychain.build(snug(design, design.format.size - 9), params),
};

/** Vários QR codes numa placa só, cada um com a sua legenda. */
const qrList: StudioModel = {
  ...qrPlaque,
  label: "Placa com vários QR codes",
  summary: "Um QR code para cada coisa: cardápio, Wi-Fi, Pix, avaliação. Troque cada um no editor.",
  defaultDesign: (font, text) => ({
    format: { kind: "arch", size: 168 },
    objects: [
      textAt(font, text, 0, 38, fitText(text, 150, 23)),
      ...(
        [
          [-51, "wifi", "Wi-Fi"],
          [0, "phone", "Cardápio"],
          [51, "star", "Avalie"],
        ] as const
      ).flatMap(([x, icon, label]) => [
        iconAt(icon, x, 11, 13),
        { id: newId(), kind: "qr" as const, text: SITE, polys: qrToPolys(SITE), x, y: -25, rotation: 0, size: 46 },
        textAt(NUMBER_FONT, label, x, -58, 9),
      ]),
    ],
    border: { enabled: false, width: 1.6 },
  }),
};

const doorSign: StudioModel = {
  label: "Placa de maçaneta",
  summary: "Pendura na maçaneta do quarto ou do consultório.",
  formats: ["hanger"],
  usesBorder: false,
  defaults: { plateDepth: 2.4, reliefHeight: 0.8, ...COLORS },
  groups: [
    {
      label: "Placa",
      open: true,
      fields: [field("plateDepth", "Espessura", [1.6, 5, 0.2]), field("reliefHeight", "Altura do relevo", [0.4, 2, 0.2])],
    },
    { label: "Cores", open: true, fields: colorFields(["Cor da placa", "O fundo."], ["Cor do relevo", "O desenho."]) },
  ],
  defaultDesign: (font, text) => ({
    format: { kind: "hanger", size: 76 },
    objects: [textAt(font, "Quarto de", 0, -12, 8), textAt(font, text, 0, -31, fitText(text, 80, 27)), iconAt("moon", -10, -59, 19, 10), iconAt("star", 12, -55, 11)],
    border: { enabled: false, width: 1.6 },
  }),
  rename: (design, name) => {
    const texts = design.objects.filter((object) => object.kind === "text");
    const biggest = texts.reduce((best, object) => (object.size > best.size ? object : best), texts[0]);
    return { ...design, objects: design.objects.map((object) => (object === biggest && object.kind === "text" ? { ...object, text: name } : object)) };
  },
  printNotes: ["Meça a maçaneta: o vão tem três quartos da largura da placa.", "Não precisa de suporte."],
  build(design, params) {
    const outline = formatOutline(design);
    const depth = num(params, "plateDepth");
    const relief = intersect(designRegion(design), offset(outline, -0.8));
    const slabs: Slab[] = [
      { part: "Placa", color: "a", region: outline, z0: 0, z1: depth },
      ...paint("Relevo", relief, depth, depth + num(params, "reliefHeight"), design),
    ];
    return { objects: [{ name: "Placa", slabs: clean(slabs) }], warnings: [], ground: boundsOf(outline)!.minY };
  },
};

const coaster: StudioModel = {
  ...tray,
  label: "Porta-copo",
  summary: "Base para copo com borda baixa e o desenho em relevo.",
  formats: ["circle", "scallop", "hexagon", "square", "heart", "cloud"],
  defaults: { ...tray.defaults, height: 5, wall: 2.4, floor: 2.4, reliefHeight: 0.6 },
  defaultDesign: textDesign("scallop", 98, 28, 0, 0),
  printNotes: ["PLA amolece com caneca muito quente. Para bebida quente, prefira PETG.", "Faça o jogo com “Vários nomes de uma vez”.", "Não precisa de suporte."],
};

const onFloor = { face: "a", at: (params: Params) => Number(params.floor) } as const;
const RELIEF = { face: "a", insideFormat: true, frame: true } as const;

/** A mesma arte com fios, comprida e em pé sem base: para o @ da loja. */
const stringHandle: StudioModel = {
  ...stringArt,
  label: "Placa de @ com fios",
  summary: "O @ da loja suspenso por fios numa moldura comprida, que para em pé sozinha.",
  formats: ["bar", "rectangle", "pill", "ticket"],
  styled: true,
  defaults: { ...stringArt.defaults, frameWidth: 6, frameDepth: 20, designDepth: 12, topColorDepth: 2.4, stringSpacing: 4, withBase: false },
  defaultDesign: (font, text) => ({ format: { kind: "bar", size: 172 }, objects: [textAt(font, text, 0, 0, fitText(text, 146, 26))], border: { enabled: true, width: 2 } }),
};

/** Qual modelo de peça cada produto usa. A caixinha vira placa: é a tampa com o desenho em relevo. */
export const MODELS: Record<PreviewTemplate, StudioModel> = {
  string_art: { ...stringArt, styled: true },
  text: decorate(sign, { face: "b" }),
  text_base: decorate(standing, { face: "b" }),
  plaque: decorate(plaque, RELIEF),
  box: decorate(plaque, RELIEF),
  keychain: decorate(keychain, RELIEF),
  cake_topper: decorate(topper, { face: "b" }),
  cookie_cutter: cookieCutter,
  stamp,
  ejector,
  coloring,
  bookmark: decorate(bookmark, RELIEF),
  big_letter: bigLetter,
  qr_plaque: qrPlaque,
  pet_tag: decorate(petTag, RELIEF),
  layered_sign: decorate(layeredSign, { face: "b" }),
  name_keychain: { ...nameKeychain, styled: true },
  nfc_keychain: decorate(nfcKeychain, RELIEF),
  pix_plaque: pixPlaque,
  wifi_plaque: wifiPlaque,
  pot,
  tray: decorate(tray, onFloor),
  pen_holder: penHolder,
  roller,
  lamp,
  puzzle: decorate(puzzle, { face: "a" }),
  can_opener: decorate(canOpener, RELIEF),
  folding_box: foldingBox,
  overlay_keychain: decorate(overlayKeychain, { face: "a" }),
  color3_keychain: { ...color3Keychain, styled: true },
  icon_keychain: decorate(iconKeychain, RELIEF),
  animal_keychain: { ...animalKeychain, styled: true },
  mirror_keychain: { ...mirrorKeychain, styled: true },
  button_keychain: decorate(buttonKeychain, { face: "a", frame: true }),
  charm: { ...charm, styled: true },
  family_pendant: familyPendant,
  spool_keychain: spoolKeychain,
  magnet: decorate(magnet, RELIEF),
  tube_case: tubeCase,
  snowflake: { ...snowflake, styled: true },
  spinning_snowflake: spinningSnowflake,
  xmas_ornament: decorate(xmasOrnament, RELIEF),
  xmas_button: decorate(xmasButton, { face: "a", frame: true }),
  photo_ornament: photoOrnament,
  countdown,
  advent_calendar: adventCalendar,
  xmas_tree: xmasTree,
  gift_tag: decorate(giftTag, RELIEF),
  garland,
  napkin_ring: napkinRing,
  cake_stand: cakeStand,
  bowl,
  trophy,
  rose_name: roseName,
  desk_sign: deskSign,
  framed_sign: decorate(framedSign, { face: "a" }),
  slat_sign: slatSign,
  rattan_letter: rattanLetter,
  qr_list: qrList,
  social_sign: decorate(socialSign, { face: "a" }),
  business_card: businessCard,
  nail_display: decorate(nailDisplay, { face: "a", frame: true }),
  door_sign: decorate(doorSign, RELIEF),
  photo_holder: photoHolder,
  photo_frame: photoFrame,
  coaster: decorate(coaster, onFloor),
  paper_clip: { ...paperClip, styled: true },
  floral_letter: floralLetter,
  lamp_letter: lampLetter,
  sunken_letter: sunkenLetter,
  resin_letter: resinLetter,
  birth_letter: birthLetter,
  shell_letter: shellLetter,
  glitter_letter: glitterLetter,
  overlap_sign: overlapSign,
  controller_wall: controllerWall,
  pencil_topper: pencilTopper,
  name_ruler: nameRuler,
  bottle_tag: bottleTag,
  subject_clip: subjectClip,
  teacher_stamp: teacherStamp,
  pencil_case: pencilCase,
  trace_letters: traceLetters,
  pencil_tube: pencilTube,
  name_cup: nameCup,
  eraser_sleeve: eraserSleeve,
  geometry_set: geometrySet,
  shape_stencil: shapeStencil,
  zipper_pull: zipperPull,
  lunch_tag: lunchTag,
  bag_hook: bagHook,
  notebook_label: notebookLabel,
  open_bookmark: openBookmark,
  page_holder: pageHolder,
  book_stand: bookStand,
  reading_stand: readingStand,
  name_puzzle: namePuzzle,
  letter_tray: letterTray,
  count_cards: countCards,
  number_bars: numberBars,
  slide_table: slideTable,
  syllable_wheel: syllableWheel,
  brazil_map: brazilMap,
  braille_tag: brailleTag,
  reading_guide: readingGuide,
  memory_game: memoryGame,
  domino_set: dominoSet,
  pencil_keeper: pencilKeeper,
  pass_holder: passHolder,
  pencil_sun: pencilSun,
  desk_tidy: deskTidy,
  mini_locker: miniLocker,
  marker_rail: markerRail,
  hall_pass: hallPass,
  reward_coins: rewardCoins,
  class_spinner: classSpinner,
  first_day: firstDay,
  backpack_box: backpackBox,
  plate_keychain: plateKeychain,
  luggage_tag: luggageTag,
  parking_sign: parkingSign,
  cup_adapter: cupAdapter,
  helmet_hook: helmetHook,
  filter_holder: filterHolder,
  capsule_holder: capsuleHolder,
  glass_charms: glassCharms,
  saint_topper: saintTopper,
  place_card: placeCard,
  infinity_heart: infinityHeart,
  tooth_box: toothBox,
  paw_cleaner: pawCleaner,
  food_scoop: foodScoop,
  brush_stand: brushStand,
  makeup_tidy: makeupTidy,
  plant_stake: plantStake,
  hummingbird_feeder: hummingbirdFeeder,
  deck_box: deckBox,
  medal_rack: medalRack,
  bow_keychain: bowKeychain,
  car_keychain: carKeychain,
  helmet_keychain: helmetKeychain,
  race_keychain: raceKeychain,
  cable_wrap: cableWrap,
  broken_heart: brokenHeart,
  cupcake_pick: cupcakePick,
  candle_base: candleBase,
  holy_family: holyFamily,
  grad_sign: gradSign,
  drink_stirrer: drinkStirrer,
  balloon_weight: balloonWeight,
  hand_fan: handFan,
  family_tree: familyTree,
  shower_tag: showerTag,
  feet_magnet: feetMagnet,
  scan_frame: scanFrame,
  growth_ruler: growthRuler,
  closet_divider: closetDivider,
  bow_hanger: bowHanger,
  birthday_garland: birthdayGarland,
  tumbler_handle: tumblerHandle,
  tamper_station: tamperStation,
  shelf_label: shelfLabel,
  herb_stripper: herbStripper,
  cap_board: capBoard,
  spoon_rest: spoonRest,
  bag_seal: bagSeal,
  passport_case: passportCase,
  pill_box: pillBox,
  pacifier_case: pacifierCase,
  waste_bags: wasteBags,
  pick_case: pickCase,
  bait_box: baitBox,
  dice_vault: diceVault,
  card_vault: cardVault,
  screw_box: screwBox,
  slow_feeder: slowFeeder,
  paw_hand: pawHand,
  treat_barrel: treatBarrel,
  leash_rack: leashRack,
  cat_scratcher: catScratcher,
  scoop_stand: scoopStand,
  bird_table: birdTable,
  hair_rack: hairRack,
  soap_tray: soapTray,
  cotton_box: cottonBox,
  polish_rack: polishRack,
  door_hook: doorHook,
  shave_stand: shaveStand,
  brush_case: brushCase,
  perfume_steps: perfumeSteps,
  net_pot: netPot,
  bottle_dripper: bottleDripper,
  aqua_clip: aquaClip,
  seed_tray: seedTray,
  hose_rack: hoseRack,
  plant_trellis: plantTrellis,
  garden_rack: gardenRack,
  cutting_bar: cuttingBar,
  seat_tidy: seatTidy,
  visor_clip: visorClip,
  cup_basket: cupBasket,
  boot_rack: bootRack,
  bike_basket: bikeBasket,
  bike_plate: bikePlate,
  bottle_cage: bottleCage,
  yarn_bowl: yarnBowl,
  paint_rack: paintRack,
  sewing_tidy: sewingTidy,
  guitar_hanger: guitarHanger,
  floss_cards: flossCards,
  gear_tidy: gearTidy,
  phone_card: phoneCard,
  watch_stand: watchStand,
  laptop_dock: laptopDock,
  cable_dock: cableDock,
  tool_rack: toolRack,
  bit_rack: bitRack,
  battery_rack: batteryRack,
  decor_gratitude: decorGratitude,
  decor_god: decorGod,
  decor_faith: decorFaith,
  decor_home: decorHome,
  decor_love: decorLove,
  decor_pray: decorPray,
  decor_family: decorFamily,
  decor_desk: decorDesk,
  discreet_drawer: discreetDrawer,
  gem_planter: gemPlanter,
  wick_planter: wickPlanter,
  wall_planter: wallPlanter,
  tower_planter: towerPlanter,
  frame_planter: framePlanter,
  times_wheel: timesWheel,
  fraction_set: fractionSet,
  learning_clock: learningClock,
  school_set: schoolSet,
  easter_set: easterSet,
  mother_set: motherSet,
  couple_set: coupleSet,
  place_abacus: placeAbacus,
  class_sign: classSign,
  articulated_doll: articulatedDoll,
  neon_sign: neonSign,
  month_plaques: monthPlaques,
  maternity_sign: maternitySign,
  name_earrings: nameEarrings,
  logo_batch: logoBatch,
  faith_keychain: faithKeychain,
  shoe_keychain: shoeKeychain,
  ring_keychain: ringKeeper,
  school_tag: schoolTag,
  name_gyro: nameGyro,
  clicker_keychain: clickerKeychain,
  line_art: lineArtPlaque,
  side_bookmark: sideBookmark,
  dome_ejector: domeEjector,
  lash_case: lashCase,
  lipstick_case: lipstickCase,
  screw_pot: screwPot,
  dough_stamps: doughStamps,
  tissue_box: tissueBox,
  button_tube: buttonTube,
  fit_test: fitTest,
  fabric_frame: fabricFrame,
  fabric_card: fabricCard,
  fabric_bookmark: fabricBookmark,
  stained_bookmark: stainedBookmark,
  double_bookmark: doubleBookmark,
  glitter_topper: glitterTopper,
  cookie_ornament: cookieOrnament,
  sticker_box: stickerBox,
  coloring_two: coloringTwo,
  coloring_sunken: coloringSunken,
  radial_art: radialArt,
  string_handle: stringHandle,
  layered_plaque: layeredPlaque,
  layered_qr: layeredQr,
  layered_art: layeredArt,
  multipart_image: multipartImage,
  resin_keychain: resinKeychain,
  wall_text: wallText,
  split_letters: splitLetters,
  eva_stamp: evaStamp,
  button_magnet: buttonMagnet,
  rose_keychain: roseKeychain,
  rose_scrunchie: roseScrunchie,
  thermo_mold: thermoMold,
  mini_mic: miniMic,
  grid_cutter: gridCutter,
  stick_stand: stickStand,
  mini_tiles: miniTiles,
  rattan_panel: rattanPanel,
  carrot_keychain: carrotKeychain,
  scratch_counter: scratchCounter,
  button_test: buttonTest,
  mug,
  gift_box: giftBox,
  overlap_keychain: overlapKeychain,
  round_stamp: roundStamp,
  coloring_safari: coloringSafari,
  coloring_dinos: coloringDinos,
  coloring_farm: coloringFarm,
  coloring_sea: coloringSea,
  coloring_fruits: coloringFruits,
  coloring_space: coloringSpace,
  coloring_vehicles: coloringVehicles,
  coloring_kingdom: coloringKingdom,
  coloring_board: coloringBoard,
  coloring_puzzle: coloringPuzzle,
  coloring_mandala: coloringMandala,
  coloring_name: coloringName,
  coloring_village: coloringVillage,
  coloring_easter: coloringEaster,
  ...VASE_MODELS,
  lithophane,
  team_coaster: teamCoaster,
  phone_stand: phoneStand,
  pet_feeder: petFeeder,
  piggy_bank: piggyBank,
  house_number: houseNumber,
  key_holder: keyHolder,
  wall_clock: wallClock,
  gamer_stand: gamerStand,
  board_game: boardGame,
  medal,
  jewelry_box: jewelryBox,
  flexi_pet: flexiPet,
  star_map: starMap,
  perpetual_calendar: perpetualCalendar,
  jersey: jersey,
  routine_board: routineBoard,
  scene_lamp: sceneLamp,
  can_holder: canHolder,
  hoodie_mug: hoodieMug,
  varsity_mug: varsityMug,
  puffer_mug: pufferMug,
  jersey_mug: jerseyMug,
  suit_mug: suitMug,
  barrel_mug: barrelMug,
  proposal_box: proposalBox,
  family_topper: familyTopper,
  candy_number: candyNumber,
  baby_rattle: babyRattle,
  photo_book: photoBook,
  bookends: bookends,
  remote_holder: remoteHolder,
  spice_rack: spiceRack,
  cloud_shelf: cloudShelf,
  paper_holder: paperHolder,
  gear_name: gearName,
  spin_top: spinTop,
  dice_tower: diceTower,
  card_holder: cardHolder,
  ball_maze: ballMaze,
  earring_stand: earringStand,
  card_stand: cardStand,
  open_sign: openSign,
  clinic_hook: clinicHook,
  job_trophy: jobTrophy,
  easter_bunny: easterBunny,
  flower_bouquet: flowerBouquet,
  dad_caddy: dadCaddy,
  pumpkin_lamp: pumpkinLamp,
  june_party: juneParty,
  team_opener: teamOpener,
};

/** Tamanho da peça principal deitada na mesa, em mm. */
export function pieceSize(built: Built): { width: number; height: number; depth: number } | null {
  const main = built.objects[0];
  if (!main) return null;
  if (built.size) return built.size;
  const wrapped = main.slabs.find((slab) => slab.wrap);
  if (wrapped) {
    // Relevo num cilindro: o tamanho é o do cilindro com o relevo.
    const width = Math.max(...main.slabs.map((slab) => (slab.wrap ? (slab.wrap.radius + slab.z1) * 2 : 0)));
    return { width, height: width, depth: Math.max(...main.slabs.map((slab) => (slab.wrap ? 0 : slab.z1))) };
  }
  const bounds = boundsOf(union(main.slabs.flatMap(footprint)));
  if (!bounds) return null;
  return {
    width: bounds.maxX - bounds.minX,
    height: bounds.maxY - bounds.minY,
    depth: Math.max(...main.slabs.map((slab) => slab.z1)),
  };
}

/** As fatias que representam a peça num desenho plano, da mais baixa para a mais alta. */
export const flatSlabs = (built: Built | null): Slab[] =>
  [...(built?.flat ?? built?.objects[0]?.slabs ?? [])].sort((a, b) => a.z1 - b.z1);

const builtCache = new WeakMap<Design, WeakMap<Params, { model: StudioModel; /** Fontes e malhas prontas quando a conta foi feita. */ fonts: number; meshes: number; carved: boolean; built: Built | null; fits: Fit[] }>>();

/**
 * O mesmo que `model.build`, sem refazer a conta para o mesmo desenho e os mesmos ajustes. A
 * bancada, a miniatura e a mesa do editor pedem a mesma peça; com imagem de muitas cores, cada
 * conta dessas custa caro.
 */
export const buildPiece = (model: StudioModel, design: Design, params: Params): Built | null => pieceWithFits(model, design, params).built;

/** A peça e cada ajuste de lugar que o desenho levou ao montá-la. */
export function pieceWithFits(model: StudioModel, design: Design, params: Params): { built: Built | null; fits: Fit[] } {
  let byParams = builtCache.get(design);
  if (!byParams) {
    byParams = new WeakMap();
    builtCache.set(design, byParams);
  }
  const cached = byParams.get(params);
  const [fonts, meshes] = [currentFontVersion(), sculptVersion()];
  // Malha nova só interessa a quem tem parte esculpida: num kit, as outras peças não são refeitas por causa dela.
  if (cached && cached.model === model && cached.fonts === fonts && (cached.meshes === meshes || !cached.carved)) return cached;
  let built: Built | null = null;
  const fits = recording(() => { built = model.build(design, params); });
  const done = built as Built | null;
  const carved = Boolean(done && [...done.objects, ...(done.ghosts ?? [])].some(({ slabs }) => slabs.some((slab) => slab.order)));
  byParams.set(params, { model, fonts, meshes, carved, built, fits });
  return { built, fits };
}
