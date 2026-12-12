import { describe, expect, it } from 'vitest';
import type { Materia, Perfil, PlanoEstudo, Subtopico } from '@shared/types';
import { backupSchema } from '@shared/lib/utils';
import { montarSemana } from '@shared/lib/planoAuto';
import { intensidadeMateria, materiaDoPlano, planosDoPerfil, podePlanejarMateria } from './objetivosEstudo';

const enem: PlanoEstudo = { objetivo: 'enem', dias: [], tarefas: [] };
const ti: PlanoEstudo = {
  objetivo: 'ti', trilha: 'Full stack', dias: [3, 4, 5], prazo: '2026-12-23', intensificar: true,
  tarefas: [{ id: 'portfolio', titulo: 'Publicar portfólio', concluida: false }],
};
const base: Perfil = {
  id: 'perfil', nome: 'Teste', dataEvento: '2027-11-01', nomeEvento: 'ENEM',
  temaAtivo: 'areia', temaSistema: false, diaInicioSemana: 1, diasGracaStreakDisponiveis: 0,
  ultimaSemanaProcessada: '', criadoEm: '2026-12-07', ultimoExport: null, schemaVersion: 2,
};
const perfil: Perfil = { ...base, planosEstudo: [enem, ti] };
const quarta = new Date(2026, 11, 9);
const terca = new Date(2026, 11, 8);
const criarMateria = (id: string, nome: string, objetivoEstudo?: Materia['objetivoEstudo']): Materia => ({
  id, perfilId: base.id, nome, cor: '', icone: 'book', metaSemanalMinutos: 50,
  pesoPrioridade: 3, padrao: false, arquivada: false, area: 'livre', objetivoEstudo,
});
const portugues = criarMateria('portugues', 'Língua Portuguesa');
const tecnologia = criarMateria('javascript', 'JavaScript');

describe('metas e dias reservados', () => {
  it('aproveita o objetivo antigo sem mudar o comportamento de uma semana legada', () => {
    const anterior = { ...base, objetivo: 'ti', trilha: 'Mobile' };

    expect(planosDoPerfil(anterior)).toEqual([{ objetivo: 'ti', trilha: 'Mobile', dias: [], tarefas: [] }]);
    expect(podePlanejarMateria(anterior, portugues, quarta)).toBe(true);
  });

  it('reserva quarta a sexta para TI e mantém ENEM nos outros dias', () => {
    expect(podePlanejarMateria(perfil, portugues, terca)).toBe(true);
    expect(podePlanejarMateria(perfil, portugues, quarta)).toBe(false);
    expect(podePlanejarMateria(perfil, tecnologia, terca)).toBe(false);
    expect(podePlanejarMateria(perfil, tecnologia, quarta)).toBe(true);
  });

  it('usa a atribuição explícita para matérias personalizadas e nomes ambíguos', () => {
    const portfolio = criarMateria('portfolio', 'Meu portfólio', 'ti');
    const humana = criarMateria('humana', 'JavaScript', 'livre');
    const livre: PlanoEstudo = { objetivo: 'livre', dias: [], tarefas: [] };
    const comLivre = { ...perfil, planosEstudo: [enem, ti, livre] };

    expect(materiaDoPlano(portfolio, ti)).toBe(true);
    expect(podePlanejarMateria(perfil, portfolio, quarta)).toBe(true);
    expect(materiaDoPlano(humana, ti)).toBe(false);
    expect(podePlanejarMateria(comLivre, humana, terca)).toBe(true);
    expect(podePlanejarMateria(comLivre, humana, quarta)).toBe(false);
  });

  it('desreserva os dias quando TI acaba e conserva matérias compartilhadas entre objetivos', () => {
    const comTIConcluido = { ...perfil, planosEstudo: [enem, { ...ti, concluido: true }] };
    const comFuvestConcluida: Perfil = {
      ...perfil, planosEstudo: [enem, { objetivo: 'fuvest', dias: [2], concluido: true, tarefas: [] }],
    };

    expect(podePlanejarMateria(comTIConcluido, tecnologia, quarta)).toBe(false);
    expect(podePlanejarMateria(comTIConcluido, portugues, quarta)).toBe(true);
    expect(podePlanejarMateria(comFuvestConcluida, portugues, terca)).toBe(true);
  });

  it('intensifica somente dentro dos 30 dias anteriores ao prazo e nos dias da meta', () => {
    expect(intensidadeMateria(perfil, tecnologia, quarta)).toBe(1.25);
    expect(intensidadeMateria(perfil, tecnologia, terca)).toBe(1);
    expect(intensidadeMateria(perfil, tecnologia, new Date(2026, 10, 18))).toBe(1);
    expect(intensidadeMateria(perfil, tecnologia, new Date(2026, 11, 24))).toBe(1);
  });

  it('restaura metas e checklist no formato de backup existente', () => {
    const backup = {
      versaoSchema: 2, exportadoEm: '2026-12-07', perfil,
      materias: [], subtopicos: [], sessoes: [], anotacoes: [], redacoes: [], simulados: [],
      historicoSemanal: [], planejamento: [], conquistas: [],
    };

    expect(backupSchema.parse(backup).perfil.planosEstudo).toEqual(perfil.planosEstudo);
    expect(backupSchema.parse({ ...backup, perfil: base }).perfil.planosEstudo).toBeUndefined();
  });
});

describe('planejamento automático', () => {
  const materias = [portugues, tecnologia, criarMateria('react', 'React')];
  const subtopicos = materias.map<Subtopico>(m => ({
    id: 'topico-' + m.id, materiaId: m.id, nome: 'Exercícios', status: 'nao_iniciado',
  }));
  const parametros = {
    perfilId: perfil.id, perfil, agora: terca, semanaIso: '2026-W50', dias: [2, 3, 4, 5],
    minutos: 40, materias, subtopicos, existentes: [], sessoes: [],
  };

  it('separa ENEM de TI, intensifica os blocos de TI e distribui uma vez por matéria', () => {
    const blocos = montarSemana(parametros);
    const blocoEnem = blocos.find(b => b.materiaId === portugues.id);
    const blocosTI = blocos.filter(b => b.materiaId !== portugues.id);

    expect(blocoEnem).toMatchObject({ diaSemana: 2, duracaoEstimadaMinutos: 40, origem: 'automatico' });
    expect(blocosTI).toHaveLength(2);
    expect(new Set(blocosTI.map(b => b.diaSemana)).size).toBe(2);
    expect(blocosTI.every(b => ti.dias.includes(b.diaSemana) && b.duracaoEstimadaMinutos === 50)).toBe(true);
    expect(new Set(blocos.map(b => b.materiaId)).size).toBe(blocos.length);
  });

  it('não cria blocos duplicados com registros existentes ou sem dias elegíveis', () => {
    const existentes = montarSemana(parametros);
    expect(montarSemana({ ...parametros, existentes })).toEqual([]);
    expect(montarSemana({ ...parametros, dias: [] })).toEqual([]);
  });
});
