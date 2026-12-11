import { useEffect, useState } from 'react';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { useSessoesStore } from '@shared/stores/useSessoesStore';
import type { SessaoEstudo } from '@shared/types';

const NIVEIS = [['nao_iniciado', 'Não sei'], ['em_andamento', 'Mais ou menos'], ['dominado', 'Já sei']] as const;

/** Depois de cada sessão: nível do assunto + uma pergunta para fixar (recordação ativa). */
export default function PosSessao() {
  const p = usePerfilStore(s => s.perfilAtivo);
  const { materias, subtopicos, atualizarSubtopico } = useMateriasStore();
  const { ultimaSessaoRegistrada, adicionarFlashcard } = useSessoesStore();
  const [s, setS] = useState<SessaoEstudo | null>(null);
  const [assunto, setAssunto] = useState('');
  const [f, setF] = useState({ frente: '', verso: '' });

  useEffect(() => {
    if (!ultimaSessaoRegistrada || ultimaSessaoRegistrada.perfilId !== p?.id) {
      setS(null);
      return;
    }
    if (ultimaSessaoRegistrada.duracaoRealMinutos < 5) return;
    setS(ultimaSessaoRegistrada);
    setAssunto(ultimaSessaoRegistrada.subtopicoId ?? '');
    setF({ frente: '', verso: '' });
  }, [ultimaSessaoRegistrada, p?.id]);

  if (!s || !p) return null;
  const lista = subtopicos.filter(t => t.materiaId === s.materiaId);
  const salvar = async (nivel?: typeof NIVEIS[number][0]) => {
    if (nivel && assunto) await atualizarSubtopico(assunto, { status: nivel });
    if (f.frente.trim() && f.verso.trim()) await adicionarFlashcard({ perfilId: p.id, materiaId: s.materiaId, frente: f.frente.trim(), verso: f.verso.trim() });
    setS(null);
  };
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
      <div className="card bg-bg-card p-5 w-full max-w-md space-y-3">
        <h2 className="font-serif text-xl">Boa! Fixe o que você estudou</h2>
        <p className="text-xs text-text-muted">{materias.find(m => m.id === s.materiaId)?.nome} · {s.duracaoMinutos} min</p>
        {lista.length > 0 && <select className="w-full rounded-xl bg-bg-hover px-3 py-2 text-sm" value={assunto} onChange={e => setAssunto(e.target.value)}>
          <option value="">Qual assunto você estudou?</option>{lista.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>}
        <input className="w-full rounded-xl bg-bg-hover px-3 py-2 text-sm" placeholder="Uma pergunta sobre o que viu" value={f.frente} onChange={e => setF({ ...f, frente: e.target.value })} />
        <input className="w-full rounded-xl bg-bg-hover px-3 py-2 text-sm" placeholder="A resposta, com suas palavras" value={f.verso} onChange={e => setF({ ...f, verso: e.target.value })} />
        <p className="text-xs text-text-muted">Como você se sente neste assunto agora?</p>
        <div className="flex flex-wrap gap-2">{NIVEIS.map(([v, l]) => <button key={v} className="chip" disabled={!assunto} onClick={() => salvar(v)}>{l}</button>)}</div>
        <div className="flex justify-between pt-2"><button className="text-sm underline text-text-muted" onClick={() => setS(null)}>Pular</button>
          <button className="btn-primary" onClick={() => salvar()}>Salvar cartão</button></div>
      </div>
    </div>
  );
}
