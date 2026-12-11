import { useState } from 'react';
import { PageHeader } from '@shared/components/PageHeader';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { OBJETIVOS, TRILHAS, materiasDoObjetivo } from './catalogo';
import { BookOpen, Award, Monitor, Plus, ChevronDown, ChevronUp, Search } from 'lucide-react';

const ICONES = { BookOpen, Award, Monitor, Plus };
const NIVEIS = [['nao_iniciado', 'Não sei'], ['em_andamento', 'Mais ou menos'], ['dominado', 'Já sei']] as const;
const PESOS = [[1, 'Pouco'], [3, 'Normal'], [5, 'Muito']] as const;
const igual = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const chip = (on: boolean) => `chip ${on ? 'chip-on' : ''}`;

export default function ConteudosPage() {
  const { perfilAtivo: p, atualizarPerfil } = usePerfilStore();
  const { materias, subtopicos, adicionarMateria, atualizarMateria, adicionarSubtopico, atualizarSubtopico, removerSubtopico } = useMateriasStore();
  const [aberta, setAberta] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [trocando, setTrocando] = useState(false);
  if (!p) return null;

  const obj = p.objetivo as keyof typeof OBJETIVOS | undefined;
  const catalogo = materiasDoObjetivo(obj, p.trilha);
  const idDe = (nome: string) => useMateriasStore.getState().materias.find(m => igual(m.nome, nome))?.id;
  const garantir = async (nome: string) => {
    if (!idDe(nome)) await adicionarMateria({ perfilId: p.id, nome, area: 'livre', cor: '#C4A882', icone: 'book-open', metaSemanalMinutos: 120, pesoPrioridade: 3, arquivada: false });
    return idDe(nome)!;
  };
  const meusDe = (nome: string) => subtopicos.filter(s => s.materiaId === idDe(nome));
  const marcar = async (nome: string, topico: string, status: typeof NIVEIS[number][0]) => {
    const t = meusDe(nome).find(s => igual(s.nome, topico));
    if (t?.status === status) await removerSubtopico(t.id);
    else if (t) await atualizarSubtopico(t.id, { status });
    else await adicionarSubtopico({ materiaId: await garantir(nome), nome: topico, status });
  };
  const todos = async (nome: string, lista: string[]) => {
    for (const t of lista) if (!meusDe(nome).some(s => igual(s.nome, t))) await adicionarSubtopico({ materiaId: await garantir(nome), nome: t, status: 'nao_iniciado' });
  };
  const limpar = async (nome: string) => { for (const s of meusDe(nome)) await removerSubtopico(s.id); };
  const escolher = (objetivo: string, trilha?: string) => { atualizarPerfil({ objetivo, trilha }); setTrocando(false); };

  if (!obj || trocando) {
    return (
      <div className="page-container max-w-3xl space-y-4">
        <PageHeader titulo="Para que você estuda?" subtitulo="Escolha um objetivo. Você pode trocar depois sem perder nada." />
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(OBJETIVOS) as (keyof typeof OBJETIVOS)[]).map(k => {
            const I = ICONES[OBJETIVOS[k].icone];
            return (
              <button key={k} className="card p-5 text-left flex gap-4 items-start" onClick={() => k !== 'ti' && escolher(k)}>
                <I size={22} className="mt-1" />
                <span><span className="block font-serif text-xl">{OBJETIVOS[k].nome}</span><span className="text-sm text-text-muted">{OBJETIVOS[k].desc}</span>
                  {k === 'ti' && <span className="mt-3 flex flex-wrap gap-2">{Object.keys(TRILHAS).map(t => <span key={t} role="button" className="chip" onClick={e => { e.stopPropagation(); escolher('ti', t); }}>{t}</span>)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const nomes = obj === 'livre' ? [...new Set(materias.filter(m => !m.arquivada).map(m => m.nome))] : Object.keys(catalogo);
  const total = subtopicos.length;
  return (
    <div className="page-container max-w-3xl space-y-4">
      <PageHeader titulo="Conteúdos" subtitulo={`${OBJETIVOS[obj].nome}${p.trilha && obj === 'ti' ? ' · ' + p.trilha : ''} · ${total} assunto(s) no seu plano`} />
      {obj === 'fuvest' && <p className="card p-3 text-xs text-text-muted">Base: programa oficial da Fuvest 2027 (provas de nov. e dez. de 2026). O programa da próxima edição pode mudar; confira em fuvest.br.</p>}
      <div className="flex gap-2">
        <label className="flex-1 flex items-center gap-2 card px-3"><Search size={16} />
          <input className="w-full py-3 text-sm bg-transparent" placeholder="Buscar assunto (ex.: Era Vargas)" value={busca} onChange={e => setBusca(e.target.value)} /></label>
        <button className="btn-primary" onClick={() => setTrocando(true)}>Trocar objetivo</button>
      </div>
      {obj === 'livre' && <input className="card w-full px-4 py-3 text-sm" placeholder="Nova matéria: digite e aperte Enter"
        onKeyDown={async e => { const el = e.currentTarget, v = el.value.trim(); if (e.key === 'Enter' && v) { el.value = ''; await garantir(v); } }} />}
      {nomes.map(nome => {
        const lista = [...new Set([...(catalogo[nome]?.split('|') ?? []), ...meusDe(nome).map(s => s.nome)])];
        const vis = busca ? lista.filter(t => t.toLowerCase().includes(busca.toLowerCase())) : lista;
        if (busca && !vis.length) return null;
        const meus = meusDe(nome), open = aberta === nome || !!busca;
        const mat = materias.find(m => igual(m.nome, nome));
        return (
          <div key={nome} className="card overflow-hidden">
            <button className="w-full p-4 flex items-center justify-between" onClick={() => setAberta(open ? null : nome)}>
              <span className="font-serif text-lg">{nome}</span>
              <span className="flex items-center gap-3 text-xs text-text-muted">{meus.length}/{lista.length}{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
            </button>
            {open && <div className="px-4 pb-4">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-xs text-text-muted">Peso da matéria:</span>
                {PESOS.map(([v, l]) => <button key={v} className={chip(mat?.pesoPrioridade === v)} onClick={async () => atualizarMateria(await garantir(nome), { pesoPrioridade: v })}>{l}</button>)}
                <button className="chip" onClick={() => todos(nome, lista)}>Selecionar todos</button>
                <button className="chip" onClick={() => limpar(nome)}>Limpar</button>
              </div>
              {vis.map(t => {
                const m = meus.find(s => igual(s.nome, t));
                return (
                  <div key={t} className="flex flex-wrap items-center justify-between gap-2 py-2 border-t border-border-light">
                    <button className="text-sm text-left flex-1 min-w-[10rem]" onClick={() => m ? removerSubtopico(m.id) : marcar(nome, t, 'nao_iniciado')}>
                      <span className={`inline-block w-4 h-4 mr-2 align-middle rounded border ${m ? 'bg-accent border-accent' : ''}`} />{t}
                    </button>
                    {m && <div className="flex gap-1">{NIVEIS.map(([v, l]) => <button key={v} className={chip(m.status === v)} onClick={() => marcar(nome, t, v)}>{l}</button>)}</div>}
                  </div>
                );
              })}
              <input className="mt-3 w-full rounded-xl bg-bg-hover px-3 py-2 text-sm" placeholder="Adicionar outro assunto e apertar Enter"
                onKeyDown={async e => { const el = e.currentTarget, v = el.value.trim(); if (e.key === 'Enter' && v) { el.value = ''; await marcar(nome, v, 'nao_iniciado'); } }} />
            </div>}
          </div>
        );
      })}
    </div>
  );
}
