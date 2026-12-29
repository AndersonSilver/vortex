import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import type { PersonalizationColorFinish } from "@vortex/shared";

/** Cor de filamento oferecida no personalizador. Não tem ligação com o estoque de filamentos. */
@Entity({ name: "personalization_colors" })
export class PersonalizationColor {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar" })
  name!: string;

  @Column({ type: "varchar" })
  hex!: string;

  @Column({ type: "varchar", default: "solid" })
  finish!: PersonalizationColorFinish;

  @Column({ type: "boolean", default: true })
  active!: boolean;

  @Column({ name: "sort_order", type: "int", default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
