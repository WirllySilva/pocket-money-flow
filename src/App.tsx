import { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, CarFront, ChevronRight, CreditCard, House, LogOut, MoreHorizontal, Plus, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import type { Transaction, TransactionArea, VaultData } from './domain/model';
import { localDate, monthOf } from './domain/finance';
import { dailyBackup, deleteProfile, forgetSession, rememberSession, resumeSession, saveProfile, type Session } from './data/vault';
import { Logo, Modal } from './components/ui';
import Dashboard from './components/Dashboard';
import Login from './components/Login';
import Cards from './components/Cards';
import Driver from './components/Driver';
import Reports from './components/Reports';
import Settings from './components/Settings';
import TransactionForm from './components/TransactionForm';
import Support, { SupportButton } from './components/Support';
import Help from './components/Help';
import Privacy, { AnalyticsPrompt } from './components/Privacy';
import { useAccessAnalytics } from './data/analytics';

type Screen = 'home' | 'cards' | 'reports' | 'driver' | 'settings' | 'help' | 'privacy';

export default function App(){
  const analytics = useAccessAnalytics();
  const [session,setSession]=useState<Session|null>(null); const sessionRef=useRef<Session|null>(null); const [screen,setScreen]=useState<Screen>('home'); const [month,setMonth]=useState(monthOf(localDate())); const [modal,setModal]=useState<{initial?:Transaction;area?:TransactionArea}|null>(null); const [notice,setNotice]=useState(''); const queue=useRef<Promise<void>>(Promise.resolve());
  const [loadingSession, setLoadingSession] = useState(true);
  const [supportOpen, setSupportOpen] = useState(false);
  const [focusBackup, setFocusBackup] = useState(false);
  const sessionChannel = useRef<BroadcastChannel | null>(null);
  const resetSession = useCallback(() => {
    sessionRef.current = null;
    setSession(null);
    setModal(null);
    setSupportOpen(false);
    setScreen('home');
    setNotice('');
    document.documentElement.dataset.theme = 'light';
  }, []);
  const activateSession = useCallback((value: Session) => {
    sessionRef.current = value;
    setSession(value);
    setNotice('');
    setScreen('home');
    void dailyBackup(value.profile).catch(() => setNotice('Não foi possível criar o backup local.'));
  }, []);
  const unlock = useCallback(async (value: Session) => {
    let remembered = true;
    try { await rememberSession(value); } catch { remembered = false; }
    activateSession(value);
    if (!remembered) setNotice('Este navegador não conseguiu manter o login. Você precisará entrar novamente ao reabrir.');
  }, [activateSession]);
  const logout = useCallback(async () => {
    try {
      await forgetSession();
      resetSession();
      sessionChannel.current?.postMessage('logout');
    } catch {
      setNotice('Não foi possível encerrar a sessão. Tente novamente.');
    }
  }, [resetSession]);
  useEffect(() => {
    let active = true;
    void resumeSession().then(value => {
      if (active && value) activateSession(value);
    }).catch(() => {}).finally(() => {
      if (active) setLoadingSession(false);
    });
    return () => { active = false; };
  }, [activateSession]);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('pocket-money-flow-session');
    sessionChannel.current = channel;
    channel.onmessage = event => { if (event.data === 'logout') resetSession(); };
    return () => { channel.close(); sessionChannel.current = null; };
  }, [resetSession]);
  const commit=useCallback((update:(data:VaultData)=>VaultData):Promise<void>=>{
    const expectedId=sessionRef.current?.profile.id;
    const operation=queue.current.catch(()=>{}).then(async()=>{const current=sessionRef.current;if(!current||current.profile.id!==expectedId)throw new Error('Session locked');const next=update(current.data);const profile=await saveProfile(current.profile,current.key,next);if(sessionRef.current?.profile.id!==expectedId)return;const updated={...current,profile,data:next};sessionRef.current=updated;setSession(updated);void dailyBackup(profile).catch(()=>setNotice('Não foi possível atualizar o backup local.'));});queue.current=operation;return operation;
  },[]);
  useEffect(() => {
    const theme = !session ? 'light' : screen === 'driver' ? 'driver' : session.data.preferences.theme;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'driver' ? '#101722' : theme === 'dark' ? '#14251f' : '#153e35');
  }, [session?.data.preferences.theme, screen, !!session]);
  if (loadingSession) return <main className="session-loading" role="status"><Logo/><p>Carregando seu perfil...</p></main>;
  if (!session) return <Login unlock={unlock} analytics={analytics}/>;
  const {data,profile,key}=session; const navigate=(next:Screen, backupFocus=false)=>{setFocusBackup(backupFocus);setScreen(next);window.scrollTo(0,0);}; const open=(initial:Transaction)=>setModal({initial}); const add=(area:TransactionArea=screen==='driver'?'driver':'personal')=>setModal({area});
  const nav: {id:Screen;name:string;icon:typeof House}[]=[{id:'home',name:'Início',icon:House},{id:'cards',name:'Cartões',icon:CreditCard},{id:'reports',name:'Relatórios',icon:BarChart3},...(data.preferences.driverEnabled?[{id:'driver' as const,name:'Motorista',icon:CarFront}]:[]),{id:'settings',name:'Mais',icon:MoreHorizontal}] as const;
  const toggleHide=()=>void commit(current=>({...current,preferences:{...current.preferences,hideAmounts:!current.preferences.hideAmounts}})).catch(()=>setNotice('Não foi possível salvar a configuração.'));
  return <div className="app-shell"><aside className="sidebar"><Logo/><button className="primary-button new-button" onClick={()=>add()}><Plus size={21}/> Novo lançamento</button><nav aria-label="Navegação principal">{nav.map(({id,name,icon:Icon})=><button key={id} className={screen===id||((screen==='help'||screen==='privacy')&&id==='settings')?'active':''} onClick={()=>navigate(id)}><Icon size={21}/><span>{name}</span></button>)}</nav><div className="sidebar-bottom"><SupportButton onClick={()=>setSupportOpen(true)}/><div className="secure-label"><ShieldCheck size={19}/><span>Armazenamento local<small>Dados no seu dispositivo</small></span></div><button className="profile-link" onClick={()=>navigate('settings')}><span className="avatar small-avatar"><UserRound size={19}/></span><span>{profile.name}<small>Perfil pessoal</small></span><ChevronRight size={17}/></button></div></aside><header className="mobile-header"><Logo/><div className="mobile-header-actions"><SupportButton onClick={()=>setSupportOpen(true)}/><button className="logout-button" aria-label="Sair do perfil" onClick={()=>void logout()}><LogOut size={20}/><span>Sair</span></button></div></header><main className="main-content">
    {data.preferences.driverEnabled && (screen==='home'||screen==='driver') && <div className="mode-switch" role="group" aria-label="Alternar modo"><button aria-label="Modo financeiro" aria-pressed={screen==='home'} onClick={()=>navigate('home')}><Wallet size={19}/> Financeiro</button><button aria-label="Modo motorista" aria-pressed={screen==='driver'} onClick={()=>navigate('driver')}><CarFront size={19}/> Motorista</button></div>}
    {screen==='home'&&<AnalyticsPrompt analytics={analytics} openPrivacy={()=>navigate('privacy')}/>}
    {screen==='home'&&<Dashboard data={data} month={month} onMonth={setMonth} name={profile.name} add={()=>add()} open={open} toggleHide={toggleHide}/>}
    {screen==='cards'&&<Cards data={data} month={month} onMonth={setMonth} commit={commit} open={open}/>}
    {screen==='reports'&&<Reports data={data} open={open} commit={commit}/>}
    {screen==='driver'&&data.preferences.driverEnabled&&<Driver data={data} commit={commit} add={()=>add('driver')} open={open}/>}
    {screen==='settings'&&<Settings profile={profile} keyRef={key} data={data} commit={commit} lock={()=>void logout()} goDriver={()=>navigate('driver')} goHelp={()=>navigate('help')} goPrivacy={()=>navigate('privacy')} focusBackup={focusBackup} removeProfile={async()=>{await deleteProfile(profile.id);resetSession();sessionChannel.current?.postMessage('logout');}}/>}
    {screen==='help'&&<Help back={()=>navigate('settings')} openSettings={()=>navigate('settings',true)}/>}
    {screen==='privacy'&&<Privacy analytics={analytics} back={()=>navigate('settings')}/>}
    {notice&&<p className="notice" role="status">{notice}</p>}</main><nav className="bottom-nav" aria-label="Navegação móvel"><button className={screen==='home'?'active':''} onClick={()=>navigate('home')}><House size={22}/><small>Início</small></button><button className={screen==='cards'?'active':''} onClick={()=>navigate('cards')}><CreditCard size={22}/><small>Cartões</small></button><button className="nav-add" aria-label="Novo lançamento" onClick={()=>add()}><Plus size={30}/></button><button className={screen==='reports'?'active':''} onClick={()=>navigate('reports')}><BarChart3 size={22}/><small>Relatórios</small></button><button className={screen==='settings'||screen==='help'||screen==='privacy'?'active':''} onClick={()=>navigate('settings')}><MoreHorizontal size={22}/><small>Mais</small></button></nav>

    {supportOpen&&<Support close={()=>setSupportOpen(false)}/>}
    {modal&&<Modal title={modal.initial?'Editar lançamento':'Novo lançamento'} close={()=>setModal(null)}><TransactionForm data={data} initial={modal.initial} area={modal.area} close={()=>setModal(null)} save={items=>commit(current=>({...current,transactions:[...current.transactions.filter(item=>!items.some(entry=>entry.id===item.id)),...items]}))} remove={(id,seriesId)=>commit(current=>({...current,transactions:current.transactions.filter(item=>seriesId?item.seriesId!==seriesId:item.id!==id)}))}/></Modal>}
  </div>;
}
