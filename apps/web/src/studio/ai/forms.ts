/** As formas da casa, para a espera. São contas prontas: aparecem na hora, sem esculpir nada. */

export interface Form {
  /** Raio na altura `t`, de 0 a 1, para cada ângulo. A altura da peça vale 1. */
  radius: (t: number, angle: number) => number;
  /** Aberta em cima, como um vaso. */
  open: boolean;
}

const swell = (t: number, at: number, width: number) => Math.exp(-(((t - at) / width) ** 2));

export const FORMS: Form[] = [
  {
    // Vaso de gomos torcidos.
    radius: (t, angle) => (0.17 + 0.15 * swell(t, 0.36, 0.3) + 0.055 * swell(t, 1.02, 0.14)) * (1 + 0.1 * Math.cos(angle * 9 + t * 5.4)),
    open: true,
  },
  {
    // Chama de três pontas, que gira até fechar.
    radius: (t, angle) => 0.335 * Math.max(0, 1 - t ** 2.4) ** 0.62 * (0.62 + 0.38 * Math.min(1, t * 5 + 0.55)) * (1 + 0.24 * Math.cos(angle * 3 + t * 4.6) + 0.035 * Math.cos(angle * 24 + t * 9)),
    open: false,
  },
  {
    // Ânfora com ondas em diagonal.
    radius: (t, angle) => (0.12 + 0.2 * swell(t, 0.55, 0.27) + 0.06 * swell(t, 0, 0.1)) * (1 + 0.055 * Math.sin(angle * 12 + Math.sin(t * 15) * 1.6)),
    open: true,
  },
];
