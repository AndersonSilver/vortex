/**
 * Coleção do mês: um modelo novo por mês, feito para a data que vem pela frente. Só quem assina baixa.
 * As anteriores continuam abertas enquanto a pessoa assina. Edição nova: uma linha aqui e o modelo no cadastro.
 */
export interface ClubEdition {
  /** O modelo, no estúdio. */
  slug: string;
  name: string;
  /** Mês em que abre, "2027-01". */
  month: string;
  /** A data para a qual ele serve, com o artigo. */
  occasion: string;
  day: string;
}

export const CLUB_EDITIONS: ClubEdition[] = [
  { slug: "kit-caca-aos-ovos", name: "Kit caça aos ovos", month: "2027-01", occasion: "a Páscoa", day: "2027-03-28" },
  { slug: "kit-dia-das-maes", name: "Kit Dia das Mães", month: "2027-02", occasion: "o Dia das Mães", day: "2027-05-09" },
  { slug: "kit-dia-dos-namorados", name: "Kit Dia dos Namorados", month: "2027-03", occasion: "o Dia dos Namorados", day: "2027-06-12" },
];

export const clubEdition = (slug: string): ClubEdition | undefined => CLUB_EDITIONS.find((edition) => edition.slug === slug);

/** Abre à meia-noite do dia 1º, no horário de Brasília. */
export const isClubOpen = ({ month }: ClubEdition, now = Date.now()): boolean => now >= Date.parse(`${month}-01T03:00:00Z`);

/** "1º de fevereiro". */
export const clubOpening = ({ month }: ClubEdition): string => `1º de ${new Date(`${month}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" })}`;

/** A edição aberta mais nova. */
export const currentEdition = (now = Date.now()): ClubEdition | undefined => CLUB_EDITIONS.filter((edition) => isClubOpen(edition, now)).slice(-1)[0];
/** A próxima a abrir. */
export const nextEdition = (now = Date.now()): ClubEdition | undefined => CLUB_EDITIONS.find((edition) => !isClubOpen(edition, now));
/** A data dela ainda vem? */
export const isAhead = ({ day }: ClubEdition, now = Date.now()): boolean => now < Date.parse(`${day}T03:00:00Z`);
/** "28 de março". */
export const clubDay = ({ day }: ClubEdition): string => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });
