import { useRef, useState } from 'react';
import { Check, Copy, Heart } from 'lucide-react';
import { Modal } from './ui';

// This is a public donation address, not a password or payment credential.
const SUPPORT_PIX_KEY = import.meta.env.VITE_SUPPORT_PIX_KEY || 'wirlly.silva@icloud.com';

export function SupportButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="support-button" onClick={onClick} aria-label="Apoiar o projeto">
    <Heart size={17} /> <span>Apoiar</span>
  </button>;
}

export default function Support({ close }: { close: () => void }) {
  const keyInput = useRef<HTMLInputElement>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>('idle');

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(SUPPORT_PIX_KEY);
      setCopyStatus('copied');
    } catch {
      // A selectable read-only field also works when clipboard access is blocked.
      keyInput.current?.focus();
      keyInput.current?.select();
      setCopyStatus('manual');
    }
  }

  return <Modal title="Apoie o projeto" close={close}>
    <div className="support-content">
      <div className="support-intro">
        <span className="support-heart"><Heart size={25} /></span>
        <div>
          <h3>Ajude a manter o Pocket Money Flow gratuito.</h3>
          <p>Sua contribuição voluntária apoia o desenvolvimento e a manutenção do aplicativo.</p>
        </div>
      </div>
      <section className="support-pix-card" aria-label="Contribuição via Pix">
        <div className="support-pix-heading"><strong>Pix</strong><span>Valor livre</span></div>
        <label className="support-key-label">Chave Pix
          <input ref={keyInput} className="support-key" value={SUPPORT_PIX_KEY} readOnly
            onFocus={event => event.currentTarget.select()} />
        </label>
        <button className="primary-button" type="button" onClick={() => void copyKey()}>
          {copyStatus === 'copied' ? <Check size={19} /> : <Copy size={19} />}
          {copyStatus === 'copied' ? 'Chave copiada!' : 'Copiar chave Pix'}
        </button>
        {copyStatus === 'manual' && <p className="muted" role="status">Selecione e copie a chave manualmente.</p>}
        {copyStatus === 'copied' && <p className="muted" role="status">Abra o app do seu banco para fazer o Pix.</p>}
      </section>
      <p className="muted">No app do seu banco, escolha Pix por chave, confira o destinatário e informe o valor que deseja contribuir.</p>
      <p className="support-disclaimer">Todas as funcionalidades continuam disponíveis gratuitamente, mesmo sem contribuir.</p>
    </div>
  </Modal>;
}
