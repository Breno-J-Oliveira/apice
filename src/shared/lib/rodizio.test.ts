import { it, expect } from 'vitest';
import { bloqueada } from './rodizio';
import type { SessaoEstudo } from '@shared/types';

it('bloqueia a matéria assim que a sessão é registrada e libera na próxima semana', () => {
  const sessao: SessaoEstudo = {
    id: 'sessao', perfilId: 'perfil', materiaId: 'a', semanaIso: 'S1',
    timestampInicio: '2026-01-05T10:00:00Z', duracaoMinutos: 25,
    duracaoRealMinutos: 25, tipo: 'planejada', origem: 'pomodoro',
  };

  expect(bloqueada([], 'a', 'S1')).toBe(false);
  expect(bloqueada([sessao], 'a', 'S1')).toBe(true);
  expect(bloqueada([sessao], 'a', 'S2')).toBe(false);
  expect(bloqueada([sessao], 'b', 'S1')).toBe(false);
});
