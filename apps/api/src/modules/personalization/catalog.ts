/** Leitura do cadastro de personalizados: serve às rotas e a quem monta os arquivos do estúdio. */
import { In } from "typeorm";
import {
  personalizedFromPrice,
  type PersonalizationColorDTO,
  type PersonalizationFontDTO,
  type PersonalizedProductDetailDTO,
  type PersonalizedProductDTO,
} from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { PersonalizationColor, PersonalizationFont, PersonalizedProduct } from "../../entities";

export const CATALOG_ORDER = { sortOrder: "ASC", name: "ASC" } as const;

export function toFontDTO(font: PersonalizationFont): PersonalizationFontDTO {
  return {
    id: font.id,
    name: font.name,
    style: font.style,
    fileUrl: font.fileUrl,
    active: font.active,
    sortOrder: font.sortOrder,
  };
}

export function toColorDTO(color: PersonalizationColor): PersonalizationColorDTO {
  return {
    id: color.id,
    name: color.name,
    hex: color.hex,
    finish: color.finish,
    active: color.active,
    sortOrder: color.sortOrder,
  };
}

export function toProductDTO(product: PersonalizedProduct): PersonalizedProductDTO {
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

export async function listFonts(everything = false): Promise<PersonalizationFontDTO[]> {
  const fonts = await AppDataSource.getRepository(PersonalizationFont).find({ where: everything ? {} : { active: true }, order: CATALOG_ORDER });
  return fonts.map(toFontDTO);
}

export async function listProducts(everything = false): Promise<PersonalizedProductDTO[]> {
  const products = await AppDataSource.getRepository(PersonalizedProduct).find({ where: everything ? {} : { active: true }, order: CATALOG_ORDER });
  return products.map(toProductDTO);
}

/** Produto desativado some para o cliente, mas o admin ainda abre para conferir a prévia. */
export async function readProduct(slug: string, admin: boolean): Promise<PersonalizedProductDetailDTO | null> {
  const product = await AppDataSource.getRepository(PersonalizedProduct).findOneBy({ slug });
  if (!product || (!product.active && !admin)) return null;
  const [fonts, colors] = await Promise.all([
    product.fontIds.length ? AppDataSource.getRepository(PersonalizationFont).findBy({ id: In(product.fontIds), active: true }) : [],
    product.colorIds.length ? AppDataSource.getRepository(PersonalizationColor).findBy({ id: In(product.colorIds), active: true }) : [],
  ]);
  const bySortOrder = <T extends { sortOrder: number; name: string }>(a: T, b: T) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
  return { ...toProductDTO(product), fonts: fonts.sort(bySortOrder).map(toFontDTO), colors: colors.sort(bySortOrder).map(toColorDTO) };
}
