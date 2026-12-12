import { useEffect, useRef, useState } from 'react';
import { lerHistoricoProvas, salvarHistoricoProvas } from '@shared/lib/historicoProvas';
import { PageHeader } from '@shared/components/PageHeader';

const MODELOS: Record<string, [string, number, number]> = {
  fuvest: ['Fuvest 1ª fase', 80, 300], enem1: ['ENEM dia 1', 90, 330], enem2: ['ENEM dia 2', 90, 300], livre: ['Meu simulado', 40, 120],
};
const mmss = (s: number) => `${Math.floor(Math.abs(s) / 3600)}:${String(Math.floor(Math.abs(s) % 3600 / 60)).padStart(2, '0')}:${String(Math.abs(s) % 60).padStart(2, '0')}`;

export default function ProvaPage() {
  const [m, setM] = useState('fuvest');
  const [[, n0, min0], setCustom] = [MODELOS[m], () => {}];
  const [n, setN] = useState(n0), [min, setMin] = useState(min0);
  const [inicio, setInicio] = useState<number | null>(null);
  const [feitas, setFeitas] = useState(0), [duvidas, setDuvidas] = useState(0);
  const [agora, setAgora] = useState(Date.now());
  const [fim, setFim] = useState(false), [acertos, setAcertos] = useState('');
  const [lista, setLista] = useState(lerHistoricoProvas);
  const trava = useRef<any>(null);

  useEffect(() => { setN(MODELOS[m][1]); setMin(MODELOS[m][2]); }, [m]);
  useEffect(() => { if (inicio === null) return; const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, [inicio]);
  useEffect(() => {
    if (inicio === null) { trava.current?.release?.(); return; }
    (navigator as any).wakeLock?.request('screen').then((w: any) => (trava.current = w)).catch(() => {});
    return () => trava.current?.release?.();
  }, [inicio]);

  const decorrido = inicio ? Math.floor((agora - inicio) / 1000) : 0;
  const resta = min * 60 - decorrido;
  const ideal = (min * 60 / n) * feitas;
  const folga = Math.round(ideal - decorrido);
  const terminar = () => {
    const r = { data: new Date().toISOString(), modelo: MODELOS[m][0], n, feitas, duvidas, minutos: Math.round(decorrido / 60), acertos: +acertos || 0 };
    const nova = [r, ...lerHistoricoProvas()].slice(0, 30); salvarHistoricoProvas(nova); setLista(nova);
    setInicio(null); setFim(false); setFeitas(0); setDuvidas(0); setAcertos('');
  };

  return (
    <div className="page-container workspace-page">
      <PageHeader titulo="Prova cronometrada" subtitulo="Resolva uma prova no papel e use o app como relógio e controle de ritmo" />
      <div className="workspace-columns items-start">
      {inicio === null ? (
        <div className="card p-5 space-y-3">
          <div className="flex flex-wrap gap-2">{Object.entries(MODELOS).map(([k, v]) => <button key={k} className={`chip ${m === k ? 'chip-on' : ''}`} onClick={() => setM(k)}>{v[0]}</button>)}</div>
          <div className="flex flex-wrap gap-3 text-sm items-center">
            <label>Questões <input type="number" className="w-20 rounded-xl bg-bg-hover px-2 py-1" value={n} onChange={e => setN(+e.target.value || 1)} /></label>
            <label>Minutos <input type="number" className="w-20 rounded-xl bg-bg-hover px-2 py-1" value={min} onChange={e => setMin(+e.target.value || 1)} /></label>
          </div>
          <p className="text-xs text-text-muted">Ritmo ideal: {(min / n).toFixed(1)} min por questão.</p>
          <button className="btn-primary" onClick={() => { setInicio(Date.now()); setAgora(Date.now()); }}>Começar prova</button>
        </div>
      ) : (
        <div className="card p-6 text-center space-y-3">
          <p className="font-serif text-5xl sm:text-6xl tabular-nums">{resta >= 0 ? mmss(resta) : '-' + mmss(resta)}</p>
          <p className="text-sm">{feitas}/{n} questões · {duvidas} em dúvida</p>
          <p className={`text-sm ${folga >= 0 ? '' : 'text-red-600'}`}>{folga >= 0 ? `Você está ${Math.floor(folga / 60)} min adiantado` : `Você está ${Math.ceil(-folga / 60)} min atrasado: acelere`}</p>
          <div className="flex justify-center gap-2 flex-wrap">
            <button className="btn-primary" onClick={() => setFeitas(f => Math.min(n, f + 1))}>Fiz mais uma</button>
            <button className="chip" onClick={() => setDuvidas(d => d + 1)}>Marcar dúvida</button>
            <button className="chip" onClick={() => setFeitas(f => Math.max(0, f - 1))}>Desfazer</button>
          </div>
          {fim ? <div className="space-y-2"><input type="number" className="rounded-xl bg-bg-hover px-3 py-2 text-sm" placeholder="Quantas você acertou?" value={acertos} onChange={e => setAcertos(e.target.value)} />
            <div><button className="btn-primary" onClick={terminar}>Salvar resultado</button></div>
            <p className="text-xs text-text-muted">Erros? Registre cada um em Revisar: ele volta na revisão espaçada.</p></div>
            : <button className="text-sm underline text-text-muted" onClick={() => setFim(true)}>Terminar</button>}
        </div>
      )}
      <aside className="card min-w-0 text-sm"><h3 className="font-serif text-lg mb-2">Histórico</h3>
        {lista.length === 0 && <p className="text-text-muted">Nenhuma prova concluída ainda.</p>}
        {lista.map((r, i) => <p key={i} className="flex flex-wrap justify-between gap-2 border-t border-border-light py-1"><span>{new Date(r.data).toLocaleDateString('pt-BR')} · {r.modelo}</span><span>{r.acertos}/{r.n} · {r.minutos} min</span></p>)}</aside>
      </div>
    </div>
  );
}
