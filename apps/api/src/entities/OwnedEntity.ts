import { Column } from "typeorm";

/**
 * Linha que pertence a um painel: nulo é da loja, senão é o id do usuário dono. Quem preenche é o
 * DEFAULT da coluna e quem filtra é o RLS do Postgres (config/data-scope.ts), nunca o código.
 */
export abstract class OwnedEntity {
  @Column({ name: "owner_id", type: "uuid", nullable: true, select: false, insert: false, update: false })
  ownerId?: string | null;
}
