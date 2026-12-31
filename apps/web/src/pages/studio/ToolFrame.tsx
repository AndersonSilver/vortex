import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { SideIndex, type IndexLine } from "../../studio/gallery";
import { RULINGS, type Ruling } from "../../studio/notebook";
import { QR_KINDS } from "../../studio/QrDialog";
import { TESTS } from "../../studio/tests";
import { TOOLS } from "../../studio/workshop/list";
import { Masthead } from "./Masthead";
import "../../studio/studio.css";

const RULING_KEYS = Object.keys(RULINGS) as Ruling[];

/** As ferramentas, com as opções da que está aberta. É o mesmo índice na Oficina e em cada ferramenta. */
function WorkshopIndex() {
  const { pathname, search, hash } = useLocation();
  const query = new URLSearchParams(search);
  const option = (path: string, name: string, key: string, label: string): IndexLine => ({ to: `/oficina/${path}?${name}=${key}`, label, current: pathname === `/oficina/${path}` && query.get(name) === key });
  /** O que aparece embaixo da ferramenta aberta. */
  const inner: Record<string, IndexLine[]> = {
    "qr-code": QR_KINDS.map(({ key, label }) => option("qr-code", "tipo", key, label)),
    caderno: RULING_KEYS.map((key) => option("caderno", "folha", key, RULINGS[key])),
    testes: TESTS.map(({ key, name }) => ({ to: `/oficina/testes#${key}`, label: name, current: pathname === "/oficina/testes" && hash === `#${key}` })),
  };
  return (
    <SideIndex
      label="Ferramentas"
      lines={[
        { to: "/oficina", label: "Todas as ferramentas", current: pathname === "/oficina" },
        ...TOOLS.map(({ path, name }) => ({ to: `/oficina/${path}`, label: name, current: pathname === `/oficina/${path}`, inner: inner[path] })),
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
