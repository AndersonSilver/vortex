import { Link } from "react-router-dom";
import type { PersonalizationColorDTO, PersonalizationFontDTO, PersonalizedProductDTO } from "@vortex/shared";
import {
  usePersonalizationColors,
  usePersonalizationFonts,
  usePersonalizedProducts,
} from "../hooks/usePersonalization";
import { Preview25D } from "../components/personalizer/Preview25D";
import { brl } from "../lib/format";
import { luminance } from "../lib/personalization";

/** Card da vitrine. Sem foto cadastrada, mostra a peça com o texto de exemplo do produto. */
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
        <div className="product-cat">Personalizado</div>
        <div className="product-name">{product.name}</div>
        <div className="product-desc">{product.description}</div>
        <div className="product-footer">
          <div>
            <span className="pz-from">a partir de</span>
            <span className="product-price">{brl(product.fromPrice)}</span>
          </div>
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
          <div className="section-tag">Personalizados</div>
          <h1 className="section-title">Feito com o seu nome</h1>
          <p className="section-sub">
            Escolha a peça, digite o texto e veja como fica em 3D. Gostou? A encomenda vai direto para o nosso
            WhatsApp.
          </p>
        </div>
        {isLoading ? (
          <p className="pz-empty">Carregando produtos...</p>
        ) : isError ? (
          <p className="pz-empty">Não conseguimos carregar os produtos agora. Tente de novo em instantes.</p>
        ) : products.length === 0 ? (
          <p className="pz-empty">Ainda não temos produtos personalizáveis por aqui. Volte em breve!</p>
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
