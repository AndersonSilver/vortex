/**
 * Em que pista a thread está. Na rápida, malha que ninguém esculpiu ainda interrompe o pedido, que segue
 * para a pista de esculpir: um chaveiro não espera uma caneca. No preparo, só a malha interessa.
 */
export type Mode = "quick" | "carve" | "prepare";

/** O pedido precisa esculpir, e aqui não é lugar. */
export class Heavy extends Error {}

let mode: Mode = "carve";
let missed = false;

export function enter(next: Mode) {
  mode = next;
  missed = false;
}
export const preparing = () => mode === "prepare";
/** A prateleira não tinha a malha. */
export function noteMiss() {
  missed = true;
  if (mode === "quick") throw new Heavy();
}
/** Quem espera a malha não vê o erro da prateleira: esta conferência é que para o pedido. */
export function stopIfHeavy() {
  if (mode === "quick" && missed) throw new Heavy();
}
