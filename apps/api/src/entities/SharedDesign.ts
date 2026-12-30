import { Column, CreateDateColumn, Entity, PrimaryColumn } from "typeorm";

/** Desenho do estúdio guardado para abrir por link. Some sozinho quando vence. */
@Entity({ name: "shared_designs" })
export class SharedDesign {
  /** Sai do próprio conteúdo: o mesmo desenho dá sempre o mesmo link. */
  @PrimaryColumn({ type: "varchar", length: 16 })
  id!: string;

  /** Endereço do modelo, ou `kit/<chave>`. */
  @Column({ type: "varchar", length: 120 })
  slug!: string;

  /** O projeto comprimido, do jeito que o navegador mandou. A API não lê o que há dentro. */
  @Column({ type: "text" })
  data!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;
}
