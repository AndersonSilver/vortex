import { describe, expect, it } from "vitest";
import { crc16, isPixContent, normalizePixKey, pixQrContent, whatsappQrContent, wifiQrContent } from "@vortex/shared";

/** Lê os campos "id, tamanho, valor" do código, para conferir que ele se desmonta sem sobra. */
function parse(code: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (let i = 0; i < code.length; ) {
    const size = Number(code.slice(i + 2, i + 4));
    fields[code.slice(i, i + 2)] = code.slice(i + 4, i + 4 + size);
    i += 4 + size;
  }
  return fields;
}

describe("pix", () => {
  it("usa o CRC-16/CCITT-FALSE (vetor de referência)", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("monta um código que se desmonta campo a campo e fecha o CRC", () => {
    const code = pixQrContent({ keyType: "phone", key: "(35) 98888-7777", name: "Vórtex 3D Impressões e Presentes", city: "Brazópolis", amount: 49.9 });
    const fields = parse(code);
    expect(parse(fields["26"])).toEqual({ "00": "br.gov.bcb.pix", "01": "+5535988887777" });
    expect(fields["54"]).toBe("49.90");
    expect(fields["59"]).toBe("Vortex 3D Impressoes e Pr");
    expect(fields["60"]).toBe("Brazopolis");
    expect(fields["63"]).toBe(crc16(code.slice(0, -4)));
    expect(isPixContent(code)).toBe(true);
  });

  it("sem valor, não manda o campo de valor", () => {
    expect(parse(pixQrContent({ keyType: "email", key: "A@B.com", name: "A", city: "B" }))["54"]).toBeUndefined();
  });

  it("recusa chave que não cabe no tipo", () => {
    expect(() => normalizePixKey("phone", "8888-7777")).toThrow();
    expect(() => normalizePixKey("document", "123")).toThrow();
    expect(() => normalizePixKey("random", "abc")).toThrow();
    expect(normalizePixKey("document", "12.345.678/0001-95")).toBe("12345678000195");
  });
});

describe("wi-fi e whatsapp", () => {
  it("protege os caracteres que separam campos", () => {
    expect(wifiQrContent("Casa;1", 'a:b"c\\')).toBe('WIFI:T:WPA;S:Casa\\;1;P:a\\:b\\"c\\\\;;');
    expect(wifiQrContent("Aberta", "")).toBe("WIFI:T:nopass;S:Aberta;;");
  });

  it("completa o DDI", () => {
    expect(whatsappQrContent("(35) 98888-7777", "Oi, tudo?")).toBe("https://wa.me/5535988887777?text=Oi%2C%20tudo%3F");
    expect(() => whatsappQrContent("8888")).toThrow();
  });
});
