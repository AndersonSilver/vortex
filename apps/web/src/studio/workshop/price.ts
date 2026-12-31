/** Quanto cobrar por uma peça: o que ela custa, a taxa de onde se vende e o lucro que se quer. */
import { record, words } from "./kit";

export interface Channel {
  key: "direct" | "shopee" | "mercado";
  /** Taxa em % do preço. Nulo: a pessoa ainda não disse. */
  fee: number | null;
  /** Valor fixo por venda, em R$. */
  fixed: number | null;
}
export const CHANNELS: Record<Channel["key"], string> = { direct: "Venda direta", shopee: "Shopee", mercado: "Mercado Livre" };

export interface Quote {
  name: string;
  /** Da impressão inteira. */
  grams: number | null;
  hours: number | null;
  /** Quantas peças saem dela. */
  pieces: number | null;
  /** R$ por kg. */
  filament: number | null;
  /** Peça perdida, purga e brim, em % do filamento e do tempo. */
  waste: number | null;
  watts: number | null;
  /** R$ por kWh. */
  energy: number | null;
  /** Desgaste da máquina, em R$ por hora. */
  wear: number | null;
  /** Tempo da pessoa na impressão inteira, em minutos. */
  minutes: number | null;
  /** R$ por hora dela. */
  labour: number | null;
  /** Por peça. */
  packing: number | null;
  other: number | null;
  /** Lucro em % do preço de venda. */
  margin: number;
  channels: Channel[];
  channel: Channel["key"];
  /** Sobe o preço até terminar em ,90. */
  ninety: boolean;
}

/** Valores de partida. São para a pessoa trocar pelos dela. */
export const QUOTE_START: Quote = {
  name: "",
  grams: 45,
  hours: 3,
  pieces: 1,
  filament: 110,
  waste: 8,
  watts: 150,
  energy: 0.9,
  wear: 2,
  minutes: 10,
  labour: 20,
  packing: 2.5,
  other: 0,
  margin: 35,
  channels: [
    { key: "direct", fee: 0, fixed: 0 },
    { key: "shopee", fee: null, fixed: null },
    { key: "mercado", fee: null, fixed: null },
  ],
  channel: "direct",
  ninety: true,
};

export interface Costs {
  filament: number;
  energy: number;
  wear: number;
  labour: number;
  extras: number;
  total: number;
}
/** O custo de uma peça. */
export function costsOf(quote: Quote): Costs {
  const pieces = Math.max(1, quote.pieces ?? 1);
  const lost = 1 + (quote.waste ?? 0) / 100;
  const hours = ((quote.hours ?? 0) * lost) / pieces;
  const filament = ((quote.grams ?? 0) * lost * (quote.filament ?? 0)) / 1000 / pieces;
  const energy = (hours * (quote.watts ?? 0) * (quote.energy ?? 0)) / 1000;
  const wear = hours * (quote.wear ?? 0);
  const labour = ((quote.minutes ?? 0) / 60 / pieces) * (quote.labour ?? 0);
  const extras = (quote.packing ?? 0) + (quote.other ?? 0);
  return { filament, energy, wear, labour, extras, total: filament + energy + wear + labour + extras };
}

export interface Sale {
  price: number;
  /** O que o lugar de venda fica. */
  fee: number;
  profit: number;
  /** Lucro em % do preço. */
  margin: number;
}
/** O que sobra vendendo por `price`. */
export function saleAt(price: number, cost: number, { fee, fixed }: Channel): Sale {
  const taken = (price * (fee ?? 0)) / 100 + (fixed ?? 0);
  const profit = price - taken - cost;
  return { price, fee: taken, profit, margin: price > 0 ? (profit / price) * 100 : 0 };
}
/** O preço que cobre custo e taxa e deixa o lucro pedido. Nulo: taxa e lucro juntos passam do preço inteiro. */
export function priceFor(cost: number, margin: number, channel: Channel, ninety: boolean): Sale | null {
  const left = 1 - ((channel.fee ?? 0) + margin) / 100;
  if (left <= 0.02) return null;
  const exact = Math.ceil(((cost + (channel.fixed ?? 0)) / left) * 100 - 1e-6) / 100;
  const price = ninety ? Math.max(0.9, Math.ceil(exact - 0.9 - 1e-9) + 0.9) : exact;
  return saleAt(Math.round(price * 100) / 100, cost, channel);
}
export const ready = ({ fee }: Channel) => fee !== null;

const amount = (value: unknown, most: number, usual: number | null) => (value === null ? null : typeof value === "number" && Number.isFinite(value) ? Math.min(most, Math.max(0, value)) : usual);

export function readQuote(raw: unknown): Quote {
  const from = record(raw);
  const start = QUOTE_START;
  const take = (key: "grams" | "hours" | "pieces" | "filament" | "waste" | "watts" | "energy" | "wear" | "minutes" | "labour" | "packing" | "other", most: number) => amount(from[key], most, start[key]);
  const channels = Array.isArray(from.channels) ? from.channels.map(record) : [];
  return {
    name: words(from.name, 60),
    grams: take("grams", 100_000),
    hours: take("hours", 5_000),
    pieces: take("pieces", 1_000),
    filament: take("filament", 5_000),
    waste: take("waste", 200),
    watts: take("watts", 5_000),
    energy: take("energy", 20),
    wear: take("wear", 1_000),
    minutes: take("minutes", 10_000),
    labour: take("labour", 5_000),
    packing: take("packing", 10_000),
    other: take("other", 10_000),
    margin: amount(from.margin, 80, start.margin) ?? start.margin,
    channels: start.channels.map((channel) => {
      const own = channels.find(({ key }) => key === channel.key);
      return own ? { key: channel.key, fee: amount(own.fee, 90, channel.fee), fixed: amount(own.fixed, 1_000, channel.fixed) } : channel;
    }),
    channel: from.channel === "shopee" || from.channel === "mercado" ? from.channel : "direct",
    ninety: from.ninety !== false,
  };
}
