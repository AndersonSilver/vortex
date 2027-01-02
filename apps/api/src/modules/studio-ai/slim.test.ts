import { describe, expect, it, vi } from "vitest";
import { slim } from "./slim";

/** Uma rosca ondulada e fechada. Cada canto da emenda aparece duas vezes, como na textura do gerador. */
function ring(around: number, across: number, parts = 1): Buffer {
  const [points, faces] = [new Float32Array((around + 1) * (across + 1) * 3), new Uint32Array(around * across * 6)];
  for (let i = 0, at = 0; i <= around; i++) {
    for (let k = 0; k <= across; k++) {
      const [a, b] = [((i % around) / around) * Math.PI * 2, ((k % across) / across) * Math.PI * 2];
      const r = 0.12 + 0.01 * Math.sin(a * 9);
      points.set([(0.35 + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (0.35 + r * Math.cos(b)) * Math.sin(a)], at);
      at += 3;
    }
  }
  for (let i = 0, at = 0; i < around; i++) {
    for (let k = 0; k < across; k++, at += 6) {
      const [a, b] = [i * (across + 1) + k, (i + 1) * (across + 1) + k];
      faces.set([a, a + 1, b, b, a + 1, b + 1], at);
    }
  }
  const body = Buffer.concat([Buffer.from(points.buffer), Buffer.from(faces.buffer)]);
  const primitive = { attributes: { POSITION: 0 }, indices: 1 };
  const text = JSON.stringify({
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: Array.from({ length: parts }, (_, n) => n) }],
    nodes: Array.from({ length: parts }, (_, mesh) => ({ mesh, translation: [mesh, 0, 0] })),
    meshes: Array.from({ length: parts }, () => ({ primitives: [primitive] })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: points.length / 3, type: "VEC3" },
      { bufferView: 1, componentType: 5125, count: faces.length, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: points.byteLength },
      { buffer: 0, byteOffset: points.byteLength, byteLength: faces.byteLength },
    ],
    buffers: [{ byteLength: body.length }],
  });
  const head = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
  const lead = Buffer.alloc(20);
  [0x46546c67, 2, 28 + head.length + body.length, head.length, 0x4e4f534a].forEach((value, i) => lead.writeUInt32LE(value, i * 4));
  const middle = Buffer.alloc(8);
  middle.writeUInt32LE(body.length, 0);
  middle.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([lead, head, middle, body]);
}

/** Triângulos e arestas sem par de cada malha do arquivo. */
function read(bytes: Buffer) {
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  const head = bytes.readUInt32LE(12);
  const file = JSON.parse(bytes.subarray(20, 20 + head).toString());
  const at = (index: number, item: number) => 28 + head + file.bufferViews[file.accessors[index].bufferView].byteOffset + item;
  return (file.meshes as { primitives: { attributes: { POSITION: number }; indices: number }[] }[]).map(({ primitives: [{ attributes, indices }] }) => {
    const seats = new Map<string, number>();
    const seatOf = Array.from({ length: file.accessors[attributes.POSITION].count }, (_, i) => {
      const key = [0, 4, 8].map((k) => bytes.readFloatLE(at(attributes.POSITION, i * 12 + k)) + 0).join();
      if (!seats.has(key)) seats.set(key, seats.size);
      return seats.get(key)!;
    });
    const edges = new Map<number, number>();
    const { count } = file.accessors[indices];
    for (let i = 0; i < count; i++) {
      const [a, b] = [i, i % 3 === 2 ? i - 2 : i + 1].map((n) => seatOf[bytes.readUInt32LE(at(indices, n * 4))]);
      const edge = Math.min(a, b) * 2 ** 25 + Math.max(a, b);
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
    return { triangles: count / 3, odd: [...edges.values()].filter((sides) => sides !== 2).length };
  });
}

describe("peça pesada do gerador", () => {
  it("sai com bem menos triângulos e continua fechada", async () => {
    const [piece] = read(await slim(ring(900, 320)));
    expect(piece.triangles).toBeLessThan(400_000);
    expect(piece.triangles).toBeGreaterThan(5_000);
    expect(piece.odd).toBe(0);
  }, 60_000);

  it("guarda a divisão em partes", async () => {
    const parts = read(await slim(ring(800, 200, 2)));
    expect(parts).toHaveLength(2);
    for (const { triangles, odd } of parts) expect([triangles < 320_000, odd]).toEqual([true, 0]);
  }, 60_000);

  it("não mexe na peça leve, nem perde a que não consegue abrir", async () => {
    const light = ring(40, 20);
    expect(await slim(light)).toBe(light);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = Buffer.alloc(9 * 1024 * 1024, 7);
    expect(await slim(broken)).toBe(broken);
    expect(quiet).toHaveBeenCalledOnce();
    quiet.mockRestore();
  }, 60_000);
});
