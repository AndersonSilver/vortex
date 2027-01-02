import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { PreviewTemplate } from "@vortex/shared";
import classPicture from "../../assets/turma.webp";
import deskPicture from "../../assets/escola.webp";
import { usePersonalizationFonts, usePersonalizedProducts } from "../../hooks/usePersonalization";
import { useTop } from "../../studio/motion";
import { TEMPLATE_GROUPS } from "../../studio/catalog";
import { Grid, Section } from "../../studio/gallery";
import { KITS } from "../../studio/kit-list";
import { classOf, MAX_CLASS, MAX_NAME } from "../../studio/kits";
import { ModelCard } from "../../studio/ModelCard";
import { READY } from "../../studio/ready";
import { Masthead } from "./Masthead";
import { Packs } from "./PackCard";
import "./school.css";

/** Onde cada modelo é usado, na ordem em que aparece. */
const PLACES: { name: string; templates: PreviewTemplate[] }[] = [
  { name: "Kit completo", templates: ["school_set"] },
  { name: "No estojo", templates: ["pencil_topper", "pencil_case", "pencil_tube", "name_ruler", "geometry_set", "eraser_sleeve", "shape_stencil", "name_cup", "tube_case", "pen_holder"] },
  { name: "Na mesa de estudo", templates: ["pencil_sun", "desk_tidy", "mini_locker"] },
  { name: "Na mochila", templates: ["school_tag", "bottle_tag", "lunch_tag", "pass_holder", "braille_tag", "zipper_pull", "bag_hook"] },
  { name: "No caderno", templates: ["notebook_label", "pencil_keeper", "subject_clip", "reading_guide", "open_bookmark", "bookmark", "page_holder", "book_stand", "reading_stand", "paper_clip"] },
  { name: "Para aprender", templates: ["name_puzzle", "letter_tray", "syllable_wheel", "trace_letters", "count_cards", "number_bars", "slide_table", "times_wheel", "fraction_set", "place_abacus", "learning_clock", "brazil_map"] },
  { name: "Jogos", templates: ["memory_game", "domino_set"] },
  { name: "Na sala de aula", templates: ["class_sign", "teacher_stamp", "hall_pass", "reward_coins", "class_spinner", "marker_rail"] },
  { name: "Foto e lembrancinha", templates: ["first_day", "backpack_box"] },
];
/** Primeiro o que é só de escola; o que serve a outras ocasiões vem depois. */
const ORDER = PLACES.flatMap(({ templates }) => templates);
const rank = (template: PreviewTemplate) => (TEMPLATE_GROUPS[template][0] === "escola" ? 0 : 100) + ORDER.indexOf(template);

const PACKS = READY.filter((pack) => pack.groups.includes("escola"));

/** Abre um kit já com o nome, ou com a lista, que a pessoa escreveu aqui. */
function useKit() {
  const navigate = useNavigate();
  return (key: string, answer: { name?: string; names?: string }) => {
    const kit = KITS.find((item) => item.key === key)!;
    const filled = !!(answer.name || answer.names);
    navigate(`/personalizados/kit/${key}`, filled ? { state: { project: { name: kit.example, theme: kit.start, counts: {}, ...answer } } } : undefined);
  };
}

function OneStudent() {
  const open = useKit();
  const [name, setName] = useState("");
  return (
    <form
      className="vs-name"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        open("volta-as-aulas", { name: name.trim() });
      }}
    >
      <input type="text" value={name} maxLength={MAX_NAME} placeholder="Nome do aluno" aria-label="Nome do aluno" autoComplete="off" onChange={(event) => setName(event.target.value)} />
      <button type="submit" className="key">
        Montar o kit
      </button>
    </form>
  );
}

function WholeClass() {
  const open = useKit();
  const [names, setNames] = useState("");
  const { total } = useMemo(() => classOf(names), [names]);
  return (
    <section className="vs-class" aria-labelledby="vs-class">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          open("turma", { names });
        }}
      >
        <h2 id="vs-class">A turma toda de uma vez</h2>
        <p>Cole a lista de chamada. Cada aluno recebe as peças com o próprio nome, e você baixa tudo junto.</p>
        <label>
          <span>
            Lista de nomes <output>{`${total} de ${MAX_CLASS}`}</output>
          </span>
          <textarea rows={5} value={names} spellCheck={false} placeholder={"Ana\nBento\nHelena"} onChange={(event) => setNames(event.target.value)} />
        </label>
        <button type="submit" className="key">
          {total > 1 ? `Montar para ${total} alunos` : "Montar o kit da turma"}
        </button>
      </form>
      <img src={classPicture} alt="Tags de mochila e ponteiras de lápis, cada uma com o nome de um aluno" loading="lazy" decoding="async" />
    </section>
  );
}

/** Catálogo de volta às aulas: os dois kits, os modelos por lugar de uso e as coleções prontas. */
export default function SchoolPage() {
  const { data: products = [], isLoading, isError } = usePersonalizedProducts();
  const { data: fonts = [] } = usePersonalizationFonts();
  const [place, setPlace] = useState<string | null>(null);
  useTop();

  const models = useMemo(
    () => products.filter((product) => TEMPLATE_GROUPS[product.previewTemplate]?.includes("escola")).sort((one, other) => rank(one.previewTemplate) - rank(other.previewTemplate)),
    [products],
  );
  const templates = PLACES.find(({ name }) => name === place)?.templates;
  const shown = templates ? models.filter((product) => templates.includes(product.previewTemplate)) : models;
  return (
    <div className="ct vs">
      <section className="vs-hero">
        <img src={deskPicture} alt="" decoding="async" />
        <div>
          <Masthead title="Volta às aulas" lead="Tag, estojo, régua, garrafinha e lápis com o mesmo nome e as mesmas cores." />
          <OneStudent />
        </div>
      </section>
      <div className="vs-main">
        <WholeClass />
        <section className="ct-family">
          <header>
            <h2>Escolha peça por peça</h2>
            <div className="field-groups vs-places" role="group" aria-label="Onde a peça é usada">
              {[null, ...PLACES.map(({ name }) => name)].map((name) => (
                <button key={name ?? "tudo"} type="button" aria-pressed={place === name} onClick={() => setPlace(name)}>
                  {name ?? "Tudo"}
                  {place === name && <i />}
                </button>
              ))}
            </div>
          </header>
          {shown.length === 0 ? (
            <p className="pz-empty">{isLoading ? "Carregando modelos..." : isError ? "Não foi possível carregar os modelos. Confira se a API está no ar." : "Nenhum modelo ativo aqui."}</p>
          ) : (
            <Grid key={place}>
              {shown.map((product, index) => (
                <ModelCard key={product.id} product={product} fonts={fonts} index={index} view="escola" />
              ))}
            </Grid>
          )}
        </section>
        <Section title="Prontas para imprimir" lead="Conjuntos fechados: é só baixar." action={{ to: "/colecoes", label: "Ver todas as coleções" }}>
          <Packs packs={PACKS} />
        </Section>
        <p className="vs-care">Ponteiras, clipes e chaveiros são peças pequenas. Não são indicados para menores de 3 anos.</p>
      </div>
    </div>
  );
}
