import { intensidadeMateria, planosDoPerfil, podePlanejarMateria } from './objetivosEstudo';
import { OBJETIVOS } from './catalogo';
import { ArrowRight, CheckCircle2, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@shared/components/PageHeader';
import { usePerfilStore } from '@shared/stores/usePerfilStore';
import { useMateriasStore } from '@shared/stores/useMateriasStore';
import { useSessoesStore } from '@shared/stores/useSessoesStore';
import { getAnoSemanaIso } from '@core/engines/metaEngine';
import { materiaBloqueada } from '@shared/lib/rodizio';
import { formatarMinutos } from '@shared/lib/utils';

export default function HojePage() {
  const ir = useNavigate();
  const p = usePerfilStore(s => s.perfilAtivo);
  const atualizarPerfil = usePerfilStore(s => s.atualizarPerfil);
  const { materias, subtopicos } = useMateriasStore();
  const { planejamento, sessoes, flashcards } = useSessoesStore();
  if (!p) return null;
  const agora = new Date();
  const semana = getAnoSemanaIso(agora, p.diaInicioSemana);
  const anterior = getAnoSemanaIso(new Date(+agora - 7 * 86400000), p.diaInicioSemana);
  const nome = (id: string) => materias.find(m => m.id === id)?.nome ?? 'Matéria';
  const blocos = planejamento.filter(b => b.semanaIso === semana && b.diaSemana === agora.getDay());
  const daSemana = sessoes.filter(s => s.semanaIso === semana);
  const feitas = [...new Set(daSemana.map(s => s.materiaId))];
  const liberadas = [...new Set(sessoes.filter(s => s.semanaIso === anterior).map(s => s.materiaId))].filter(id => !feitas.includes(id));
  const minutos = (id?: string) => daSemana.filter(s => !id || s.materiaId === id).reduce((a, s) => a + s.duracaoMinutos, 0);
  const revisar = flashcards.filter(f => new Date(f.proximaRevisao) <= agora).length;
  const fimDeSemana = [0, 6].includes(agora.getDay());

  const nota = (id: string) => {
    const t = subtopicos.filter(x => x.materiaId === id);
    const falta = t.length ? t.reduce((a, x) => a + (x.status === 'nao_iniciado' ? 2 : x.status === 'em_andamento' ? 1 : 0), 0) / t.length : 1;
    return (materias.find(m => m.id === id)?.pesoPrioridade ?? 3) * (1 + falta);
  };
  const planos = planosDoPerfil(p).filter(plano => !plano.concluido);
  const reservaDeHoje = planos.find(plano => plano.dias.includes(agora.getDay()));
  const destinoAlternativo = reservaDeHoje ? `/conteudos?catalogo=${reservaDeHoje.objetivo}` : '/semana?secao=objetivos';
  const elegiveis = materias.filter(m => !m.arquivada && podePlanejarMateria(p, m, agora));
  const idsElegiveis = new Set(elegiveis.map(m => m.id));
  const livres = elegiveis.filter(m => !materiaBloqueada(m.id))
    .sort((a, b) => nota(b.id) * intensidadeMateria(p, b, agora) - nota(a.id) * intensidadeMateria(p, a, agora));
  const proximoBloco = blocos.find(b => idsElegiveis.has(b.materiaId) && !materiaBloqueada(b.materiaId));
  const proxima = proximoBloco?.materiaId ?? livres[0]?.id;
  const materiaSugerida = livres.find(m => m.id === proxima);
  const duracaoSugerida = proximoBloco?.duracaoEstimadaMinutos
    ?? (materiaSugerida ? Math.round(25 * intensidadeMateria(p, materiaSugerida, agora)) : 25);
  const emRetaFinal = materiaSugerida && intensidadeMateria(p, materiaSugerida, agora) > 1;
  const assunto = subtopicos.find(x => x.materiaId === proxima && x.status === 'nao_iniciado') ?? subtopicos.find(x => x.materiaId === proxima && x.status === 'em_andamento');
  const dias = new Set(daSemana.map(x => new Date(x.timestampInicio).toDateString())).size;

  const meta = p.metaSemanalMin ?? 600, feito = minutos();
  const dia = (t: string | number) => new Date(t).toDateString();
  const dd = new Set(sessoes.map(x => dia(x.timestampInicio)));
  let sequencia = 0;
  for (let d = dd.has(dia(Date.now())) ? Date.now() : Date.now() - 86400000; dd.has(dia(d)); d -= 86400000) sequencia++;
  const ultima = (id: string) => Math.max(0, ...sessoes.filter(x => x.materiaId === id).map(x => +new Date(x.timestampInicio)));
  const parados = materias.filter(m => !m.arquivada && subtopicos.some(x => x.materiaId === m.id && x.status !== 'dominado'))
    .map(m => ({ m, d: ultima(m.id) ? Math.floor((+agora - ultima(m.id)) / 86400000) : 999 })).filter(x => x.d >= 14).sort((a, b) => b.d - a.d).slice(0, 3);
  const dominio = subtopicos.length ? Math.round(100 * subtopicos.filter(x => x.status === 'dominado').length / subtopicos.length) : 0;
  const faltam = p.dataProva ? Math.ceil((+new Date(p.dataProva + 'T00:00') - +agora) / 86400000) : null;

  return (
    <div className="page-container workspace-page">
      <PageHeader titulo="Início" subtitulo={agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} />
      <div className="workspace-columns items-start">
        <div className="min-w-0 space-y-5">
          <section className="study-hero" aria-labelledby="proximo-estudo">
            <div className="min-w-0">
              <h2 id="proximo-estudo">{proxima ? nome(proxima) : 'Escolha o que estudar'}</h2>
              {assunto && <p className="mt-2 break-words">{assunto.nome}</p>}
              {!proxima && reservaDeHoje && <p className="mt-2">Hoje é dia de {reservaDeHoje.titulo || OBJETIVOS[reservaDeHoje.objetivo].nome}.</p>}
              {emRetaFinal && <p className="mt-2 text-sm font-medium">Reta final · {duracaoSugerida} min de foco</p>}
              <p className="mt-3 text-sm">{dias === 0 ? 'Seu primeiro bloco da semana começa aqui.' : `Você estudou em ${dias} dia(s) nesta semana.`}</p>
            </div>
            <button className="study-launch" onClick={() => ir(proxima ? `/estudar/${proxima}?go=1&min=${duracaoSugerida}` : destinoAlternativo)}>
              <Play size={21} />
              {proxima ? 'Estudar' : reservaDeHoje ? 'Conteúdos' : 'Planejar'}
            </button>
          </section>
      {blocos.filter(b => b.origem !== 'automatico' || idsElegiveis.has(b.materiaId)).map(b => (
        <div key={b.id} className="card p-4 flex items-center gap-3">
          <div className="flex-1">
            <p className="font-medium">{nome(b.materiaId)}</p>
            <p className="text-xs text-text-muted">{formatarMinutos(b.duracaoEstimadaMinutos)}</p>
          </div>
          <button className="btn-primary disabled:opacity-40" disabled={materiaBloqueada(b.materiaId)} onClick={() => ir(`/estudar/${b.materiaId}?min=${b.duracaoEstimadaMinutos}`)}>
            {materiaBloqueada(b.materiaId) ? 'Já estudada' : 'Começar'}
          </button>
        </div>
      ))}
      <button className="card-hover w-full flex items-center justify-between gap-3 text-left text-sm" onClick={() => ir('/revisar')}>
        <span>{revisar} cartão(ões) para revisar hoje</span><ArrowRight size={16} className="text-accent shrink-0" />
      </button>
            {(subtopicos.length === 0 || planejamento.length === 0) && (
        <div className="card text-sm space-y-3">
          <p className="font-serif text-lg">Comece em 3 passos</p>
          {[[!!p.objetivo, 'Escolha seu objetivo e marque os assuntos', '/conteudos'], [subtopicos.length > 0, 'Diga o quanto você sabe de cada assunto', '/conteudos'], [planejamento.length > 0, 'Monte a semana (há um botão automático)', '/semana']].map(([ok, t, to], i) => (
            <button key={i} className="w-full text-left flex items-center gap-3" onClick={() => ir(to as string)}>
              <span className={`w-6 h-6 rounded-full text-xs flex items-center justify-center border ${ok ? 'bg-accent text-white border-accent' : ''}`}>{ok ? <CheckCircle2 size={12} /> : i + 1}</span>{t as string}
            </button>))}
        </div>
      )}

        </div>
        <aside aria-label="Progresso semanal" className="min-w-0 space-y-5">
          {planos.length > 0 && <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg">Objetivos ativos</h2>
              <button className="btn-ghost" onClick={() => ir('/semana?secao=objetivos')}>Gerenciar</button>
            </div>
            <ul className="mt-2 space-y-2 text-sm">
              {planos.map(plano => (
                <li key={plano.objetivo} className="flex flex-wrap justify-between gap-2">
                  <span>{plano.titulo || OBJETIVOS[plano.objetivo].nome}</span>
                  {plano.tarefas.length > 0 && <span className="text-text-muted">{plano.tarefas.filter(tarefa => tarefa.concluida).length}/{plano.tarefas.length} tarefas</span>}
                </li>
              ))}
            </ul>
          </div>}
      <div className="card text-sm space-y-4">
        <div className="flex justify-between"><span className="font-serif text-lg">Meta da semana</span><span>{formatarMinutos(feito)} de {formatarMinutos(meta)}</span></div>
        <div className="h-2 rounded-full bg-bg-hover overflow-hidden"><div className="h-full bg-accent" style={{ width: Math.min(100, 100 * feito / meta) + '%' }} /></div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-text-muted">
          <span>Sequência: {sequencia} dia(s)</span><span>Domínio: {dominio}% dos assuntos</span>
          {faltam !== null && faltam >= 0 && <span>Faltam {faltam} dia(s) para a prova</span>}
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <label>Meta (horas) <input type="number" min={1} className="w-16 rounded-xl bg-bg-hover px-2 py-1" defaultValue={meta / 60} onBlur={e => atualizarPerfil({ metaSemanalMin: Math.max(1, +e.target.value || 10) * 60 })} /></label>
          <label>Data da prova <input type="date" className="rounded-xl bg-bg-hover px-2 py-1" defaultValue={p.dataProva ?? ''} onBlur={e => atualizarPerfil({ dataProva: e.target.value })} /></label>
        </div>
      </div>
      <div className="card p-4 text-sm">
        <p className="font-serif text-lg mb-1">Matérias paradas</p>
        {parados.length === 0 && <p className="text-text-muted">Nenhuma matéria parada.</p>}
        {parados.map(({ m, d }) => <p key={m.id}>{m.nome}: {d === 999 ? 'ainda não estudada' : `há ${d} dias sem estudar`}</p>)}
      </div>
      <details className="card p-4 text-sm" open={fimDeSemana}>
        <summary className="font-serif text-lg cursor-pointer">Resumo da semana · {formatarMinutos(minutos())}</summary>
        <ul className="mt-3 space-y-1">
          {feitas.map(id => <li key={id} className="flex justify-between"><span>{nome(id)}</span><span>{formatarMinutos(minutos(id))}</span></li>)}
        </ul>
        {feitas.length === 0 && <p className="mt-2 text-text-muted">Nenhum estudo nesta semana ainda.</p>}
        {liberadas.length > 0 && <p className="mt-3">Liberadas de novo: {liberadas.map(nome).join(', ')}</p>}
        {p.rodizioSemanal !== false && feitas.length > 0 && <p className="mt-2 text-text-muted">As estudadas liberam {p.diaInicioSemana === 0 ? 'no domingo' : 'na segunda'}.</p>}
      </details>
        </aside>
      </div>
    </div>
  );
}
