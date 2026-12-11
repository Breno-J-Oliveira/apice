import { z } from 'zod';

const CHAVE = 'apice-provas';
export const historicoProvasSchema = z.array(z.object({
  data: z.string(),
  modelo: z.string(),
  n: z.number(),
  feitas: z.number(),
  duvidas: z.number(),
  minutos: z.number(),
  acertos: z.number(),
}));

type HistoricoProvas = z.infer<typeof historicoProvasSchema>;

export function lerHistoricoProvas(): HistoricoProvas {
  try {
    const resultado = historicoProvasSchema.safeParse(JSON.parse(localStorage.getItem(CHAVE) ?? '[]'));
    return resultado.success ? resultado.data : [];
  } catch {
    return [];
  }
}

export function salvarHistoricoProvas(historico: HistoricoProvas) {
  localStorage.setItem(CHAVE, JSON.stringify(historico.slice(0, 30)));
}
