/** Distância mínima, em pixels, para o arrastar virar troca de mês. */
export const SWIPE_MIN_PX = 60;

/**
 * Traduz um arrastar horizontal do calendário em passos de mês:
 * -1 = mês anterior (arrastou para a direita), 1 = próximo (arrastou para a esquerda), 0 = nada.
 * Movimentos mais verticais que horizontais são rolagem da página, não troca de mês.
 */
export function monthStepFromSwipe(dx: number, dy: number, minPx = SWIPE_MIN_PX): -1 | 0 | 1 {
  if (Math.abs(dx) < minPx) return 0;
  if (Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
