/** Os últimos modelos baixados neste navegador. */
const DOWNLOADS_KEY = "vortex-studio:baixados";
const MAX_DOWNLOADS = 24;

/** Endereços dos últimos modelos baixados neste navegador, do mais recente para o mais antigo. */
export function recentDownloads(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DOWNLOADS_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((slug): slug is string => typeof slug === "string") : [];
  } catch {
    return [];
  }
}

export function rememberDownload(slug: string) {
  try {
    const next = [slug, ...recentDownloads().filter((item) => item !== slug)].slice(0, MAX_DOWNLOADS);
    localStorage.setItem(DOWNLOADS_KEY, JSON.stringify(next));
  } catch {
    // Sem espaço no navegador: o arquivo já foi baixado, só não entra na lista de recentes.
  }
}

/** Quem sai da conta não deixa a lista para a próxima pessoa. O desenho em andamento fica. */
export function forgetDownloads() {
  localStorage.removeItem(DOWNLOADS_KEY);
}
