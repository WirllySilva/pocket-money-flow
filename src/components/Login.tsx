import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, ChevronRight, LockKeyhole, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { createProfile, db, readBackup, unlockProfile, type Profile, type Session } from '../data/vault';
import { Logo } from './ui';
import Help from './Help';
import Privacy, { AnalyticsPrompt } from './Privacy';
import type { AccessAnalytics } from '../data/analytics';

type LoginMode = 'unlock' | 'create' | 'restore';

export default function Login({ unlock, analytics }: { unlock: (session: Session) => Promise<void>; analytics: AccessAnalytics }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState(false);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [mode, setMode] = useState<LoginMode>('unlock');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void db.profiles.toArray().then(items => {
      if (!active) return;
      setProfiles(items);
      setSelected(items[0] ?? null);
    }).catch(() => {
      if (active) setStorageError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  function choose(next: LoginMode, profile?: Profile) {
    if (busy) return;
    setError('');
    setPassword('');
    setConfirmation('');
    setName('');
    setFile(null);
    setMode(next);
    setSelected(next === 'unlock' ? profile ?? profiles[0] ?? null : null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || loading || storageError || (mode === 'unlock' && !selected)) return;
    setError('');
    setBusy(true);
    try {
      if (mode === 'unlock') {
        if (!selected) return;
        // Read the latest record before unlocking, including changes in another tab.
        const profile = await db.profiles.get(selected.id);
        if (!profile) throw new Error('Profile unavailable');
        await unlock({ profile, ...await unlockProfile(profile, password) });
      } else if (mode === 'restore') {
        if (!file) throw new Error('Missing backup');
        const result = await readBackup(file, password);
        await unlock(await createProfile(result.name, password, result.data));
      } else {
        if (password.length < 8 || password !== confirmation || !name.trim()) {
          setError('Informe seu nome e uma senha de pelo menos 8 caracteres, confirmada corretamente.');
          return;
        }
        await unlock(await createProfile(name, password));
      }
    } catch {
      setError(mode === 'create'
        ? 'Não foi possível criar o perfil. Verifique o armazenamento.'
        : mode === 'restore'
          ? 'Senha incorreta, arquivo inválido ou armazenamento indisponível.'
          : 'Senha incorreta ou perfil indisponível.');
    } finally {
      setBusy(false);
    }
  }

  const unavailable = loading || storageError || busy;
  const canUnlock = !!selected && !unavailable;

  const closeHelp = () => { setHelpOpen(false); window.scrollTo(0, 0); };

  if (helpOpen) return <main className="guest-help"><Logo/><Help back={closeHelp} openRestore={() => { choose('restore'); closeHelp(); }}/></main>;
  if (privacyOpen) return <main className="guest-help"><Logo/><Privacy analytics={analytics} back={() => { setPrivacyOpen(false); window.scrollTo(0, 0); }}/></main>;

  return (
    <div className="login-layout">
      <section className="login-feature">
        <Logo />
        <div className="login-art">
          <div className="art-orbit" />
          <div className="art-card">
            <Wallet size={33} />
            <span>Seu saldo, seu ritmo.</span>
            <strong>R$ 0,00</strong>
            <div><i /><i /><i /><i /><i /><i /><i /></div>
          </div>
          <div className="art-chip"><ShieldCheck size={23} /> Privacidade local</div>
        </div>
        <div>
          <h1>Seu dinheiro.<br />Seu controle<span>.</span></h1>
          <p>Organize sua vida financeira e acompanhe sua jornada, mesmo offline.</p>
        </div>
        <small>Pocket Money Flow</small>
      </section>
      <main className="login-main">
        <Logo />
        <div className="login-form">
          <p className="eyebrow">BEM-VINDO</p>
          <h2>{mode === 'unlock' ? 'Entrar no seu perfil' : mode === 'restore' ? 'Recupere seu perfil' : 'Crie seu perfil'}</h2>
          <p>{mode === 'create'
            ? 'Crie um perfil local. Seus dados serão criptografados neste navegador.'
            : mode === 'restore'
              ? 'Importe seu arquivo de backup criptografado.'
              : 'Acesse seus dados com a senha local.'}</p>
          {loading ? <p role="status">Carregando perfis.</p> : storageError
            ? <p role="alert" className="error">Não foi possível abrir o armazenamento local. Utilize um navegador compatível e tente novamente.</p>
            : <>
              {mode === 'unlock' && (
                profiles.length > 0
                  ? <div className="profile-list" role="group" aria-label="Perfis locais">
                    {profiles.map(profile => (
                      <button key={profile.id} className={selected?.id === profile.id ? 'selected' : ''}
                        aria-pressed={selected?.id === profile.id} disabled={busy} onClick={() => choose('unlock', profile)}>
                        <UserRound size={19} /><strong>{profile.name}</strong><ChevronRight size={17} />
                      </button>
                    ))}
                  </div>
                  : <p className="notice small" role="status">
                    Nenhum perfil encontrado neste navegador. Crie um perfil ou restaure seu backup.
                  </p>
              )}
              <form className="form-stack" onSubmit={submit} key={mode}>
                {mode === 'create' && (
                  <label>Seu nome
                    <input value={name} onChange={event => setName(event.target.value)} placeholder="Como quer ser chamado?"
                      required maxLength={60} autoComplete="name" disabled={busy} />
                  </label>
                )}
                {mode === 'restore' && (
                  <label>Arquivo de backup
                    <input type="file" accept=".json,application/json" required disabled={busy}
                      onChange={event => setFile(event.target.files?.[0] ?? null)} />
                  </label>
                )}
                <label>Senha {mode === 'restore' ? 'do backup' : 'local'}
                  <input type="password" value={password} onChange={event => setPassword(event.target.value)}
                    placeholder={mode === 'create' ? 'No mínimo 8 caracteres' : 'Digite sua senha'}
                    required autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                    disabled={mode === 'unlock' ? !canUnlock : busy} />
                </label>
                {mode === 'create' && <>
                  <label>Confirme a senha
                    <input type="password" autoComplete="new-password" value={confirmation}
                      onChange={event => setConfirmation(event.target.value)} required disabled={busy} />
                  </label>
                  <p className="notice small"><LockKeyhole size={17} /> Não existe recuperação da senha local. Guarde-a em um local seguro.</p>
                </>}
                {error && <p role="alert" className="error">{error}</p>}
                <button className="primary-button" disabled={mode === 'unlock' ? !canUnlock : busy}>
                  {busy ? 'Aguarde.' : mode === 'unlock' ? 'Entrar' : mode === 'restore' ? 'Restaurar perfil' : 'Criar perfil'}
                </button>
              </form>
              {mode === 'unlock' && (
                <button className="secondary-button" disabled={busy} onClick={() => choose('create')}>
                  {profiles.length ? 'Criar outro perfil' : 'Criar perfil'}
                </button>
              )}
              <div className="login-actions">
                {mode !== 'unlock' && <button className="text-button" disabled={busy} onClick={() => choose('unlock')}>Voltar ao login</button>}
                {mode !== 'restore' && <button className="text-button" disabled={busy} onClick={() => choose('restore')}>Restaurar backup</button>}
              </div>
            </>}
          <button className="secondary-button" disabled={busy} onClick={() => { setHelpOpen(true); window.scrollTo(0, 0); }}><BookOpen size={17}/> Como usar</button>
          <AnalyticsPrompt analytics={analytics} openPrivacy={() => { setPrivacyOpen(true); window.scrollTo(0, 0); }}/>
          <button className="text-button" disabled={busy} onClick={() => { setPrivacyOpen(true); window.scrollTo(0, 0); }}>Privacidade e termos</button>
          <p className="login-footer"><ShieldCheck size={17} /> Você permanecerá conectado neste navegador até sair do perfil. Use apenas em dispositivos de confiança.</p>
        </div>
      </main>
    </div>
  );
}
