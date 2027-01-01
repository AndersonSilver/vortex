/** As partículas do palco: a marca e as formas da casa na espera, a foto da pessoa quando ela escolhe uma, a peça quando chega. */
import { useEffect, useRef, useState } from "react";
import { brandCloud, dustCloud, formCloud, photoCloud, type Cloud } from "./clouds";
import { FORMS } from "./forms";
import { Layers } from "./Layers";
import { Swarm } from "./swarm";

const MANY = 24_000;
const FEW = 8_000;
/** Aparelho de toque tem placa de vídeo menor e tela menor. */
export const howMany = () => (window.matchMedia("(pointer: coarse), (max-width: 700px)").matches ? FEW : MANY);
/** Quanto cada forma fica antes de virar a próxima. */
const STAY_MS = 8500;

export type Shape = { kind: "brand" } | { kind: "forms"; first: number } | { kind: "photo"; url: string } | { kind: "dust" } | { kind: "piece"; id: string; cloud: Cloud };

interface Props {
  shape: Shape;
  /** De 0 a 1; `null` quando nada está sendo feito. */
  progress: number | null;
  /** Quanto da cor da foto aparece, de 0 a 1. */
  tint: number;
  /** Espaço do texto, embaixo, em pontos da tela. */
  below: number;
  leaving: boolean;
}

export function Particles({ shape, progress, tint, below, leaving }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [swarm, setSwarm] = useState<Swarm | null>(null);
  const [blind, setBlind] = useState(false);

  useEffect(() => {
    let made: Swarm;
    try {
      made = new Swarm(box.current!, canvas.current!, howMany());
    } catch {
      return setBlind(true);
    }
    setSwarm(made);
    return () => {
      made.dispose();
      setSwarm(null);
    };
  }, []);

  const key = shape.kind === "photo" ? shape.url : shape.kind === "forms" ? `forms${shape.first}` : shape.kind === "piece" ? shape.id : shape.kind;
  useEffect(() => {
    if (!swarm) return;
    let alive = true;
    let timer = 0;
    const { count } = swarm;
    const form = (at: number) => async () => formCloud(FORMS[at % FORMS.length], count);
    const turns: (() => Promise<Cloud>)[] =
      shape.kind === "brand"
        ? [() => brandCloud(count), form(0), form(1), form(2)]
        : shape.kind === "forms"
          ? [form(shape.first), form(shape.first + 1), form(shape.first + 2)]
          : [async () => (shape.kind === "photo" ? photoCloud(shape.url, count) : shape.kind === "piece" ? shape.cloud : dustCloud(count))];
    const turn = async (at: number) => {
      // Foto que o navegador não abre aqui: fica a forma da casa.
      const cloud = await turns[at % turns.length]().catch(() => formCloud(FORMS[0], count));
      if (!alive) return;
      swarm.take(cloud);
      if (turns.length > 1) timer = window.setTimeout(() => void turn(at + 1), STAY_MS);
    };
    void turn(0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // A forma é dita pela chave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swarm, key]);

  useEffect(() => {
    if (!swarm) return;
    swarm.progress = progress ?? 1;
    swarm.color = shape.kind === "brand" ? 0.8 : tint;
    swarm.below = below;
    swarm.leaving = leaving;
  }, [swarm, progress, tint, below, leaving, shape.kind]);

  return (
    <div ref={box} className="ia-swarm" aria-hidden="true">
      {blind ? <Layers done={progress ?? 1} idle={progress === null} /> : <canvas ref={canvas} />}
    </div>
  );
}
