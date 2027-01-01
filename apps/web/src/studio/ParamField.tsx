import type { PersonalizationColorDTO } from "@vortex/shared";
import type { Field, Params, StudioModel } from "./models";
import { MmSlider } from "./parts";
import { PatternPicker } from "./PatternPicker";
import { SeamPicker, SkinPicker } from "./SkinPicker";
import { TeamPicker } from "./TeamPicker";
import type { Crest } from "./crests";
import { ChoiceField, PicksField } from "./ChoiceField";
import { PhotoField } from "./PhotoField";

/** Ajustes que são do desenho, não da impressão: ficam no editor. */
const DESIGN_FIELDS = new Set(["pattern", "patternScale", "colorP", "frame"]);
export const isDesignField = (field: Field) => DESIGN_FIELDS.has(field.key);
/** O que um estilo ou um desenho salvo leva junto: a aparência, sem as medidas. */
export const STYLE_KEYS = ["colorA", "colorB", "colorC", "colorD", "colorE", "colorP", "pattern", "patternScale", "patternTile", "frame", "team", "skinUpper", "skinLower", "skinSeam", "skinTrim"];

/** Um ajuste do modelo, com o controle que lhe cabe. Serve à bancada e ao editor. */
export function ParamField({
  field,
  params,
  model,
  palette,
  onChange,
  onTeam,
}: {
  field: Field;
  params: Params;
  model: StudioModel;
  palette: PersonalizationColorDTO[];
  onChange: (changes: Params) => void;
  /** Escolha de time: mexe nas cores e no desenho ao mesmo tempo. */
  onTeam?: (changes: Params, crest: Crest | null, force: boolean) => void;
}) {
  if ("when" in field && field.when && !field.when(params)) return null;
  if (field.kind === "pattern") {
    return (
      <PatternPicker
        value={String(params.pattern)}
        tile={String(params.patternTile ?? "")}
        color={String(params.colorP)}
        background={String(params[model.patternOn === "b" ? "colorB" : "colorA"])}
        onChange={(pattern, tile) => onChange(tile === undefined ? { pattern } : { pattern, patternTile: tile })}
      />
    );
  }
  if (field.kind === "mm") {
    return (
      <MmSlider
        label={field.label}
        hint={field.hint}
        value={Number(params[field.key])}
        range={field.range}
        unit={field.unit}
        onChange={(value) => onChange({ [field.key]: value })}
      />
    );
  }
  if (field.kind === "choice") return <ChoiceField field={field} value={String(params[field.key])} onChange={(key) => onChange({ [field.key]: key })} />;
  if (field.kind === "picks") return <PicksField field={field} params={params} onChange={(value) => onChange({ [field.key]: value })} />;
  if (field.kind === "text") {
    return (
      <label className="st-name st-line">
        {field.label}
        <input value={String(params[field.key] ?? "")} maxLength={field.most} placeholder={field.placeholder} autoComplete="off" spellCheck={false} onChange={(event) => onChange({ [field.key]: event.target.value })} />
        {field.hint && <small>{field.hint}</small>}
      </label>
    );
  }
  if (field.kind === "mood") {
    return (
      <div className="st-color">
        <span className="st-color-label">{field.label}</span>
        {field.hint && <p>{field.hint}</p>}
        <div className="st-choice st-moods" role="radiogroup" aria-label={field.label}>
          {field.options.map((option) => {
            const active = Object.entries(option.set).every(([key, value]) => String(params[key]).toUpperCase() === String(value).toUpperCase());
            return (
              <button key={option.key} type="button" role="radio" aria-checked={active} className={active ? "active" : ""} onClick={() => onChange({ ...option.set })}>
                <i aria-hidden="true">
                  {Object.values(option.set)
                    .filter((value) => String(value).startsWith("#"))
                    .map((hex, index) => (
                      <b key={index} style={{ background: String(hex) }} />
                    ))}
                </i>
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  if (field.kind === "photo") return <PhotoField field={field} params={params} onChange={onChange} />;
  if (field.kind === "palettes") return <TeamPicker field={field} params={params} onPick={(changes, crest, force) => onTeam?.(changes, crest, force)} />;
  if (field.kind === "skin") {
    return (
      <SkinPicker label={field.label} hint={field.hint} options={field.options} value={String(params[field.key])} color={String(params[field.on])} scale={field.scale} onChange={(key) => onChange({ [field.key]: key })} />
    );
  }
  if (field.kind === "seam") {
    return <SeamPicker label={field.label} hint={field.hint} value={String(params[field.key])} above={String(params.colorA)} below={String(params.colorC)} onChange={(key) => onChange({ [field.key]: key })} />;
  }
  if (field.kind === "toggle") {
    return (
      <div>
        <label className="st-toggle">
          <input type="checkbox" checked={params[field.key] === true} onChange={(event) => onChange({ [field.key]: event.target.checked })} />
          {field.label}
        </label>
        {field.hint && <p className="st-muted st-field-hint">{field.hint}</p>}
      </div>
    );
  }
  const current = String(params[field.key]).toUpperCase();
  return (
    <div className="st-color">
      <span className="st-color-label">{field.label}</span>
      <p>{field.hint}</p>
      <div className="st-swatches">
        {palette.map((color) => (
          <button
            key={color.id}
            type="button"
            className={`st-swatch${current === color.hex.toUpperCase() ? " active" : ""}`}
            style={{ background: color.hex }}
            aria-label={color.name}
            title={color.name}
            aria-pressed={current === color.hex.toUpperCase()}
            onClick={() => onChange({ [field.key]: color.hex.toUpperCase() })}
          />
        ))}
        <label className="st-swatch st-swatch-custom" title="Outra cor">
          <input type="color" value={String(params[field.key])} onChange={(event) => onChange({ [field.key]: event.target.value })} />
          <span aria-hidden="true">+</span>
        </label>
      </div>
      <code>{current}</code>
    </div>
  );
}
