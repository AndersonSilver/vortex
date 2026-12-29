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
];
