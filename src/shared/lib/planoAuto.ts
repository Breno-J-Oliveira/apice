import type { BlocoPlanejamento, Materia, SessaoEstudo, Subtopico } from '@shared/types';
import { bloqueada } from './rodizio';

/** Distribui cada matéria em um único dia da semana, mais peso e mais dúvida primeiro. */
export function montarSemana(a: { perfilId: string; semanaIso: string; dias: number[]; minutos: number; materias: Materia[]; subtopicos: Subtopico[]; existentes: BlocoPlanejamento[]; sessoes: SessaoEstudo[] }) {
  const falta = (m: Materia) => {
    const t = a.subtopicos.filter(s => s.materiaId === m.id && s.status !== 'dominado');
    return t.length ? (m.pesoPrioridade ?? 3) * (1 + t.filter(s => s.status === 'nao_iniciado').length / t.length) : 0;
  };
  const usadas = new Set(a.existentes.filter(b => b.semanaIso === a.semanaIso).map(b => b.materiaId));
  const fila = a.materias
    .filter(m => !m.arquivada && falta(m) > 0 && !usadas.has(m.id) && !bloqueada(a.sessoes, m.id, a.semanaIso))
    .sort((x, y) => falta(y) - falta(x));
  return fila.map((m, i): BlocoPlanejamento => ({
    id: crypto.randomUUID(), perfilId: a.perfilId, semanaIso: a.semanaIso, concluido: false,
    diaSemana: a.dias[i % a.dias.length], materiaId: m.id,
    subtopicoId: a.subtopicos.find(s => s.materiaId === m.id && s.status === 'nao_iniciado')?.id,
    duracaoEstimadaMinutos: Math.round(a.minutos * ((m.pesoPrioridade ?? 3) >= 5 ? 1.5 : 1)),
  }));
}
