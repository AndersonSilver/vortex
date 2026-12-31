import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useToast } from "../../components/Toast";
import { downloadBlob } from "../../lib/three-mf";
import { cutoutOf } from "../../studio/catalog";
import { DEFAULT_BED, ensureFont } from "../../studio/design";
import { calm } from "../../studio/motion";
import { MaterialSelect, useMaterial } from "../../studio/MaterialSelect";
import { NUMBER_FONT } from "../../studio/model-kit";
import { pack } from "../../studio/produce";
import { portrait } from "../../studio/snapshot";
import { TESTS, type TestFile } from "../../studio/tests";
import { ToolFrame } from "./ToolFrame";

const itemOf = async (test: TestFile) => {
  await ensureFont(NUMBER_FONT.url);
  return { title: `Teste ${test.name}`, built: test.build!(), params: test.params };
};

function TestCard({ test, busy, onDownload }: { test: TestFile; busy: boolean; onDownload: () => void }) {
  const [image, setImage] = useState<string | null | undefined>(cutoutOf(`teste-${test.key}`));
  useEffect(() => {
    if (image || !test.build) return;
    let alive = true;
    void itemOf(test)
      .then((item) => portrait([item], test.view))
      .then((taken) => alive && setImage(taken))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [image, test]);
  return (
    <article className="test" id={test.key}>
      <div className="ct-art">{image && <img src={image} alt="" />}</div>
      <h2>{test.name}</h2>
      <p>{test.description}</p>
      <ul>
        {test.how.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {test.model ? (
        <Link to={`/personalizados/${test.model}`} className="key">
          Ajustar e baixar
        </Link>
      ) : (
        <button type="button" className="key" disabled={busy} onClick={onDownload}>
          {busy ? "Gerando…" : "Baixar .3mf"}
        </button>
      )}
    </article>
  );
}

export default function ToolTestsPage() {
  const { showToast } = useToast();
  const [material, setMaterial] = useMaterial();
  const [busy, setBusy] = useState<string | null>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
  }, [hash]);

  async function download(test: TestFile) {
    setBusy(test.key);
    try {
      const item = await itemOf(test);
      const made = await pack(item.title, [() => [item]], DEFAULT_BED, material);
      downloadBlob(made.blob, made.fileName);
      showToast(`Teste gerado: ${made.summary}.`, "success");
    } catch {
      showToast("Não consegui gerar o arquivo. Tente de novo.", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <ToolFrame title="Peças de teste" lead="Imprima uma vez por filamento novo e use os números nos modelos. Nenhum gasta crédito.">
      <div className="tests-material">
        <MaterialSelect value={material} onChange={setMaterial} />
      </div>
      <div className="tests">
        {TESTS.map((test) => (
          <TestCard key={test.key} test={test} busy={busy === test.key} onDownload={() => void download(test)} />
        ))}
      </div>
    </ToolFrame>
  );
}
