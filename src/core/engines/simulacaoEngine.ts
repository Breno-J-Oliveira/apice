/**
 * Motor de Simulação "E se eu continuar assim?" — Ápice
 *
 * Usa a média de horas semanais reais de até 30 dias por matéria, com um mínimo de histórico,
 * e a data do evento-alvo para estimar as horas de estudo restantes.
 */

import type { SessaoEstudo, Materia } from '@shared/types';
import { differenceInCalendarDays, parseISO } from 'date-fns';

const DIAS_MAXIMOS = 30;
const DIAS_MINIMOS = 7;

export interface ProjecaoMateria {
  materiaId: string;
  nome: string;
  horasEstudadasUltimos30Dias: number;
  mediaHorasPorSemana: number;
  semanasRestantes: number;
  horasProjetadasAteProva: number;
  metaHoras: number;
  deficitHoras: number;
  recomendacao: string;
  noRitmo: boolean;
}

export interface ResultadoSimulacao {
  dataEvento: string;
  nomeEvento: string;
  semanasRestantes: number;
  diasRestantes: number;
  projecoes: ProjecaoMateria[];
  resumo: string;
  status: 'aguardando' | 'otimo' | 'bom' | 'atencao' | 'critico';
}

export function executarSimulacao(
  materias: Materia[],
  sessoes: SessaoEstudo[],
  dataEvento: string,
  metasHoras: Record<string, number>,
  nomeEvento: string = 'a prova',
  hoje: Date = new Date()
): ResultadoSimulacao {
  const diasAteEvento = differenceInCalendarDays(parseISO(dataEvento), hoje);
  const diasRestantes = Number.isFinite(diasAteEvento) ? Math.max(0, diasAteEvento) : 0;
  const semanasRestantes = Math.floor(diasRestantes / 7);
  const contexto = { dataEvento, nomeEvento, diasRestantes, semanasRestantes };
  const materiasAtivas = materias.filter(m => !m.arquivada);

  if (diasRestantes === 0 || materiasAtivas.length === 0) {
    return {
      ...contexto,
      projecoes: [],
      status: 'aguardando',
      resumo: diasRestantes === 0
        ? 'Defina a próxima data de prova para acompanhar uma nova projeção.'
        : `Adicione matérias para ver a projeção até ${nomeEvento}.`,
    };
  }

  const historico = new Map<string, { minutos: number; dias: Set<number>; primeiroDia: number }>();
  for (const sessao of sessoes) {
    const inicio = new Date(sessao.timestampInicio);
    const minutos = sessao.duracaoRealMinutos ?? sessao.duracaoMinutos;
    if (!Number.isFinite(minutos) || minutos <= 0 || !Number.isFinite(+inicio) || inicio > hoje) continue;

    const diasAtras = differenceInCalendarDays(hoje, inicio);
    const registro = historico.get(sessao.materiaId) ?? { minutos: 0, dias: new Set<number>(), primeiroDia: 0 };
    registro.primeiroDia = Math.max(registro.primeiroDia, diasAtras);
    if (diasAtras < DIAS_MAXIMOS) {
      registro.minutos += minutos;
      registro.dias.add(diasAtras);
    }
    historico.set(sessao.materiaId, registro);
  }

  const projecoes: ProjecaoMateria[] = [];
  for (const materia of materiasAtivas) {
    const registro = historico.get(materia.id);
    if (!registro || registro.dias.size < 2 || registro.primeiroDia + 1 < DIAS_MINIMOS) continue;

    const horasRecentes = registro.minutos / 60;
    const diasObservados = Math.min(DIAS_MAXIMOS, registro.primeiroDia + 1);
    const mediaHorasPorSemana = horasRecentes * 7 / diasObservados;
    const horasProjetadas = mediaHorasPorSemana * (diasRestantes / 7);

    const metaHoras = metasHoras[materia.id] ?? 40;
    const deficitHoras = Math.max(0, metaHoras - horasProjetadas);
    const noRitmo = horasProjetadas >= metaHoras;

    const recomendacao = gerarRecomendacao(
      materia.nome, horasProjetadas, metaHoras,
      deficitHoras, mediaHorasPorSemana, diasRestantes / 7, nomeEvento
    );

    projecoes.push({
      materiaId: materia.id,
      nome: materia.nome,
      horasEstudadasUltimos30Dias: Math.round(horasRecentes * 10) / 10,
      mediaHorasPorSemana: Math.round(mediaHorasPorSemana * 10) / 10,
      semanasRestantes,
      horasProjetadasAteProva: Math.round(horasProjetadas),
      metaHoras,
      deficitHoras: Math.round(deficitHoras),
      recomendacao,
      noRitmo,
    });
  }

  if (projecoes.length === 0) {
    return {
      ...contexto,
      projecoes,
      status: 'aguardando',
      resumo: 'A projeção aparece quando uma matéria tem sessões em pelo menos duas datas nos últimos 30 dias e sete dias de observação.',
    };
  }

  projecoes.sort((a, b) => b.deficitHoras - a.deficitHoras);
  const { resumo, status } = gerarResumo(projecoes, diasRestantes, nomeEvento);
  const pendentes = materiasAtivas.length - projecoes.length;
  const aviso = pendentes === 1
    ? ' Uma matéria ainda precisa de histórico para ser incluída.'
    : ` ${pendentes} matérias ainda precisam de histórico para serem incluídas.`;

  return { ...contexto, projecoes, resumo: pendentes ? resumo + aviso : resumo, status };
}

function gerarRecomendacao(
  nome: string,
  horasProjetadas: number,
  metaHoras: number,
  deficitHoras: number,
  mediaSemanal: number,
  semanasRestantes: number,
  nomeEvento: string
): string {
  if (deficitHoras <= 0) {
    return `No seu ritmo atual (${mediaSemanal.toFixed(1)}h/semana), você chegará a ${nomeEvento} com ${Math.round(horasProjetadas)}h de ${nome} — acima da meta de ${metaHoras}h. Continue assim!`;
  }

  const horasExtrasPorSemana = deficitHoras / semanasRestantes;
  const minutosExtrasPorSemana = Math.round(horasExtrasPorSemana * 60);

  if (minutosExtrasPorSemana <= 30) {
    return `Você está quase lá! Com apenas ${minutosExtrasPorSemana}min extras por semana, atinge a meta de ${metaHoras}h de ${nome}.`;
  }

  return `No seu ritmo atual (${mediaSemanal.toFixed(1)}h/semana), você chegará a ${nomeEvento} com ${Math.round(horasProjetadas)}h de ${nome} — ${Math.round(deficitHoras)}h abaixo da meta de ${metaHoras}h. Considere aumentar ${Math.round(horasExtrasPorSemana * 60)}min/semana.`;
}

function gerarResumo(
  projecoes: ProjecaoMateria[],
  diasRestantes: number,
  nomeEvento: string
): { resumo: string; status: 'otimo' | 'bom' | 'atencao' | 'critico' } {
  const noRitmo = projecoes.filter(p => p.noRitmo).length;
  const total = projecoes.length;
  const prazo = diasRestantes === 1 ? 'Falta um dia' : `Faltam ${diasRestantes} dias`;

  const pct = noRitmo / total;

  if (pct === 1) {
    return {
      resumo: `Excelente! Está no ritmo certo para todas as ${total} matérias com histórico. ${prazo} para ${nomeEvento}.`,
      status: 'otimo',
    };
  }
  if (pct === 0) {
    return {
      resumo: `As matérias com histórico estão abaixo do ritmo estimado. ${prazo} para ${nomeEvento}. É hora de intensificar.`,
      status: 'critico',
    };
  }
  if (pct >= 0.7) {
    return {
      resumo: `Está no ritmo para ${noRitmo} de ${total} matérias. ${prazo} para ${nomeEvento}. Continue assim, com pequenos ajustes.`,
      status: 'bom',
    };
  }
  return {
    resumo: `Está no ritmo para ${noRitmo} de ${total} matérias. ${total - noRitmo} precisam de mais atenção. ${prazo} para ${nomeEvento}.`,
    status: 'atencao',
  };
}
