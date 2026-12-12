import { OBJETIVOS } from '@features/hoje/catalogo';
import { planosDoPerfil } from '@features/hoje/objetivosEstudo';
import type { ObjetivoEstudo } from '@shared/types';
import { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useSessoesStore } from '@shared/stores/useSessoesStore';
import { getAnoSemanaIso, calcularProgressoSemanal, metaConcluida } from '@core/engines/metaEngine';
import { NOMES_AREAS } from '@shared/types';
import type { Area, Subtopico } from '@shared/types';
import { cn, formatarMinutos } from '@shared/lib/utils';
import { toast } from 'sonner';
import { PageHeader } from '@shared/components/PageHeader';
import { PieChart, Pie, Cell, Tooltip } from 'recharts';
import {
  Plus, Archive, Edit3, ChevronDown, ChevronUp, Play, BookOpen, CheckCircle2,
  Target, SlidersHorizontal, UserPlus,
} from 'lucide-react';

const AREAS: Area[] = ['linguagens', 'humanas', 'natureza', 'matematica', 'redacao', 'livre'];
const DIAS_ESTUDO_SEMANA = 6; // padrão: 6 dias de estudo por semana

export default function MateriasPage() {
  const { perfilAtivo } = usePerfilStore();
  const planos = perfilAtivo ? planosDoPerfil(perfilAtivo) : [];
  const { adicionarMateria, materias, subtopicos, atualizarMateria, arquivarMateria, atualizarSubtopico, removerSubtopico } = useMateriasStore();
  const { sessoes } = useSessoesStore();
  const [params, setParams] = useSearchParams();
  const [areaAtiva, setAreaAtiva] = useState<Area | ''>('');
  const [incluindoMateria, setIncluindoMateria] = useState(false);
  const idAberto = params.get('materia');
  const [editandoMateria, setEditandoMateria] = useState<string | null>(null);
  const [modoDistribuicao, setModoDistribuicao] = useState(false);

  const semanaAtual = perfilAtivo ? getAnoSemanaIso(new Date(), perfilAtivo.diaInicioSemana) : '';
  const minhasMaterias = materias.filter(m => m.perfilId === perfilAtivo?.id);
  const materiasAtivas = minhasMaterias.filter(m => !m.arquivada);
  const destaArea = minhasMaterias.filter(m => !areaAtiva || m.area === areaAtiva)
    .sort((a, b) => Number(a.arquivada) - Number(b.arquivada));

  const novaMateria = async (form: HTMLFormElement) => {
    const nome = String(new FormData(form).get('nome') ?? '').trim();
    if (!perfilAtivo || !nome || incluindoMateria) return;
    if (minhasMaterias.some(m => m.nome.localeCompare(nome, 'pt-BR', { sensitivity: 'base' }) === 0)) {
      toast.error('Já existe uma matéria com esse nome.');
      return;
    }
    setIncluindoMateria(true);
    try {
      const criada = await adicionarMateria({ perfilId: perfilAtivo.id, nome, area: 'livre', cor: '#C4A882',
        icone: 'book-open', metaSemanalMinutos: 120, pesoPrioridade: 3, arquivada: false });
      form.reset();
      setAreaAtiva('livre');
      setParams({ materia: criada.id }, { replace: true });
    } catch {
      toast.error('Não foi possível criar a matéria.');
    } finally {
      setIncluindoMateria(false);
    }
  };

  // Total de horas semanais (soma das metas atuais)
  const totalMinutosSemana = materiasAtivas.reduce((s, m) => s + m.metaSemanalMinutos, 0);
  const totalHorasSemana = Math.round(totalMinutosSemana / 6) / 10; // arredonda a 1 decimal
  const minutosPorDia = Math.round(totalMinutosSemana / DIAS_ESTUDO_SEMANA);

  // Cálculo de total estudado na semana
  const totalEstudadoSemana = useMemo(() => {
    return sessoes
      .filter(s => s.semanaIso === semanaAtual && s.tipo === 'planejada')
      .reduce((s, sess) => s + sess.duracaoMinutos, 0);
  }, [sessoes, semanaAtual]);
  const progressoGeral = totalMinutosSemana > 0 ? Math.round((totalEstudadoSemana / totalMinutosSemana) * 100) : 0;

  // Dados para gráfico de pizza (distribuição)
  const dadosPizza = useMemo(() =>
    materiasAtivas.map(m => ({
      name: m.nome,
      value: m.metaSemanalMinutos,
      cor: m.cor,
      pct: totalMinutosSemana > 0 ? Math.round((m.metaSemanalMinutos / totalMinutosSemana) * 100) : 0,
    })).sort((a, b) => b.value - a.value),
    [materiasAtivas, totalMinutosSemana]
  );

  // Ajustar meta de uma matéria
  const ajustarMeta = async (id: string, deltaMinutos: number) => {
    const materia = materiasAtivas.find(m => m.id === id);
    if (!materia) return;
    const nova = Math.max(15, materia.metaSemanalMinutos + deltaMinutos);
    await atualizarMateria(id, { metaSemanalMinutos: nova });
  };

  // Definir meta em horas diretamente
  const definirMetaHoras = async (id: string, horas: number) => {
    const minutos = Math.round(horas * 60);
    await atualizarMateria(id, { metaSemanalMinutos: Math.max(15, minutos) });
  };

  // Ajuste proporcional do total
  const ajustarTotal = async (novoTotalMinutos: number) => {
    if (totalMinutosSemana === 0 || materiasAtivas.length === 0) return;
    const fator = novoTotalMinutos / totalMinutosSemana;
    for (const m of materiasAtivas) {
      const nova = Math.round(m.metaSemanalMinutos * fator);
      await atualizarMateria(m.id, { metaSemanalMinutos: Math.max(15, nova) });
    }
  };

  return (
    <div className="page-container max-w-screen-xl">
      <PageHeader titulo="Metas e Matérias" subtitulo="Organize suas disciplinas, assuntos e tempo de estudo." />

      {/* Card resumo - Total da semana */}
      <motion.div layout className="card mb-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-center">
          {/* Slider do total */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Target size={18} className="text-accent" />
                <h3 className="font-serif text-lg font-semibold">Total da semana</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => ajustarTotal(Math.max(60, totalMinutosSemana - 60))}
                  className="w-8 h-8 rounded-lg border border-border text-text-muted hover:bg-bg-hover flex items-center justify-center text-lg"
                >−</button>
                <span className="text-xl font-bold text-text-primary min-w-12 text-center">
                  {totalHorasSemana}h
                </span>
                <button
                  onClick={() => ajustarTotal(totalMinutosSemana + 60)}
                  className="w-8 h-8 rounded-lg border border-border text-text-muted hover:bg-bg-hover flex items-center justify-center text-lg"
                >+</button>
              </div>
            </div>
            <input
              type="range"
              min="2"
              max="60"
              step="0.5"
              value={totalHorasSemana}
              onChange={e => ajustarTotal(Math.round(Number(e.target.value) * 60))}
              className="w-full accent-accent" aria-label="Total de horas da semana"
            />
            <div className="flex justify-between text-xs text-text-muted mt-1">
              <span>2h</span>
              <span>{formatarMinutos(minutosPorDia)} por dia ({DIAS_ESTUDO_SEMANA} dias)</span>
              <span>60h</span>
            </div>
          </div>

          {/* Gráfico de pizza - distribuição */}
          <div className="hidden min-w-0 items-center gap-4 sm:flex">
            <PieChart width={104} height={104} className="shrink-0">
              <Pie data={dadosPizza} dataKey="value" cx="50%" cy="50%" outerRadius={48} innerRadius={31} isAnimationActive={false}>
                {dadosPizza.map(d => <Cell key={d.name} fill={d.cor} />)}
              </Pie>
              <Tooltip
                contentStyle={{ background: 'var(--color-bg-card)', border: '1px solid var(--color-border)', borderRadius: '8px', fontSize: '12px' }}
                formatter={(v: number) => formatarMinutos(v)}
              />
            </PieChart>
            <div className="text-xs space-y-1 max-h-[120px] overflow-auto">
              {dadosPizza.slice(0, 6).map(d => (
                <div key={d.name} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.cor }} />
                  <span className="text-text-secondary truncate max-w-[80px]">{d.name}</span>
                  <span className="text-text-muted">{d.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Barra de progresso geral */}
        <div className="mt-4 pt-4 border-t border-border-light">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-text-secondary">Progresso da semana</span>
            <span className="text-sm font-medium text-text-primary">
              {formatarMinutos(totalEstudadoSemana)} de {formatarMinutos(totalMinutosSemana)}
            </span>
          </div>
          <div className="h-3 bg-bg-hover rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, progressoGeral)}%` }}
              className="h-full rounded-full bg-accent"
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
      </motion.div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="lista-materias" className="font-serif text-2xl font-semibold text-text-primary">Suas matérias</h2>
        <button type="button" className="btn-outline" onClick={() => setModoDistribuicao(!modoDistribuicao)} aria-expanded={modoDistribuicao} aria-controls="distribuicao-materias">
          <SlidersHorizontal size={14} /> {modoDistribuicao ? 'Concluir ajustes' : 'Ajustar distribuição'}
        </button>
      </div>
      {/* Distribuição por matéria */}
      <AnimatePresence>
        {modoDistribuicao && (
          <motion.div
            id="distribuicao-materias"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="card mb-6 overflow-hidden"
          >
            <h3 className="font-serif text-lg font-semibold mb-4">Distribuição por matéria</h3>
            <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
              {materiasAtivas.map(materia => {
                const horas = materia.metaSemanalMinutos / 60;
                const pct = totalMinutosSemana > 0 ? Math.round((materia.metaSemanalMinutos / totalMinutosSemana) * 100) : 0;
                const minutosPorDiaMateria = Math.round(materia.metaSemanalMinutos / DIAS_ESTUDO_SEMANA);
                return (
                  <div key={materia.id}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: materia.cor }} />
                        <span className="text-sm font-medium text-text-primary">{materia.nome}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => ajustarMeta(materia.id, -15)}
                          className="w-6 h-6 rounded border border-border text-text-muted hover:bg-bg-hover flex items-center justify-center text-sm"
                        >−</button>
                        <input
                          type="number"
                          value={horas}
                          onChange={e => definirMetaHoras(materia.id, Number(e.target.value))}
                          className="w-14 text-center text-sm font-bold text-text-primary bg-transparent border-b border-border outline-none"
                          min={0.25}
                          step={0.25}
                        />
                        <span className="text-xs text-text-muted">h</span>
                        <button
                          onClick={() => ajustarMeta(materia.id, 15)}
                          className="w-6 h-6 rounded border border-border text-text-muted hover:bg-bg-hover flex items-center justify-center text-sm"
                        >+</button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={totalMinutosSemana}
                        value={materia.metaSemanalMinutos}
                        onChange={e => definirMetaHoras(materia.id, Number(e.target.value) / 60)}
                        className="flex-1 accent-accent"
                        style={{ accentColor: materia.cor }}
                      />
                      <span className="text-xs text-text-muted w-12 text-right">{pct}%</span>
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">
                      ≈ {formatarMinutos(minutosPorDiaMateria)}/dia
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <section aria-labelledby="lista-materias">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <form className="flex min-w-0 flex-1 gap-2 sm:max-w-md" onSubmit={e => { e.preventDefault(); void novaMateria(e.currentTarget); }}>
            <input name="nome" className="input min-w-0" aria-label="Nome da nova matéria" placeholder="Nome da nova matéria" required maxLength={100} />
            <button type="submit" className="btn-primary shrink-0" disabled={incluindoMateria}><UserPlus size={14} /> Criar</button>
          </form>
          <label className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
            Área
            <select className="max-w-[min(100%,17rem)] rounded-xl border border-border bg-bg-card px-3 py-2 text-text-primary" value={areaAtiva}
              onChange={e => setAreaAtiva(e.target.value as Area | '')}>
              <option value="">Todas as áreas</option>
              {AREAS.map(area => <option key={area} value={area}>{(area === 'livre' && perfilAtivo?.areaFoco) || NOMES_AREAS[area]}</option>)}
            </select>
          </label>
        </div>

        {destaArea.length === 0 && <p className="card text-text-secondary">Nenhuma matéria nesta área.</p>}
        <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {destaArea.map(materia => {
            const acumulado = sessoes
              .filter(s => s.materiaId === materia.id && s.semanaIso === semanaAtual && s.tipo === 'planejada')
              .reduce((sum, s) => sum + s.duracaoMinutos, 0);
            const progresso = calcularProgressoSemanal(acumulado, materia.metaSemanalMinutos);
            const concluida = metaConcluida(acumulado, materia.metaSemanalMinutos);
            const sub = subtopicos.filter(s => s.materiaId === materia.id);
            const aberta = idAberto === materia.id;
            const editando = editandoMateria === materia.id;
            const assuntosId = `subtopicos-${materia.id}`;
            const edicaoId = `editar-${materia.id}`;

            return (
              <article key={materia.id} className={cn('card min-w-0 !p-4', materia.arquivada && 'border-dashed')}>
                <div className="mb-3 flex items-start gap-2">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><BookOpen size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-serif text-lg font-semibold leading-snug">{materia.nome}</h3>
                    <p className="mt-0.5 text-xs text-text-secondary">{materia.arquivada ? 'Arquivada' : (materia.objetivoEstudo ? OBJETIVOS[materia.objetivoEstudo].nome : (materia.area === 'livre' && perfilAtivo?.areaFoco) || NOMES_AREAS[materia.area])}</p>
                  </div>
                  {concluida && <CheckCircle2 size={15} className="shrink-0 text-success" />}
                </div>
                <div className="mb-3">
                  <div role="progressbar" aria-label={`Meta de ${materia.nome}`} aria-valuemin={0} aria-valuemax={100}
                    aria-valuenow={Math.min(100, progresso)} className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-bg-hover">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, progresso)}%`, backgroundColor: materia.cor }} />
                  </div>
                  <p className="text-xs text-text-secondary">{formatarMinutos(acumulado)} de {formatarMinutos(materia.metaSemanalMinutos)} na semana</p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <button type="button" onClick={() => setParams(aberta ? {} : { materia: materia.id }, { replace: true })}
                    className="btn-ghost !gap-1.5 !px-2 !py-1.5" aria-expanded={aberta} aria-controls={assuntosId}>
                    {aberta ? <ChevronUp size={12} /> : <ChevronDown size={12} />} {sub.length} {sub.length === 1 ? 'subtópico' : 'subtópicos'}
                  </button>
                  {!materia.arquivada && <Link to={`/estudar/${materia.id}`} className="btn-ghost ml-auto !px-2 !py-1.5" aria-label={`Estudar ${materia.nome}`}><Play size={12} /></Link>}
                  <button type="button" className={cn('btn-ghost !px-2 !py-1.5', materia.arquivada && 'ml-auto')}
                    onClick={() => setEditandoMateria(editando ? null : materia.id)} aria-expanded={editando} aria-controls={edicaoId}
                    aria-label={`Editar ${materia.nome}`}><Edit3 size={13} /></button>
                </div>
                <Link to={`/conteudos?materia=${encodeURIComponent(materia.id)}`} className="btn-outline mt-2 w-full !justify-start !px-3 !py-2">
                  <Plus size={13} /> Adicionar conteúdo
                </Link>

                <div id={assuntosId} hidden={!aberta} className="mt-3 space-y-2 border-t border-border-light pt-3">
                  {sub.length === 0 && <p className="text-xs text-text-secondary">Escolha assuntos no catálogo ou adicione um personalizado.</p>}
                  {sub.map(st => (
                    <div key={st.id} className="rounded-xl border border-border-light p-2">
                      <p className="mb-1.5 break-words text-sm text-text-primary">{st.nome}</p>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <select value={st.status} aria-label={`Nível: ${st.nome}`}
                          onChange={e => atualizarSubtopico(st.id, { status: e.target.value as Subtopico['status'] })}
                          className="min-w-0 rounded-lg border border-border-light bg-bg-card px-2 py-1 text-xs text-text-primary">
                          <option value="nao_iniciado">Não sei</option>
                          <option value="em_andamento">Mais ou menos</option>
                          <option value="dominado">Já sei</option>
                        </select>
                        <button type="button" onClick={() => removerSubtopico(st.id)} className="btn-ghost !px-2 !py-1 text-xs text-danger"
                          aria-label={`Remover ${st.nome}`}>Remover</button>
                      </div>
                    </div>
                  ))}
                </div>

                <div id={edicaoId} hidden={!editando} className="mt-3 space-y-2 border-t border-border-light pt-3">
                  <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
                    e.preventDefault();
                    const horas = Number(new FormData(e.currentTarget).get('horas'));
                    if (Number.isFinite(horas) && horas >= 0.25) void definirMetaHoras(materia.id, horas);
                  }}>
                    <label className="min-w-0 flex-1 text-xs text-text-secondary">
                      Meta em horas
                      <input className="input mt-1 !py-1.5" type="number" name="horas" min={0.25} step="any" defaultValue={Math.round(materia.metaSemanalMinutos / 0.6) / 100} required />
                    </label>
                    <button type="submit" className="btn-outline !px-2 !py-1.5">Salvar</button>
                  </form>
                  {planos.length > 0 && <label className="block text-xs text-text-secondary">
                    Objetivo desta matéria
                    <select aria-label={`Objetivo de ${materia.nome}`} className="input mt-1 !py-1.5" value={materia.objetivoEstudo ?? ''}
                      onChange={e => {
                        const objetivoEstudo = (e.currentTarget.value || undefined) as ObjetivoEstudo | undefined;
                        void atualizarMateria(materia.id, { objetivoEstudo }).catch(() => toast.error('Não foi possível vincular o objetivo.'));
                      }}>
                      <option value="">Pelo catálogo</option>
                      {planos.map(plano => <option value={plano.objetivo} key={plano.objetivo}>
                        {plano.titulo || OBJETIVOS[plano.objetivo].nome}{plano.concluido ? ' (concluído)' : ''}
                      </option>)}
                    </select>
                  </label>}
                  <button type="button" className="btn-ghost !px-2" onClick={() => arquivarMateria(materia.id)}><Archive size={13} /> {materia.arquivada ? 'Reativar' : 'Arquivar'}</button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
