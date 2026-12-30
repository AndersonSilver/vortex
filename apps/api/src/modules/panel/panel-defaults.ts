import type { ExpenseCategoryKind, ExpenseCategoryTarget } from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { runInScope } from "../../config/data-scope";
import { ExpenseCategory, ProductCategory, StoreSettings } from "../../entities";

/** As mesmas categorias com que a loja nasceu (migration CostControl). */
const EXPENSE_CATEGORIES: [string, ExpenseCategoryKind, ExpenseCategoryTarget, string][] = [
  ["Filamento", "direct_variable", "filament", "🧵"],
  ["Embalagem", "direct_variable", "supply", "📦"],
  ["Consumível", "direct_variable", "supply", "🧪"],
  ["Peça de reposição", "direct_variable", "supply", "🔧"],
  ["Frete de envio", "direct_variable", "none", "🚚"],
  ["Taxa de venda", "direct_variable", "none", "🏷️"],
  ["Equipamento", "capex", "asset", "🖨️"],
  ["Ferramenta", "capex", "asset", "🛠️"],
  ["Aluguel", "indirect_fixed", "none", "🏠"],
  ["Energia elétrica", "indirect_fixed", "none", "⚡"],
  ["Internet e telefone", "indirect_fixed", "none", "🌐"],
  ["Software e assinaturas", "indirect_fixed", "none", "💻"],
  ["Serviços profissionais", "indirect_fixed", "none", "🧾"],
  ["Marketing e anúncios", "indirect_fixed", "none", "📣"],
  ["Impostos e taxas", "indirect_fixed", "none", "🏛️"],
  ["Manutenção", "indirect_fixed", "none", "🩹"],
  ["Outros", "indirect_fixed", "none", "💸"],
];

const PRODUCT_CATEGORIES: [string, string, string][] = [
  ["figurines", "Miniaturas", "🎭"],
  ["industrial", "Industrial", "⚙️"],
  ["decor", "Decoração", "🏺"],
  ["tech", "Tech", "🔌"],
  ["toys", "Brinquedos", "🧸"],
];

/** Deixa o painel pronto para uso. Pode rodar de novo: quem já tem categoria não ganha repetida. */
export async function preparePanel(ownerId: string): Promise<void> {
  await runInScope(ownerId, () =>
    AppDataSource.transaction(async (manager) => {
      const expenses = manager.getRepository(ExpenseCategory);
      if ((await expenses.count()) === 0) {
        await expenses.save(
          EXPENSE_CATEGORIES.map(([name, kind, target, emoji]) =>
            expenses.create({ name, kind, target, emoji, system: true }),
          ),
        );
      }
      const products = manager.getRepository(ProductCategory);
      if ((await products.count()) === 0) {
        await products.save(
          PRODUCT_CATEGORIES.map(([slug, name, emoji], index) =>
            products.create({ slug, name, emoji, sortOrder: index + 1 }),
          ),
        );
      }
      const settings = manager.getRepository(StoreSettings);
      if ((await settings.count()) === 0) await settings.save(settings.create());
    }),
  );
}
