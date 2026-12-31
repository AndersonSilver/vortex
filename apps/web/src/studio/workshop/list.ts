/** As ferramentas da Oficina, na ordem em que aparecem. A página inicial, a Oficina e o índice leem daqui. */
export interface ToolCard {
  path: string;
  name: string;
  /** Uma frase curta, para o card. */
  about: string;
  /** O que sai dela. */
  gives: string;
  /** Recorte em `assets/recortes`. */
  art: string;
  /** Traços do ícone, num quadro de 32 × 32. */
  icon: string[];
}
export interface ToolGroup {
  name: string;
  lead: string;
  tools: ToolCard[];
}

export const TOOL_GROUPS: ToolGroup[] = [
  {
    name: "Criar peça",
    lead: "Sai um .3mf com as cores separadas, pronto para o Bambu Studio.",
    tools: [
      {
        path: "logo-3d",
        name: "Logo vira peça",
        about: "SVG ou imagem entra, peça em relevo sai.",
        gives: ".3mf",
        art: "logo-3d",
        icon: ["M3 21l13 7 13-7", "M3 16l13 7 13-7", "M16 3l13 7-13 7L3 10z"],
      },
      {
        path: "foto-que-acende",
        name: "Foto que acende",
        about: "A foto aparece quando a luz passa por trás.",
        gives: ".3mf",
        art: "foto-que-acende",
        icon: ["M4 7c8-4 16-4 24 0v20c-8-4-16-4-24 0z", "M8 21l5-6 4 4 3-3 4 5", "M20.5 10.5h1"],
      },
      {
        path: "gaveta",
        name: "Organizador de gaveta",
        about: "Caixinhas que se encaixam na sua gaveta.",
        gives: ".3mf",
        art: "gaveta",
        icon: ["M3 5h26v22H3z", "M12 5v22M12 14h17M20 14v13", "M3 18h9"],
      },
      {
        path: "qr-code",
        name: "QR code na hora",
        about: "Link, Pix, Wi-Fi ou WhatsApp.",
        gives: "PNG, SVG ou 3D",
        art: "qr-link",
        icon: ["M3 3h10v10H3zM19 3h10v10H19zM3 19h10v10H3z", "M7.5 8h1M23.5 8h1M7.5 24h1", "M19 19h4v4M29 19v4M19 29v-3M24 29h5v-2"],
      },
    ],
  },
  {
    name: "Preparar a impressão",
    lead: "O arquivo que você já tem, conferido e do tamanho da sua mesa.",
    tools: [
      {
        path: "raio-x",
        name: "Raio-x do arquivo",
        about: "Cores, peso, tempo, purga e torre de cada placa.",
        gives: "Relatório",
        art: "raio-x",
        icon: ["M3 10V3h7M22 3h7v7M29 22v7h-7M10 29H3v-7", "M16 8l7 4v8l-7 4-7-4v-8z", "M9 12l7 4 7-4M16 16v8"],
      },
      {
        path: "cortar",
        name: "Cortar peça grande",
        about: "Divide o que não cabe, com pino de encaixe.",
        gives: ".3mf",
        art: "cortar",
        icon: ["M3 8h9v16H3zM20 8h9v16h-9z", "M16 3v5M16 11.5v3M16 18v3M16 24.5V29", "M12 16h2M18 16h2"],
      },
      {
        path: "testes",
        name: "Peças de teste",
        about: "Para acertar a impressora antes da peça boa.",
        gives: ".3mf",
        art: "testes",
        icon: ["M16 3l11 6.2v12.6L16 28 5 21.8V9.2z", "M5 9.2l11 6.3 11-6.3M16 15.5V28", "M8.5 15v2M8.5 19.5v2M12 17v2"],
      },
    ],
  },
  {
    name: "Trabalhar as cores",
    lead: "Do STL sem cor à peça colorida, com ou sem AMS.",
    tools: [
      {
        path: "pintar",
        name: "Pintar peça",
        about: "Dê cor a um STL com um clique por área, pincel ou faixa.",
        gives: ".3mf",
        art: "pintar",
        icon: ["M27 4c-6 3-11 8-14 13l3 3c5-3 9-9 11-16z", "M12 18c-4 0-6 2.5-6 5.5 0 2-1 3.5-3 4.5 5 1.5 12 0 12-6 0-2-1.2-3.5-3-4z"],
      },
      {
        path: "separar-cores",
        name: "Separar por cor",
        about: "Peça pintada vira partes que se encaixam, sem purga.",
        gives: ".3mf",
        art: "separar-cores",
        icon: ["M4 6h10v7h3a2.5 2.5 0 0 1 0 5h-3v8H4z", "M20 6h8v20h-8v-5.5M20 6v4.5"],
      },
      {
        path: "svg",
        name: "Imagem vira vetor",
        about: "PNG ou foto entra, SVG limpo sai.",
        gives: "SVG",
        art: "vetor",
        icon: ["M4 25C4 12 12 7 16 7s12 5 12 18", "M4 7h9M19 7h9", "M13 4h6v6h-6zM1 25h6v6H1zM25 25h6v6h-6z"],
      },
    ],
  },
  {
    name: "Cuidar do negócio",
    lead: "Preço, estoque de filamento e o papel que acompanha.",
    tools: [
      {
        path: "quanto-cobrar",
        name: "Quanto cobrar",
        about: "Filamento, luz, trabalho e taxa viram preço.",
        gives: "Preço",
        art: "quanto-cobrar",
        icon: ["M17 3h12v12L15 29 3 17z", "M23.5 8.5h.1", "M12 16l5 5M15 13l1.5 1.5"],
      },
      {
        path: "quanto-resta",
        name: "Quanto resta no rolo",
        about: "Pese o rolo e saiba se dá para a próxima peça.",
        gives: "Gramas e metros",
        art: "quanto-resta",
        icon: ["M16 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M16 10.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z", "M25 13v9M4 28h24M8 28v-3h16v3"],
      },
      {
        path: "etiqueta",
        name: "Etiqueta de rolo",
        about: "Material, cor, temperatura e QR code.",
        gives: "PDF ou .3mf",
        art: "etiqueta",
        icon: ["M3 7h26v18H3z", "M7.5 7v18", "M12 12h7M12 16.5h5M12 21h7M22 16h3v5h-3z"],
      },
      {
        path: "caderno",
        name: "Folhas de caderno",
        about: "Miolo no tamanho certo da capa.",
        gives: "PDF",
        art: "caderno",
        icon: ["M8 3h18a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H8z", "M4 8h7M4 16h7M4 24h7", "M15 11h8M15 16h8M15 21h5"],
      },
    ],
  },
];

export const TOOLS: ToolCard[] = TOOL_GROUPS.flatMap(({ tools }) => tools);
