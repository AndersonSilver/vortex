import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  isPixContent,
  isWifiContent,
  PIX_KEY_TYPES,
  PIX_KEY_TYPE_LABELS,
  pixQrContent,
  whatsappQrContent,
  wifiQrContent,
  type PixKeyType,
} from "@vortex/shared";

export const QR_KINDS = [
  { key: "link", label: "Link ou texto" },
  { key: "pix", label: "Pix" },
  { key: "wifi", label: "Wi-Fi" },
  { key: "whatsapp", label: "WhatsApp" },
] as const;
export type QrKind = (typeof QR_KINDS)[number]["key"];

/**
 * Os campos do conteúdo de um QR code: link, cobrança por Pix, rede Wi-Fi ou conversa no WhatsApp.
 * `suggested` escolhe o tipo, e trocar o valor troca o tipo aberto; `onKind` avisa quando a pessoa troca.
 * `read` devolve o texto do código ou lança o erro do que falta.
 */
export function useQrFields({ initial, suggested, onKind }: { initial?: string; suggested?: QrKind; onKind?: (kind: QrKind) => void } = {}): { kind: QrKind; fields: ReactNode; read: () => string } {
  const [kind, setKind] = useState<QrKind>(
    suggested ?? (initial && isPixContent(initial) ? "pix" : initial && isWifiContent(initial) ? "wifi" : "link"),
  );
  useEffect(() => {
    if (suggested) setKind(suggested);
  }, [suggested]);
  const [link, setLink] = useState(initial && !isPixContent(initial) && !isWifiContent(initial) ? initial : "https://");
  const [pix, setPix] = useState({ keyType: "phone" as PixKeyType, key: "", name: "", city: "", amount: "" });
  const [wifi, setWifi] = useState({ ssid: "", password: "" });
  const [whats, setWhats] = useState({ phone: "", message: "" });

  function read(): string {
    let content: string;
    if (kind === "pix") {
      const amount = pix.amount.trim() ? Number(pix.amount.replace(/\./g, "").replace(",", ".")) : null;
      if (amount !== null && !(amount > 0)) throw new Error("Valor inválido. Deixe em branco para quem paga digitar.");
      content = pixQrContent({ ...pix, amount });
    } else if (kind === "wifi") {
      if (!wifi.ssid.trim()) throw new Error("Informe o nome da rede.");
      content = wifiQrContent(wifi.ssid.trim(), wifi.password);
    } else if (kind === "whatsapp") {
      content = whatsappQrContent(whats.phone, whats.message);
    } else {
      content = link.trim();
      if (!content || content === "https://") throw new Error("Informe o link ou o texto.");
    }
    return content;
  }

  const input = (label: string, value: string, onChange: (value: string) => void, placeholder = "", max = 120) => (
    <label>
      {label}
      <input value={value} placeholder={placeholder} maxLength={max} onChange={(event) => onChange(event.target.value)} />
    </label>
  );

  const fields = (
    <>
      <div className="st-segment">
        {QR_KINDS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={kind === item.key ? "active" : ""}
            aria-pressed={kind === item.key}
            onClick={() => {
              setKind(item.key);
              onKind?.(item.key);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {kind === "link" && input("Link ou texto", link, setLink, "https://", 300)}
      {kind === "pix" && (
        <>
          <label>
            Tipo da chave
            <select value={pix.keyType} onChange={(event) => setPix({ ...pix, keyType: event.target.value as PixKeyType })}>
              {PIX_KEY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {PIX_KEY_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
          {input("Chave Pix", pix.key, (key) => setPix({ ...pix, key }))}
          {input("Nome de quem recebe", pix.name, (name) => setPix({ ...pix, name }), "Até 25 letras")}
          {input("Cidade", pix.city, (city) => setPix({ ...pix, city }), "Até 15 letras")}
          {input("Valor em R$ (opcional)", pix.amount, (amount) => setPix({ ...pix, amount }), "Em branco, quem paga digita", 12)}
        </>
      )}
      {kind === "wifi" && (
        <>
          {input("Nome da rede", wifi.ssid, (ssid) => setWifi({ ...wifi, ssid }), "Exatamente como aparece no celular", 32)}
          {input("Senha", wifi.password, (password) => setWifi({ ...wifi, password }), "Em branco se a rede for aberta", 63)}
        </>
      )}
      {kind === "whatsapp" && (
        <>
          {input("Número com DDD", whats.phone, (phone) => setWhats({ ...whats, phone }), "(35) 90000-0000", 20)}
          {input("Mensagem pronta (opcional)", whats.message, (message) => setWhats({ ...whats, message }))}
        </>
      )}
    </>
  );
  return { kind, fields, read };
}

/** Monta o conteúdo do QR code: link, cobrança por Pix, rede Wi-Fi ou conversa no WhatsApp. */
export function QrDialog({
  initial,
  suggested,
  onCancel,
  onConfirm,
}: {
  /** Conteúdo atual, quando se edita um QR code que já existe. */
  initial?: string;
  /** Tipo com que a tela abre num QR code novo. */
  suggested?: "pix" | "wifi";
  onCancel: () => void;
  onConfirm: (content: string) => void;
}) {
  // Sem o foco aqui dentro, o Esc não chega nesta tela.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);
  const { kind, fields, read } = useQrFields({ initial, suggested });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [kind]);

  function confirm() {
    try {
      onConfirm(read());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Conteúdo inválido.");
    }
  }

  return (
    <div
      className="st-dialog-overlay"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      onKeyDown={(event) => {
        // Os atalhos do editor valem na janela inteira; o que é digitado aqui não pode chegar neles.
        event.stopPropagation();
        if (event.key === "Escape") onCancel();
        if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") confirm();
      }}
    >
      <div ref={panel} tabIndex={-1} className="st-dialog st-dialog-qr" role="dialog" aria-modal="true" aria-label="QR code">
        <h2>QR code</h2>
        {fields}
        {error && <p className="st-warning">{error}</p>}
        <p className="st-muted">Teste a leitura com o celular antes de imprimir.{kind === "pix" && " Confira no app do banco o nome de quem recebe."}</p>
        <div className="st-dialog-actions">
          <button type="button" className="st-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="st-primary" onClick={confirm}>
            {initial ? "Atualizar" : "Criar QR code"}
          </button>
        </div>
      </div>
    </div>
  );
}
