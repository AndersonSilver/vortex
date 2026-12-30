import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";
import type { CreditEntryKind } from "@vortex/shared";

/** Uma linha do extrato de créditos. O saldo é a soma das linhas da conta. */
@Entity({ name: "credit_entries" })
export class CreditEntry {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ type: "int" })
  amount!: number;

  @Column({ type: "varchar", length: 20 })
  kind!: CreditEntryKind;

  @Column({ type: "varchar", length: 200 })
  note!: string;

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
