import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { Materia, ObjetivoEstudo, Perfil, PlanoEstudo } from '@shared/types';
import { ENEM, FUVEST, OBJETIVOS, TI, TRILHAS } from './catalogo';

const normalizarMateria = (nome: string) => nome.trim()
  .toLocaleLowerCase('pt-BR')
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .replace(/^lingua portuguesa$/, 'portugues');

const catalogos = {
  enem: new Set([...Object.keys(ENEM), 'Literatura'].map(normalizarMateria)),
  fuvest: new Set([...Object.keys(FUVEST), 'Literatura'].map(normalizarMateria)),
  ti: new Set(Object.keys(TI).map(normalizarMateria)),
};

export function planosDoPerfil(perfil: Perfil): PlanoEstudo[] {
  if (perfil.planosEstudo) return perfil.planosEstudo;
  const objetivo = perfil.objetivo;
  if (!objetivo || !Object.prototype.hasOwnProperty.call(OBJETIVOS, objetivo)) return [];
  return [{ objetivo: objetivo as ObjetivoEstudo, trilha: perfil.trilha, dias: [], tarefas: [] }];
}

function materiaRelacionada(materia: Materia, objetivo: ObjetivoEstudo) {
  if (materia.objetivoEstudo) return materia.objetivoEstudo === objetivo;

  const nome = normalizarMateria(materia.nome);
  if (objetivo === 'livre') {
    return materia.area === 'livre' && !Object.values(catalogos).some(catalogo => catalogo.has(nome));
  }
  return catalogos[objetivo].has(nome);
}

export function materiaDoPlano(materia: Materia, plano: PlanoEstudo): boolean {
  if (!materiaRelacionada(materia, plano.objetivo)) return false;
  if (materia.objetivoEstudo || plano.objetivo !== 'ti') return true;

  const componentes = TRILHAS[plano.trilha ?? 'Full stack'];
  const nome = normalizarMateria(materia.nome);
  return !Array.isArray(componentes) || componentes.some(componente => normalizarMateria(componente) === nome);
}

function planosDoDia(planos: PlanoEstudo[], materia: Materia, data: Date) {
  const dia = data.getDay();
  const relacionados = planos.filter(plano => materiaRelacionada(materia, plano.objetivo));
  const diaReservado = planos.some(plano => !plano.concluido && plano.dias.includes(dia));

  return {
    planosElegiveis: relacionados.filter(plano => !plano.concluido && materiaDoPlano(materia, plano)
      && (diaReservado ? plano.dias.includes(dia) : plano.dias.length === 0)),
    materiaSemPlano: !materia.objetivoEstudo && relacionados.length === 0 && !diaReservado,
  };
}

export function podePlanejarMateria(perfil: Perfil, materia: Materia, data: Date): boolean {
  if (!perfil.planosEstudo?.length) return true;
  const { materiaSemPlano, planosElegiveis } = planosDoDia(perfil.planosEstudo, materia, data);
  return materiaSemPlano || planosElegiveis.length > 0;
}

export function intensidadeMateria(perfil: Perfil, materia: Materia, data: Date): number {
  if (!perfil.planosEstudo?.length) return 1;
  const { planosElegiveis } = planosDoDia(perfil.planosEstudo, materia, data);
  const pertoDoPrazo = planosElegiveis.some(plano => {
    if (!plano.intensificar || !plano.prazo) return false;
    const restantes = differenceInCalendarDays(parseISO(plano.prazo), data);
    return restantes >= 0 && restantes <= 30;
  });
  return pertoDoPrazo ? 1.25 : 1;
}
