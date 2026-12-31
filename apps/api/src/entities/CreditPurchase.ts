import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import type { PaymentStatus } from "@vortex/shared";

/** Compra de um pacote de créditos. Os créditos entram no extrato quando o pagamento é aprovado. */
@Entity({ name: "credit_purchases" })
export class CreditPurchase {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ type: "varchar", length: 20 })
  pack!: string;

  /** Quantos créditos e por quanto, como estavam no dia: o pacote pode mudar depois. */
  @Column({ type: "int" })
  credits!: number;

  @Column({ type: "numeric", precision: 10, scale: 2 })
  amount!: number;

  @Column({ type: "varchar", length: 10 })
  method!: "pix" | "card";

  @Column({ type: "varchar", length: 20, default: "pending" })
  status!: PaymentStatus;

  /** O motivo que o Mercado Pago deu, como veio de lá. */
  @Column({ name: "status_detail", type: "varchar", length: 80, nullable: true })
  statusDetail!: string | null;

  @Column({ name: "mp_payment_id", type: "varchar", length: 40, nullable: true })
  mpPaymentId!: string | null;

  @Column({ name: "pix_code", type: "text", nullable: true })
  pixCode!: string | null;

  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
