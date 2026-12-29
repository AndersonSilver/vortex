import { Link } from "react-router-dom";
import {
  PREVIEW_TEMPLATE_LABELS as MODEL_LABELS,
  type PersonalizationColorDTO,
  type PersonalizationFontDTO,
  type PersonalizedProductDTO,
} from "@vortex/shared";
import {
  usePersonalizationColors,
  usePersonalizationFonts,
  usePersonalizedProducts,
} from "../hooks/usePersonalization";
import { Preview25D } from "../components/personalizer/Preview25D";
import { luminance } from "../lib/personalization";

/** Card do modelo. Sem foto cadastrada, mostra o texto de exemplo do produto. */
function ShowcaseCard({
  product,
  fonts,
  colors,
  index,
}: {
  product: PersonalizedProductDTO;
  fonts: PersonalizationFontDTO[];
  colors: PersonalizationColorDTO[];
  index: number;
}) {
  const font = fonts.find((item) => product.fontIds.includes(item.id));
  const allowed = colors.filter((item) => product.colorIds.includes(item.id));
  // Cor escura some no fundo escuro do card; a vitrine só usa as que aparecem bem.
  const showy = allowed.filter((item) => luminance(item.hex) > 60);
  const palette = showy.length ? showy : allowed;
  // Cada card pega uma cor diferente da paleta do produto, para a vitrine não sair toda igual.
  const color = palette.length ? palette[(index * 3 + 1) % palette.length] : undefined;

  return (
    <Link to={`/personalizados/${product.slug}`} className="product-card pz-card">
      <div className="product-img">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt="" />
        ) : (
          font &&
          color && (
            <Preview25D
              state={{
                template: product.previewTemplate,
                lines: product.textFields.map((field) => field.placeholder || field.label),
                fontUrl: font.fileUrl,
                colorHex: color.hex,
                finish: color.finish,
              }}
            />
          )
        )}
      </div>
      <div className="product-info">
        <div className="product-cat">{MODEL_LABELS[product.previewTemplate]}</div>
        <div className="product-name">{product.name}</div>
        <div className="product-desc">{product.description}</div>
        <div className="product-footer">
          <span className="pz-from">{product.active ? "" : "inativo"}</span>
          <span className="btn-cart">Personalizar</span>
        </div>
      </div>
    </Link>
  );
}

export function PersonalizedShowcasePage() {
  const { data: products = [], isLoading, isError } = usePersonalizedProducts();
  const { data: fonts = [] } = usePersonalizationFonts();
  const { data: colors = [] } = usePersonalizationColors();

  return (
    <div className="section pz-showcase">
      <div className="container">
        <div className="section-header">
          <div className="section-tag">Estúdio 3D</div>
          <h1 className="section-title">Escolha o modelo</h1>
          <p className="section-sub">
            Cada modelo abre uma bancada com a peça em 3D, o editor de desenho e o arquivo .3mf para imprimir.
          </p>
        </div>
        {isLoading ? (
          <p className="pz-empty">Carregando modelos...</p>
        ) : isError ? (
          <p className="pz-empty">Não foi possível carregar os modelos. Confira se a API está no ar.</p>
        ) : products.length === 0 ? (
          <p className="pz-empty">Nenhum modelo ativo. Ative ou cadastre um em Modelos do estúdio, no painel.</p>
        ) : (
          <div className="product-grid">
            {products.map((product, index) => (
              <ShowcaseCard key={product.id} product={product} fonts={fonts} colors={colors} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
