/** Escritor de .zip com a compressão do próprio Node, várias vezes mais rápida que uma em JavaScript. */
import { crc32, deflateRawSync } from "node:zlib";

/** 1º de janeiro de 1980, a data mais antiga do formato: o mesmo desenho dá sempre o mesmo arquivo. */
const DATE = 0x21;
const UTF8 = 0x800;

/** `packed`: os arquivos já saem comprimidos e entram como estão. */
export function zip(files: Record<string, string | Uint8Array>, packed = false): Uint8Array {
  const [bodies, index]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const [title, content] of Object.entries(files)) {
    const name = Buffer.from(title);
    const raw = typeof content === "string" ? Buffer.from(content) : content;
    const body = packed ? Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength) : deflateRawSync(raw);
    const facts = Buffer.alloc(26);
    facts.writeUInt16LE(20, 0);
    facts.writeUInt16LE(UTF8, 2);
    facts.writeUInt16LE(packed ? 0 : 8, 4);
    facts.writeUInt16LE(DATE, 8);
    facts.writeUInt32LE(crc32(raw), 10);
    facts.writeUInt32LE(body.length, 14);
    facts.writeUInt32LE(raw.length, 18);
    facts.writeUInt16LE(name.length, 22);
    bodies.push(Buffer.from("PK\x03\x04", "latin1"), facts, name, body);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    // No índice, a versão de quem escreveu vem antes dos mesmos dados.
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), facts, tail, name);
    at += 4 + facts.length + name.length + body.length;
  }
  const count = Object.keys(files).length;
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(index.reduce((sum, part) => sum + part.length, 0), 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...bodies, ...index, end]);
}
