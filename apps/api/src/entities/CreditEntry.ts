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

  /** Quanto de `amount` é de plano. Crédito de plano sai primeiro e pode vencer; o comprado não vence. */
  @Column({ name: "plan_amount", type: "int", default: 0 })
  planAmount!: number;

  @Column({ type: "varchar", length: 20 })
  kind!: CreditEntryKind;

  @Column({ type: "varchar", length: 200 })
  note!: string;

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy!: string | null;

  /** A compra que gerou a linha. O banco só aceita uma linha de cada tipo por compra. */
  @Column({ name: "purchase_id", type: "uuid", nullable: true })
  purchaseId!: string | null;

  /** A criação com IA que gerou a linha. Também só uma de cada tipo. */
  @Column({ name: "creation_id", type: "uuid", nullable: true })
  creationId!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
