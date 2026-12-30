import { useEffect, useMemo, useState } from "react";
import { useFilaments } from "../hooks/useFilaments";
import { useCostRates } from "../hooks/useExpenses";
import { usePrinters } from "../hooks/usePrinters";
import { useStoreSettings } from "../hooks/useSettings";
import { MATERIALS, type MaterialKey } from "../lib/bambu-project";
import { brl } from "../lib/format";
import { estimate, type Estimate } from "./estimate";
import { layOut } from "./mesh";
import type { Built } from "./model-kit";
import type { Params } from "./models";

/** Preço do quilo quando não há filamento desse material no estoque. */
const FALLBACK_KG = 110;
const FALLBACK_WATTS = 95;
const CHOICES_KEY = "vortex-studio:preco";

interface Choices {
  labor: number;
  packaging: number;
  /** Vazio usa a margem das configurações da loja. */
  margin: number | null;
}

function loadChoices(): Choices {
  try {
    return { labor: 10, packaging: 3, margin: null, ...JSON.parse(localStorage.getItem(CHOICES_KEY) ?? "{}") };
  } catch {
    return { labor: 10, packaging: 3, margin: null };
  }
}

const hours = (value: number) => {
  const minutes = Math.round((value * 60) / 5) * 5;
  return minutes < 60 ? `${Math.max(5, minutes)} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
};

/**
 * Custo e preço da peça que está na tela. Só aparece para o administrador: usa o preço dos rolos, a
 * energia e a margem cadastrados no painel.
 */
export function PricePanel({ built, params, bed, material, busy }: { built: Built | null; params: Params; bed: number; material: MaterialKey; busy: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="st-group st-price" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        Custo e preço <small>só você vê</small>
      </summary>
      {open && <Price built={built} params={params} bed={bed} material={material} busy={busy} />}
    </details>
  );
}

function Price({ built, params, bed, material, busy }: { built: Built | null; params: Params; bed: number; material: MaterialKey; busy: boolean }) {
  const { data: settings } = useStoreSettings();
  const { data: rates } = useCostRates();
  const { data: filaments = [] } = useFilaments();
  const { data: printers = [] } = usePrinters();
  const [choices, setChoices] = useState(loadChoices);
  const [work, setWork] = useState<Estimate | null>(null);
  const [failed, setFailed] = useState(false);

  // Medir as malhas leva até um segundo: espera a pessoa parar de mexer.
  useEffect(() => {
    if (!built || built.objects.length === 0 || busy) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      try {
        await Promise.all(built.objects.flatMap((object) => object.slabs.map((slab) => slab.ready?.())));
        if (!alive) return;
        const { objects, packing } = layOut([{ title: "", built, params }], bed);
        setWork(estimate(objects, packing, material));
        setFailed(false);
      } catch {
        if (alive) setFailed(true);
      }
    }, 600);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [built, params, bed, material, busy]);

  const change = (next: Partial<Choices>) =>
    setChoices((current) => {
      const merged = { ...current, ...next };
      localStorage.setItem(CHOICES_KEY, JSON.stringify(merged));
      return merged;
    });

  const type = MATERIALS[material].type;
  const perKg = useMemo(() => {
    const same = filaments.filter((item) => item.active && item.material.toUpperCase().startsWith(type) && item.spoolWeightGrams > 0);
    return same.length ? (same.reduce((sum, item) => sum + item.costPerSpool / item.spoolWeightGrams, 0) / same.length) * 1000 : null;
  }, [filaments, type]);

  if (failed) return <p className="st-muted">Não consegui medir esta peça. Baixe o arquivo e veja o peso no Bambu Studio.</p>;
  if (!work) return <p className="st-muted">Medindo a peça…</p>;

  const auto = settings?.autoCostRates && rates;
  const machine = auto ? rates.suggestedMachineCostPerHour : (settings?.machineCostPerHour ?? 2);
  const overhead = auto ? rates.suggestedOverheadCostPerHour : (settings?.overheadCostPerHour ?? 0);
  const watts = printers.length ? printers.reduce((sum, printer) => sum + printer.wattage, 0) / printers.length : FALLBACK_WATTS;
  const laborHours = choices.labor / 60;
  const rows: [string, number][] = [
    ["Filamento", (work.grams / 1000) * (perKg ?? FALLBACK_KG)],
    ["Energia", work.hours * (watts / 1000) * (settings?.electricityCostPerKwh ?? 0.9)],
    ["Máquina", work.hours * machine],
    ["Mão de obra", laborHours * (settings?.laborCostPerHour ?? 20)],
    ["Custo fixo", (work.hours + laborHours) * overhead],
    ["Embalagem", choices.packaging],
  ];
  const base = rows.reduce((sum, [, value]) => sum + value, 0);
  const waste = (base * (settings?.defaultWasteRatePercent ?? 5)) / 100;
  const cost = base + waste;
  const margin = Math.min(95, choices.margin ?? settings?.defaultMarginPercent ?? 40);
  const price = cost / (1 - margin / 100);
  const input = (label: string, key: keyof Choices, value: number, max: number) => (
    <label>
      {label}
      <input type="number" min={0} max={max} value={value} onChange={(event) => change({ [key]: Math.min(max, Math.max(0, Number(event.target.value) || 0)) })} />
    </label>
  );

  return (
    <div className="st-price-body">
      <div className="st-price-top">
        <div>
          <span>Preço sugerido</span>
          <strong>{brl(price)}</strong>
        </div>
        <p>
          Custo {brl(cost)}
          <br />
          Lucro {brl(price - cost)}
        </p>
      </div>
      <ul className="st-price-facts">
        <li>
          <b>{Math.round(work.grams)} g</b> de filamento
        </li>
        <li>
          <b>{hours(work.hours)}</b> de impressão
        </li>
        <li>
          <b>{work.changes}</b> {work.changes === 1 ? "troca de cor" : "trocas de cor"}
        </li>
        <li>
          <b>{work.plates}</b> {work.plates === 1 ? "placa" : "placas"}
        </li>
      </ul>
      {work.changing > 1 && work.changing > work.hours * 0.35 && (
        <p className="st-price-tip">
          {hours(work.changing)} e {Math.round(work.wasted)} g vão só na troca de cor. Repetir a mesma cor em mais partes reduz isso; com uma cor só, a peça leva cerca de {hours(work.hours - work.changing)}.
        </p>
      )}
      <div className="st-price-fields">
        {input("Trabalho (min)", "labor", choices.labor, 600)}
        {input("Embalagem (R$)", "packaging", choices.packaging, 500)}
        {input("Margem (%)", "margin", margin, 95)}
      </div>
      <dl className="st-price-rows">
        {[...rows, ["Perda e falha", waste] as [string, number]].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{brl(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="st-muted">
        Estimativa, com {type} a {brl(perKg ?? FALLBACK_KG, 0)} o quilo{perKg === null ? " (não há rolo desse material no estoque)" : ", a média do seu estoque"}. O valor exato é o do Bambu Studio.
      </p>
    </div>
  );
}
