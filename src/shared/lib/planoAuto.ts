import { addDays, startOfWeek } from 'date-fns';
import { intensidadeMateria, podePlanejarMateria } from '@features/hoje/objetivosEstudo';
import type { BlocoPlanejamento, Materia, Perfil, SessaoEstudo, Subtopico } from '@shared/types';
import { bloqueada } from './rodizio';

interface EntradaPlanejamento {
  perfilId: string;
  perfil?: Perfil;
  agora?: Date;
  semanaIso: string;
  dias: number[];
  minutos: number;
  materias: Materia[];
  subtopicos: Subtopico[];
  existentes: BlocoPlanejamento[];
  sessoes: SessaoEstudo[];
}

/** Distribui cada matéria em um único dia da semana, mais peso e mais dúvida primeiro. */
export function montarSemana(a: EntradaPlanejamento): BlocoPlanejamento[] {
  const dias = [...new Set(a.dias)].filter(dia => Number.isInteger(dia) && dia >= 0 && dia <= 6);
  if (!dias.length) return [];

  const perfil = a.perfil;
  const usarObjetivos = !!perfil?.planosEstudo?.length;
  const primeiroDia = perfil?.diaInicioSemana ?? 1;
  const inicioSemana = startOfWeek(a.agora ?? new Date(), { weekStartsOn: primeiroDia });
  const dataDoDia = (dia: number) => addDays(inicioSemana, (dia + 7 - primeiroDia) % 7);

  const atuais = a.existentes.filter(b => b.semanaIso === a.semanaIso);
  const usadas = new Set(atuais.map(b => b.materiaId));
  const carga = new Map(dias.map(dia => [
    dia,
    atuais.filter(b => b.diaSemana === dia).reduce((minutos, b) => minutos + b.duracaoEstimadaMinutos, 0),
  ]));

  const fila = a.materias
    .filter(m => !m.arquivada && !usadas.has(m.id) && !bloqueada(a.sessoes, m.id, a.semanaIso))
    .map(materia => {
      const pendentes = a.subtopicos.filter(s => s.materiaId === materia.id && s.status !== 'dominado');
      const naoIniciados = pendentes.filter(s => s.status === 'nao_iniciado');
      const candidatos = dias
        .filter(dia => !usarObjetivos || podePlanejarMateria(perfil, materia, dataDoDia(dia)))
        .map(dia => ({ dia, intensidade: usarObjetivos ? intensidadeMateria(perfil, materia, dataDoDia(dia)) : 1 }));

      return {
        materia, candidatos,
        subtopicoId: naoIniciados[0]?.id,
        falta: pendentes.length ? (materia.pesoPrioridade ?? 3) * (1 + naoIniciados.length / pendentes.length) : 0,
        intensidade: Math.max(1, ...candidatos.map(c => c.intensidade)),
      };
    })
    .filter(item => item.falta > 0 && item.candidatos.length > 0)
    .sort((x, y) => y.intensidade - x.intensidade || y.falta - x.falta);

  const novos: BlocoPlanejamento[] = [];
  for (const item of fila) {
    const { materia, candidatos, subtopicoId } = item;
    if (usadas.has(materia.id)) continue;

    const candidato = usarObjetivos
      ? candidatos.reduce((melhor, atual) => (carga.get(atual.dia) ?? 0) < (carga.get(melhor.dia) ?? 0) ? atual : melhor)
      : candidatos[novos.length % dias.length];
    const duracao = Math.round(a.minutos * ((materia.pesoPrioridade ?? 3) >= 5 ? 1.5 : 1) * candidato.intensidade);
    novos.push({
      id: crypto.randomUUID(), perfilId: a.perfilId, semanaIso: a.semanaIso, concluido: false,
      diaSemana: candidato.dia, materiaId: materia.id, subtopicoId, duracaoEstimadaMinutos: duracao, origem: 'automatico',
    });
    usadas.add(materia.id);
    carga.set(candidato.dia, (carga.get(candidato.dia) ?? 0) + duracao);
  }
  return novos;
}
