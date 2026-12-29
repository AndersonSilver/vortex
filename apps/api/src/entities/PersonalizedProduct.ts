import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import type {
  PersonalizedOption,
  PersonalizedSize,
  PersonalizedTextField,
  PreviewTemplate,
} from "@vortex/shared";

/**
 * Produto que o cliente personaliza com texto, fonte, cor e tamanho. Tudo que muda de um produto
 * para outro mora nestas colunas, então cadastrar um produto novo é só preencher o formulário.
 */
@Entity({ name: "personalized_products" })
export class PersonalizedProduct {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index({ unique: true })
  @Column({ type: "varchar" })
  slug!: string;

  @Column({ type: "varchar" })
  name!: string;

  @Column({ type: "text", default: "" })
  description!: string;

  @Column({ name: "image_url", type: "varchar", nullable: true })
  imageUrl?: string | null;

  /** Molde da prévia 3D (ver PREVIEW_TEMPLATES). */
  @Column({ name: "preview_template", type: "varchar", default: "text" })
  previewTemplate!: PreviewTemplate;

  /** Vale quando o produto não tem tamanhos; com tamanhos, o preço é o de cada tamanho. */
  @Column({ name: "base_price", type: "numeric", precision: 10, scale: 2, default: 0 })
  basePrice!: number;

  @Column({ type: "jsonb", default: () => "'[]'" })
  sizes!: PersonalizedSize[];

  @Column({ name: "text_fields", type: "jsonb", default: () => "'[]'" })
  textFields!: PersonalizedTextField[];

  @Column({ type: "jsonb", default: () => "'[]'" })
  options!: PersonalizedOption[];

  /** Ids de PersonalizationFont. Sem FK: fonte excluída só some da lista do produto. */
  @Column({ name: "font_ids", type: "jsonb", default: () => "'[]'" })
  fontIds!: string[];

  /** Ids de PersonalizationColor, na mesma lógica das fontes. */
  @Column({ name: "color_ids", type: "jsonb", default: () => "'[]'" })
  colorIds!: string[];

  @Column({ type: "boolean", default: true })
  active!: boolean;

  @Column({ name: "sort_order", type: "int", default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
