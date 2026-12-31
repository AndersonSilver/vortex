import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import type { PaymentStatus, PlanCycle } from "@vortex/shared";

/** Assinatura de um plano de créditos. Quem cobra a cada ciclo é o Mercado Pago. */
@Entity({ name: "credit_subscriptions" })
export class CreditSubscription {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ type: "varchar", length: 20 })
  plan!: string;

  @Column({ type: "varchar", length: 10 })
  cycle!: PlanCycle;

  /** Créditos por mês e valor da cobrança, como estavam quando a pessoa contratou. */
  @Column({ type: "int" })
  credits!: number;

  @Column({ type: "numeric", precision: 10, scale: 2 })
  amount!: number;

  /**
   * `pending`: nada foi pago ainda. `active`: renova sozinha. `cancelled`: não renova, mas o que
   * foi pago vale até o fim do período. `ended`: acabou.
   */
  @Column({ type: "varchar", length: 20, default: "pending" })
  status!: "pending" | "active" | "cancelled" | "ended";

  /** Plano pedido para a próxima cobrança. */
  @Column({ name: "next_plan", type: "varchar", length: 20, nullable: true })
  nextPlan!: string | null;

  @Column({ name: "mp_id", type: "varchar", length: 60, nullable: true })
  mpId!: string | null;

  /** O período pago em curso. */
  @Column({ name: "period_start", type: "timestamptz", nullable: true })
  periodStart!: Date | null;

  @Column({ name: "period_end", type: "timestamptz", nullable: true })
  periodEnd!: Date | null;

  /** Quantos meses de crédito deste período já entraram: o plano anual também entrega mês a mês. */
  @Column({ type: "int", default: 0 })
  given!: number;

  /** O motivo da última cobrança que não passou, como veio do Mercado Pago. */
  @Column({ type: "varchar", length: 80, nullable: true })
  problem!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}

/** Cada cobrança de uma assinatura, para a mesma nunca valer duas vezes. */
@Entity({ name: "credit_subscription_charges" })
export class CreditSubscriptionCharge {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "subscription_id", type: "uuid" })
  subscriptionId!: string;

  @Column({ name: "mp_id", type: "varchar", length: 60 })
  mpId!: string;

  @Column({ type: "numeric", precision: 10, scale: 2 })
  amount!: number;

  @Column({ type: "varchar", length: 20 })
  status!: PaymentStatus;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
