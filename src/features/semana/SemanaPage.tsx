import { podePlanejarMateria } from '@features/hoje/objetivosEstudo';
import ObjetivosEstudo from './ObjetivosEstudo';
import { montarSemana } from '@shared/lib/planoAuto';
import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { useSessoesStore } from '@shared/stores/useSessoesStore';
import { getAnoSemanaIso } from '@core/engines/metaEngine';
import type { BlocoPlanejamento, Materia } from '@shared/types';
import { gerarId, formatarMinutos, cn } from '@shared/lib/utils';
import { PageHeader } from '@shared/components/PageHeader';
import { EmptyState } from '@shared/components/EmptyState';
import { ConfirmDialog, useConfirm } from '@shared/components/ConfirmDialog';
import { Plus, Trash2, CheckCircle2, Play, X, ChevronDown, ChevronUp } from 'lucide-react';
import { startOfWeek, addDays, format, isToday } from 'date-fns';
import { toast } from 'sonner';

function totalMinutosSemana(materias: Materia[]): number {
  return materias.reduce((s, m) => s + m.metaSemanalMinutos, 0);
}

export default function SemanaPage() {
  const { perfilAtivo, atualizarPerfil } = usePerfilStore();
  const { materias } = useMateriasStore();
  const { sessoes, planejamento, salvarPlanejamento } = useSessoesStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const mostrandoObjetivos = params.get('secao') === 'objetivos';
  const [novoBloco, setNovoBloco] = useState<{ diaSemana: number; materiaId: string; duracao: number } | null>(null);
  const [expandido, setExpandido] = useState<number | null>(new Date().getDay());
  const { pedirConfirmacao, dialog } = useConfirm();

  const semanaAtual = perfilAtivo ? getAnoSemanaIso(new Date(), perfilAtivo.diaInicioSemana) : '';
  const inicioSemana = startOfWeek(new Date(), { weekStartsOn: perfilAtivo?.diaInicioSemana ?? 1 });

  const dias = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const data = addDays(inicioSemana, i);
      return {
        label: data.toLocaleDateString('pt-BR', { weekday: 'long' }),
        labelCurto: format(data, 'dd/MM'),
        data,
        isoStr: data.toISOString().split('T')[0],
        hoje: isToday(data),
      };
    }),
    [inicioSemana]
  );

  const materiasAtivas = useMemo(() => materias.filter(m => !m.arquivada), [materias]);

  const blocosPorDia = useMemo(() => {
    const map: Record<number, BlocoPlanejamento[]> = {};
    const estudadas = new Set(sessoes.filter(sessao => sessao.semanaIso === semanaAtual).map(sessao => sessao.materiaId));
    for (const dia of dias) {
      const diaSemana = dia.data.getDay();
      map[diaSemana] = planejamento.filter(bloco => {
        if (bloco.diaSemana !== diaSemana || bloco.semanaIso !== semanaAtual) return false;
        if (!perfilAtivo || bloco.origem !== 'automatico' || bloco.concluido || estudadas.has(bloco.materiaId)) return true;
        if (dia.data < new Date() && !dia.hoje) return true;
        const materia = materias.find(item => item.id === bloco.materiaId);
        return !materia || podePlanejarMateria(perfilAtivo, materia, dia.data);
      });
    }
    return map;
  }, [dias, planejamento, semanaAtual, perfilAtivo, materias, sessoes]);

  const sessoesPorDia = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of sessoes) {
      const dia = s.timestampInicio.split('T')[0];
      map[dia] = (map[dia] || 0) + s.duracaoMinutos;
    }
    return map;
  }, [sessoes]);

  const adicionarBloco = async (diaSemana: number) => {
    if (!novoBloco || !perfilAtivo) return;
    if (!novoBloco.materiaId) {
      toast.error('Selecione uma matéria');
      return;
    }
    const bloco: BlocoPlanejamento = {
      id: gerarId(),
      perfilId: perfilAtivo.id,
      diaSemana,
      materiaId: novoBloco.materiaId,
      duracaoEstimadaMinutos: novoBloco.duracao,
      concluido: false,
      semanaIso: semanaAtual,
    };
    await salvarPlanejamento([...planejamento, bloco]);
    setNovoBloco(null);
    toast.success('Bloco adicionado');
  };

  const removerBloco = (id: string) => {
    pedirConfirmacao({
      titulo: 'Remover bloco?',
      descricao: 'Esta ação não pode ser revertida.',
      onConfirmar: async () => {
        await salvarPlanejamento(planejamento.filter(b => b.id !== id));
        toast.success('Bloco removido');
      },
    });
  };

  const alternarConcluido = async (bloco: BlocoPlanejamento) => {
    await salvarPlanejamento(
      planejamento.map(b => b.id === bloco.id ? { ...b, concluido: !b.concluido } : b)
    );
  };

  const [diasAuto, setDiasAuto] = useState([1, 2, 3, 4, 5, 6]);
  const [minAuto, setMinAuto] = useState(50);
  const [montando, setMontando] = useState(false);
  const auto = async () => {
    if (!perfilAtivo || diasAuto.length === 0 || montando) return;
    const { subtopicos } = useMateriasStore.getState();
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const estudadas = new Set(sessoes.filter(sessao => sessao.semanaIso === semanaAtual).map(sessao => sessao.materiaId));
    const restantes = planejamento.filter(bloco => {
      if (bloco.semanaIso !== semanaAtual || bloco.origem !== 'automatico' || bloco.concluido || estudadas.has(bloco.materiaId)) return true;
      const data = dias.find(dia => dia.data.getDay() === bloco.diaSemana)?.data;
      return !data || data < hoje;
    });
    setMontando(true);
    try {
      const novos = montarSemana({
        perfil: perfilAtivo, perfilId: perfilAtivo.id, semanaIso: semanaAtual, dias: diasAuto, minutos: minAuto, materias,
        subtopicos, existentes: restantes, sessoes: perfilAtivo.rodizioSemanal === false ? [] : sessoes,
      });
      if (!novos.length && restantes.length === planejamento.length) {
        toast.info('Nenhum bloco novo. Confira os assuntos selecionados e os dias dos objetivos.');
        return;
      }
      await salvarPlanejamento([...restantes, ...novos]);
      toast.success(novos.length ? `${novos.length} bloco(s) no plano atualizado` : 'Plano atualizado conforme os objetivos ativos');
    } catch {
      toast.error('Não foi possível atualizar o plano da semana.');
    } finally {
      setMontando(false);
    }
  };

  const copiarSemana = async () => {
    if (planejamento.some(b => b.semanaIso === semanaAtual)) { toast.error('Esta semana já tem blocos'); return; }
    const ultima = planejamento.map(b => b.semanaIso).sort().pop();
    if (!ultima) { toast.error('Ainda não há semana para repetir'); return; }
    const novos = planejamento.filter(b => b.semanaIso === ultima)
      .map(b => ({ ...b, id: crypto.randomUUID(), semanaIso: semanaAtual, concluido: false, origem: 'manual' as const }));
    await salvarPlanejamento([...planejamento, ...novos]);
    toast.success('Semana repetida');
  };

  const totalPlanejado = useMemo(() =>
    Object.values(blocosPorDia).flat().reduce((s, b) => s + b.duracaoEstimadaMinutos, 0),
    [blocosPorDia]
  );
  const totalRealizado = useMemo(() =>
    Object.values(sessoesPorDia).reduce((s, v) => s + v, 0),
    [sessoesPorDia]
  );

  if (materiasAtivas.length === 0) {
    return (
      <div className="page-container workspace-page">
        <PageHeader titulo="Planejamento Semanal" />
        <EmptyState
          titulo="Sem matérias ativas"
          descricao="Adicione matérias para começar a planejar a sua semana."
          acao={<button onClick={() => navigate('/materias')} className="btn-primary">Ir para Matérias</button>}
        />
      </div>
    );
  }

  return (
    <div className="page-container workspace-page">
      <PageHeader
        titulo="Planejamento Semanal"
        subtitulo={`Semana ${semanaAtual} · ${formatarMinutos(totalRealizado)} realizados de ${formatarMinutos(totalPlanejado || totalMinutosSemana(materiasAtivas))} planejados`}
      />

      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl">Planeje por objetivo</h2>
          <p className="mt-1 text-sm">Combine ENEM, TI e outros objetivos, com dias reservados e tarefas de cada meta.</p>
        </div>
        <button className="btn-outline" aria-expanded={mostrandoObjetivos} aria-controls="objetivos-estudo"
          onClick={() => setParams(mostrandoObjetivos ? {} : { secao: 'objetivos' }, { replace: true })}>
          {mostrandoObjetivos ? 'Fechar objetivos' : 'Organizar objetivos'}
        </button>
      </div>
      <div id="objetivos-estudo" hidden={!mostrandoObjetivos} className="mb-5">
        {mostrandoObjetivos && <ObjetivosEstudo />}
      </div>
      <div className="workspace-pair mb-5 items-stretch">
      <div className="card flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={perfilAtivo?.rodizioSemanal !== false}
            onChange={e => atualizarPerfil({ rodizioSemanal: e.target.checked })} />
          Cada matéria só uma vez por semana
        </label>
        <input className="flex-1 min-w-[12rem] rounded-xl bg-bg-hover px-3 py-2" placeholder="Minha área de estudo (ex.: Programação, OAB, Violão)"
          defaultValue={perfilAtivo?.areaFoco ?? ''} onBlur={e => atualizarPerfil({ areaFoco: e.target.value.trim() })} />
        <button className="btn-primary" onClick={copiarSemana}>Repetir semana anterior</button>
      </div>

      <div className="card text-sm">
        <p className="font-medium mb-2">Montar a semana sozinho</p>
        <div className="flex flex-wrap items-center gap-2">
          {['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'].map((dia, i) => <button key={dia} aria-label={dia} aria-pressed={diasAuto.includes(i)} className={`chip ${diasAuto.includes(i) ? 'chip-on' : ''}`}
            onClick={() => setDiasAuto(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i].sort())}>{dia.slice(0, 3)}</button>)}
          <input type="number" min={15} step={5} value={minAuto} onChange={e => setMinAuto(+e.target.value || 50)} className="w-20 rounded-xl bg-bg-hover px-3 py-2" aria-label="Minutos por bloco" />
          <span className="text-text-muted">min por bloco</span>
          <button className="btn-primary disabled:opacity-50" disabled={diasAuto.length === 0 || montando} onClick={auto}>{montando ? 'Montando…' : 'Montar'}</button>
        </div>
      </div>

      </div>
      {/* Resumo */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="card mb-6"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif text-lg font-semibold">Resumo da semana</h3>
          <span className="text-sm text-text-muted">
            {totalRealizado > 0 && totalPlanejado > 0
              ? `${Math.round((totalRealizado / totalPlanejado) * 100)}% cumprido`
              : totalPlanejado === 0 ? 'Sem plano ainda' : 'Aguardando...'}
          </span>
        </div>
        <div className="h-2 bg-bg-hover rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${totalPlanejado > 0 ? Math.min(100, (totalRealizado / totalPlanejado) * 100) : 0}%` }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-gradient-to-r from-accent to-success"
          />
        </div>
      </motion.div>

      {/* Dias */}
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3 items-start">
        {dias.map((dia, i) => {
          const diaSemana = dia.data.getDay();
          const blocos = blocosPorDia[diaSemana] || [];
          const planejadoTotal = blocos.reduce((s, b) => s + b.duracaoEstimadaMinutos, 0);
          const realizado = sessoesPorDia[dia.isoStr] || 0;
          const cumpriu = planejadoTotal > 0 && realizado >= planejadoTotal;
          const aberto = expandido === diaSemana;

          return (
            <motion.div
              key={dia.isoStr}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.02 }}
              className={cn('card overflow-hidden', dia.hoje && 'border-accent/50 ring-1 ring-accent/20')}
            >
              <button
                aria-expanded={aberto}
                onClick={() => setExpandido(aberto ? null : diaSemana)}
                className="w-full flex items-center justify-between"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="font-semibold text-text-primary text-sm capitalize">
                    {dia.label}
                    <span className="text-text-muted font-normal ml-1.5">· {dia.labelCurto}</span>
                  </h3>
                  {dia.hoje && (
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent-soft text-accent font-semibold">
                      Hoje
                    </span>
                  )}
                  {cumpriu && (
                    <CheckCircle2 size={14} className="text-success flex-shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-text-muted whitespace-nowrap">
                    {realizado > 0 && `${formatarMinutos(realizado)} / `}{formatarMinutos(planejadoTotal)}
                  </span>
                  {aberto ? <ChevronUp size={16} className="text-text-muted" /> : <ChevronDown size={16} className="text-text-muted" />}
                </div>
              </button>

              <AnimatePresence>
                {aberto && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-3 space-y-2">
                      {blocos.map(bloco => {
                        const materia = materias.find(m => m.id === bloco.materiaId);
                        return (
                          <div
                            key={bloco.id}
                            className={cn(
                              'flex items-center gap-2 p-2.5 rounded-lg text-sm transition-colors',
                              bloco.concluido ? 'bg-success/10' : 'bg-bg-hover/50'
                            )}
                          >
                            <button
                              onClick={() => alternarConcluido(bloco)}
                              className="flex-shrink-0"
                              aria-label="Marcar concluído"
                            >
                              <CheckCircle2
                                size={16}
                                className={bloco.concluido ? 'text-success' : 'text-text-muted hover:text-text-secondary'}
                              />
                            </button>
                            {materia && <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: materia.cor }} />}
                            <span className="text-text-secondary flex-1 truncate">{materia?.nome ?? 'Matéria'}</span>
                            <span className="text-text-muted text-xs whitespace-nowrap">{formatarMinutos(bloco.duracaoEstimadaMinutos)}</span>
                            <button
                              onClick={() => materia && irParaEstudo(materia.id)}
                              className="p-1 rounded hover:bg-bg-hover text-accent"
                              aria-label="Estudar"
                            >
                              <Play size={12} />
                            </button>
                            <button
                              onClick={() => removerBloco(bloco.id)}
                              className="p-1 rounded hover:bg-danger/10 text-text-muted hover:text-danger"
                              aria-label="Remover"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        );
                      })}
                      {blocos.length === 0 && (
                        <p className="text-xs text-text-muted italic px-1">Nenhum bloco planejado</p>
                      )}

                      {novoBloco?.diaSemana === diaSemana ? (
                        <div className="flex flex-wrap gap-2 items-center p-2 rounded-lg bg-accent-soft/30 border border-accent/20">
                          <select
                            value={novoBloco.materiaId}
                            onChange={e => setNovoBloco(prev => prev ? { ...prev, materiaId: e.target.value } : null)}
                            className="flex-1 min-w-[120px] px-2 py-1.5 text-xs rounded-lg border border-border bg-bg"
                          >
                            <option value="">Matéria</option>
                            {materiasAtivas.map(m => (
                              <option key={m.id} value={m.id}>{m.nome}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            value={novoBloco.duracao}
                            onChange={e => setNovoBloco(prev => prev ? { ...prev, duracao: Number(e.target.value) } : null)}
                            className="w-20 px-2 py-1.5 text-xs rounded-lg border border-border bg-bg"
                            placeholder="min"
                            min={15}
                            step={15}
                          />
                          <button
                            onClick={() => adicionarBloco(diaSemana)}
                            className="px-3 py-1.5 text-xs rounded-lg bg-accent text-white font-medium"
                          >
                            Add
                          </button>
                          <button
                            onClick={() => setNovoBloco(null)}
                            className="p-1.5 rounded-lg border border-border text-text-muted"
                            aria-label="Cancelar"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setNovoBloco({ diaSemana, materiaId: materiasAtivas[0]?.id ?? '', duracao: 30 })}
                          className="flex items-center gap-1 text-xs text-accent hover:text-accent-hover transition-colors"
                        >
                          <Plus size={12} /> Adicionar bloco
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {dialog}
    </div>
  );

  function irParaEstudo(materiaId: string) {
    navigate(`/estudar/${materiaId}`);
  }
}
