/** A conta da régua: para cada uso por mês, o jeito mais barato de baixar os arquivos. */
import { CREDIT_PACKS, CYCLE_MONTHS, STUDIO_PLANS, type PlanCycle } from "@vortex/shared";

/** O pacote que cobre um mês deste uso; acima do maior, ele mesmo mais de uma vez. */
export const packFor = (files: number) => CREDIT_PACKS.find(({ credits }) => credits >= files) ?? CREDIT_PACKS[CREDIT_PACKS.length - 1];

/** Quanto custam estes arquivos avulsos. Crédito avulso não vence, então só conta o que foi usado. */
export function looseCost(files: number): number {
  const { price, credits } = packFor(files);
  return (files * price) / credits;
}

/** `null` é o avulso. Num plano, o que passa da cota dele sai avulso. */
export type Choice = (typeof STUDIO_PLANS)[number] | null;

export function costOf(choice: Choice, files: number, cycle: PlanCycle): number {
  if (!choice) return looseCost(files);
  const extra = Math.max(0, files - choice.credits);
  return choice.price[cycle] / CYCLE_MONTHS[cycle] + (extra && looseCost(extra));
}

const CHOICES: Choice[] = [null, ...STUDIO_PLANS];
export const MOST = Math.max(...STUDIO_PLANS.map(({ credits }) => credits));

/** As faixas de uso, na ordem: em cada uma a mesma escolha é a mais barata, de `from` até `to`. */
export function rangesOf(cycle: PlanCycle): { choice: Choice; from: number; to: number }[] {
  const ranges: { choice: Choice; from: number; to: number }[] = [];
  let at = 0;
  for (let files = 1; files <= MOST; files++) {
    // Nunca volta para um plano menor: a régua anda para um lado só.
    for (let next = at + 1; next < CHOICES.length; next++) if (costOf(CHOICES[next], files, cycle) < costOf(CHOICES[at], files, cycle)) at = next;
    const last = ranges[ranges.length - 1];
    if (last?.choice === CHOICES[at]) last.to = files;
    else ranges.push({ choice: CHOICES[at], from: files, to: files });
  }
  return ranges;
}
