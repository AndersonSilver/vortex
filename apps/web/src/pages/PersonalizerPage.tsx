import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import {
  cleanPersonalizedText,
  personalizedPrice,
  personalizedSizeWidthMm,
  type PersonalizedProductDetailDTO,
} from "@vortex/shared";
import { usePersonalizedProduct, useCreatePersonalizedOrder } from "../hooks/usePersonalization";
import { useStoreSettings } from "../hooks/useSettings";
import { ProductPreview } from "../components/personalizer/ProductPreview";
import { isPrintable } from "../components/personalizer/types";
import { useIsAdmin } from "../state/auth-store";
import { useToast } from "../components/Toast";
import { extractErrorMessage } from "../lib/api-client";
import { brl } from "../lib/format";
import { buildWhatsAppMessage, cssFontFamily, whatsAppUrl } from "../lib/personalization";

/** Largura usada no arquivo quando o produto não tem tamanho com medida. */
const DEFAULT_WIDTH_MM = 100;

/** Corta por caractere visível, para acento e emoji contarem 1 no limite do campo. */
const clip = (value: string, max: number) => [...value].slice(0, max).join("");

interface SentOrder {
  code: string | null;
  url: string;
}

function Personalizer({ product }: { product: PersonalizedProductDetailDTO }) {
  const { data: settings } = useStoreSettings();
  const createOrder = useCreatePersonalizedOrder();
  const { showToast } = useToast();
  const firstInputRef = useRef<HTMLInputElement>(null);
  const isAdmin = useIsAdmin();
  const [generating, setGenerating] = useState(false);

  const [texts, setTexts] = useState<string[]>(() => product.textFields.map(() => ""));
  const [fontId, setFontId] = useState(product.fonts[0]?.id ?? "");
  const [colorId, setColorId] = useState(product.colors[0]?.id ?? "");
  const [sizeLabel, setSizeLabel] = useState<string | null>(product.sizes[0]?.label ?? null);
  const [optionLabels, setOptionLabels] = useState<string[]>([]);
  const [missingChars, setMissingChars] = useState<string[]>([]);
  const [sent, setSent] = useState<SentOrder | null>(null);

  const font = product.fonts.find((item) => item.id === fontId) ?? product.fonts[0];
  const color = product.colors.find((item) => item.id === colorId) ?? product.colors[0];
  const price = personalizedPrice(product, sizeLabel, optionLabels);

  const cleaned = texts.map(cleanPersonalizedText);
  const hasText = cleaned.some((text) => text !== "");
  // Sem nada digitado, a prévia mostra o exemplo do cadastro para a tela não abrir vazia.
  const previewLines = useMemo(
    () =>
      (hasText ? cleaned : product.textFields.map((field) => field.placeholder || field.label)).filter(
        (line) => line !== "",
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasText, cleaned.join("\n"), product.textFields],
  );

  // Qualquer mudança depois de enviar invalida o aviso de "encomenda registrada".
  useEffect(() => setSent(null), [texts, fontId, colorId, sizeLabel, optionLabels]);

  if (!font || !color) {
    return <p className="pz-empty">Este produto está sem fonte ou cor disponível no momento.</p>;
  }

  function toggleOption(label: string) {
    setOptionLabels((prev) => (prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]));
  }

  async function handleOrder() {
    if (!hasText) {
      showToast("Digite o texto da sua peça.", "info");
      firstInputRef.current?.focus();
      return;
    }
    if (price === null || !settings) return;

    const options = product.options.filter((option) => optionLabels.includes(option.label));
    let message = {
      code: null as string | null,
      productName: product.name,
      texts: product.textFields.map((field, index) => ({ label: field.label, value: cleaned[index] })),
      fontName: font.name,
      colorName: color.name,
      sizeLabel,
      options,
      price,
    };

    try {
      // A mensagem sai do que a API gravou: o código, o texto já limpo e o preço conferido.
      const order = await createOrder.mutateAsync({
        productId: product.id,
        texts: cleaned,
        fontId: font.id,
        colorId: color.id,
        sizeLabel,
        optionLabels,
      });
      message = { ...order };
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 400 || status === 404) {
        // O cadastro mudou enquanto o cliente montava a peça: o pedido não vale mais como está.
        showToast(extractErrorMessage(error, "Este produto mudou. Recarregue a página."), "error");
        return;
      }
      // Fora do ar ou no limite de envios: a venda não se perde, o pedido segue sem código.
    }

    const url = whatsAppUrl(settings.whatsappNumber, buildWhatsAppMessage(message));
    setSent({ code: message.code, url });
    // Navegar na mesma aba abre o app no celular; window.open depois de uma chamada assíncrona
    // é bloqueado como pop-up no iPhone e no navegador interno do Instagram.
    window.location.href = url;
  }

  const size = product.sizes.find((item) => item.label === sizeLabel);
  const widthMm = (size && personalizedSizeWidthMm(size)) ?? DEFAULT_WIDTH_MM;
  const printable = isPrintable(product.previewTemplate);

  /** Gera o .3mf da peça que está na tela e entrega como download. Só o admin chega aqui. */
  async function handleDownload() {
    if (!hasText) {
      showToast("Digite o texto da peça antes de gerar o arquivo.", "info");
      firstInputRef.current?.focus();
      return;
    }
    setGenerating(true);
    try {
      const { buildPrintFile } = await import("../components/personalizer/print-file");
      const file = await buildPrintFile(
        {
          template: product.previewTemplate,
          lines: previewLines,
          fontUrl: font.fileUrl,
          colorHex: color.hex,
          finish: color.finish,
        },
        { widthMm, title: `${product.name} ${previewLines.join(" ")}` },
      );
      const url = URL.createObjectURL(file.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName;
      link.click();
      // O navegador precisa de um instante para começar o download antes de a URL sumir.
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      const mm = (value: number) => value.toFixed(1).replace(".", ",");
      showToast(
        `Arquivo gerado: ${mm(file.size.x)} × ${mm(file.size.y)} × ${mm(file.size.z)} mm, ${
          file.colors === 1 ? "1 cor" : `${file.colors} cores`
        }.`,
        "success",
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o arquivo.", "error");
    } finally {
      setGenerating(false);
    }
  }

  const sampleText = clip(cleaned.find((text) => text !== "") ?? "", 14);

  return (
    <div className="pz-layout">
      <div className="pz-preview-col">
        <ProductPreview
          state={{
            template: product.previewTemplate,
            lines: previewLines,
            fontUrl: font.fileUrl,
            colorHex: color.hex,
            finish: color.finish,
          }}
          label={`Prévia de ${product.name}: ${previewLines.join(", ")}, fonte ${font.name}, cor ${color.name}`}
          sizeLabel={sizeLabel}
          isExample={!hasText}
          onMissingChars={setMissingChars}
        />
      </div>

      {/* No computador isto é o painel da direita: cabeçalho fixo, opções que rolam e a compra presa embaixo. */}
      <div className="pz-controls">
        <div className="pz-panel-head">
          <span className="pz-panel-tag">Personalize</span>
          <h1 className="pz-title">{product.name}</h1>
        </div>
        <div className="pz-panel-body">
        {product.description && <p className="pz-desc">{product.description}</p>}

        {product.textFields.map((field, index) => {
          const count = [...texts[index]].length;
          return (
            <div className="pz-field" key={field.label}>
              <label htmlFor={`pz-text-${index}`}>
                {field.label}
                <span className={`pz-counter${count >= field.maxLength ? " full" : ""}`}>
                  {count}/{field.maxLength}
                </span>
              </label>
              <input
                id={`pz-text-${index}`}
                ref={index === 0 ? firstInputRef : undefined}
                className="pz-input"
                value={texts[index]}
                placeholder={field.placeholder}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                onChange={(e) =>
                  setTexts((prev) => prev.map((text, i) => (i === index ? clip(e.target.value, field.maxLength) : text)))
                }
              />
            </div>
          );
        })}
        {missingChars.length > 0 && (
          <p className="pz-warning" role="status">
            A fonte {font.name} não tem {missingChars.length === 1 ? "o caractere" : "os caracteres"}{" "}
            <strong>{missingChars.join(" ")}</strong>. Troque a fonte ou tire do texto.
          </p>
        )}

        <div className="pz-field">
          <label>
            Fonte <span className="pz-chosen">{font.name}</span>
          </label>
          <div className="pz-fonts">
            {product.fonts.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`pz-font-btn${item.id === font.id ? " active" : ""}`}
                aria-pressed={item.id === font.id}
                onClick={() => setFontId(item.id)}
              >
                <span className="pz-font-sample" style={{ fontFamily: cssFontFamily(item.fileUrl) }}>
                  {sampleText || item.name}
                </span>
                <span className="pz-font-name">{item.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="pz-field">
          <label>
            Cor <span className="pz-chosen">{color.name}</span>
          </label>
          <div className="pz-colors">
            {product.colors.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`pz-color-btn${item.id === color.id ? " active" : ""}`}
                aria-pressed={item.id === color.id}
                aria-label={item.name}
                title={item.name}
                onClick={() => setColorId(item.id)}
              >
                <span className={`pz-swatch pz-swatch-${item.finish}`} style={{ background: item.hex }} />
              </button>
            ))}
          </div>
        </div>

        {product.sizes.length > 0 && (
          <div className="pz-field">
            <label>Tamanho</label>
            <div className="pz-sizes">
              {product.sizes.map((size) => (
                <button
                  key={size.label}
                  type="button"
                  className={`pz-size-btn${size.label === sizeLabel ? " active" : ""}`}
                  aria-pressed={size.label === sizeLabel}
                  onClick={() => setSizeLabel(size.label)}
                >
                  <strong>{size.label}</strong>
                  <span>{brl(size.price)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {product.options.length > 0 && (
          <div className="pz-field">
            <label>Adicionais</label>
            {product.options.map((option) => (
              <label className="pz-option" key={option.label}>
                <input
                  type="checkbox"
                  checked={optionLabels.includes(option.label)}
                  onChange={() => toggleOption(option.label)}
                />
                <span>{option.label}</span>
                <span className="pz-option-price">+ {brl(option.price)}</span>
              </label>
            ))}
          </div>
        )}

        </div>

        <div className="pz-buy">
          {sent && (
            <p className="pz-sent" role="status">
              {sent.code ? (
                <>
                  Encomenda <strong>{sent.code}</strong> registrada.
                </>
              ) : (
                "Pedido montado."
              )}{" "}
              O WhatsApp não abriu? <a href={sent.url}>Toque aqui</a>.
            </p>
          )}
          <div className="pz-buy-row">
            <div className="pz-price">
              <span>Total</span>
              <strong>{price === null ? "—" : brl(price)}</strong>
            </div>
            <button
              type="button"
              className="pz-whatsapp"
              disabled={createOrder.isPending || price === null || !settings}
              onClick={handleOrder}
            >
              {createOrder.isPending ? "Abrindo..." : "Encomendar no WhatsApp"}
            </button>
          </div>
          <p className="pz-buy-note">Você combina pagamento e entrega com a gente na conversa.</p>
          {isAdmin && (
            <div className="pz-print">
              <button
                type="button"
                className="pz-download"
                disabled={!printable || generating}
                onClick={handleDownload}
              >
                {generating ? "Gerando..." : "⬇ Baixar .3mf"}
              </button>
              <p className="pz-buy-note">
                {printable
                  ? `Arquivo de impressão com ${widthMm} mm de largura. Só o admin vê este botão.`
                  : "Este modelo ainda não gera arquivo: a prévia da caixinha é um bloco maciço."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PersonalizerPage() {
  const { slug } = useParams();
  const { data: product, isLoading, isError } = usePersonalizedProduct(slug);

  return (
    <div className="pz-page">
      <Link to="/personalizados" className="back-link">
        ← Personalizados
      </Link>
      {isLoading ? (
        <p className="pz-empty">Carregando...</p>
      ) : isError || !product ? (
        <p className="pz-empty">
          Não encontramos este produto. <Link to="/personalizados">Ver os personalizados</Link>
        </p>
      ) : (
        // A chave recria o estado ao trocar de produto, em vez de herdar texto e cor do anterior.
        <Personalizer key={product.id} product={product} />
      )}
    </div>
  );
}
