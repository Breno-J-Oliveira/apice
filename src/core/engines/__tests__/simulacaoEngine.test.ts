import { describe, expect, it } from 'vitest';
import type { Materia, SessaoEstudo } from '@shared/types';
import { executarSimulacao } from '../simulacaoEngine';

const matematica: Materia = {
  id: 'mat', perfilId: 'p1', nome: 'Matemática', cor: '#A86C50', icone: 'book-open',
  metaSemanalMinutos: 120, pesoPrioridade: 5, padrao: true, arquivada: false, area: 'matematica',
};
const portugues: Materia = { ...matematica, id: 'por', nome: 'Português', area: 'linguagens' };

function sessao(data: string, materiaId = matematica.id): SessaoEstudo {
  return {
    id: data + materiaId, perfilId: 'p1', materiaId, duracaoMinutos: 90, duracaoRealMinutos: 60,
    timestampInicio: data, tipo: 'planejada', origem: 'pomodoro', semanaIso: 'irrelevante',
  };
}

describe('projeção de horas', () => {
  const hoje = new Date('2027-01-04T12:00:00');
  const simular = (sessoes: SessaoEstudo[], dataEvento = '2027-02-01') =>
    executarSimulacao([matematica, portugues], sessoes, dataEvento, { mat: 60, por: 60 }, 'ENEM', hoje);

  it('aguarda dados no perfil recém-criado em vez de indicar 60h de déficit', () => {
    const resultado = simular([]);
    expect(resultado.status).toBe('aguardando');
    expect(resultado.projecoes).toEqual([]);
    expect(resultado.resumo).toMatch(/duas datas/);
  });

  it('não trata duas sessões no mesmo dia ou uma sessão futura como evidência', () => {
    const resultado = simular([
      sessao('2026-12-29T08:00:00'),
      sessao('2026-12-29T11:00:00'),
      sessao('2027-01-05T10:00:00'),
    ]);
    expect(resultado.projecoes).toEqual([]);
  });

  it('espera uma semana de observação mesmo com mais de uma data de estudo', () => {
    const resultado = simular([sessao('2026-12-31T09:00:00'), sessao('2027-01-04T10:00:00')]);
    expect(resultado.projecoes).toEqual([]);
  });

  it('usa minutos reais e estima só a matéria com histórico na virada do ano', () => {
    const resultado = simular([
      sessao('2026-12-29T10:00:00'),
      sessao('2027-01-04T10:00:00'),
      sessao('2027-01-02T11:00:00', portugues.id),
    ]);
    expect(resultado.projecoes).toHaveLength(1);
    expect(resultado.projecoes[0]).toMatchObject({
      materiaId: 'mat', horasEstudadasUltimos30Dias: 2, mediaHorasPorSemana: 2,
      horasProjetadasAteProva: 8, deficitHoras: 52,
    });
    expect(resultado.resumo).toContain('Uma matéria');
  });

  it('mantém a média de 30 dias quando há histórico anterior à janela', () => {
    const resultado = simular([
      sessao('2026-11-21T10:00:00'),
      sessao('2026-12-29T10:00:00'),
      sessao('2027-01-04T10:00:00'),
    ]);
    expect(resultado.projecoes[0]).toMatchObject({
      horasEstudadasUltimos30Dias: 2, mediaHorasPorSemana: 0.5, horasProjetadasAteProva: 2,
    });
  });

  it('não calcula falta para um evento já encerrado', () => {
    const resultado = simular([sessao('2026-12-29T10:00:00'), sessao('2027-01-04T10:00:00')], '2027-01-03');
    expect(resultado.status).toBe('aguardando');
    expect(resultado.projecoes).toEqual([]);
    expect(resultado.resumo).toContain('próxima data');
  });
});
