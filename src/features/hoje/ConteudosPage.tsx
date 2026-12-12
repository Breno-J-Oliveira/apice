import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { BookOpen, Award, Monitor, Plus, ChevronRight, Search, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@shared/components/PageHeader';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { cn } from '@shared/lib/utils';
import type { Materia, Subtopico } from '@shared/types';
import { materiaDoPlano, planosDoPerfil } from './objetivosEstudo';
import { ENEM, FUVEST, TI, OBJETIVOS, TRILHAS, materiasDoObjetivo } from './catalogo';

const ICONES = { BookOpen, Award, Monitor, Plus };
const NIVEIS = [['nao_iniciado', 'Não sei'], ['em_andamento', 'Mais ou menos'], ['dominado', 'Já sei']] as const;
const PESOS = [[1, 'Pouco'], [3, 'Normal'], [5, 'Muito']] as const;
type Objetivo = keyof typeof OBJETIVOS;
type Disciplina = { chave: string; nome: string; materia?: Materia; catalogo?: string; origem?: string };
const normalizar = (texto: string) => texto.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
const equivalencia = (nome: string) => normalizar(nome).replace(/^lingua portuguesa$/, 'portugues');
const chip = (ativo: boolean) => cn('chip', ativo && 'chip-on');

function registro(catalogo: Record<string, string>, nome: string) {
  return Object.entries(catalogo).find(([chave]) => equivalencia(chave) === equivalencia(nome))?.[1];
}

function sugestoes(materia: Materia, objetivo?: Objetivo, trilha?: string) {
  const atual = registro(materiasDoObjetivo(objetivo, trilha), materia.nome);
  if (atual && objetivo) return { catalogo: atual, origem: OBJETIVOS[objetivo].nome };
  if (objetivo === 'livre') return {};
  const fontes = objetivo === 'fuvest'
    ? [[FUVEST, 'Fuvest (USP)'], [TI, 'Tecnologia'], [ENEM, 'ENEM']] as const
    : [[TI, 'Tecnologia'], [ENEM, 'ENEM'], [FUVEST, 'Fuvest (USP)']] as const;
  for (const [fonte, origem] of fontes) {
    const catalogo = registro(fonte, materia.nome);
    if (catalogo) return { catalogo, origem };
  }
  return {};
}

export default function ConteudosPage() {
  const { perfilAtivo, atualizarPerfil } = usePerfilStore();
  const { materias, subtopicos, carregando, adicionarMateria, atualizarMateria, adicionarSubtopico, atualizarSubtopico, removerSubtopico } = useMateriasStore();
  const [params, setParams] = useSearchParams();
  const idContextual = params.get('materia');
  const [aberta, setAberta] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [trocando, setTrocando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const alterando = useRef(false);
  const painel = useRef<HTMLElement>(null);

  useEffect(() => {
    setAberta(null);
    setBusca('');
    setTrocando(false);
  }, [idContextual]);

  useEffect(() => {
    if (aberta && !idContextual) painel.current?.focus({ preventScroll: false });
  }, [aberta, idContextual]);

  if (!perfilAtivo) return null;
  const perfilId = perfilAtivo.id;
  const planos = planosDoPerfil(perfilAtivo);
  const obj = (params.get('catalogo') ?? perfilAtivo.objetivo) as Objetivo | undefined;
  const objetivo = obj && Object.prototype.hasOwnProperty.call(OBJETIVOS, obj) ? obj : planos[0]?.objetivo;
  const planoAtual = planos.find(plano => plano.objetivo === objetivo);
  const trilha = planoAtual?.trilha ?? (objetivo === perfilAtivo.objetivo ? perfilAtivo.trilha : undefined);
  const catalogo = materiasDoObjetivo(objetivo, trilha);
  const abrirCatalogo = (novo: Objetivo) => {
    setParams({ catalogo: novo });
    setAberta(null);
    setBusca('');
    setTrocando(false);
  };
  const minhas = materias.filter(m => m.perfilId === perfilId);
  const contextual = idContextual ? minhas.find(m => m.id === idContextual) : undefined;
  const planoContextual = contextual
    ? planos.find(plano => plano.objetivo === objetivo && materiaDoPlano(contextual, plano))
      ?? planos.find(plano => materiaDoPlano(contextual, plano))
    : undefined;
  const voltar = contextual ? `/materias?materia=${encodeURIComponent(contextual.id)}` : '/materias';
  const atuais = (materia?: Materia) => subtopicos.filter(s => s.materiaId === materia?.id);
  const termos = normalizar(busca);

  const catalogadas: Disciplina[] = Object.entries(catalogo).map(([nome, assuntos]) => {
    const materia = minhas.find(m => normalizar(m.nome) === normalizar(nome))
      ?? minhas.find(m => equivalencia(m.nome) === equivalencia(nome));
    return { chave: nome, nome: materia?.nome ?? nome, materia, catalogo: assuntos };
  });
  const extras: Disciplina[] = minhas
    .filter(m => !m.arquivada && (m.objetivoEstudo === objetivo || (objetivo === 'livre' && !m.objetivoEstudo)) && !catalogadas.some(d => d.materia?.id === m.id))
    .filter(m => objetivo === 'livre' || !m.padrao || atuais(m).length > 0)
    .map(m => ({ chave: m.id, nome: m.nome, materia: m }));
  const disciplinas = contextual
    ? [{ chave: contextual.id, nome: contextual.nome, materia: contextual, ...sugestoes(contextual, planoContextual?.objetivo ?? contextual.objetivoEstudo ?? objetivo, planoContextual?.trilha ?? trilha) }]
    : [...catalogadas, ...extras];
  const topicos = (d: Disciplina) => {
    const lista = new Map<string, string>();
    for (const t of d.catalogo?.split('|') ?? []) lista.set(normalizar(t), t);
    for (const t of atuais(d.materia)) lista.set(normalizar(t.nome), t.nome);
    return [...lista.values()];
  };
  const visiveis = disciplinas.filter(d => !termos || normalizar(d.nome).includes(termos) || topicos(d).some(t => normalizar(t).includes(termos)));
  const ativa = contextual ? disciplinas[0] : visiveis.find(d => d.chave === aberta) ?? (termos ? visiveis[0] : undefined);

  const alterar = async (op: () => Promise<void>) => {
    if (alterando.current) return;
    alterando.current = true;
    setOcupado(true);
    try {
      await op();
    } catch {
      toast.error('Não foi possível salvar a alteração.');
    } finally {
      alterando.current = false;
      setOcupado(false);
    }
  };

  const garantir = async (d: Disciplina) => d.materia
    ?? useMateriasStore.getState().materias.find(m => m.perfilId === perfilId && equivalencia(m.nome) === equivalencia(d.nome))
    ?? adicionarMateria({ perfilId, nome: d.nome, area: 'livre', cor: '#C4A882', icone: 'book-open', metaSemanalMinutos: 120, pesoPrioridade: 3, arquivada: false });

  const incluir = async (d: Disciplina, nomes: string[]) => {
    const materia = await garantir(d);
    const existentes = new Set(useMateriasStore.getState().subtopicos
      .filter(s => s.materiaId === materia.id).map(s => normalizar(s.nome)));
    for (const nome of nomes) {
      const chave = normalizar(nome);
      if (existentes.has(chave)) continue;
      await adicionarSubtopico({ materiaId: materia.id, nome, status: 'nao_iniciado' });
      existentes.add(chave);
    }
  };

  if (idContextual && !contextual) {
    return (
      <div className="page-container">
        <PageHeader titulo="Adicionar conteúdo" />
        <p className="text-text-secondary">{carregando ? 'Carregando a matéria…' : 'Esta matéria não foi encontrada no perfil atual.'}</p>
        <Link to="/materias" className="btn-outline mt-4">Voltar para Matérias</Link>
      </div>
    );
  }

  if (!contextual && (!objetivo || trocando)) {
    const escolher = (obj: Objetivo, trilha?: string) => alterar(async () => {
      const anterior = planos.find(plano => plano.objetivo === obj);
      const plano = anterior ? { ...anterior, trilha } : { objetivo: obj, trilha, dias: [], tarefas: [] };
      const atualizados = anterior ? planos.map(item => item.objetivo === obj ? plano : item) : [...planos, plano];
      await atualizarPerfil({ objetivo: obj, trilha, planosEstudo: atualizados });
      abrirCatalogo(obj);
    });
    return (
      <div className="page-container max-w-screen-xl">
        <PageHeader titulo="Para que você estuda?" subtitulo="Adicione os catálogos ao mesmo perfil. Você pode estudar mais de um objetivo."
          acao={trocando && <button className="btn-outline" onClick={() => setTrocando(false)}>Voltar</button>} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(OBJETIVOS) as Objetivo[]).map(key => {
            const opcao = OBJETIVOS[key];
            const Icone = ICONES[opcao.icone];
            return (
              <article key={key} className="card flex flex-col items-start gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-accent/10 text-accent"><Icone size={18} /></span>
                <h2 className="font-serif text-xl font-semibold">{opcao.nome}</h2>
                <p className="text-sm text-text-secondary">{opcao.desc}</p>
                {key === 'ti' ? (
                  <div className="flex flex-wrap gap-2">{Object.keys(TRILHAS).map(t => (
                    <button key={t} className="chip hover:bg-bg-hover" onClick={() => escolher(key, t)} disabled={ocupado}>{t}</button>
                  ))}</div>
                ) : <button className="btn-outline mt-auto" onClick={() => escolher(key)} disabled={ocupado}>Escolher {opcao.nome}</button>}
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  const nomesAtivos = ativa ? topicos(ativa) : [];
  const listaAtiva = ativa && termos && !normalizar(ativa.nome).includes(termos)
    ? nomesAtivos.filter(t => normalizar(t).includes(termos)) : nomesAtivos;
  const selecionados = atuais(ativa?.materia);
  const nomesVisiveis = new Set(listaAtiva.map(normalizar));
  const selecionadosVisiveis = selecionados.filter(s => nomesVisiveis.has(normalizar(s.nome)));

  return (
    <div className="page-container max-w-screen-xl">
      {contextual && <Link to={voltar} className="mb-3 inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
        <ChevronRight size={12} className="rotate-180" /> Voltar para Matérias
      </Link>}
      <PageHeader
        titulo={contextual ? 'Adicionar conteúdo' : 'Conteúdos'}
        subtitulo={contextual ? contextual.nome : [objetivo && OBJETIVOS[objetivo].nome, objetivo === 'ti' && trilha, subtopicos.length + ' no plano'].filter(Boolean).join(' · ')}
      />
      {!contextual && <nav aria-label="Catálogos do perfil" className="mb-4 flex flex-wrap items-center gap-2">
        {planos.map(plano => (
          <button key={plano.objetivo} type="button" className={chip(plano.objetivo === objetivo)} aria-pressed={plano.objetivo === objetivo}
            onClick={() => abrirCatalogo(plano.objetivo)}>
            {OBJETIVOS[plano.objetivo].nome}{plano.concluido ? ' · concluído' : ''}
          </button>
        ))}
        <Link className="btn-ghost" to="/semana?secao=objetivos">Organizar dias e metas</Link>
      </nav>}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="relative min-w-48 flex-1 sm:max-w-xl">
          <Search size={16} className="pointer-events-none absolute left-3 top-3 text-text-muted" />
          <input aria-label="Buscar assunto ou matéria" className="input pl-9" placeholder="Buscar assunto (ex.: Era Vargas)" value={busca} onChange={e => setBusca(e.target.value)} />
        </label>
        {!contextual && <button className="btn-outline" onClick={() => setTrocando(true)}>{objetivo === 'ti' ? 'Adicionar catálogo ou mudar trilha' : 'Adicionar catálogo'}</button>}
        {!contextual && objetivo === 'livre' && <Link to="/materias" className="btn-primary"><Plus size={13} /> Nova matéria</Link>}
      </div>
      {!contextual && objetivo === 'fuvest' && (
        <p className="mb-5 max-w-3xl text-sm text-text-secondary">Baseado no programa oficial da Fuvest 2027. O programa das próximas edições pode mudar.</p>
      )}

      {!contextual && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {visiveis.map(d => {
            const total = topicos(d).length;
            const doPlano = atuais(d.materia).length;
            const aberta = ativa?.chave === d.chave;
            return (
              <button type="button" key={d.chave} aria-expanded={aberta} aria-controls="assuntos-materia"
                className={cn('card-hover flex min-w-0 flex-col items-start gap-3 !p-3 text-left sm:!p-4', aberta && '!border-accent')}
                onClick={() => setAberta(aberta && !termos ? null : d.chave)}>
                <span className="flex w-full items-center justify-between">
                  <span className="grid size-9 place-items-center rounded-xl bg-accent/10 text-accent"><BookOpen size={15} /></span>
                  <ChevronRight size={12} className={cn('text-text-muted', aberta && 'rotate-90')} />
                </span>
                <span className="break-words font-serif text-base font-semibold text-text-primary sm:text-lg">{d.nome}</span>
                <span className="mt-auto text-xs text-text-secondary">{doPlano} de {total} no plano</span>
                {total > 0 && <span className="h-1 w-full overflow-hidden rounded-full bg-bg-hover" aria-hidden="true">
                  <span className="block h-full bg-accent" style={{ width: `${Math.min(100, 100 * doPlano / total)}%` }} />
                </span>}
              </button>
            );
          })}
        </div>
      )}
      {!contextual && visiveis.length === 0 && <div className="card text-text-secondary">
        {termos ? 'Nenhuma matéria ou assunto corresponde à busca.' : 'Crie uma matéria para organizar seus assuntos.'}
      </div>}

      {ativa && (
        <section id="assuntos-materia" ref={painel} tabIndex={-1} aria-labelledby="assuntos-titulo" className="card scroll-mt-5">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="assuntos-titulo" className="font-serif text-2xl font-semibold text-text-primary">{ativa.nome}</h2>
              <p className="mt-1 text-sm text-text-secondary">{[selecionados.length + ' no plano', ativa.origem].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-outline" onClick={() => alterar(() => incluir(ativa, nomesAtivos))} disabled={ocupado || nomesAtivos.length === 0}>Selecionar todos</button>
              <button className="btn-ghost" onClick={() => alterar(async () => {
                for (const s of selecionadosVisiveis) await removerSubtopico(s.id);
              })} disabled={ocupado || selecionadosVisiveis.length === 0}>Limpar</button>
            </div>
          </div>
          <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={e => {
            e.preventDefault();
            const form = e.currentTarget;
            const nome = String(new FormData(form).get('nome') ?? '').trim();
            if (!nome) return;
            void alterar(async () => { await incluir(ativa, [nome]); form.reset(); setBusca(''); });
          }}>
            <label className="min-w-48 flex-1 sm:max-w-lg">
              <span className="mb-1.5 block text-sm font-medium text-text-primary">Assunto personalizado</span>
              <input name="nome" className="input" placeholder="Ex.: revisão de exercícios" required maxLength={140} disabled={ocupado} />
            </label>
            <button type="submit" className="btn-primary" disabled={ocupado}><Plus size={13} /> Adicionar assunto</button>
          </form>
          <fieldset className="mb-5 flex flex-wrap items-center gap-2 border-t border-border-light pt-4" disabled={ocupado}>
            <span className="mr-2 text-sm text-text-secondary">Peso da matéria</span>
            {PESOS.map(([v, l]) => (
              <button key={v} className={chip((ativa.materia?.pesoPrioridade ?? 3) === v)} aria-pressed={(ativa.materia?.pesoPrioridade ?? 3) === v}
                onClick={() => alterar(async () => atualizarMateria((await garantir(ativa)).id, { pesoPrioridade: v }))}>{l}</button>
            ))}
          </fieldset>

          {listaAtiva.length === 0 && <p className="text-sm text-text-secondary">
            {termos ? 'Nenhum assunto desta matéria corresponde à busca.' : 'Adicione um assunto personalizado para começar.'}
          </p>}
          <div className="grid gap-2 lg:grid-cols-2">
            {listaAtiva.map(t => {
              const salvo = selecionados.find(s => normalizar(s.nome) === normalizar(t));
              return (
                <div key={t} className={cn('flex min-w-0 flex-wrap items-center gap-2 rounded-xl border p-2.5', salvo ? 'border-accent/50 bg-accent/5' : 'border-border-light')}>
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm text-text-primary">
                    <input type="checkbox" className="size-4 shrink-0 accent-accent" checked={!!salvo} disabled={ocupado}
                      onChange={() => alterar(() => salvo ? removerSubtopico(salvo.id) : incluir(ativa, [t]))} />
                    <span className="break-words">{t}</span>
                  </label>
                  {salvo && <select className="rounded-lg border border-border-light bg-bg-card px-2 py-1.5 text-xs text-text-primary"
                    value={salvo.status} aria-label={`Nível: ${t}`} disabled={ocupado}
                    onChange={e => {
                      const status = e.target.value as Subtopico['status'];
                      void alterar(() => atualizarSubtopico(salvo.id, { status }));
                    }}>
                    {NIVEIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>}
                </div>
              );
            })}
          </div>
          {contextual && <Link to={voltar} className="btn-outline mt-5"><CheckCircle2 size={15} /> Concluir e voltar para Matérias</Link>}
        </section>
      )}
    </div>
  );
}
