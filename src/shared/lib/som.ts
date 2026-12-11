export const SONS = { nenhum: 'Silêncio', chuva: 'Chuva', marrom: 'Ruído marrom', branco: 'Ruído branco', ondas: 'Ondas do mar' };
let ctx: AudioContext | null = null;
export const preferido = () => localStorage.getItem('apice-som') ?? 'chuva';
export const escolher = (s: string) => localStorage.setItem('apice-som', s);
export function parar() { ctx?.close(); ctx = null; }
export function tocar(tipo = preferido()) {
  parar();
  if (tipo === 'nenhum') return;
  const a = (ctx = new AudioContext());
  const buf = a.createBuffer(1, a.sampleRate * 8, a.sampleRate);
  const d = buf.getChannelData(0);
  let u = 0;
  for (let i = 0; i < d.length; i++) {
    const r = Math.random() * 2 - 1;
    u = (u + 0.02 * r) / 1.02;
    if (tipo === 'marrom') d[i] = u * 2.5;
    else if (tipo === 'ondas') d[i] = u * 3 * (0.55 - 0.45 * Math.cos((2 * Math.PI * i) / d.length));
    else if (tipo === 'chuva') d[i] = r * 0.1 + (Math.random() < 0.0008 ? r * 0.5 : 0);
    else d[i] = r * 0.08;
  }
  const f = a.createBufferSource(), lp = a.createBiquadFilter();
  f.buffer = buf; f.loop = true;
  lp.frequency.value = tipo === 'chuva' ? 5000 : tipo === 'branco' ? 9000 : 900;
  f.connect(lp).connect(a.destination);
  f.start();
}
