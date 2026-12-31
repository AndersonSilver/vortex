/**
 * Ícones prontos do editor. Cada um é um trecho de SVG preenchido numa caixa de 24 × 24; só
 * forma cheia funciona, porque traço sem preenchimento não tem área para virar peça.
 */
export interface StudioIcon {
  key: string;
  label: string;
  svg: string;
}

const star = (points: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 === 0 ? 11 : inner;
    const angle = -Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
    return `${(12 + Math.cos(angle) * radius).toFixed(2)},${(12 + Math.sin(angle) * radius).toFixed(2)}`;
  }).join(" ");

const petals = (count: number, distance: number, radius: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return `<circle cx="${(12 + Math.cos(angle) * distance).toFixed(2)}" cy="${(12 + Math.sin(angle) * distance).toFixed(2)}" r="${radius}"/>`;
  }).join("");

/** O mesmo trecho repetido em volta do centro. */
const around = (count: number, svg: string) =>
  Array.from({ length: count }, (_, i) => `<g transform="rotate(${(i * 360) / count} 12 12)">${svg}</g>`).join("");

export const ICONS: StudioIcon[] = [
  {
    key: "heart",
    label: "Coração",
    svg: '<path d="M12 21 C5 15.5 2 12 2 8.2 C2 5.2 4.3 3 7.1 3 C9.1 3 10.9 4 12 5.7 C13.1 4 14.9 3 16.9 3 C19.7 3 22 5.2 22 8.2 C22 12 19 15.5 12 21 Z"/>',
  },
  { key: "star", label: "Estrela", svg: `<polygon points="${star(5, 4.6)}"/>` },
  { key: "sparkle", label: "Brilho", svg: `<polygon points="${star(4, 3.2)}"/>` },
  { key: "burst", label: "Sol", svg: `<polygon points="${star(12, 7.6)}"/>` },
  { key: "flower", label: "Flor", svg: `${petals(6, 5.6, 4.2)}<circle cx="12" cy="12" r="4.4"/>` },
  {
    key: "rocket",
    label: "Foguete",
    svg: '<path fill-rule="evenodd" d="M12 1 C16 5 17 10 16.4 15 L7.6 15 C7 10 8 5 12 1 Z M12 7 A2.2 2.2 0 1 0 12 11.4 A2.2 2.2 0 1 0 12 7 Z"/><polygon points="7.6,10 3.4,16 3.4,20 8,15"/><polygon points="16.4,10 20.6,16 20.6,20 16,15"/><polygon points="9.8,16.2 14.2,16.2 12,22.5"/>',
  },
  {
    key: "planet",
    label: "Planeta",
    svg: '<circle cx="12" cy="12" r="6"/><path fill-rule="evenodd" transform="rotate(-22 12 12)" d="M0.5 12 A11.5 3.8 0 1 0 23.5 12 A11.5 3.8 0 1 0 0.5 12 Z M3 12 A9 1.9 0 1 0 21 12 A9 1.9 0 1 0 3 12 Z"/>',
  },
  { key: "leaf", label: "Folha", svg: '<path d="M12 1.5 C19.5 8 19 17 12 22.5 C5 17 4.5 8 12 1.5 Z"/>' },
  {
    key: "butterfly",
    label: "Borboleta",
    svg: '<ellipse cx="6.6" cy="8" rx="5.2" ry="4.6" transform="rotate(35 6.6 8)"/><ellipse cx="17.4" cy="8" rx="5.2" ry="4.6" transform="rotate(-35 17.4 8)"/><ellipse cx="8" cy="16.2" rx="3.7" ry="3.9"/><ellipse cx="16" cy="16.2" rx="3.7" ry="3.9"/><ellipse cx="12" cy="12.4" rx="1.3" ry="7.4"/>',
  },
  {
    key: "paw",
    label: "Patinha",
    svg: '<ellipse cx="12" cy="16" rx="5.4" ry="4.4"/><ellipse cx="5.2" cy="10.6" rx="2.3" ry="3"/><ellipse cx="9.4" cy="6.2" rx="2.3" ry="3.1"/><ellipse cx="14.6" cy="6.2" rx="2.3" ry="3.1"/><ellipse cx="18.8" cy="10.6" rx="2.3" ry="3"/>',
  },
  {
    key: "moon",
    label: "Lua",
    svg: '<path d="M15.5 2.5 A10 10 0 1 0 21.5 17 A8 8 0 0 1 15.5 2.5 Z"/>',
  },
  {
    key: "cloud",
    label: "Nuvem",
    svg: '<circle cx="8" cy="14" r="5"/><circle cx="13" cy="10.5" r="6"/><circle cx="17.5" cy="14.5" r="4.5"/><rect x="8" y="13" width="9.5" height="6"/>',
  },
  {
    key: "crown",
    label: "Coroa",
    svg: '<polygon points="2,7 7,12 12,4 17,12 22,7 20,20 4,20"/>',
  },
  {
    key: "bolt",
    label: "Raio",
    svg: '<polygon points="13.5,1.5 4,13.5 11,13.5 9.5,22.5 20,9.5 12.8,9.5"/>',
  },
  {
    key: "balloon",
    label: "Balão",
    svg: '<ellipse cx="12" cy="9.5" rx="7" ry="8"/><polygon points="10.4,17 13.6,17 14.4,20 9.6,20"/>',
  },
  {
    key: "house",
    label: "Casa",
    svg: '<polygon points="12,2.5 22,11.5 19,11.5 19,21 5,21 5,11.5 2,11.5"/>',
  },
  {
    key: "note",
    label: "Nota",
    svg: '<ellipse cx="8" cy="18" rx="4" ry="3"/><rect x="10" y="4" width="2.4" height="14"/><polygon points="10,4 20,2 20,7.5 10,9.5"/>',
  },
  {
    key: "ring",
    label: "Aliança",
    svg: '<path fill-rule="evenodd" d="M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 Z M12 6.6 A5.4 5.4 0 1 1 12 17.4 A5.4 5.4 0 1 1 12 6.6 Z"/>',
  },
  {
    key: "cross",
    label: "Cruz",
    svg: '<polygon points="9.6,2 14.4,2 14.4,7.6 20,7.6 20,12.4 14.4,12.4 14.4,22 9.6,22 9.6,12.4 4,12.4 4,7.6 9.6,7.6"/>',
  },
  {
    key: "drop",
    label: "Gota",
    svg: '<path d="M12 2 C16 8 19 11.5 19 15 A7 7 0 0 1 5 15 C5 11.5 8 8 12 2 Z"/>',
  },
  {
    key: "tulip",
    label: "Tulipa",
    svg: '<path d="M4 3.6 C6.8 4.4 8.4 5.8 9.2 7.6 C9.6 4.8 10.6 2.8 12 1.2 C13.4 2.8 14.4 4.8 14.8 7.6 C15.6 5.8 17.2 4.4 20 3.6 C21.2 10.6 18.6 14.6 12.9 15 L12.9 23 L11.1 23 L11.1 15 C5.4 14.6 2.8 10.6 4 3.6 Z"/><path d="M11.4 22.4 C7 22 4.2 19.6 3.4 16 C7.6 16.2 10.6 18.4 11.4 22.4 Z"/><path d="M12.6 22.4 C17 22 19.8 19.6 20.6 16 C16.4 16.2 13.4 18.4 12.6 22.4 Z"/>',
  },
  {
    key: "bow",
    label: "Laço",
    svg: '<path d="M10.6 9.4 C7 5 2.6 3.6 1.4 5 C0.4 6.4 0.4 12 1.6 13.4 C2.8 14.6 7.4 13.2 10.6 11 Z"/><path d="M13.4 9.4 C17 5 21.4 3.6 22.6 5 C23.6 6.4 23.6 12 22.4 13.4 C21.2 14.6 16.6 13.2 13.4 11 Z"/><rect x="9.4" y="7.4" width="5.2" height="5.6" rx="1.8"/><polygon points="10.2,12 12,12.6 9,21.4 6.8,19 3.8,20.4"/><polygon points="13.8,12 12,12.6 15,21.4 17.2,19 20.2,20.4"/>',
  },
  // ---- Natal ----
  {
    key: "snowflake",
    label: "Floco de neve",
    svg: around(6, '<rect x="11.2" y="1" width="1.6" height="11"/><polygon points="12,6.4 8.4,3.9 9.3,2.6 12,4.5 14.7,2.6 15.6,3.9"/><polygon points="12,9.6 9.4,7.8 10.3,6.5 12,7.7 13.7,6.5 14.6,7.8"/>'),
  },
  {
    key: "pine",
    label: "Pinheiro",
    svg: '<polygon points="12,1 16.6,7.4 14.4,7.4 18.6,13 15.8,13 20.6,19.4 13.6,19.4 13.6,23 10.4,23 10.4,19.4 3.4,19.4 8.2,13 5.4,13 9.6,7.4 7.4,7.4"/>',
  },
  {
    key: "gift",
    label: "Presente",
    svg: '<path fill-rule="evenodd" d="M3.4 12.6 L10.9 12.6 L10.9 22 L3.4 22 Z M13.1 12.6 L20.6 12.6 L20.6 22 L13.1 22 Z M2 7.4 L10.9 7.4 L10.9 11.4 L2 11.4 Z M13.1 7.4 L22 7.4 L22 11.4 L13.1 11.4 Z"/><path fill-rule="evenodd" d="M12 7.6 C9.4 7.6 5.4 7 5.4 4.2 C5.4 2.4 6.8 1.4 8.2 1.4 C10.2 1.4 11.4 3.4 12 5 C12.6 3.4 13.8 1.4 15.8 1.4 C17.2 1.4 18.6 2.4 18.6 4.2 C18.6 7 14.6 7.6 12 7.6 Z M10.4 5.9 C10 4.6 9.2 3.1 8.2 3.1 C7.6 3.1 7.1 3.5 7.1 4.2 C7.1 5.4 8.8 5.8 10.4 5.9 Z M13.6 5.9 C15.2 5.8 16.9 5.4 16.9 4.2 C16.9 3.5 16.4 3.1 15.8 3.1 C14.8 3.1 14 4.6 13.6 5.9 Z"/>',
  },
  {
    key: "bell",
    label: "Sino",
    svg: '<path d="M12 1.4 C13.2 1.4 14 2.2 14 3.4 C17 4.4 18.6 7 18.8 10.4 C19 14 19.6 15.8 21.6 17.6 L21.6 19 L2.4 19 L2.4 17.6 C4.4 15.8 5 14 5.2 10.4 C5.4 7 7 4.4 10 3.4 C10 2.2 10.8 1.4 12 1.4 Z"/><path d="M9 20 L15 20 A3 3 0 0 1 9 20 Z"/>',
  },
  {
    key: "candy",
    label: "Bengala doce",
    svg: '<path d="M8.4 13.4 L12.6 12 L12.6 17 L8.4 18.4 Z"/><path d="M8.4 19.8 L12.6 18.4 L12.6 22.6 L8.4 22.6 Z"/><path d="M8.4 7.6 L12.6 8 L12.6 10.6 L8.4 12 Z"/><path d="M8.6 6.2 C9 4.4 10 3 11.4 2.1 L13.4 5.6 C13 5.9 12.8 6.3 12.7 6.7 Z"/><path d="M12.7 1.5 C14.2 1 15.9 1.1 17.3 1.8 L15.6 5.4 C15.2 5.2 14.9 5.2 14.6 5.2 Z"/><path d="M18.5 2.5 C20 3.6 20.8 5.3 20.8 7.2 L20.8 9.6 L16.6 9.6 L16.6 7.2 C16.6 6.8 16.6 6.4 16.5 6.1 Z"/>',
  },
  {
    key: "holly",
    label: "Azevinho",
    svg: '<path d="M10.6 13.6 C9.6 11 9.8 9.6 7.8 9 C7.8 7 6.4 6 4.6 6.2 C4 4.4 2.6 3.4 1 3.4 C1 5 1.6 6.6 3.2 7.6 C2.6 9.4 3.4 11 5.2 11.6 C5.2 13.6 7.8 14 10.6 13.6 Z"/><path d="M13.4 13.6 C14.4 11 14.2 9.6 16.2 9 C16.2 7 17.6 6 19.4 6.2 C20 4.4 21.4 3.4 23 3.4 C23 5 22.4 6.6 20.8 7.6 C21.4 9.4 20.6 11 18.8 11.6 C18.8 13.6 16.2 14 13.4 13.6 Z"/><circle cx="9.2" cy="17" r="2.6"/><circle cx="14.8" cy="17" r="2.6"/><circle cx="12" cy="21" r="2.6"/>',
  },
  {
    key: "santahat",
    label: "Gorro de Noel",
    svg: '<path d="M4.6 15.6 C4.6 8 8.4 3 13.4 3 C17.4 3 20 6 21 11 C19.4 10.2 18 9.6 16.8 9.6 C18 11.4 18.8 13.4 19 15.6 Z"/><rect x="2.6" y="16.8" width="18.4" height="4.6" rx="2.3"/><circle cx="21" cy="13.4" r="2.2"/>',
  },
  {
    key: "reindeer",
    label: "Rena",
    svg: '<path fill-rule="evenodd" d="M12 9.6 C15.4 9.6 16.8 12 16.4 15 C16 19 14.4 22.6 12 22.6 C9.6 22.6 8 19 7.6 15 C7.2 12 8.6 9.6 12 9.6 Z M10 13 A0.95 0.95 0 1 0 10 14.9 A0.95 0.95 0 1 0 10 13 Z M14 13 A0.95 0.95 0 1 0 14 14.9 A0.95 0.95 0 1 0 14 13 Z M12 17.6 A1.9 1.6 0 1 0 12 20.8 A1.9 1.6 0 1 0 12 17.6 Z"/><path d="M7.8 11.6 C5.6 10 3.4 10.2 2.2 11.6 C3.6 13.6 5.8 14 7.6 13.4 Z"/><path d="M16.2 11.6 C18.4 10 20.6 10.2 21.8 11.6 C20.4 13.6 18.2 14 16.4 13.4 Z"/><polygon points="10.6,10.6 9.2,10.8 6.8,7.6 3.6,7 2.4,3.6 3.8,3.1 4.8,5.6 6.4,5.9 6,1.8 7.5,1.7 8,6.4"/><polygon points="13.4,10.6 14.8,10.8 17.2,7.6 20.4,7 21.6,3.6 20.2,3.1 19.2,5.6 17.6,5.9 18,1.8 16.5,1.7 16,6.4"/>',
  },
  {
    key: "snowman",
    label: "Boneco de neve",
    svg: '<path fill-rule="evenodd" d="M12 10.8 A6 6 0 1 0 12 22.8 A6 6 0 1 0 12 10.8 Z M12 13.4 A0.9 0.9 0 1 0 12 15.2 A0.9 0.9 0 1 0 12 13.4 Z M12 17 A0.9 0.9 0 1 0 12 18.8 A0.9 0.9 0 1 0 12 17 Z"/><path fill-rule="evenodd" d="M12 4.4 A4 4 0 1 0 12 12.4 A4 4 0 1 0 12 4.4 Z M10.5 6.7 A0.8 0.8 0 1 0 10.5 8.3 A0.8 0.8 0 1 0 10.5 6.7 Z M13.5 6.7 A0.8 0.8 0 1 0 13.5 8.3 A0.8 0.8 0 1 0 13.5 6.7 Z"/><polygon points="7.4,4 16.6,4 16.6,5.4 7.4,5.4"/><rect x="9.2" y="0.6" width="5.6" height="4"/><polygon points="6.8,14.6 1.8,11 2.7,9.8 7.8,13.4"/><polygon points="17.2,14.6 22.2,11 21.3,9.8 16.2,13.4"/>',
  },
  {
    key: "bauble",
    label: "Bola de Natal",
    svg: '<path fill-rule="evenodd" d="M12 5.4 A8.6 8.6 0 1 0 12 22.6 A8.6 8.6 0 1 0 12 5.4 Z M4.9 12.4 L8.4 14.6 L12 12.4 L15.6 14.6 L19.1 12.4 L19.5 14.6 L15.6 17 L12 14.8 L8.4 17 L4.5 14.6 Z"/><rect x="9.8" y="3" width="4.4" height="3"/><path fill-rule="evenodd" d="M12 0.4 A1.9 1.9 0 1 0 12 4.2 A1.9 1.9 0 1 0 12 0.4 Z M12 1.5 A0.8 0.8 0 1 0 12 3.1 A0.8 0.8 0 1 0 12 1.5 Z"/>',
  },
  // ---- Profissões e dia a dia ----
  {
    key: "scales",
    label: "Balança",
    svg: '<rect x="11.1" y="3" width="1.8" height="17"/><rect x="6.6" y="19.8" width="10.8" height="2.2"/><rect x="3.4" y="4.6" width="17.2" height="1.8"/><circle cx="12" cy="3.4" r="1.9"/><path fill-rule="evenodd" d="M4.8 5.6 L9 14 L0.6 14 Z M4.8 8.6 L2.9 12.7 L6.7 12.7 Z"/><path d="M0.4 13.4 L9.2 13.4 A4.4 3.6 0 0 1 0.4 13.4 Z"/><path fill-rule="evenodd" d="M19.2 5.6 L23.4 14 L15 14 Z M19.2 8.6 L17.3 12.7 L21.1 12.7 Z"/><path d="M14.8 13.4 L23.6 13.4 A4.4 3.6 0 0 1 14.8 13.4 Z"/>',
  },
  {
    key: "tooth",
    label: "Dente",
    svg: '<path d="M7.4 2 C9.4 2 10.4 3.2 12 3.2 C13.6 3.2 14.6 2 16.6 2 C19.8 2 21.4 4.6 21.2 8 C21 11.4 19.4 13 18.8 16 C18.2 19.4 17.8 22.4 16 22.4 C14 22.4 14.4 15.4 12 15.4 C9.6 15.4 10 22.4 8 22.4 C6.2 22.4 5.8 19.4 5.2 16 C4.6 13 3 11.4 2.8 8 C2.6 4.6 4.2 2 7.4 2 Z"/>',
  },
  {
    key: "scissors",
    label: "Tesoura",
    svg: '<path fill-rule="evenodd" d="M5.6 13.6 A4.2 4.2 0 1 0 5.6 22 A4.2 4.2 0 1 0 5.6 13.6 Z M5.6 15.8 A2 2 0 1 0 5.6 19.8 A2 2 0 1 0 5.6 15.8 Z"/><path fill-rule="evenodd" d="M18.4 13.6 A4.2 4.2 0 1 0 18.4 22 A4.2 4.2 0 1 0 18.4 13.6 Z M18.4 15.8 A2 2 0 1 0 18.4 19.8 A2 2 0 1 0 18.4 15.8 Z"/><polygon points="6.6,14.6 9.2,16 17.6,3.4 16.8,1.4"/><polygon points="17.4,14.6 14.8,16 6.4,3.4 7.2,1.4"/>',
  },
  {
    key: "camera",
    label: "Câmera",
    svg: '<path fill-rule="evenodd" d="M3 6 L7.4 6 L9 3.4 L15 3.4 L16.6 6 L21 6 C22 6 22.6 6.6 22.6 7.6 L22.6 18.8 C22.6 19.8 22 20.4 21 20.4 L3 20.4 C2 20.4 1.4 19.8 1.4 18.8 L1.4 7.6 C1.4 6.6 2 6 3 6 Z M12 7.6 A5.3 5.3 0 1 0 12 18.2 A5.3 5.3 0 1 0 12 7.6 Z"/><circle cx="12" cy="12.9" r="3.3"/>',
  },
  {
    key: "wrench",
    label: "Chave",
    svg: '<path d="M21.8 6.4 L18 10 L14.6 9.4 L14 6 L17.6 2.2 C14.6 1.2 11.4 2.6 10.2 5.4 C9.6 7 9.7 8.6 10.3 10 L2.2 18 C1.2 19 1.2 20.6 2.2 21.8 C3.4 22.8 5 22.8 6 21.8 L14 13.7 C15.4 14.3 17 14.4 18.6 13.8 C21.4 12.6 22.8 9.4 21.8 6.4 Z"/>',
  },
  {
    key: "book",
    label: "Livro",
    svg: '<path d="M11.2 5.6 C8.8 3.8 5 3.2 1.4 3.8 L1.4 18.8 C5 18.2 8.8 18.8 11.2 20.6 Z"/><path d="M12.8 5.6 C15.2 3.8 19 3.2 22.6 3.8 L22.6 18.8 C19 18.2 15.2 18.8 12.8 20.6 Z"/>',
  },
  {
    key: "dumbbell",
    label: "Halter",
    svg: '<rect x="6" y="10.6" width="12" height="2.8"/><rect x="4.6" y="5" width="3.4" height="14" rx="1"/><rect x="16" y="5" width="3.4" height="14" rx="1"/><rect x="1.4" y="7.6" width="2.6" height="8.8" rx="1"/><rect x="20" y="7.6" width="2.6" height="8.8" rx="1"/><rect x="3" y="10.6" width="18" height="2.8"/>',
  },
  {
    key: "chefhat",
    label: "Chapéu de chef",
    svg: '<path d="M6.2 16.4 L5.6 12 C3 11.6 1.4 9.8 1.4 7.6 C1.4 5 3.6 3.2 6.2 3.4 C7.4 2 9.4 1.2 12 1.2 C14.6 1.2 16.6 2 17.8 3.4 C20.4 3.2 22.6 5 22.6 7.6 C22.6 9.8 21 11.6 18.4 12 L17.8 16.4 Z"/><rect x="6" y="17.8" width="12" height="4.2" rx="1"/>',
  },
  {
    key: "laptop",
    label: "Computador",
    svg: '<path fill-rule="evenodd" d="M4.6 3.6 L19.4 3.6 C20.4 3.6 21 4.2 21 5.2 L21 16.6 L3 16.6 L3 5.2 C3 4.2 3.6 3.6 4.6 3.6 Z M5 5.6 L5 14.6 L19 14.6 L19 5.6 Z"/><polygon points="2.2,17.8 21.8,17.8 23.4,20.8 0.6,20.8"/>',
  },
  {
    key: "palette",
    label: "Paleta",
    svg: '<path fill-rule="evenodd" d="M12 2 C18 2 22.8 6 22.8 11 C22.8 14.4 20 16.2 17 15.8 C15 15.6 14 16.8 14.6 18.4 C15.4 20.6 14 22 11.6 22 C5.8 21.8 1.2 17.4 1.2 12 C1.2 6.4 6 2 12 2 Z M7 9.6 A1.7 1.7 0 1 0 7 13 A1.7 1.7 0 1 0 7 9.6 Z M10.4 4.8 A1.7 1.7 0 1 0 10.4 8.2 A1.7 1.7 0 1 0 10.4 4.8 Z M15.6 5.4 A1.7 1.7 0 1 0 15.6 8.8 A1.7 1.7 0 1 0 15.6 5.4 Z M19 9.4 A1.5 1.5 0 1 0 19 12.4 A1.5 1.5 0 1 0 19 9.4 Z"/>',
  },
  {
    key: "stethoscope",
    label: "Estetoscópio",
    svg: '<path d="M3 2 L6.4 2 L6.4 4 L5 4 L5 8.4 A4 4 0 0 0 13 8.4 L13 4 L11.6 4 L11.6 2 L15 2 L15 8.4 A6 6 0 0 1 10 14.3 L10 16 A4.4 4.4 0 0 0 18.8 16 L18.8 14 L20.8 14 L20.8 16 A6.4 6.4 0 0 1 8 16 L8 14.3 A6 6 0 0 1 3 8.4 Z"/><path fill-rule="evenodd" d="M19.8 7.8 A3.4 3.4 0 1 0 19.8 14.6 A3.4 3.4 0 1 0 19.8 7.8 Z M19.8 9.8 A1.4 1.4 0 1 0 19.8 12.6 A1.4 1.4 0 1 0 19.8 9.8 Z"/>',
  },
  {
    key: "polish",
    label: "Esmalte",
    svg: '<path d="M9.6 1.4 L14.4 1.4 L15 10 L9 10 Z"/><path fill-rule="evenodd" d="M8 11 L16 11 C18.6 11.6 19.6 13.4 19.6 15.6 L19.6 20 C19.6 21.6 18.8 22.6 17.2 22.6 L6.8 22.6 C5.2 22.6 4.4 21.6 4.4 20 L4.4 15.6 C4.4 13.4 5.4 11.6 8 11 Z M7 15.6 L7 19 L9 19 L9 15.6 Z"/>',
  },
  {
    key: "coffee",
    label: "Café",
    svg: '<path fill-rule="evenodd" d="M2.6 8.6 L17.4 8.6 L17.4 9.8 C20.6 9.4 22.8 11 22.8 13.4 C22.8 16 20.2 17.6 16.8 17.2 C15.8 19 14 20 11.8 20 L8.2 20 C4.8 20 2.6 17.6 2.6 14.4 Z M17.4 11.8 L17.4 15 C19.4 15.2 20.8 14.6 20.8 13.4 C20.8 12.2 19.4 11.6 17.4 11.8 Z"/><rect x="2" y="21" width="16" height="1.8"/><path d="M6.4 7.2 C5 5.4 7.6 4.2 6.4 1.6 L8.2 1.4 C9.6 4.4 7 5.4 8.2 7.2 Z"/><path d="M11.4 7.2 C10 5.4 12.6 4.2 11.4 1.6 L13.2 1.4 C14.6 4.4 12 5.4 13.2 7.2 Z"/>',
  },
  {
    key: "gradcap",
    label: "Capelo",
    svg: '<polygon points="12,3.4 23.4,9 12,14.6 0.6,9"/><path d="M5.4 12.6 L12 15.9 L18.6 12.6 L18.6 17 C16.8 19 14.6 20 12 20 C9.4 20 7.2 19 5.4 17 Z"/><polygon points="21,10.8 22.4,10.1 22.4,17 21,17"/><circle cx="21.7" cy="18" r="1.5"/>',
  },
  {
    key: "trophy",
    label: "Troféu",
    svg: '<path fill-rule="evenodd" d="M6 1.6 L18 1.6 L18 3.4 L22.4 3.4 L22.4 6.4 C22.4 9.6 20.4 11.6 17.2 11.8 C16.2 13.6 14.8 14.8 13.4 15.2 L13.4 18 L16.6 18 L16.6 20 L18.4 20 L18.4 22.6 L5.6 22.6 L5.6 20 L7.4 20 L7.4 18 L10.6 18 L10.6 15.2 C9.2 14.8 7.8 13.6 6.8 11.8 C3.6 11.6 1.6 9.6 1.6 6.4 L1.6 3.4 L6 3.4 Z M3.6 5.4 L3.6 6.4 C3.6 8.2 4.4 9.2 6.1 9.6 C6 8.2 6 6.8 6 5.4 Z M20.4 5.4 L18 5.4 C18 6.8 18 8.2 17.9 9.6 C19.6 9.2 20.4 8.2 20.4 6.4 Z"/>',
  },
  {
    key: "medal",
    label: "Medalha",
    svg: '<polygon points="4.6,1 9.8,1 13,7.6 9,9.2"/><polygon points="19.4,1 14.2,1 11,7.6 15,9.2"/><path fill-rule="evenodd" d="M12 8 A7.4 7.4 0 1 0 12 22.8 A7.4 7.4 0 1 0 12 8 Z M12 10.4 L13.5 13.4 L16.8 13.9 L14.4 16.2 L15 19.5 L12 17.9 L9 19.5 L9.6 16.2 L7.2 13.9 L10.5 13.4 Z"/>',
  },
  {
    key: "ball",
    label: "Bola",
    svg: '<path fill-rule="evenodd" d="M12 1.2 A10.8 10.8 0 1 0 12 22.8 A10.8 10.8 0 1 0 12 1.2 Z M12 7.8 L16 10.7 L14.5 15.4 L9.5 15.4 L8 10.7 Z M9.4 3 L14.6 3 L12.8 5.8 L11.2 5.8 Z M21.2 10 L20 14.8 L17.6 12.6 L18.4 10.6 Z M2.8 10 L4 14.8 L6.4 12.6 L5.6 10.6 Z M16.4 20 L12.6 21.2 L14.6 17.6 L16.6 17.4 Z M7.6 20 L11.4 21.2 L9.4 17.6 L7.4 17.4 Z"/>',
  },
  {
    key: "car",
    label: "Carro",
    svg: '<path fill-rule="evenodd" d="M1.4 12.4 C1.4 11 2.4 10.4 4 10.2 L6.6 6 C7 5.2 7.8 4.8 8.8 4.8 L15 4.8 C16 4.8 16.8 5.2 17.4 6 L20 10 C21.8 10.4 22.6 11.4 22.6 13 L22.6 16.8 L1.4 16.8 Z M7 10 L11 10 L11 6.8 L9 6.8 Z M12.8 10 L17.4 10 L15.4 6.8 L12.8 6.8 Z"/><circle cx="6.4" cy="17" r="3"/><circle cx="17.6" cy="17" r="3"/>',
  },
  {
    key: "wifi",
    label: "Wi-Fi",
    svg: '<path d="M12 4 C16.4 4 20.4 5.7 23.4 8.6 L21.2 10.8 C18.8 8.5 15.6 7.1 12 7.1 C8.4 7.1 5.2 8.5 2.8 10.8 L0.6 8.6 C3.6 5.7 7.6 4 12 4 Z"/><path d="M12 9.6 C14.8 9.6 17.4 10.7 19.4 12.6 L17.2 14.8 C15.8 13.5 14 12.7 12 12.7 C10 12.7 8.2 13.5 6.8 14.8 L4.6 12.6 C6.6 10.7 9.2 9.6 12 9.6 Z"/><circle cx="12" cy="18" r="2.6"/>',
  },
  {
    key: "phone",
    label: "Celular",
    svg: '<path fill-rule="evenodd" d="M7.4 1 L16.6 1 C17.8 1 18.6 1.8 18.6 3 L18.6 21 C18.6 22.2 17.8 23 16.6 23 L7.4 23 C6.2 23 5.4 22.2 5.4 21 L5.4 3 C5.4 1.8 6.2 1 7.4 1 Z M7.4 4 L7.4 18 L16.6 18 L16.6 4 Z M12 19.2 A1.3 1.3 0 1 0 12 21.8 A1.3 1.3 0 1 0 12 19.2 Z"/>',
  },
  {
    key: "calendar",
    label: "Calendário",
    svg: '<path fill-rule="evenodd" d="M4 4 L20 4 C21.4 4 22 4.6 22 6 L22 20 C22 21.4 21.4 22 20 22 L4 22 C2.6 22 2 21.4 2 20 L2 6 C2 4.6 2.6 4 4 4 Z M4.6 10 L4.6 19.4 L19.4 19.4 L19.4 10 Z"/><rect x="5.6" y="1.4" width="3" height="5"/><rect x="15.4" y="1.4" width="3" height="5"/><rect x="7" y="12" width="4" height="4.6"/><rect x="13" y="12" width="4" height="4.6"/>',
  },
  {
    key: "clock",
    label: "Relógio",
    svg: '<path fill-rule="evenodd" d="M12 1 A11 11 0 1 0 12 23 A11 11 0 1 0 12 1 Z M12 4 A8 8 0 1 1 12 20 A8 8 0 1 1 12 4 Z"/><path d="M10.6 6 L13.4 6 L13.4 11.2 L17.4 13.8 L15.9 16.1 L10.6 12.7 Z"/>',
  },
  {
    key: "babyscale",
    label: "Balança de bebê",
    svg: '<path d="M1.4 4 L22.6 4 C22.2 8.4 19.4 10.4 15.6 10.6 L8.4 10.6 C4.6 10.4 1.8 8.4 1.4 4 Z"/><path fill-rule="evenodd" d="M6.4 12 L17.6 12 L21 22 L3 22 Z M12 13.6 A3.3 3.3 0 1 0 12 20.2 A3.3 3.3 0 1 0 12 13.6 Z"/>',
  },
  {
    key: "ruler",
    label: "Régua",
    svg: '<path d="M7 1 L17 1 L17 23 L7 23 L7 20.6 L12.6 20.6 L12.6 18.4 L7 18.4 L7 16 L10.6 16 L10.6 13.8 L7 13.8 L7 11.4 L12.6 11.4 L12.6 9.2 L7 9.2 L7 6.8 L10.6 6.8 L10.6 4.6 L7 4.6 Z"/>',
  },
  {
    key: "sun",
    label: "Sol",
    svg: `<circle cx="12" cy="12" r="5.6"/>${around(8, '<path d="M10.5 4.6 L12 0.6 L13.5 4.6 Z"/>')}`,
  },
  {
    key: "gamepad",
    label: "Controle",
    svg: '<path fill-rule="evenodd" d="M7.2 5 L16.8 5 C20 5 21.6 7.4 22.4 11.6 L23.2 16 C23.8 19.6 20.4 20.8 18.4 18.4 L15.8 15.4 L8.2 15.4 L5.6 18.4 C3.6 20.8 0.2 19.6 0.8 16 L1.6 11.6 C2.4 7.4 4 5 7.2 5 Z M6.4 7.4 L6.4 9.2 L4.6 9.2 L4.6 11.2 L6.4 11.2 L6.4 13 L8.4 13 L8.4 11.2 L10.2 11.2 L10.2 9.2 L8.4 9.2 L8.4 7.4 Z M17.8 7 A1.3 1.3 0 1 0 17.8 9.6 A1.3 1.3 0 1 0 17.8 7 Z M15 9.9 A1.3 1.3 0 1 0 15 12.5 A1.3 1.3 0 1 0 15 9.9 Z"/>',
  },
  {
    key: "headset",
    label: "Headset",
    svg: '<path d="M12 2 C6 2 2 6.4 2 12.4 L2 14 L4.8 14 L4.8 12.4 C4.8 7.8 7.8 4.8 12 4.8 C16.2 4.8 19.2 7.8 19.2 12.4 L19.2 14 L22 14 L22 12.4 C22 6.4 18 2 12 2 Z"/><path d="M1.4 13.6 C1.4 12.7 2 12 3 12 L5.6 12 C6.8 12 7.6 12.8 7.6 14 L7.6 19 C7.6 20.2 6.8 21 5.6 21 L4.6 21 C2.8 21 1.4 19.4 1.4 17.4 Z"/><path d="M22.6 13.6 C22.6 12.7 22 12 21 12 L18.4 12 C17.2 12 16.4 12.8 16.4 14 L16.4 19 C16.4 20.2 17.2 21 18.4 21 L19.4 21 C21.2 21 22.6 19.4 22.6 17.4 Z"/><path d="M17.6 20.4 L19.6 20.4 C19.4 22.4 17.8 23.6 15.4 23.6 L12.6 23.6 L12.6 21.6 L15.4 21.6 C16.8 21.6 17.5 21.2 17.6 20.4 Z"/>',
  },
  {
    key: "skull",
    label: "Caveira",
    svg: '<path fill-rule="evenodd" d="M12 1.4 C5.8 1.4 2 5.4 2 10.8 C2 14 3.4 16.2 5.8 17.6 L5.8 20.6 C5.8 21.8 6.6 22.6 7.8 22.6 L16.2 22.6 C17.4 22.6 18.2 21.8 18.2 20.6 L18.2 17.6 C20.6 16.2 22 14 22 10.8 C22 5.4 18.2 1.4 12 1.4 Z M7.8 9 A2.9 2.9 0 1 0 7.8 14.8 A2.9 2.9 0 1 0 7.8 9 Z M16.2 9 A2.9 2.9 0 1 0 16.2 14.8 A2.9 2.9 0 1 0 16.2 9 Z M12 14.2 L10.4 17.2 L13.6 17.2 Z M8.8 19.2 L8.8 22.7 L10.2 22.7 L10.2 19.2 Z M13.8 19.2 L13.8 22.7 L15.2 22.7 L15.2 19.2 Z"/>',
  },
  {
    key: "ghost",
    label: "Fantasminha",
    svg: '<path fill-rule="evenodd" d="M12 1.6 C6.8 1.6 3.4 5.4 3.4 10.6 L3.4 21.6 L6.3 19 L9.1 22.2 L12 19 L14.9 22.2 L17.7 19 L20.6 21.6 L20.6 10.6 C20.6 5.4 17.2 1.6 12 1.6 Z M8.6 7.6 A2 2.5 0 1 0 8.6 12.6 A2 2.5 0 1 0 8.6 7.6 Z M15.4 7.6 A2 2.5 0 1 0 15.4 12.6 A2 2.5 0 1 0 15.4 7.6 Z"/>',
  },
  {
    key: "gem",
    label: "Diamante",
    svg: '<path fill-rule="evenodd" d="M6 3 L18 3 L23 9.4 L12 22 L1 9.4 Z M7.4 5.2 L4.6 8.6 L8 8.6 L9.6 5.2 Z M5 10.4 L9.6 15.8 L8 10.4 Z"/>',
  },
  {
    key: "target",
    label: "Mira",
    svg: '<path fill-rule="evenodd" d="M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 Z M12 6 A6 6 0 1 1 12 18 A6 6 0 1 1 12 6 Z"/><circle cx="12" cy="12" r="2.4"/><rect x="10.7" y="0.6" width="2.6" height="6.4"/><rect x="10.7" y="17" width="2.6" height="6.4"/><rect x="0.6" y="10.7" width="6.4" height="2.6"/><rect x="17" y="10.7" width="6.4" height="2.6"/>',
  },
];
