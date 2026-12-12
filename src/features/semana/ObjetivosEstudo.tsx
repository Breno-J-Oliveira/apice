import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Calendar, CheckCircle2, Plus, Target, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OBJETIVOS, TRILHAS } from '@features/hoje/catalogo';
import { planosDoPerfil } from '@features/hoje/objetivosEstudo';
import { cn, gerarId } from '@shared/lib/utils';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import type { ObjetivoEstudo, PlanoEstudo } from '@shared/types';

const TIPOS = Object.keys(OBJETIVOS) as ObjetivoEstudo[];
const DIAS = [
  ['Seg', 'Segunda-feira', 1], ['Ter', 'Terça-feira', 2],
  ['Qua', 'Quarta-feira', 3], ['Qui', 'Quinta-feira', 4],
  ['Sex', 'Sexta-feira', 5], ['Sáb', 'Sábado', 6], ['Dom', 'Domingo', 0],
] as const;

type AtualizarPlano = (atualizar: (atual: PlanoEstudo) => PlanoEstudo) => Promise<boolean>;

function CartaoObjetivo({
  plano, salvando, atualizar,
}: {
  plano: PlanoEstudo;
  salvando: boolean;
  atualizar: AtualizarPlano;
}) {
  const id = useId();
  const [titulo, setTitulo] = useState(plano.titulo ?? '');
  const [trilha, setTrilha] = useState(plano.trilha ?? 'Full stack');
  const [dias, setDias] = useState(plano.dias);
  const [prazo, setPrazo] = useState(plano.prazo ?? '');
  const [intensificar, setIntensificar] = useState(plano.intensificar ?? false);
  const [tarefa, setTarefa] = useState('');

  const tipo = OBJETIVOS[plano.objetivo].nome;
  const nome = plano.titulo?.trim() || tipo;
  const reservados = DIAS.filter(([, , dia]) => plano.dias.includes(dia)).map(([curto]) => curto);
  const concluidas = plano.tarefas.filter(item => item.concluida).length;
  const configuracaoAlterada = titulo.trim() !== (plano.titulo ?? '')
    || (plano.objetivo === 'ti' && trilha !== (plano.trilha ?? 'Full stack'))
    || DIAS.some(([, , dia]) => dias.includes(dia) !== plano.dias.includes(dia))
    || prazo !== (plano.prazo ?? '')
    || Boolean(prazo && intensificar) !== Boolean(plano.prazo && plano.intensificar);

  async function salvarConfiguracao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    await atualizar(atual => ({
      ...atual,
      titulo: titulo.trim() || undefined,
      trilha: atual.objetivo === 'ti' ? trilha : undefined,
      dias,
      prazo: prazo || undefined,
      intensificar: Boolean(prazo && intensificar),
    }));
  }

  async function adicionarTarefa(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const texto = tarefa.trim();
    if (!texto) return;
    const item = { id: gerarId(), titulo: texto, concluida: false };
    if (await atualizar(atual => ({ ...atual, tarefas: [...atual.tarefas, item] }))) setTarefa('');
  }

  return (
    <article aria-labelledby={id} className="card min-w-0 space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {plano.titulo && (
            <p className="text-xs font-medium text-text-secondary">
              {tipo}{plano.trilha && ` · ${plano.trilha}`}
            </p>
          )}
          <h3 id={id} className="break-words text-lg">{nome}</h3>
          {!plano.titulo && plano.trilha && <p className="text-xs text-text-secondary">{plano.trilha}</p>}
        </div>
        <span className={cn('badge', plano.concluido ? 'bg-success/15 text-text-primary' : 'bg-accent-soft text-text-primary')}>
          {plano.concluido && <CheckCircle2 size={12} />}
          {plano.concluido ? 'Concluído' : 'Ativo'}
        </span>
      </header>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
        <p className="flex items-center gap-2">
          <Calendar size={15} className="shrink-0 text-accent" />
          {reservados.length ? `Dias reservados: ${reservados.join(', ')}` : 'Dias flexíveis'}
        </p>
        {plano.prazo && (
          <p>
            Prazo até <time dateTime={plano.prazo}>{new Date(`${plano.prazo}T12:00:00`).toLocaleDateString('pt-BR')}</time>
          </p>
        )}
      </div>

      <details className="rounded-xl border border-border-light px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm font-medium">Configurar meta e dias</summary>
        <form onSubmit={salvarConfiguracao} className="mt-3 space-y-3">
          <fieldset disabled={salvando} className="min-w-0 space-y-3">
            <label className="block space-y-1 text-sm">
              <span>Nome da meta</span>
              <input value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={100}
                placeholder={plano.objetivo === 'ti' ? 'Ex.: Conseguir minha primeira vaga em TI' : tipo} className="input" />
            </label>
            {plano.objetivo === 'ti' && (
              <label className="block space-y-1 text-sm">
                <span>Trilha de TI</span>
                <select className="input" value={trilha} onChange={e => setTrilha(e.target.value)}>
                  {Object.keys(TRILHAS).map(opcao => <option key={opcao}>{opcao}</option>)}
                </select>
              </label>
            )}
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Dias reservados</legend>
              <div className="flex flex-wrap gap-1.5">
                {DIAS.map(([curto, completo, dia]) => {
                  const marcado = dias.includes(dia);
                  return (
                    <button key={dia} type="button" aria-label={completo} aria-pressed={marcado}
                      className={cn('chip', marcado && 'chip-on')}
                      onClick={() => setDias(atuais => marcado ? atuais.filter(d => d !== dia) : [...atuais, dia])}>
                      {curto}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-text-secondary">Com dias flexíveis, este objetivo ocupa os dias sem reserva.</p>
            </fieldset>
            <label className="block space-y-1 text-sm">
              <span>Prazo da meta</span>
              <input type="date" value={prazo} onChange={e => setPrazo(e.target.value)} className="input w-auto max-w-full" />
            </label>
            <label className="flex items-start gap-2 text-sm text-text-secondary">
              <input type="checkbox" checked={Boolean(prazo && intensificar)}
                disabled={!prazo} onChange={e => setIntensificar(e.target.checked)} className="mt-1 accent-accent" />
              <span>Nos 30 dias antes do prazo, aumentar em 25% a duração dos novos blocos automáticos.</span>
            </label>
          </fieldset>
          <button type="submit" disabled={salvando || !configuracaoAlterada} className="btn-primary disabled:opacity-50">
            Salvar meta
          </button>
        </form>
      </details>

      <section aria-labelledby={`${id}-tarefas`} className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h4 id={`${id}-tarefas`} className="text-base">Checklist</h4>
          {plano.tarefas.length > 0 && (
            <span className="text-xs text-text-secondary">{concluidas}/{plano.tarefas.length} concluídas</span>
          )}
        </div>
        {plano.tarefas.length === 0 && (
          <p className="text-xs text-text-secondary">
            {plano.objetivo === 'ti' ? 'Inclua passos como montar o portfólio e atualizar o currículo.' : 'Divida a meta em passos que você pode marcar ao concluir.'}
          </p>
        )}
        {plano.tarefas.length > 0 && (
          <ul className="space-y-1">
            {plano.tarefas.map(item => (
              <li key={item.id} className="flex items-start justify-between gap-2 rounded-lg bg-bg-hover px-2 py-1.5 text-sm">
                <label className="flex min-w-0 flex-1 items-start gap-2 px-1 py-1">
                  <input type="checkbox" checked={item.concluida} disabled={salvando} className="mt-1 shrink-0 accent-accent"
                    onChange={e => {
                      const concluida = e.target.checked;
                      void atualizar(atual => ({
                        ...atual,
                        tarefas: atual.tarefas.map(t => t.id === item.id ? { ...t, concluida } : t),
                      }));
                    }} />
                  <span className={cn('min-w-0 break-words', item.concluida && 'text-text-secondary line-through')}>{item.titulo}</span>
                </label>
                <button type="button" aria-label={`Remover tarefa: ${item.titulo}`} disabled={salvando}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-card hover:text-danger disabled:opacity-50"
                  onClick={() => atualizar(atual => ({ ...atual, tarefas: atual.tarefas.filter(t => t.id !== item.id) }))}>
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={adicionarTarefa} className="flex flex-wrap items-center gap-2">
          <input aria-label="Nova tarefa" value={tarefa} onChange={e => setTarefa(e.target.value)} maxLength={160}
            placeholder="Descreva uma tarefa"
            className="input min-w-[10rem] flex-1" disabled={salvando} />
          <button type="submit" className="btn-outline disabled:opacity-50" disabled={salvando || !tarefa.trim()}>
            <Plus size={13} /> Adicionar tarefa
          </button>
        </form>
      </section>

      <footer className="space-y-2 border-t border-border-light pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={`/conteudos?catalogo=${plano.objetivo}`} className="btn-ghost">
            Ver conteúdos <ArrowRight size={13} />
          </Link>
          <button type="button" disabled={salvando} className="btn-outline disabled:opacity-50"
            onClick={() => atualizar(atual => ({ ...atual, concluido: !atual.concluido }))}>
            {plano.concluido ? 'Reativar objetivo' : 'Concluir objetivo'}
          </button>
        </div>
        {plano.objetivo !== 'livre' && <p className="text-xs text-text-secondary">No catálogo, use Selecionar todos para adicionar os assuntos de uma matéria.</p>}
        {plano.concluido && <p className="text-xs text-text-secondary">Fora do planejamento automático. O histórico fica salvo.</p>}
      </footer>
    </article>
  );
}

export default function ObjetivosEstudo() {
  const perfil = usePerfilStore(s => s.perfilAtivo);
  const atualizarPerfil = usePerfilStore(s => s.atualizarPerfil);
  const [selecionado, setSelecionado] = useState<ObjetivoEstudo | ''>('');
  const [salvando, setSalvando] = useState(false);
  const emCurso = useRef(false);

  if (!perfil) return null;
  const planos = planosDoPerfil(perfil);
  const disponiveis = TIPOS.filter(tipo => !planos.some(p => p.objetivo === tipo));

  async function salvar(alterar: (atuais: PlanoEstudo[]) => PlanoEstudo[]) {
    const atual = usePerfilStore.getState().perfilAtivo;
    if (!atual || atual.id !== perfil?.id || emCurso.current) return false;
    emCurso.current = true;
    setSalvando(true);
    try {
      await atualizarPerfil({ planosEstudo: alterar(planosDoPerfil(atual)) });
      return true;
    } catch {
      toast.error('Não foi possível salvar o objetivo.');
      return false;
    } finally {
      emCurso.current = false;
      setSalvando(false);
    }
  }

  async function adicionar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!selecionado || !disponiveis.includes(selecionado)) return;
    const novo: PlanoEstudo = { objetivo: selecionado, dias: [], tarefas: [] };
    if (novo.objetivo === 'ti') novo.trilha = 'Full stack';
    if (await salvar(atuais => atuais.some(p => p.objetivo === novo.objetivo) ? atuais : [...atuais, novo])) {
      setSelecionado('');
    }
  }

  return (
    <section id="objetivos-de-estudo" aria-labelledby="titulo-objetivos-de-estudo" className="mb-6 scroll-mt-20 space-y-4 lg:scroll-mt-6">
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="titulo-objetivos-de-estudo" className="flex items-center gap-2 text-xl">
            <Target size={18} className="text-accent" /> Objetivos de estudo
          </h2>
          <p className="mt-1 text-sm text-text-secondary">Combine objetivos e reserve dias da semana para cada um.</p>
        </div>
        {disponiveis.length > 0 && (
          <form onSubmit={adicionar} className="flex flex-wrap items-center gap-2">
            <select aria-label="Tipo de objetivo" className="input w-auto max-w-full" disabled={salvando}
              value={selecionado} onChange={e => setSelecionado(e.target.value as ObjetivoEstudo | '')}>
              <option value="">Escolha o tipo</option>
              {disponiveis.map(tipo => <option key={tipo} value={tipo}>{OBJETIVOS[tipo].nome}</option>)}
            </select>
            <button type="submit" disabled={!selecionado || salvando} className="btn-primary disabled:opacity-50">
              <Plus size={15} /> Adicionar objetivo
            </button>
          </form>
        )}
      </div>
      {planos.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {planos.map(plano => (
            <CartaoObjetivo key={`${perfil.id}-${plano.objetivo}`} plano={plano} salvando={salvando}
              atualizar={alterar => salvar(atuais => atuais.map(p => p.objetivo === plano.objetivo ? alterar(p) : p))} />
          ))}
        </div>
      )}
    </section>
  );
}
