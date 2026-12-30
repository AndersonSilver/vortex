import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "../../studio/studio.css";

export function ToolFrame({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="tool tone-ink">
      <header className="tool-head">
        <Link to="/oficina">← Oficina</Link>
        <h1>{title}</h1>
        <p>{lead}</p>
      </header>
      {children}
    </div>
  );
}
