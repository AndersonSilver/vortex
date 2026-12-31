import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Um arquivo que a pessoa baixou no estúdio. Guarda a receita, não o arquivo: ele é refeito dela. */
@Entity({ name: "studio_downloads" })
export class StudioDownload {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  /** Endereço do modelo, `kit/<chave>` ou `pronto/<endereço>`. */
  @Column({ type: "varchar", length: 120 })
  slug!: string;

  @Column({ type: "varchar", length: 160 })
  title!: string;

  @Column({ name: "model_name", type: "varchar", length: 160 })
  modelName!: string;

  /** Resumo do conteúdo: o mesmo desenho não é cobrado duas vezes. */
  @Column({ type: "varchar", length: 64 })
  fingerprint!: string;

  @Column({ type: "text", select: false })
  data!: string;

  /** Foto pequena da peça, em data URL. */
  @Column({ type: "text", nullable: true })
  thumb!: string | null;

  @Column({ type: "varchar", length: 200 })
  summary!: string;

  @Column({ name: "size_bytes", type: "int", default: 0 })
  sizeBytes!: number;

  @Column({ type: "int", default: 0 })
  credits!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
