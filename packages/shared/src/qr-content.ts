/**
 * O texto que vai dentro do QR code para cada uso. Formato errado aqui vira placa impressa que
 * não funciona, então as regras ficam num lugar só e com teste.
 */

/** Rede Wi-Fi no formato que as câmeras de Android e iPhone reconhecem. */
export function wifiQrContent(ssid: string, password: string): string {
  // Estes caracteres separam os campos; dentro do nome ou da senha precisam de barra.
  const escape = (value: string) => value.replace(/([\\;,:"])/g, "\\$1");
  return password ? `WIFI:T:WPA;S:${escape(ssid)};P:${escape(password)};;` : `WIFI:T:nopass;S:${escape(ssid)};;`;
}

/** Conversa no WhatsApp. O número vai com DDI; número brasileiro sem DDI ganha o 55. */
export function whatsappQrContent(phone: string, message = ""): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) throw new Error("Número incompleto. Informe com DDD.");
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${message.trim() ? `?text=${encodeURIComponent(message.trim())}` : ""}`;
}

export const PIX_KEY_TYPES = ["phone", "document", "email", "random"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];
export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  phone: "Celular",
  document: "CPF ou CNPJ",
  email: "E-mail",
  random: "Chave aleatória",
};

/** A chave como o Banco Central a registra. Lança erro se não couber no tipo escolhido. */
export function normalizePixKey(type: PixKeyType, raw: string): string {
  const value = raw.trim();
  if (type === "phone") {
    let digits = value.replace(/\D/g, "");
    if (digits.length === 13 && digits.startsWith("55")) digits = digits.slice(2);
    if (digits.length !== 11) throw new Error("Celular incompleto: informe DDD e os 9 dígitos.");
    return `+55${digits}`;
  }
  if (type === "document") {
    // CNPJ novo pode ter letras; só a pontuação sai.
    const clean = value.replace(/[.\-/\s]/g, "").toUpperCase();
    if (!/^\d{11}$/.test(clean) && !/^[0-9A-Z]{12}\d{2}$/.test(clean)) throw new Error("CPF tem 11 dígitos e CNPJ, 14.");
    return clean;
  }
  if (type === "email") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.length > 77) throw new Error("E-mail inválido.");
    return value.toLowerCase();
  }
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error("Chave aleatória incompleta: são 32 letras e números separados por traços.");
  }
  return value.toLowerCase();
}

/** CRC-16/CCITT-FALSE, o que fecha o código do Pix. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export interface PixInput {
  keyType: PixKeyType;
  key: string;
  /** Nome de quem recebe. */
  name: string;
  city: string;
  /** Sem valor, quem paga digita na hora. */
  amount?: number | null;
}

/** Código "copia e cola" do Pix estático, no padrão BR Code do Banco Central. */
export function pixQrContent({ keyType, key, name, city, amount }: PixInput): string {
  const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;
  // Nome e cidade vão sem acento: o tamanho é contado em bytes e muito app erra com acento.
  const plain = (value: string, max: number) =>
    value
      .normalize("NFD")
      .replace(/[^\x20-\x7e]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, max)
      .trim();
  const receiver = plain(name, 25);
  const place = plain(city, 15);
  if (!receiver) throw new Error("Informe o nome de quem recebe.");
  if (!place) throw new Error("Informe a cidade.");
  const body =
    field("00", "01") +
    field("26", field("00", "br.gov.bcb.pix") + field("01", normalizePixKey(keyType, key))) +
    field("52", "0000") +
    field("53", "986") +
    (amount && amount > 0 ? field("54", amount.toFixed(2)) : "") +
    field("58", "BR") +
    field("59", receiver) +
    field("60", place) +
    field("62", field("05", "***")) +
    "6304";
  return body + crc16(body);
}

export const isPixContent = (text: string) => text.startsWith("000201") && text.includes("br.gov.bcb.pix");
export const isWifiContent = (text: string) => text.startsWith("WIFI:");
