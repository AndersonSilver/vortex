import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import type {
  PersonalizationColorFinish,
  PersonalizedOption,
  PersonalizedOrderStatus,
  PersonalizedOrderText,
  PreviewTemplate,
} from "@vortex/shared";
import { PersonalizedProduct } from "./PersonalizedProduct";

/**
 * Encomenda gerada quando o cliente toca em "Encomendar no WhatsApp". Guarda cópia de tudo que
 * ele escolheu (nome do produto, fonte, cor, preço) para o registro não mudar se o produto for
 * editado ou excluído depois.
 */
@Entity({ name: "personalized_orders" })
export class PersonalizedOrder {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  /** Sequencial que vira o código "P-0042" da mensagem do WhatsApp. */
  @Index({ unique: true })
  @Column({ type: "int" })
  @Generated("increment")
  number!: number;

  @ManyToOne(() => PersonalizedProduct, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "product_id" })
  product?: PersonalizedProduct | null;

  @Column({ name: "product_id", type: "uuid", nullable: true })
  productId?: string | null;

  @Column({ name: "product_name", type: "varchar" })
  productName!: string;

  @Column({ name: "preview_template", type: "varchar" })
  previewTemplate!: PreviewTemplate;

  @Column({ type: "jsonb", default: () => "'[]'" })
  texts!: PersonalizedOrderText[];

  @Column({ name: "font_name", type: "varchar" })
  fontName!: string;

  @Column({ name: "font_file_url", type: "varchar", nullable: true })
  fontFileUrl?: string | null;

  @Column({ name: "color_name", type: "varchar" })
  colorName!: string;

  @Column({ name: "color_hex", type: "varchar" })
  colorHex!: string;

  @Column({ name: "color_finish", type: "varchar", default: "solid" })
  colorFinish!: PersonalizationColorFinish;

  @Column({ name: "size_label", type: "varchar", nullable: true })
  sizeLabel?: string | null;

  @Column({ type: "jsonb", default: () => "'[]'" })
  options!: PersonalizedOption[];

  @Column({ type: "numeric", precision: 10, scale: 2 })
  price!: number;

  @Column({ type: "varchar", default: "new" })
  status!: PersonalizedOrderStatus;

  @Column({ type: "text", nullable: true })
  notes?: string | null;

  @Column({ name: "viewed_at", type: "timestamptz", nullable: true })
  viewedAt?: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
