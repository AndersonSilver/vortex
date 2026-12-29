import { useEffect, useMemo, useRef, useState } from "react";
import type { PersonalizationFontDTO } from "@vortex/shared";
import { FONT_LIBRARY, type FontCategory, type LibraryFont } from "./font-library";

const FAVORITES_KEY = "vortex-studio:fontes-favoritas";

function loadFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((url): url is string => typeof url === "string") : [];
  } catch {
    return [];
  }
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const faces = new Map<string, Promise<string>>();

/** Registra o arquivo como fonte da página e devolve o nome da família. Baixa uma vez só. */
function loadFace(url: string): Promise<string> {
  let pending = faces.get(url);
  if (!pending) {
    const family = `estudio-${faces.size}`;
    pending = new FontFace(family, `url(${JSON.stringify(url)})`).load().then((face) => {
      document.fonts.add(face);
      return family;
    });
    pending.catch(() => faces.delete(url));
    faces.set(url, pending);
  }
  return pending;
}

/** O texto escrito na fonte. Só baixa o arquivo quando o cartão chega perto da área visível. */
function Sample({ url, text }: { url: string; text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadFace(url).then(
          (name) => !cancelled && setFamily(name),
          () => !cancelled && setFailed(true),
        );
      },
      { root: element.closest(".st-fonts-list"), rootMargin: "300px 0px" },
    );
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [url]);

  return (
    <span ref={ref} className={family ? "st-font-sample" : "st-font-sample is-loading"} style={family ? { fontFamily: family } : undefined}>
      {failed ? "Não consegui carregar esta fonte" : text}
    </span>
  );
}

interface FontPickerProps {
  /** Fontes liberadas no cadastro do produto. As enviadas pelo admin ganham seção própria. */
  shopFonts: PersonalizationFontDTO[];
  current: LibraryFont;
  sample: string;
  onCancel: () => void;
  onConfirm: (font: LibraryFont) => void;
}

/** Janela "Escolha uma fonte": prévia com o texto da pessoa, busca, categorias e favoritas. */
export function FontPicker({ shopFonts, current, sample, onCancel, onConfirm }: FontPickerProps) {
  const [text, setText] = useState(sample);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const [chosen, setChosen] = useState(current);
  const [favorites, setFavorites] = useState(loadFavorites);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    searchRef.current?.focus();
    // Abre já mostrando a fonte em uso.
    listRef.current?.querySelector(".st-font.active")?.scrollIntoView({ block: "center" });
  }, []);

  const categories = useMemo<FontCategory[]>(() => {
    const known = new Set(FONT_LIBRARY.flatMap((category) => category.fonts.map((font) => font.url)));
    const shop = shopFonts.filter((font) => !known.has(font.fileUrl)).map((font) => ({ name: font.name, url: font.fileUrl }));
    return shop.length ? [{ key: "shop", label: "Enviadas por você", fonts: shop }, ...FONT_LIBRARY] : FONT_LIBRARY;
  }, [shopFonts]);

  const sections = useMemo(() => {
    const wanted = plain(search.trim());
    const starred = new Set(favorites);
    const source =
      filter === "favorites"
        ? [{ key: "favorites", label: "Favoritas", fonts: categories.flatMap((category) => category.fonts).filter((font) => starred.has(font.url)) }]
        : categories.filter((category) => !filter || category.key === filter);
    return source
      .map((category) => ({ ...category, fonts: category.fonts.filter((font) => plain(font.name).includes(wanted)) }))
      .filter((category) => category.fonts.length > 0);
  }, [categories, favorites, filter, search]);

  function toggleFavorite(url: string) {
    const next = favorites.includes(url) ? favorites.filter((item) => item !== url) : [...favorites, url];
    setFavorites(next);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    } catch {
      // Navegador sem espaço ou em modo restrito: a favorita vale até fechar a página.
    }
  }

  function changeFilter(key: string | null) {
    setFilter(key);
    listRef.current?.scrollTo({ top: 0 });
  }

  const chips = [{ key: "favorites", label: `★ Favoritas${favorites.length ? ` (${favorites.length})` : ""}` }, ...categories];

  return (
    <div
      className="st-dialog-overlay"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      onKeyDown={(event) => {
        // O editor tem atalhos na janela inteira; o que é digitado aqui não pode chegar neles.
        event.stopPropagation();
        if (event.key === "Escape") onCancel();
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) onConfirm(chosen);
      }}
    >
      <div className="st-fonts" role="dialog" aria-modal="true" aria-label="Escolha uma fonte">
        <header>
          <h2>Escolha uma fonte</h2>
          <button type="button" className="st-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="st-primary" onClick={() => onConfirm(chosen)}>
            Confirmar
          </button>
        </header>

        <div className="st-fonts-filters">
          <label>
            Texto de visualização
            <input value={text} maxLength={40} onChange={(event) => setText(event.target.value)} />
          </label>
          <input
            ref={searchRef}
            type="search"
            value={search}
            placeholder="Buscar fontes..."
            aria-label="Buscar fontes"
            onChange={(event) => {
              setSearch(event.target.value);
              listRef.current?.scrollTo({ top: 0 });
            }}
          />
          <div className="st-fonts-chips">
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className={filter === chip.key ? "active" : ""}
                aria-pressed={filter === chip.key}
                onClick={() => changeFilter(filter === chip.key ? null : chip.key)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="st-fonts-list" ref={listRef}>
          {sections.map((category) => (
            <section key={category.key}>
              <h3>
                {category.label} <span>{category.fonts.length}</span>
              </h3>
              <div className="st-fonts-grid">
                {category.fonts.map((font) => {
                  const starred = favorites.includes(font.url);
                  return (
                    <div key={font.url} className={font.url === chosen.url ? "st-font active" : "st-font"}>
                      <button
                        type="button"
                        className="st-font-pick"
                        aria-pressed={font.url === chosen.url}
                        onClick={() => setChosen(font)}
                        onDoubleClick={() => onConfirm(font)}
                      >
                        <small>{font.name}</small>
                        <Sample url={font.url} text={text.trim() || font.name} />
                      </button>
                      <button
                        type="button"
                        className={starred ? "st-font-star active" : "st-font-star"}
                        aria-pressed={starred}
                        aria-label={starred ? `Tirar ${font.name} das favoritas` : `Pôr ${font.name} nas favoritas`}
                        onClick={() => toggleFavorite(font.url)}
                      >
                        {starred ? "★" : "☆"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {sections.length === 0 && (
            <p className="st-muted">
              {filter === "favorites" && !search ? "Nenhuma favorita ainda. Clique na estrela de uma fonte para guardar aqui." : "Nenhuma fonte com esse nome."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
