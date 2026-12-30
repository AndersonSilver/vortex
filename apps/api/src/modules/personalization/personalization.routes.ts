import { createHash } from "node:crypto";
import { Router } from "express";
import { In, LessThan, MoreThan } from "typeorm";
import {
  PERSONALIZED_ORDER_STATUSES,
  personalizationColorSchema,
  personalizationFontSchema,
  personalizedFromPrice,
  personalizedOrderCode,
  personalizedOrderCreateSchema,
  personalizedOrderUpdateSchema,
  personalizedProductSchema,
  sharedDesignSchema,
  type PersonalizationColorDTO,
  type PersonalizationColorInput,
  type PersonalizationFontDTO,
  type PersonalizationFontInput,
  type PersonalizedOrderCreateInput,
  type PersonalizedOrderDTO,
  type PersonalizedOrderStatus,
  type PersonalizedOrderUpdateInput,
  type PersonalizedProductDetailDTO,
  type PersonalizedProductDTO,
  type PersonalizedProductInput,
  type SharedDesignInput,
} from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import {
  PersonalizationColor,
  PersonalizationFont,
  PersonalizedOrder,
  PersonalizedProduct,
  SharedDesign,
} from "../../entities";
import { optionalAuth, requireAuth, requireRole } from "../../middleware/auth";
import { rateLimit } from "../../middleware/rate-limit";
import { validateBody } from "../../middleware/validate";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { slugify, uniqueSlug } from "../../utils/slug";
import { buildOrderSnapshot, PersonalizationError } from "./personalization-rules";

export const personalizationRouter = Router();

const fontRepo = () => AppDataSource.getRepository(PersonalizationFont);
const colorRepo = () => AppDataSource.getRepository(PersonalizationColor);
const productRepo = () => AppDataSource.getRepository(PersonalizedProduct);
const sharedRepo = () => AppDataSource.getRepository(SharedDesign);
const orderRepo = () => AppDataSource.getRepository(PersonalizedOrder);

const adminOnly = [requireAuth, requireRole("admin")];
const CATALOG_ORDER = { sortOrder: "ASC", name: "ASC" } as const;

function toFontDTO(font: PersonalizationFont): PersonalizationFontDTO {
  return {
    id: font.id,
    name: font.name,
    style: font.style,
    fileUrl: font.fileUrl,
    active: font.active,
    sortOrder: font.sortOrder,
  };
}

function toColorDTO(color: PersonalizationColor): PersonalizationColorDTO {
  return {
    id: color.id,
    name: color.name,
    hex: color.hex,
    finish: color.finish,
    active: color.active,
    sortOrder: color.sortOrder,
  };
}

function toProductDTO(product: PersonalizedProduct): PersonalizedProductDTO {
  // numeric(10,2) chega do Postgres como texto.
  const basePrice = Number(product.basePrice);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl ?? null,
    previewTemplate: product.previewTemplate,
    basePrice,
    sizes: product.sizes,
    textFields: product.textFields,
    options: product.options,
    fontIds: product.fontIds,
    colorIds: product.colorIds,
    active: product.active,
    sortOrder: product.sortOrder,
    fromPrice: personalizedFromPrice({ ...product, basePrice }),
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

function toOrderDTO(order: PersonalizedOrder): PersonalizedOrderDTO {
  return {
    id: order.id,
    code: personalizedOrderCode(order.number),
    productId: order.productId ?? null,
    productName: order.productName,
    previewTemplate: order.previewTemplate,
    texts: order.texts,
    fontName: order.fontName,
    fontFileUrl: order.fontFileUrl ?? null,
    colorName: order.colorName,
    colorHex: order.colorHex,
    colorFinish: order.colorFinish,
    sizeLabel: order.sizeLabel ?? null,
    options: order.options,
    price: Number(order.price),
    status: order.status,
    notes: order.notes ?? null,
    viewedAt: order.viewedAt ? order.viewedAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
  };
}

/** Lista completa (com inativos) só para o admin que pediu; o resto recebe só o que está ativo. */
function wantsEverything(req: { query: unknown; auth?: { role: string } }): boolean {
  const { includeInactive } = req.query as { includeInactive?: string };
  return includeInactive === "true" && req.auth?.role === "admin";
}

/** Garante que todo id de fonte e cor do produto existe, para não gravar referência morta. */
async function assertCatalogIds(input: PersonalizedProductInput): Promise<void> {
  const [fonts, colors] = await Promise.all([
    fontRepo().countBy({ id: In(input.fontIds) }),
    colorRepo().countBy({ id: In(input.colorIds) }),
  ]);
  if (fonts !== new Set(input.fontIds).size) throw new HttpError(400, "Alguma fonte escolhida não existe mais.");
  if (colors !== new Set(input.colorIds).size) throw new HttpError(400, "Alguma cor escolhida não existe mais.");
}

/** Quantos produtos ainda apontam para a fonte ou cor. */
function productsUsing(column: "font_ids" | "color_ids", id: string): Promise<number> {
  return productRepo()
    .createQueryBuilder("product")
    .where(`product.${column} @> :ids::jsonb`, { ids: JSON.stringify([id]) })
    .getCount();
}

// ---- Fontes ----

personalizationRouter.get(
  "/fonts",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const fonts = await fontRepo().find({
      where: wantsEverything(req) ? {} : { active: true },
      order: CATALOG_ORDER,
    });
    res.json(fonts.map(toFontDTO));
  }),
);

personalizationRouter.post(
  "/fonts",
  ...adminOnly,
  validateBody(personalizationFontSchema),
  asyncHandler(async (req, res) => {
    const font = await fontRepo().save(fontRepo().create(req.body as PersonalizationFontInput));
    res.status(201).json(toFontDTO(font));
  }),
);

personalizationRouter.put(
  "/fonts/:id",
  ...adminOnly,
  validateBody(personalizationFontSchema),
  asyncHandler(async (req, res) => {
    const font = await fontRepo().findOneBy({ id: req.params.id });
    if (!font) throw new HttpError(404, "Fonte não encontrada.");
    Object.assign(font, req.body as PersonalizationFontInput);
    await fontRepo().save(font);
    res.json(toFontDTO(font));
  }),
);

personalizationRouter.delete(
  "/fonts/:id",
  ...adminOnly,
  asyncHandler(async (req, res) => {
    const font = await fontRepo().findOneBy({ id: req.params.id });
    if (!font) throw new HttpError(404, "Fonte não encontrada.");
    const inUse = await productsUsing("font_ids", font.id);
    if (inUse > 0) {
      throw new HttpError(
        409,
        `Esta fonte está em ${inUse} produto(s). Tire dos produtos antes de excluir, ou só desative.`,
      );
    }
    await fontRepo().remove(font);
    res.status(204).send();
  }),
);

// ---- Cores ----

personalizationRouter.get(
  "/colors",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const colors = await colorRepo().find({
      where: wantsEverything(req) ? {} : { active: true },
      order: CATALOG_ORDER,
    });
    res.json(colors.map(toColorDTO));
  }),
);

personalizationRouter.post(
  "/colors",
  ...adminOnly,
  validateBody(personalizationColorSchema),
  asyncHandler(async (req, res) => {
    const color = await colorRepo().save(colorRepo().create(req.body as PersonalizationColorInput));
    res.status(201).json(toColorDTO(color));
  }),
);

personalizationRouter.put(
  "/colors/:id",
  ...adminOnly,
  validateBody(personalizationColorSchema),
  asyncHandler(async (req, res) => {
    const color = await colorRepo().findOneBy({ id: req.params.id });
    if (!color) throw new HttpError(404, "Cor não encontrada.");
    Object.assign(color, req.body as PersonalizationColorInput);
    await colorRepo().save(color);
    res.json(toColorDTO(color));
  }),
);

personalizationRouter.delete(
  "/colors/:id",
  ...adminOnly,
  asyncHandler(async (req, res) => {
    const color = await colorRepo().findOneBy({ id: req.params.id });
    if (!color) throw new HttpError(404, "Cor não encontrada.");
    const inUse = await productsUsing("color_ids", color.id);
    if (inUse > 0) {
      throw new HttpError(
        409,
        `Esta cor está em ${inUse} produto(s). Tire dos produtos antes de excluir, ou só desative.`,
      );
    }
    await colorRepo().remove(color);
    res.status(204).send();
  }),
);

// ---- Produtos ----

personalizationRouter.get(
  "/products",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const products = await productRepo().find({
      where: wantsEverything(req) ? {} : { active: true },
      order: CATALOG_ORDER,
    });
    res.json(products.map(toProductDTO));
  }),
);

personalizationRouter.get(
  "/products/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const product = await productRepo().findOneBy({ slug: req.params.slug });
    // Produto desativado some para o cliente, mas o admin ainda abre para conferir a prévia.
    if (!product || (!product.active && req.auth?.role !== "admin")) {
      throw new HttpError(404, "Produto não encontrado.");
    }
    const [fonts, colors] = await Promise.all([
      product.fontIds.length ? fontRepo().findBy({ id: In(product.fontIds), active: true }) : [],
      product.colorIds.length ? colorRepo().findBy({ id: In(product.colorIds), active: true }) : [],
    ]);
    const bySortOrder = <T extends { sortOrder: number; name: string }>(a: T, b: T) =>
      a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
    const detail: PersonalizedProductDetailDTO = {
      ...toProductDTO(product),
      fonts: fonts.sort(bySortOrder).map(toFontDTO),
      colors: colors.sort(bySortOrder).map(toColorDTO),
    };
    res.json(detail);
  }),
);

personalizationRouter.post(
  "/products",
  ...adminOnly,
  validateBody(personalizedProductSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as PersonalizedProductInput;
    await assertCatalogIds(body);
    const baseSlug = slugify(body.name);
    if (!baseSlug) throw new HttpError(400, "O nome do produto precisa ter letras ou números.");
    const slug = await uniqueSlug(baseSlug, async (candidate) => !!(await productRepo().findOneBy({ slug: candidate })));
    const product = await productRepo().save(productRepo().create({ ...body, slug }));
    res.status(201).json(toProductDTO(product));
  }),
);

personalizationRouter.put(
  "/products/:id",
  ...adminOnly,
  validateBody(personalizedProductSchema),
  asyncHandler(async (req, res) => {
    const product = await productRepo().findOneBy({ id: req.params.id });
    if (!product) throw new HttpError(404, "Produto não encontrado.");
    const body = req.body as PersonalizedProductInput;
    await assertCatalogIds(body);
    // O slug não muda com o nome: ele já está em links mandados para clientes.
    Object.assign(product, body);
    await productRepo().save(product);
    res.json(toProductDTO(product));
  }),
);

personalizationRouter.delete(
  "/products/:id",
  ...adminOnly,
  asyncHandler(async (req, res) => {
    const product = await productRepo().findOneBy({ id: req.params.id });
    if (!product) throw new HttpError(404, "Produto não encontrado.");
    // As encomendas guardam cópia do nome e das escolhas; a FK só fica vazia.
    await productRepo().remove(product);
    res.status(204).send();
  }),
);

// ---- Desenhos por link ----

/** Quanto tempo o link de um desenho vale depois da última vez que foi criado. */
const SHARED_DAYS = 180;

personalizationRouter.post(
  "/shared",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 20, message: "Muitos links em pouco tempo. Espere alguns minutos e tente de novo." }),
  validateBody(sharedDesignSchema),
  asyncHandler(async (req, res) => {
    const { slug, data } = req.body as SharedDesignInput;
    const id = createHash("sha256").update(`${slug}\n${data}`).digest("base64url").replace(/[-_]/g, "").slice(0, 14);
    const expiresAt = new Date(Date.now() + SHARED_DAYS * 24 * 60 * 60 * 1000);
    await sharedRepo().delete({ expiresAt: LessThan(new Date()) });
    await sharedRepo().upsert({ id, slug, data, expiresAt }, ["id"]);
    res.status(201).json({ id });
  }),
);

personalizationRouter.get(
  "/shared/:id",
  asyncHandler(async (req, res) => {
    const found = await sharedRepo().findOneBy({ id: req.params.id, expiresAt: MoreThan(new Date()) });
    if (!found) throw new HttpError(404, "Este link venceu ou não existe.");
    res.json({ slug: found.slug, data: found.data });
  }),
);

// ---- Encomendas ----

personalizationRouter.post(
  "/orders",
  // Rota pública que grava no banco: 12 por IP a cada 10 minutos é folga para um cliente
  // indeciso e pouco para quem quer encher o painel de lixo.
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 12,
    message: "Muitas encomendas em pouco tempo. Espere alguns minutos ou chame a gente no WhatsApp.",
  }),
  validateBody(personalizedOrderCreateSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as PersonalizedOrderCreateInput;
    const product = await productRepo().findOneBy({ id: body.productId });
    if (!product) throw new HttpError(404, "Produto não encontrado.");
    const [font, color] = await Promise.all([
      fontRepo().findOneBy({ id: body.fontId }),
      colorRepo().findOneBy({ id: body.colorId }),
    ]);

    let snapshot;
    try {
      snapshot = buildOrderSnapshot({ ...product, basePrice: Number(product.basePrice) }, font, color, body);
    } catch (error) {
      if (error instanceof PersonalizationError) throw new HttpError(400, error.message);
      throw error;
    }

    const saved = await orderRepo().save(orderRepo().create({ ...snapshot, productId: product.id }));
    // O save devolve só as colunas geradas; relê para o DTO sair com número e datas do banco.
    const order = await orderRepo().findOneByOrFail({ id: saved.id });
    res.status(201).json(toOrderDTO(order));
  }),
);

personalizationRouter.get(
  "/orders",
  ...adminOnly,
  asyncHandler(async (req, res) => {
    const { status } = req.query as { status?: string };
    const filter = PERSONALIZED_ORDER_STATUSES.includes(status as PersonalizedOrderStatus)
      ? { status: status as PersonalizedOrderStatus }
      : {};
    const orders = await orderRepo().find({ where: filter, order: { createdAt: "DESC" }, take: 500 });
    res.json(orders.map(toOrderDTO));
  }),
);

personalizationRouter.patch(
  "/orders/:id",
  ...adminOnly,
  validateBody(personalizedOrderUpdateSchema),
  asyncHandler(async (req, res) => {
    const order = await orderRepo().findOneBy({ id: req.params.id });
    if (!order) throw new HttpError(404, "Encomenda não encontrada.");
    const body = req.body as PersonalizedOrderUpdateInput;
    if (body.status) order.status = body.status;
    if (body.notes !== undefined) order.notes = body.notes?.trim() || null;
    // Mexer na encomenda também conta como ter visto.
    if (!order.viewedAt) order.viewedAt = new Date();
    await orderRepo().save(order);
    res.json(toOrderDTO(order));
  }),
);

personalizationRouter.delete(
  "/orders/:id",
  ...adminOnly,
  asyncHandler(async (req, res) => {
    const order = await orderRepo().findOneBy({ id: req.params.id });
    if (!order) throw new HttpError(404, "Encomenda não encontrada.");
    await orderRepo().remove(order);
    res.status(204).send();
  }),
);
