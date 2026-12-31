import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { SideIndex, type IndexLine } from "../../studio/gallery";
import { RULINGS, type Ruling } from "../../studio/notebook";
import { QR_KINDS } from "../../studio/QrDialog";
import { TESTS } from "../../studio/tests";
import { Masthead } from "./Masthead";
import "../../studio/studio.css";

const RULING_KEYS = Object.keys(RULINGS) as Ruling[];

/** As ferramentas, com as opções da que está aberta. É o mesmo índice na Oficina e em cada ferramenta. */
function WorkshopIndex() {
  const { pathname, search, hash } = useLocation();
  const query = new URLSearchParams(search);
  const tool = (path: string, label: string, inner?: IndexLine[]): IndexLine => ({ to: `/oficina/${path}`, label, current: pathname === `/oficina/${path}`, inner });
  const option = (path: string, name: string, key: string, label: string): IndexLine => ({ to: `/oficina/${path}?${name}=${key}`, label, current: pathname === `/oficina/${path}` && query.get(name) === key });
  return (
    <SideIndex
      label="Ferramentas"
      lines={[
        { to: "/oficina", label: "Todas as ferramentas", current: pathname === "/oficina" },
        tool("svg", "Imagem vira vetor"),
        tool(
          "qr-code",
          "QR code",
          QR_KINDS.map(({ key, label }) => option("qr-code", "tipo", key, label)),
        ),
        tool(
          "caderno",
          "Folhas de caderno",
          RULING_KEYS.map((key) => option("caderno", "folha", key, RULINGS[key])),
        ),
        tool(
          "testes",
          "Peças de teste",
          TESTS.map(({ key, name }) => ({ to: `/oficina/testes#${key}`, label: name, current: pathname === "/oficina/testes" && hash === `#${key}` })),
        ),
      ]}
    />
  );
}

export function ToolFrame({ title, lead, className = "", children }: { title: string; lead: string; className?: string; children: ReactNode }) {
  return (
    <div className="ct ct-tools">
      <WorkshopIndex />
      <div className={`ct-main ${className}`}>
        <Masthead key={title} title={title} lead={lead} />
        {children}
      </div>
    </div>
  );
}
