import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDelivery, useMaking } from "../../studio/account";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { MmSlider } from "../../studio/parts";
import { PhotoField } from "../../studio/PhotoField";
import { GLOW_RANGE, GLOW_RATIOS, GLOW_START, glowFrame, glowItems, glowSize, type Glow, type GlowRatio } from "../../studio/workshop/glow";
import { Check, Choice, ColorField, duration, Figures, grams, Part, plain } from "./bench";
import { itemsGroup, Stage3D, useWeighed } from "./stage";
import { ToolFrame } from "./ToolFrame";

export default function ToolGlowPage() {
  const [glow, setGlow] = useState<Glow>(GLOW_START);
  const change = (next: Partial<Glow>) => setGlow((before) => ({ ...before, ...next }));
  const tune = (photo: Glow["photo"]) => setGlow((before) => ({ ...before, photo: { ...before.photo, ...photo } }));
  const [lit, setLit] = useState(true);
  const [material, setMaterial] = useMaterial();
  const deliver = useDelivery();
  const making = useMaking();
  const [saving, setSaving] = useState(false);

  // Arrastar a foto refaz a peça inteira: a tela não espera por ela.
  const shown = useDeferredValue(glow);
  const items = useMemo(() => glowItems(shown), [shown]);
  const seen = useMemo(() => glowItems(shown, lit), [shown, lit]);
  const make = useCallback(() => itemsGroup(seen), [seen]);
  const { weighed, stale } = useWeighed(items, 180, material);
  const field = useMemo(() => ({ kind: "photo" as const, key: "photo" as const, label: "Foto", hint: "Rosto de perto e fundo claro funcionam melhor. Arraste para enquadrar.", frame: () => glowFrame(glow) }), [glow]);
  const [w, h] = glowSize(glow);
  const own = Boolean(glow.photo.photo);

  return (
    <ToolFrame title="Foto que acende" lead="A foto vira relevo fino: apagada é uma placa branca, com luz atrás a imagem aparece. A foto fica no seu navegador e só vai ao servidor para montar o arquivo.">
      <div className="tool-two">
        <div className="tool-form">
          <Part title="A foto">
            <PhotoField field={field} params={glow.photo} onChange={tune} />
            <Choice label="Proporção" value={glow.ratio} options={(Object.keys(GLOW_RATIOS) as GlowRatio[]).map((key) => [key, key] as const)} onChange={(ratio) => change({ ratio })} />
          </Part>
          <Part title="Ajuste da imagem">
            <MmSlider label="Brilho" unit="" value={Number(glow.photo.bright)} range={[-40, 40, 1]} onChange={(bright) => tune({ bright })} />
            <MmSlider label="Contraste" unit="" value={Number(glow.photo.contrast)} range={[-40, 80, 1]} onChange={(contrast) => tune({ contrast })} />
            <MmSlider label="Nitidez" unit="" value={Number(glow.photo.sharp)} range={[0, 100, 5]} onChange={(sharp) => tune({ sharp })} />
            <Check checked={glow.photo.negative === true} onChange={(negative) => tune({ negative })}>
              Inverter claro e escuro
            </Check>
          </Part>
          <Part title="A peça">
            <Choice
              label="Formato"
              value={glow.form}
              options={[
                ["curved", "Curva, fica em pé"],
                ["flat", "Plana, com pé"],
              ]}
              onChange={(form) => change({ form })}
            />
            <MmSlider label="Lado maior da foto" value={glow.size} range={[GLOW_RANGE.size[0], GLOW_RANGE.size[1], 1]} onChange={(size) => change({ size })} />
            <MmSlider label="Parte mais grossa" hint="Mais grossa, o preto fica mais fechado e pede uma luz mais forte." value={glow.thick} range={[GLOW_RANGE.thick[0], GLOW_RANGE.thick[1], 0.1]} onChange={(thick) => change({ thick })} />
            {glow.form === "flat" && <ColorField label="Cor do pé" value={glow.stand} onChange={(stand) => change({ stand })} />}
            <MaterialSelect value={material} onChange={setMaterial} />
          </Part>
          <button
            type="button"
            className="key"
            disabled={saving || !own}
            onClick={async () => {
              setSaving(true);
              await deliver({ slug: "ferramenta/foto-que-acende", recipe: glow, material });
              setSaving(false);
            }}
          >
            {saving ? making : own ? "Baixar .3mf" : "Envie uma foto para baixar"}
          </button>
          <p className="st-muted">
            Use filamento branco. O arquivo já vem com camada de 0,12 mm, peça maciça e brim. Quer moldura, luminária ou caixa de luz? Estão nos{" "}
            <Link to="/personalizados?busca=foto" className="st-link">
              modelos do estúdio
            </Link>
            , que usam crédito.
          </p>
        </div>
        <div className="wb-result">
          <Stage3D make={make} view={`foto|${glow.form}`} label="Prévia 3D da foto" elevation={0.1} azimuth={0} close={0.95}>
            <div className="wb-stage-top">
              <Choice
                value={lit ? "on" : "off"}
                options={[
                  ["on", "Com luz atrás"],
                  ["off", "Apagada"],
                ]}
                onChange={(next) => setLit(next === "on")}
              />
            </div>
          </Stage3D>
          <Figures
            busy={stale}
            lines={[
              { label: "Foto", value: `${plain(w)} × ${plain(h)} mm` },
              { label: "Filamento", value: weighed ? grams(weighed.grams) : "–" },
              { label: "Tempo", value: weighed ? duration(weighed.hours) : "–", note: "Foto cheia de detalhe pode levar metade a mais" },
            ]}
          />
        </div>
      </div>
    </ToolFrame>
  );
}
