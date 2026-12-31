/** As ferramentas da Oficina que geram peça. O servidor e a tela montam pela mesma lista. */
import { DEFAULT_BED } from "../design";
import type { PrintItem } from "../mesh";
import { drawerItems, readPlan } from "./drawer";
import { glowItems, readGlow } from "./glow";
import { labelItems, readLabelRecipe } from "./label";
import { readRelief, reliefItems } from "./relief";

export interface ToolBuild {
  name: string;
  /** Lê a receita e monta as peças. Nulo quando não dá para entender o pedido. */
  build: (recipe: unknown) => { title: string; items: PrintItem[]; bed: number } | null;
}

const bedOf = (recipe: unknown) => ((recipe as { bed?: unknown } | null)?.bed === 256 ? 256 : DEFAULT_BED);

export const TOOL_BUILDS: Record<string, ToolBuild> = {
  gaveta: {
    name: "Organizador de gaveta",
    build(recipe) {
      const plan = readPlan(recipe);
      return plan && { title: `Organizador de gaveta ${plan.width}x${plan.depth}`, items: drawerItems(plan), bed: plan.bed };
    },
  },
  "logo-3d": {
    name: "Logo vira peça",
    build(recipe) {
      const relief = readRelief(recipe);
      return relief && { title: relief.name, items: reliefItems(relief), bed: bedOf(recipe) };
    },
  },
  "foto-que-acende": {
    name: "Foto que acende",
    build(recipe) {
      const glow = readGlow(recipe);
      return glow && { title: "Foto que acende", items: glowItems(glow), bed: bedOf(recipe) };
    },
  },
  etiqueta: {
    name: "Etiqueta de rolo",
    build(recipe) {
      const label = readLabelRecipe(recipe);
      const items = labelItems(label);
      return { title: items[0].title, items, bed: bedOf(recipe) };
    },
  },
};
