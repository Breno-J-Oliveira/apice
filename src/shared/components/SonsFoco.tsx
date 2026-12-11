import { useState } from 'react';
import { SONS, preferido, escolher, tocar, parar } from '@shared/lib/som';

export default function SonsFoco({ ativo }: { ativo: boolean }) {
  const [som, setSom] = useState(preferido);
  return (
    <div className="mb-4">
      <p className="text-xs text-text-muted mb-2">Som de foco (começa junto com o relógio)</p>
      <div className="flex flex-wrap justify-center gap-2">
        {Object.entries(SONS).map(([id, nome]) => (
          <button key={id} aria-pressed={som === id} className={`chip ${som === id ? 'chip-on' : ''}`}
            onClick={() => { setSom(id); escolher(id); if (ativo) tocar(id); else parar(); }}>{nome}</button>
        ))}
      </div>
    </div>
  );
}
