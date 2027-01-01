import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";
import type { AiMode, AiModel, AiStatus } from "@vortex/shared";

/** Uma peça ou uma imagem pedida no Estúdio IA. Os arquivos ficam no armazenamento privado. */
@Entity({ name: "ai_creations" })
export class AiCreation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ type: "varchar", length: 20 })
  mode!: AiMode;

  @Column({ type: "varchar", length: 20 })
  model!: AiModel;

  @Column({ type: "boolean", default: false })
  texture!: boolean;

  @Column({ type: "boolean", default: false })
  parts!: boolean;

  @Column({ type: "varchar", length: 160 })
  title!: string;

  @Column({ type: "text", default: "" })
  prompt!: string;

  /** Onde está cada foto, na ordem de AI_SIDES. Vazio no lado que não foi enviado. No modo de imagem, a que foi gerada. */
  @Column({ type: "jsonb", default: [] })
  photos!: string[];

  @Column({ type: "varchar", length: 20, default: "waiting" })
  status!: AiStatus;

  @Column({ type: "int", default: 0 })
  progress!: number;

  @Column({ type: "varchar", length: 300, nullable: true })
  problem!: string | null;

  /** Créditos da geração. Zero para o admin. */
  @Column({ type: "int", default: 0 })
  credits!: number;

  /** Quanto o gerador cobra de nós, em centavos de dólar. Zera quando ele não cobrou. */
  @Column({ name: "cost_cents", type: "int", default: 0 })
  costCents!: number;

  /** Marcado antes de chamar o gerador: se o servidor cair no meio, o pedido não é feito duas vezes. */
  @Column({ name: "sent_at", type: "timestamptz", nullable: true })
  sentAt!: Date | null;

  @Column({ name: "task_id", type: "varchar", length: 120, nullable: true })
  taskId!: string | null;

  /** O GLB, como veio do gerador. A imagem não tem. */
  @Column({ name: "model_key", type: "varchar", length: 200, nullable: true })
  modelKey!: string | null;

  /** O que a pessoa pintou por cima da peça. A tela escreve e lê; aqui é só um arquivo. */
  @Column({ name: "painting_key", type: "varchar", length: 200, nullable: true })
  paintingKey!: string | null;

  /** A primeira separação de cores. As seguintes não custam. */
  @Column({ name: "separated_at", type: "timestamptz", nullable: true })
  separatedAt!: Date | null;

  @Column({ name: "size_bytes", type: "int", default: 0 })
  sizeBytes!: number;

  /** Retrato pequeno, em data URL, feito pela tela na primeira vez que a peça abre. */
  @Column({ type: "text", nullable: true })
  thumb!: string | null;

  /** O primeiro download. Os seguintes não custam. */
  @Column({ name: "released_at", type: "timestamptz", nullable: true })
  releasedAt!: Date | null;

  @Column({ name: "finished_at", type: "timestamptz", nullable: true })
  finishedAt!: Date | null;

  /** Apagada pela dona: some da tela e perde os arquivos, mas segue contando no gasto do dia. */
  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
