import { describe, expect, it } from "vitest";
import {
  personalizedFromPrice,
  personalizedOrderCode,
  personalizedPrice,
  personalizedSizeWidthMm,
} from "@vortex/shared";
import {
  buildOrderSnapshot,
  PersonalizationError,
  type OrderableColor,
  type OrderableFont,
  type OrderableProduct,
} from "./personalization-rules";

const FONT: OrderableFont = { id: "f1", name: "Pacifico", fileUrl: "/fonts/p.ttf", active: true };
const COLOR: OrderableColor = { id: "c1", name: "Dourado", hex: "#D4AF37", finish: "metallic", active: true };

function product(overrides: Partial<OrderableProduct> = {}): OrderableProduct {
  return {
    name: "Letreiro com nome",
    previewTemplate: "text",
    basePrice: 15,
    sizes: [
      { label: "10 cm", price: 29.9 },
      { label: "20 cm", price: 54.9 },
    ],
    textFields: [{ label: "Nome", maxLength: 6, placeholder: "" }],
    options: [{ label: "Base de apoio", price: 8 }],
    fontIds: ["f1"],
    colorIds: ["c1"],
    active: true,
    ...overrides,
  };
}

const input = (overrides = {}) => ({
  productId: "p1",
  texts: ["Maria"],
  fontId: "f1",
  colorId: "c1",
  sizeLabel: "20 cm",
  optionLabels: [] as string[],
  ...overrides,
});

describe("personalizedPrice", () => {
  it("soma o tamanho e os adicionais sem erro de centavo", () => {
    expect(personalizedPrice(product(), "20 cm", ["Base de apoio"])).toBe(62.9);
    expect(personalizedPrice(product(), "10 cm")).toBe(29.9);
  });

  it("usa o preço base quando o produto não tem tamanhos", () => {
    expect(personalizedPrice(product({ sizes: [] }), null)).toBe(15);
  });

  it("devolve null para tamanho ou adicional que não existe", () => {
    expect(personalizedPrice(product(), "99 cm")).toBeNull();
    expect(personalizedPrice(product(), null)).toBeNull();
    expect(personalizedPrice(product(), "10 cm", ["LED"])).toBeNull();
  });

  it("não cobra o mesmo adicional duas vezes", () => {
    expect(personalizedPrice(product(), "10 cm", ["Base de apoio", "Base de apoio"])).toBe(37.9);
  });
});

describe("personalizedFromPrice e código", () => {
  it("a partir de é o menor tamanho, ou o preço base sem tamanhos", () => {
    expect(personalizedFromPrice(product())).toBe(29.9);
    expect(personalizedFromPrice(product({ sizes: [] }))).toBe(15);
  });

  it("formata o código com 4 dígitos e deixa crescer", () => {
    expect(personalizedOrderCode(42)).toBe("P-0042");
    expect(personalizedOrderCode(12345)).toBe("P-12345");
  });
});

describe("buildOrderSnapshot", () => {
  it("copia o que o cliente escolheu e calcula o preço", () => {
    const snapshot = buildOrderSnapshot(product(), FONT, COLOR, input({ optionLabels: ["Base de apoio"] }));
    expect(snapshot).toMatchObject({
      productName: "Letreiro com nome",
      texts: [{ label: "Nome", value: "Maria" }],
      fontName: "Pacifico",
      colorName: "Dourado",
      colorFinish: "metallic",
      sizeLabel: "20 cm",
      options: [{ label: "Base de apoio", price: 8 }],
      price: 62.9,
    });
  });

  it("limpa espaços e quebras de linha antes de contar", () => {
    const snapshot = buildOrderSnapshot(product(), FONT, COLOR, input({ texts: ["  Ana\n  Lu "] }));
    expect(snapshot.texts[0].value).toBe("Ana Lu");
  });

  it("conta acento como um caractere", () => {
    expect(() => buildOrderSnapshot(product(), FONT, COLOR, input({ texts: ["Simão"] }))).not.toThrow();
    expect(() => buildOrderSnapshot(product(), FONT, COLOR, input({ texts: ["Simãozinho"] }))).toThrow(
      PersonalizationError,
    );
  });

  it("recusa texto vazio", () => {
    expect(() => buildOrderSnapshot(product(), FONT, COLOR, input({ texts: ["   "] }))).toThrow(/Digite o texto/);
  });

  it("recusa quantidade de textos diferente dos campos", () => {
    expect(() => buildOrderSnapshot(product(), FONT, COLOR, input({ texts: ["a", "b"] }))).toThrow(
      PersonalizationError,
    );
  });

  it("recusa fonte ou cor fora da lista do produto, ou desativada", () => {
    expect(() => buildOrderSnapshot(product({ fontIds: [] }), FONT, COLOR, input())).toThrow(/fonte/);
    expect(() => buildOrderSnapshot(product(), { ...FONT, active: false }, COLOR, input())).toThrow(/fonte/);
    expect(() => buildOrderSnapshot(product(), FONT, null, input())).toThrow(/cor/);
  });

  it("recusa tamanho que não existe e produto inativo", () => {
    expect(() => buildOrderSnapshot(product(), FONT, COLOR, input({ sizeLabel: "1 m" }))).toThrow(/tamanho/);
    expect(() => buildOrderSnapshot(product({ active: false }), FONT, COLOR, input())).toThrow(/disponível/);
  });

  it("ignora tamanho enviado quando o produto não tem tamanhos", () => {
    const snapshot = buildOrderSnapshot(product({ sizes: [] }), FONT, COLOR, input({ sizeLabel: "20 cm" }));
    expect(snapshot.sizeLabel).toBeNull();
    expect(snapshot.price).toBe(15);
  });
});

describe("personalizedSizeWidthMm", () => {
  it("usa a largura cadastrada quando existe", () => {
    expect(personalizedSizeWidthMm({ label: "Grande", widthMm: 240 })).toBe(240);
  });

  it("lê o número do rótulo, em centímetros por padrão", () => {
    expect(personalizedSizeWidthMm({ label: "15 cm" })).toBe(150);
    expect(personalizedSizeWidthMm({ label: "7,5cm" })).toBe(75);
    expect(personalizedSizeWidthMm({ label: "80 mm" })).toBe(80);
    expect(personalizedSizeWidthMm({ label: "8 x 8 cm" })).toBe(80);
    expect(personalizedSizeWidthMm({ label: "20" })).toBe(200);
  });

  it("devolve null quando o rótulo não tem número", () => {
    expect(personalizedSizeWidthMm({ label: "Grande" })).toBeNull();
  });
});
