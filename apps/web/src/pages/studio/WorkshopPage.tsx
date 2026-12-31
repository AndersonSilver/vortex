import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { downloadBlob } from "../../lib/three-mf";
import { cutoutOf, pieceOf } from "../../studio/catalog";
import { Grid, Picture, Section, spanOf, Tile } from "../../studio/gallery";
import { RULINGS, type Ruling } from "../../studio/notebook";
import { qrImage } from "../../studio/qr-image";
import { QR_KINDS } from "../../studio/QrDialog";
import { TESTS } from "../../studio/tests";
import type { Turntable } from "../../studio/turntable";
import { TOOL_GROUPS } from "../../studio/workshop/list";
import { ToolFrame } from "./ToolFrame";
import { isPicture } from "./ToolSvgPage";

/** O conversor: a imagem solta aqui já abre nele. */
function VectorTile() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [over, setOver] = useState(false);
  function take(file: File | undefined) {
    if (!file) return;
    if (isPicture(file)) navigate("/oficina/svg", { state: { file } });
    else showToast("Use uma imagem PNG, JPG ou WebP.", "error");
  }
  return (
    <label
      className={`ct-first wk-drop${over ? " over" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files[0]);
      }}
    >
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => take(event.target.files?.[0])} />
      <span className="ct-art">
        <Picture src={cutoutOf("vetor")} />
      </span>
      <span className="ct-first-text">
        <strong>Imagem vira vetor</strong>
        <span>Solte aqui um logo ou desenho e receba o SVG com uma camada para cada cor.</span>
        <em className="key">Escolher imagem</em>
      </span>
    </label>
  );
}

const SAMPLE = "https://vortex3d.com.br";

/** O gerador já funcionando: o que se escreve aparece impresso na placa ao lado. */
function QrTile() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [text, setText] = useState("");
  const typed = text.trim();
  const code = useMemo(() => {
    try {
      return qrImage(typed || SAMPLE);
    } catch {
      return null;
    }
  }, [typed]);
  const ready = typed !== "" && code !== null;

  const art = useRef<HTMLDivElement>(null);
  const [table, setTable] = useState<Turntable | null>(null);
  useEffect(() => {
    let made: Turntable | undefined;
    let alive = true;
    void import("../../studio/turntable")
      .then(({ Turntable }) => {
        if (alive) setTable((made = new Turntable()));
      })
      // Sem 3D no aparelho, a foto da placa fica e o PNG continua saindo.
      .catch(() => undefined);
    return () => {
      alive = false;
      made?.dispose();
    };
  }, []);
  const printed = useRef(false);
  const valid = code !== null;
  useEffect(() => {
    if (!table || !valid) return;
    // Espera a pessoa parar de escrever: cada letra refaz a placa.
    const timer = window.setTimeout(
      () => {
        if (!art.current) return;
        void table
          .showQr(art.current, typed || SAMPLE, !printed.current)
          .then((shown) => {
            if (!shown) return;
            printed.current = true;
            art.current?.classList.add("live");
          })
          .catch(() => undefined);
      },
      printed.current ? 220 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [table, typed, valid]);

  async function png() {
    const blob = await code!.png("#0b0a10", "#ffffff", 1024);
    if (blob) downloadBlob(blob, "qr-code.png");
    else showToast("Não consegui gerar a imagem.", "error");
  }
  return (
    <div className="wk-qr" onPointerMove={(event) => event.pointerType === "mouse" && table?.face(event, event.currentTarget)} onPointerLeave={() => table?.rest()}>
      <div className="wk-qr-text">
        <strong>QR code na hora</strong>
        <input value={text} maxLength={300} placeholder="Cole um link ou escreva" aria-label="Link ou texto do QR code" onChange={(event) => setText(event.target.value)} />
        {!code && <p role="alert">É texto demais para um QR code.</p>}
        <div>
          <button type="button" className="key" disabled={!ready} onClick={() => void png()}>
            Baixar PNG
          </button>
          <button type="button" className="key-line" onClick={() => navigate("/oficina/qr-code", { state: { text: typed } })}>
            Cores e SVG
          </button>
        </div>
      </div>
      <div ref={art} className="ct-art">
        <Picture src={pieceOf("placa-de-qr-code")} />
      </div>
    </div>
  );
}

const QR_ABOUT: Record<string, string> = {
  link: "Site, cardápio, rede social",
  pix: "Cobrança com nome e valor",
  wifi: "A visita entra sem digitar a senha",
  whatsapp: "Abre a conversa com a mensagem pronta",
};
const SHEET_ABOUT: Record<Ruling, string> = {
  grid: "Desenho, cálculo e planta baixa",
  dots: "Bullet journal e planner",
  lines: "Escrita e fichário",
  blank: "Só a margem e o furo no lugar",
};

/** Oficina: duas ferramentas já funcionando no alto, todas elas por assunto e, embaixo, o que as mais completas fazem. */
export default function WorkshopPage() {
  return (
    <ToolFrame title="Oficina" lead="Ferramentas grátis para quem imprime. Use aqui mesmo, sem conta e sem gastar crédito.">
      <section className="ct-news" aria-label="Ferramentas">
        <VectorTile />
        <QrTile />
        <Tile to="/oficina/gaveta" title="Organizador de gaveta" sub="Desenhe as caixinhas na planta e baixe o .3mf" index={2}>
          <Picture src={cutoutOf("gaveta")} />
        </Tile>
        <Tile to="/oficina/quanto-cobrar" title="Quanto cobrar" sub="O preço que paga filamento, luz, trabalho e taxa" index={3}>
          <Picture src={cutoutOf("quanto-cobrar")} />
        </Tile>
      </section>
      {TOOL_GROUPS.map(({ name, lead, tools }) => (
        <Section key={name} title={name} lead={lead}>
          <Grid className="mosaic">
            {tools.map((tool, index) => (
              <Tile key={tool.path} to={`/oficina/${tool.path}`} title={tool.name} sub={tool.about} index={index} className={spanOf(index, tools.length)}>
                <Picture src={cutoutOf(tool.art)} />
              </Tile>
            ))}
          </Grid>
        </Section>
      ))}
      <Section title="QR code" lead="Aponta direto para o seu conteúdo: não expira e não passa por encurtador." action={{ to: "/oficina/qr-code", label: "Abrir o gerador" }}>
        <Grid className="mosaic">
          {QR_KINDS.map(({ key, label }, index) => (
            <Tile key={key} to={`/oficina/qr-code?tipo=${key}`} title={label} sub={QR_ABOUT[key]} index={index} className={spanOf(index, QR_KINDS.length)}>
              <Picture src={cutoutOf(`qr-${key}`)} />
            </Tile>
          ))}
        </Grid>
      </Section>
      <Section title="Folhas de caderno" lead="Escolha a pauta, a medida e a margem. O PDF sai no tamanho real." action={{ to: "/oficina/caderno", label: "Montar a folha" }}>
        <Grid className="mosaic">
          {(Object.keys(RULINGS) as Ruling[]).map((key, index) => (
            <Tile key={key} to={`/oficina/caderno?folha=${key}`} title={RULINGS[key]} sub={SHEET_ABOUT[key]} index={index} className={spanOf(index, 4)}>
              <Picture src={cutoutOf(`caderno-${key}`)} />
            </Tile>
          ))}
        </Grid>
      </Section>
      <Section title="Peças de teste" lead="Imprima uma vez por filamento novo e use os números nos modelos." action={{ to: "/oficina/testes", label: "Ver como usar" }}>
        <Grid className="mosaic">
          {TESTS.map((test, index) => (
            <Tile
              key={test.key}
              to={`/oficina/testes#${test.key}`}
              title={test.name}
              sub={test.description}
              index={index}
              className={spanOf(index, TESTS.length)}
              show={test.build ? (table, host) => table.showTest(host, test) : undefined}
            >
              <Picture src={cutoutOf(`teste-${test.key}`)} />
            </Tile>
          ))}
        </Grid>
      </Section>
    </ToolFrame>
  );
}
