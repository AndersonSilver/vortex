import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CLUB_EDITIONS, clubDay, clubOpening, currentEdition, isAhead, isClubOpen, nextEdition, type ClubEdition } from "@vortex/shared";
import { usePersonalizationFonts, usePersonalizedProducts } from "../../hooks/usePersonalization";
import { useStoreSettings } from "../../hooks/useSettings";
import { brl } from "../../lib/format";
import { useGate } from "../../studio/account";
import { sceneOf } from "../../studio/catalog";
import { Grid } from "../../studio/gallery";
import { ModelCard } from "../../studio/ModelCard";
import { useTop } from "../../studio/motion";
import { PLANS_FROM } from "../../studio/PriceNote";
import { Masthead } from "./Masthead";
import "../../studio/scene.css";
import "./school.css";
import "./club.css";

/** Abre a bancada já com o nome que a pessoa escreveu aqui. */
function NameForm({ edition }: { edition: ClubEdition }) {
  const navigate = useNavigate();
  const { data: products } = usePersonalizedProducts();
  const [name, setName] = useState("");
  const template = products?.find((product) => product.slug === edition.slug)?.previewTemplate;
  const open = async (event: FormEvent) => {
    event.preventDefault();
    const path = `/personalizados/${edition.slug}`;
    const text = name.trim();
    if (!text || !template) return navigate(path);
    const [{ MODELS }, { initialProject }, { NUMBER_FONT }] = await Promise.all([import("../../studio/models"), import("../../studio/looks"), import("../../studio/model-kit")]);
    navigate(path, { state: { project: initialProject(template, MODELS[template], NUMBER_FONT, text) } });
  };
  return (
    <form className="vs-name" onSubmit={(event) => void open(event)}>
      <input type="text" value={name} maxLength={24} placeholder="Nome para as peças" aria-label="Nome para as peças" autoComplete="off" onChange={(event) => setName(event.target.value)} />
      <button type="submit" className="key">
        Montar o meu
      </button>
    </form>
  );
}

/** Como a coleção abre, para quem ainda não assina. */
function Access({ edition }: { edition: ClubEdition }) {
  const { data: settings } = useStoreSettings();
  const gate = useGate(edition.slug);
  if (!settings) return null;
  if (!settings.creditsEnabled) return <p className="cb-access">Aberta para todo mundo enquanto os planos não começam.</p>;
  if (gate?.kind !== "members") return <p className="cb-access">Aberta para você. O arquivo usa 1 crédito, como qualquer outro.</p>;
  return (
    <div className="cb-access">
      <p>
        Qualquer plano abre esta coleção e as dos meses anteriores. A partir de <b>{brl(PLANS_FROM)} por mês</b>.
      </p>
      <Link to="/planos" state={{ from: "/clube" }} className="key">
        Ver os planos
      </Link>
    </div>
  );
}

/** Coleção do mês: a aberta, a que vem e as que já saíram. */
export default function ClubPage() {
  const { data: products = [] } = usePersonalizedProducts();
  const { data: fonts = [] } = usePersonalizationFonts();
  useTop();
  const now = currentEdition();
  const next = nextEdition();
  const find = (edition: ClubEdition | undefined) => products.find((product) => product.slug === edition?.slug);
  const about = find(now)?.description;
  const past = CLUB_EDITIONS.filter((edition) => edition !== now && isClubOpen(edition)).reverse().flatMap((edition) => find(edition) ?? []);
  return (
    <div className="ct vs cb">
      {now && (
        <section className="vs-hero">
          <img src={sceneOf(now.slug)} alt="" decoding="async" />
          <div>
            <Masthead title="Coleção do mês" lead={`${now.name}. ${about ?? ""}`} />
            <NameForm edition={now} />
          </div>
        </section>
      )}
      <div className="vs-main">
        {now && (
          <section className="cb-terms">
            <h2>
              Um kit novo todo mês, antes da data.{isAhead(now) && ` Este é para ${now.occasion}, ${clubDay(now)}.`}
            </h2>
            <Access edition={now} />
          </section>
        )}
        {next && (
          <Link to={`/personalizados/${next.slug}`} className="scene cb-next">
            <img src={sceneOf(next.slug)} alt="" loading="lazy" decoding="async" />
            <div>
              <h2>{next.name}</h2>
              <p>
                Abre em {clubOpening(next)}, para vender até {clubDay(next)}. Já dá para montar e ver como fica.
              </p>
              <span className="key-line">Ver antes</span>
            </div>
          </Link>
        )}
        {past.length > 0 && (
          <section className="ct-family">
            <header>
              <h2>Meses anteriores</h2>
            </header>
            <Grid>
              {past.map((product, index) => (
                <ModelCard key={product.id} product={product} fonts={fonts} index={index} />
              ))}
            </Grid>
          </section>
        )}
      </div>
    </div>
  );
}
