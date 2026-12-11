import type { SessaoEstudo } from '@shared/types';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useSessoesStore } from '@shared/stores/useSessoesStore';
import { getAnoSemanaIso } from '@core/engines/metaEngine';

export function bloqueada(sessoes: SessaoEstudo[], materiaId: string, semana: string) {
  return sessoes.some(sessao => sessao.materiaId === materiaId && sessao.semanaIso === semana);
}

export function materiaBloqueada(materiaId: string) {
  const p = usePerfilStore.getState().perfilAtivo;
  if (!p || p.rodizioSemanal === false) return false;
  return bloqueada(useSessoesStore.getState().sessoes, materiaId, getAnoSemanaIso(new Date(), p.diaInicioSemana));
}

export const AVISO_BLOQUEIO = 'Você já estudou essa matéria nesta semana. Ela libera na próxima.';
