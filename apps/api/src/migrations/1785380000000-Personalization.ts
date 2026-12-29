import { MigrationInterface, QueryRunner } from "typeorm";

const FONT_DIR = "/fonts/personalizados";

/** [nome, estilo, arquivo]. Os TTF estão em apps/web/public/fonts/personalizados. */
const FONTS: [string, string, string][] = [
  ["Pacifico", "cursiva", "Pacifico-Regular.ttf"],
  ["Lobster", "cursiva", "Lobster-Regular.ttf"],
  ["Cookie", "cursiva", "Cookie-Regular.ttf"],
  ["Parisienne", "elegante", "Parisienne-Regular.ttf"],
  ["Abril Fatface", "elegante", "AbrilFatface-Regular.ttf"],
  ["Yeseva One", "elegante", "YesevaOne-Regular.ttf"],
  ["Anton", "bold", "Anton-Regular.ttf"],
  ["Bebas Neue", "bold", "BebasNeue-Regular.ttf"],
  ["Righteous", "bold", "Righteous-Regular.ttf"],
  ["Titan One", "infantil", "TitanOne-Regular.ttf"],
  ["Chewy", "infantil", "Chewy-Regular.ttf"],
  ["Bubblegum Sans", "infantil", "BubblegumSans-Regular.ttf"],
];

/** [nome, hex, acabamento] */
const COLORS: [string, string, string][] = [
  ["Branco", "#F4F4F2", "solid"],
  ["Preto", "#1D1D21", "solid"],
  ["Dourado", "#D4AF37", "metallic"],
  ["Prata", "#C3C7CE", "metallic"],
  ["Rosa", "#F48FB1", "solid"],
  ["Azul", "#1E6FD9", "solid"],
  ["Verde", "#2E9E5B", "solid"],
  ["Vermelho", "#D62839", "solid"],
  ["Roxo", "#7B3FE4", "solid"],
  ["Transparente", "#DCEBF2", "translucent"],
];

interface SeedProduct {
  slug: string;
  name: string;
  description: string;
  template: string;
  sizes: { label: string; price: number }[];
  textFields: { label: string; maxLength: number; placeholder: string }[];
  options: { label: string; price: number }[];
  fonts: string[];
}

const ALL_FONTS = FONTS.map(([name]) => name);

// Os preços abaixo são só um ponto de partida para a loja abrir com algo na vitrine.
// O dono ajusta tudo em /admin/personalizados.
const PRODUCTS: SeedProduct[] = [
  {
    slug: "letreiro-com-nome",
    name: "Letreiro com nome",
    description: "Seu nome ou palavra em 3D para decorar quarto, mesa ou festa. Você escolhe a letra, a cor e o tamanho.",
    template: "text",
    sizes: [
      { label: "10 cm", price: 29.9 },
      { label: "15 cm", price: 39.9 },
      { label: "20 cm", price: 54.9 },
      { label: "30 cm", price: 79.9 },
    ],
    textFields: [{ label: "Nome", maxLength: 12, placeholder: "Maria" }],
    options: [{ label: "Base de apoio", price: 8 }],
    fonts: ALL_FONTS,
  },
  {
    slug: "topo-de-bolo",
    name: "Topo de bolo",
    description: "Topo de bolo com o nome do aniversariante ou a frase da festa, já com as hastes para espetar.",
    template: "cake_topper",
    sizes: [
      { label: "12 cm", price: 24.9 },
      { label: "15 cm", price: 29.9 },
      { label: "18 cm", price: 36.9 },
    ],
    textFields: [{ label: "Nome ou frase", maxLength: 16, placeholder: "Parabéns" }],
    options: [],
    fonts: ["Pacifico", "Lobster", "Cookie", "Parisienne", "Titan One", "Chewy", "Bubblegum Sans"],
  },
  {
    slug: "chaveiro-personalizado",
    name: "Chaveiro personalizado",
    description: "Chaveiro com o nome em relevo. Bom para lembrancinha, mochila e chave de casa.",
    template: "keychain",
    sizes: [
      { label: "5 cm", price: 9.9 },
      { label: "7 cm", price: 12.9 },
    ],
    textFields: [{ label: "Nome", maxLength: 10, placeholder: "Ana" }],
    options: [],
    fonts: ["Anton", "Bebas Neue", "Righteous", "Titan One", "Chewy", "Bubblegum Sans", "Lobster"],
  },
  {
    slug: "plaquinha-de-sobrenome",
    name: "Plaquinha de sobrenome (Sr. & Sra.)",
    description: "Plaquinha para a mesa dos noivos ou para a casa nova, com Sr. & Sra. e o sobrenome da família.",
    template: "plaque",
    sizes: [
      { label: "20 cm", price: 59.9 },
      { label: "30 cm", price: 84.9 },
    ],
    textFields: [
      { label: "Linha de cima", maxLength: 12, placeholder: "Sr. & Sra." },
      { label: "Sobrenome", maxLength: 14, placeholder: "Silveira" },
    ],
    options: [],
    fonts: ["Parisienne", "Cookie", "Pacifico", "Abril Fatface", "Yeseva One", "Lobster"],
  },
  {
    slug: "numero-de-mesa-de-casamento",
    name: "Número de mesa de casamento",
    description: "Número em pé sobre base para identificar as mesas da festa. O valor é por unidade.",
    template: "text_base",
    sizes: [
      { label: "10 cm", price: 14.9 },
      { label: "15 cm", price: 19.9 },
    ],
    textFields: [{ label: "Número", maxLength: 3, placeholder: "1" }],
    options: [],
    fonts: ["Abril Fatface", "Yeseva One", "Anton", "Bebas Neue", "Righteous", "Lobster"],
  },
  {
    slug: "caixinha-de-padrinhos",
    name: "Caixinha de padrinhos",
    description: "Caixinha com o nome do padrinho ou da madrinha na tampa, para o convite e os mimos.",
    template: "box",
    sizes: [
      { label: "8 x 8 cm", price: 34.9 },
      { label: "10 x 10 cm", price: 44.9 },
    ],
    textFields: [
      { label: "Nome", maxLength: 12, placeholder: "Juliana" },
      { label: "Frase", maxLength: 14, placeholder: "Madrinha" },
    ],
    options: [],
    fonts: ["Parisienne", "Cookie", "Pacifico", "Abril Fatface", "Lobster", "Righteous"],
  },
];

/**
 * Produtos personalizáveis encomendados pelo WhatsApp: catálogo de fontes e cores, os produtos
 * e o registro das encomendas. Já entra com 12 fontes, 10 cores e 6 produtos, porque o deploy
 * não roda o seed e a loja precisa abrir com a vitrine montada.
 */
export class Personalization1785380000000 implements MigrationInterface {
  name = "Personalization1785380000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "personalization_fonts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying NOT NULL,
        "style" character varying NOT NULL,
        "file_url" character varying NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_personalization_fonts" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "personalization_colors" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying NOT NULL,
        "hex" character varying NOT NULL,
        "finish" character varying NOT NULL DEFAULT 'solid',
        "active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_personalization_colors" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "personalized_products" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "slug" character varying NOT NULL,
        "name" character varying NOT NULL,
        "description" text NOT NULL DEFAULT '',
        "image_url" character varying,
        "preview_template" character varying NOT NULL DEFAULT 'text',
        "base_price" numeric(10,2) NOT NULL DEFAULT 0,
        "sizes" jsonb NOT NULL DEFAULT '[]',
        "text_fields" jsonb NOT NULL DEFAULT '[]',
        "options" jsonb NOT NULL DEFAULT '[]',
        "font_ids" jsonb NOT NULL DEFAULT '[]',
        "color_ids" jsonb NOT NULL DEFAULT '[]',
        "active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_personalized_products" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_personalized_products_slug" ON "personalized_products" ("slug")`,
    );
    await queryRunner.query(`CREATE SEQUENCE "personalized_orders_number_seq"`);
    await queryRunner.query(`
      CREATE TABLE "personalized_orders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "number" integer NOT NULL DEFAULT nextval('personalized_orders_number_seq'),
        "product_id" uuid,
        "product_name" character varying NOT NULL,
        "preview_template" character varying NOT NULL,
        "texts" jsonb NOT NULL DEFAULT '[]',
        "font_name" character varying NOT NULL,
        "font_file_url" character varying,
        "color_name" character varying NOT NULL,
        "color_hex" character varying NOT NULL,
        "color_finish" character varying NOT NULL DEFAULT 'solid',
        "size_label" character varying,
        "options" jsonb NOT NULL DEFAULT '[]',
        "price" numeric(10,2) NOT NULL,
        "status" character varying NOT NULL DEFAULT 'new',
        "notes" text,
        "viewed_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_personalized_orders" PRIMARY KEY ("id"),
        CONSTRAINT "FK_personalized_orders_product" FOREIGN KEY ("product_id")
          REFERENCES "personalized_products"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `ALTER SEQUENCE "personalized_orders_number_seq" OWNED BY "personalized_orders"."number"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_personalized_orders_number" ON "personalized_orders" ("number")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_personalized_orders_created_at" ON "personalized_orders" ("created_at")`,
    );
    await queryRunner.query(
      `ALTER TABLE "store_settings" ADD "whatsapp_number" character varying NOT NULL DEFAULT '5535999523630'`,
    );

    for (const [index, [name, style, file]] of FONTS.entries()) {
      await queryRunner.query(
        `INSERT INTO "personalization_fonts" (name, style, file_url, sort_order) VALUES ($1, $2, $3, $4)`,
        [name, style, `${FONT_DIR}/${file}`, index + 1],
      );
    }
    for (const [index, [name, hex, finish]] of COLORS.entries()) {
      await queryRunner.query(
        `INSERT INTO "personalization_colors" (name, hex, finish, sort_order) VALUES ($1, $2, $3, $4)`,
        [name, hex, finish, index + 1],
      );
    }
    for (const [index, product] of PRODUCTS.entries()) {
      await queryRunner.query(
        `INSERT INTO "personalized_products"
           (slug, name, description, preview_template, sizes, text_fields, options, font_ids, color_ids, sort_order)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb,
           (SELECT COALESCE(jsonb_agg(f.id ORDER BY f.sort_order), '[]'::jsonb)
              FROM "personalization_fonts" f WHERE f.name = ANY($8::text[])),
           (SELECT COALESCE(jsonb_agg(c.id ORDER BY c.sort_order), '[]'::jsonb)
              FROM "personalization_colors" c),
           $9)`,
        [
          product.slug,
          product.name,
          product.description,
          product.template,
          JSON.stringify(product.sizes),
          JSON.stringify(product.textFields),
          JSON.stringify(product.options),
          product.fonts,
          index + 1,
        ],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "store_settings" DROP COLUMN "whatsapp_number"`);
    await queryRunner.query(`DROP TABLE "personalized_orders"`);
    await queryRunner.query(`DROP TABLE "personalized_products"`);
    await queryRunner.query(`DROP TABLE "personalization_colors"`);
    await queryRunner.query(`DROP TABLE "personalization_fonts"`);
  }
}
