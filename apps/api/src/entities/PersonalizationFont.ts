import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import type { PersonalizationFontStyle } from "@vortex/shared";

/** Fonte que o cliente pode escolher no personalizador. O arquivo TTF serve a prévia 3D e a lista. */
@Entity({ name: "personalization_fonts" })
export class PersonalizationFont {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar" })
  name!: string;

  @Column({ type: "varchar" })
  style!: PersonalizationFontStyle;

  /** Caminho do próprio site ("/fonts/...") ou URL completa de um arquivo enviado pelo admin. */
  @Column({ name: "file_url", type: "varchar" })
  fileUrl!: string;

  @Column({ type: "boolean", default: true })
  active!: boolean;

  @Column({ name: "sort_order", type: "int", default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
