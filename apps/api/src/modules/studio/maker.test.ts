import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { makeFile, placeOf, prepareShop, readView, type MakeOrder } from "./maker";

/** O gerador de verdade, com o módulo que `pnpm run maker` monta. As peças de teste não dependem do banco. */
const order = (slug: string, more: Partial<MakeOrder> = {}): MakeOrder => ({ slug, recipe: {}, material: "petg", ...more });
const here = () => false;

describe("gerador de arquivos", () => {
  it("monta um .3mf que abre como projeto do Bambu Studio", async () => {
    const made = (await makeFile(order("teste/cubo-de-20-mm"), "ana", here))!;
    expect(made).toMatchObject({ title: "Teste Cubo de 20 mm", summary: "1 objeto, 1 cor", caution: "" });
    const text = Buffer.from(made.bytes).toString("latin1");
    expect(text.slice(0, 2)).toBe("PK");
    for (const name of ["3D/3dmodel.model", "Metadata/model_settings.config", "Metadata/project_settings.config"]) expect(text).toContain(name);
  }, 20_000);

  it("esculpe uma coleção de vasos nas threads ajudantes e guarda as malhas", async () => {
    const [one, again] = [await makeFile(order("pronto/trio-de-vasos"), "ana", here), await makeFile(order("pronto/trio-de-vasos"), "ana", here)];
    expect(one!.bytes.length).toBeGreaterThan(1_000_000);
    expect(again!.bytes.length).toBe(one!.bytes.length);
  }, 170_000);

  it("recusa com um aviso o que não existe mais", async () => {
    await expect(makeFile(order("teste/nada"), "ana", here)).rejects.toMatchObject({ status: 422, message: "Esta peça de teste saiu do estúdio." });
    await expect(makeFile(order("kit/nada"), "ana", here)).rejects.toMatchObject({ status: 422 });
  }, 20_000);

  it("monta a peça das ferramentas da Oficina e recusa o pedido que não entende", async () => {
    const ferramenta = (key: string, recipe: unknown) => makeFile(order(`ferramenta/${key}`, { recipe }), "caio", here);
    const label = (await ferramenta("etiqueta", { material: "PLA", color: "Roxo", hex: "#7548F5" }))!;
    expect(label.modelName).toBe("Etiqueta de rolo");
    expect(label.bytes.length).toBeGreaterThan(10_000);
    await expect(ferramenta("gaveta", "nada")).rejects.toMatchObject({ status: 422, message: expect.stringContaining("Não consegui entender") });
    await expect(ferramenta("logo-3d", { layers: [{ hex: "x", shape: "y" }] })).rejects.toMatchObject({ status: 422 });
    await expect(ferramenta("nada", {})).rejects.toMatchObject({ status: 422, message: "Esta ferramenta saiu da Oficina." });
  }, 20_000);

  it("limita quantos cada pessoa põe na fila e larga quem desistiu", async () => {
    let gone = false;
    const mine = [1, 2, 3].map((n) => makeFile(order("teste/cubo-de-20-mm"), "bia", () => n === 3 && gone));
    expect(() => makeFile(order("teste/cubo-de-20-mm"), "bia", here)).toThrow("Espere os outros arquivos");
    gone = true;
    const done = await Promise.all(mine);
    expect(done[0]).not.toBeNull();
    // Em máquina com duas vagas ou uma, o terceiro ainda estava na fila.
    expect(done[2]).toBeNull();
    expect(createHash("sha256").update(done[0]!.bytes).digest("hex")).toHaveLength(64);
  }, 20_000);

  it("diz a cada um o lugar na fila", async () => {
    // A primeira ocupa a vaga, ou as duas primeiras; daí em diante todos esperam.
    const all = ["um", "dois", "tres", "quatro"].map((name) => makeFile(order("teste/cubo-de-20-mm"), name, here, `senha-${name}`));
    expect(placeOf("senha-um")).toMatchObject({ stage: "making", ahead: 0 });
    const [third, fourth] = [placeOf("senha-tres")!, placeOf("senha-quatro")!];
    expect(third.stage).toBe("waiting");
    expect(fourth.ahead).toBe(third.ahead + 1);
    expect(fourth.seconds).toBeGreaterThanOrEqual(third.seconds);
    expect(placeOf("senha-de-ninguem")).toBeNull();
    await Promise.all(all);
    expect(placeOf("senha-quatro")).toBeNull();
  }, 20_000);

  it("prepara na folga sem travar em modelo que saiu", async () => {
    await expect(prepareShop([order("nao-existe")])).resolves.toBeUndefined();
    expect(await readView("0".repeat(64))).toBeNull();
  }, 20_000);
});
