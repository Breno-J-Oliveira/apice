import { useEffect, useState } from 'react';
import { PageHeader } from '@shared/components/PageHeader';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { useSessoesStore } from '@shared/stores/useSessoesStore';

const campo = 'w-full rounded-xl bg-bg-hover px-3 py-2 text-sm';

export default function RevisarPage() {
  const p = usePerfilStore(s => s.perfilAtivo);
  const materias = useMateriasStore(s => s.materias).filter(m => !m.arquivada);
  const { flashcards, adicionarFlashcard, revisarFlashcard, removerFlashcard } = useSessoesStore();
  const [virado, setVirado] = useState(false);
  const [erro, setErro] = useState(false);
  const [novo, setNovo] = useState({ materiaId: '', frente: '', verso: '' });
  const fila = flashcards.filter(f => new Date(f.proximaRevisao) <= new Date());
  const c = fila[0];
  const materiaId = novo.materiaId || materias[0]?.id;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!c || ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === ' ') { e.preventDefault(); setVirado(true); }
      else if (virado && '123'.includes(e.key) && e.key) responder(([1, 3, 5] as const)[+e.key - 1]);
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const responder = async (q: 1 | 3 | 5) => { setVirado(false); await revisarFlashcard(c.id, q); };
  const criar = async () => {
    if (!p || !materiaId || !novo.frente.trim() || !novo.verso.trim()) return;
    await adicionarFlashcard({ perfilId: p.id, materiaId, frente: (erro ? 'Erro: ' : '') + novo.frente.trim(), verso: novo.verso.trim() });
    setNovo({ materiaId, frente: '', verso: '' });
  };

  return (
    <div className="page-container workspace-page">
      <PageHeader titulo="Revisar hoje" subtitulo={`${fila.length} na fila · ${flashcards.length} no total · revisão não é bloqueada`} />
      <div className="workspace-columns items-start">
        <section className="min-w-0 space-y-5" aria-label="Fila de revisão">
      {c ? (
        <div className="card p-6 text-center space-y-4">
          <p className="text-xs text-text-muted">{materias.find(m => m.id === c.materiaId)?.nome}</p>
          <p className="font-serif text-xl whitespace-pre-wrap">{c.frente}</p>
          {virado ? (
            <>
              <p className="border-t border-border-light pt-4 whitespace-pre-wrap">{c.verso}</p>
              <div className="flex justify-center gap-2 flex-wrap">
                <button className="btn-primary" onClick={() => responder(1)}>Errei</button>
                <button className="btn-primary" onClick={() => responder(3)}>Difícil</button>
                <button className="btn-primary" onClick={() => responder(5)}>Fácil</button>
              </div>
              <button className="text-xs text-text-muted underline" onClick={() => { setVirado(false); removerFlashcard(c.id); }}>Apagar cartão</button>
            </>
          ) : <button className="btn-primary" onClick={() => setVirado(true)}>Mostrar resposta</button>}
        </div>
      ) : <div className="card p-6 text-center">Nada para revisar agora.</div>}
      {flashcards.some(f => f.frente.startsWith('Erro: ')) && <div className="card p-4 text-sm"><h3 className="font-serif text-lg mb-2">Caderno de erros</h3>
        {flashcards.filter(f => f.frente.startsWith('Erro: ')).map(f => <p key={f.id} className="border-t border-border-light py-1">{f.frente.slice(6)} <span className="text-text-muted">— {f.verso}</span></p>)}</div>}
        </section>
      <div className="card min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2"><button className={`chip ${!erro ? 'chip-on' : ''}`} onClick={() => setErro(false)}>Novo cartão</button>
          <button className={`chip ${erro ? 'chip-on' : ''}`} onClick={() => setErro(true)}>Registrar erro de questão</button></div>
        <select className={campo} value={materiaId} onChange={e => setNovo({ ...novo, materiaId: e.target.value })}>
          {materias.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
        <textarea className={campo} placeholder={erro ? "Qual era a questão ou o assunto?" : "Pergunta"} value={novo.frente} onChange={e => setNovo({ ...novo, frente: e.target.value })} />
        <textarea className={campo} placeholder={erro ? "A resposta certa e por que eu errei" : "Resposta"} value={novo.verso} onChange={e => setNovo({ ...novo, verso: e.target.value })} />
        <button className="btn-primary" onClick={criar}>Salvar cartão</button>
      </div>
      </div>
    </div>
  );
}
