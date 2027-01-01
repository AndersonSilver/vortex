import { useState } from "react";
import { Link } from "react-router-dom";
import { AI_MODELS, type AiModel, type AiSettings } from "@vortex/shared";
import { useToast } from "../../components/Toast";
import { extractErrorMessage } from "../../lib/api-client";
import { useAiControl, useSaveAiControl } from "../../studio/ai/data";

const usd = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "USD" });
const NAMES: Record<AiModel, string> = { h31: "Essencial (H3.1)", h35: "Detalhado (H3.5)" };

/** O aviso de que o gerador precisa de atenção. Some sozinho quando o saldo volta. */
export function AiAlert() {
  const { data } = useAiControl();
  if (!data?.alert) return null;
  return (
    <div className="admin-form" role="alert" style={{ borderColor: "var(--warning)", marginBottom: "1.5rem" }}>
      <strong>⚠️ Estúdio IA</strong>
      <p style={{ color: "var(--text-muted)", margin: ".4rem 0" }}>
        {data.alert.text} <small>({new Date(data.alert.at).toLocaleString("pt-BR")})</small>
      </p>
      <Link to="/admin/estudio-ia">Abrir o controle do Estúdio IA</Link>
    </div>
  );
}

function Amount({ label, hint, value, step = 1, onChange }: { label: string; hint?: string; value: number; step?: number; onChange: (value: number) => void }) {
  return (
    <div className="form-group">
      <label>
        {label}
        <input className="admin-input" type="number" min={0} step={step} value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value)))} style={{ marginTop: ".35rem" }} />
      </label>
      {hint && <p style={{ color: "var(--text-muted)", fontSize: ".78rem", marginTop: ".35rem" }}>{hint}</p>}
    </div>
  );
}

/** Preços em créditos, teto de gasto do dia e saldo do gerador. */
export function AdminAiPage() {
  const { data: control, isError } = useAiControl();
  const save = useSaveAiControl();
  const { showToast } = useToast();
  const [form, setForm] = useState<AiSettings | null>(null);
  if (isError) return <p style={{ color: "var(--text-muted)" }}>Não foi possível carregar o Estúdio IA.</p>;
  if (!control) return <p style={{ color: "var(--text-muted)" }}>Carregando...</p>;
  const now = form ?? control.settings;
  const price = (next: Partial<AiSettings["prices"]>) => setForm({ ...now, prices: { ...now.prices, ...next } });
  const submit = () =>
    save.mutate(now, {
      onSuccess: () => {
        setForm(null);
        showToast("Estúdio IA atualizado!", "success");
      },
      onError: (error) => showToast(extractErrorMessage(error, "Não foi possível salvar."), "error"),
    });
  return (
    <div>
      <div className="admin-header">
        <h1>Estúdio IA</h1>
        <Link to="/estudio-ia" className="btn-ghost">
          Abrir a página
        </Link>
      </div>
      <AiAlert />
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Saldo no Tripo</div>
          <div className="kpi-value">{control.balanceUsd === null ? "—" : usd(control.balanceUsd)}</div>
          <div style={{ fontSize: ".72rem", color: "var(--text-muted)" }}>{control.demo ? "Modo de teste: sem chave" : !control.connected ? "Sem chave no servidor" : control.balanceUsd === null ? "O Tripo não respondeu" : "Conferido há pouco"}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Gasto hoje</div>
          <div className="kpi-value">{usd(control.spentTodayUsd)}</div>
          <div style={{ fontSize: ".72rem", color: "var(--text-muted)" }}>Teto: {usd(control.settings.dailyCapUsd)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Gerações hoje</div>
          <div className="kpi-value">{control.madeToday}</div>
        </div>
      </div>
      <div className="panel-grid">
        <div className="admin-form">
          <h3>Preços em créditos</h3>
          {AI_MODELS.map((model) => (
            <Amount key={model} label={`Foto ou texto, ${NAMES[model]}`} value={now.prices.single[model]} onChange={(value) => price({ single: { ...now.prices.single, [model]: value } })} />
          ))}
          {AI_MODELS.map((model) => (
            <Amount key={model} label={`Várias fotos, ${NAMES[model]}`} value={now.prices.photos[model]} onChange={(value) => price({ photos: { ...now.prices.photos, [model]: value } })} />
          ))}
          <Amount label="Textura, a mais" value={now.prices.texture} onChange={(value) => price({ texture: value })} />
          <Amount label="Em partes, a mais" value={now.prices.parts} onChange={(value) => price({ parts: value })} />
          <Amount label="Imagem de referência" value={now.prices.image} onChange={(value) => price({ image: value })} />
          <Amount label="Separar as cores da textura" value={now.prices.colors} onChange={(value) => price({ colors: value })} />
          <button className="btn-primary" disabled={!form || save.isPending} onClick={submit}>
            Salvar
          </button>
        </div>
        <div className="admin-form">
          <h3>Limites</h3>
          <Amount label="Teto de gasto por dia (US$)" hint="Quando o dia chega nele, a geração pausa para todos até a meia-noite. Zero deixa pausada." step={0.5} value={now.dailyCapUsd} onChange={(dailyCapUsd) => setForm({ ...now, dailyCapUsd })} />
          <Amount label="Avisar com saldo abaixo de (US$)" hint="O aviso aparece aqui e no Dashboard." step={0.5} value={now.lowBalanceUsd} onChange={(lowBalanceUsd) => setForm({ ...now, lowBalanceUsd })} />
          <button className="btn-primary" disabled={!form || save.isPending} onClick={submit}>
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
