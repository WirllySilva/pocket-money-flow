import { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, CarFront, ChevronRight, CreditCard, House, LockKeyhole, MoreHorizontal, Plus, ShieldCheck, UserRound } from 'lucide-react';
import type { Transaction, TransactionArea, VaultData } from './domain/model';
import { localDate, monthOf } from './domain/finance';
import { dailyBackup, deleteProfile, saveProfile } from './data/vault';
import { Logo, Modal } from './components/ui';
import Dashboard from './components/Dashboard';
import Login, { type Session } from './components/Login';
import Cards from './components/Cards';
import Driver from './components/Driver';
import Reports from './components/Reports';
import Settings from './components/Settings';
import TransactionForm from './components/TransactionForm';

type Screen = 'home' | 'cards' | 'reports' | 'driver' | 'settings';

export default function App(){
  const [session,setSession]=useState<Session|null>(null); const sessionRef=useRef<Session|null>(null); const [screen,setScreen]=useState<Screen>('home'); const [month,setMonth]=useState(monthOf(localDate())); const [modal,setModal]=useState<{initial?:Transaction;area?:TransactionArea}|null>(null); const [notice,setNotice]=useState(''); const queue=useRef<Promise<void>>(Promise.resolve());
  const lock=useCallback(()=>{sessionRef.current=null;setSession(null);setModal(null);setScreen('home');setNotice('');document.documentElement.dataset.theme='light';},[]);
  const unlock=useCallback((value:Session)=>{sessionRef.current=value;setSession(value);setNotice('');setScreen('home');void dailyBackup(value.profile).catch(()=>setNotice('Não foi possível criar o backup local.'));},[]);
  const commit=useCallback((update:(data:VaultData)=>VaultData):Promise<void>=>{
    const expectedId=sessionRef.current?.profile.id;
    const operation=queue.current.catch(()=>{}).then(async()=>{const current=sessionRef.current;if(!current||current.profile.id!==expectedId)throw new Error('Session locked');const next=update(current.data);const profile=await saveProfile(current.profile,current.key,next);if(sessionRef.current?.profile.id!==expectedId)return;const updated={...current,profile,data:next};sessionRef.current=updated;setSession(updated);void dailyBackup(profile).catch(()=>setNotice('Não foi possível atualizar o backup local.'));});queue.current=operation;return operation;
  },[]);
  useEffect(()=>{if(!session)return;document.documentElement.dataset.theme=session.data.preferences.theme;},[session?.data.preferences.theme]);
  useEffect(()=>{if(!session)return;let timeout:number;const reset=()=>{window.clearTimeout(timeout);timeout=window.setTimeout(lock,5*60*1000);};reset();window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset);return()=>{window.clearTimeout(timeout);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset);};},[session?.profile.id,lock]);
  if(!session)return <Login unlock={unlock}/>;
  const {data,profile,key}=session; const navigate=(next:Screen)=>{setScreen(next);window.scrollTo(0,0);}; const open=(initial:Transaction)=>setModal({initial}); const add=(area:TransactionArea='personal')=>setModal({area});
  const nav: {id:Screen;name:string;icon:typeof House}[]=[{id:'home',name:'Início',icon:House},{id:'cards',name:'Cartões',icon:CreditCard},{id:'reports',name:'Relatórios',icon:BarChart3},...(data.preferences.driverEnabled?[{id:'driver' as const,name:'Motorista',icon:CarFront}]:[]),{id:'settings',name:'Mais',icon:MoreHorizontal}] as const;
  const toggleHide=()=>void commit(current=>({...current,preferences:{...current.preferences,hideAmounts:!current.preferences.hideAmounts}})).catch(()=>setNotice('Não foi possível salvar a configuração.'));
  return <div className="app-shell"><aside className="sidebar"><Logo/><button className="primary-button new-button" onClick={()=>add()}><Plus size={21}/> Novo lançamento</button><nav aria-label="Navegação principal">{nav.map(({id,name,icon:Icon})=><button key={id} className={screen===id?'active':''} onClick={()=>navigate(id)}><Icon size={21}/><span>{name}</span></button>)}</nav><div className="sidebar-bottom"><div className="secure-label"><ShieldCheck size={19}/><span>Armazenamento local<small>Dados no seu dispositivo</small></span></div><button className="profile-link" onClick={()=>navigate('settings')}><span className="avatar small-avatar"><UserRound size={19}/></span><span>{profile.name}<small>Perfil pessoal</small></span><ChevronRight size={17}/></button></div></aside><header className="mobile-header"><Logo/><button className="icon-button" aria-label="Bloquear perfil" onClick={lock}><LockKeyhole size={20}/></button></header><main className="main-content">
    {screen==='home'&&<Dashboard data={data} month={month} onMonth={setMonth} name={profile.name} add={()=>add()} open={open} toggleHide={toggleHide}/>}
    {screen==='cards'&&<Cards data={data} month={month} onMonth={setMonth} commit={commit} open={open}/>}
    {screen==='reports'&&<Reports data={data} open={open} commit={commit}/>}
    {screen==='driver'&&data.preferences.driverEnabled&&<Driver data={data} commit={commit} add={()=>add('driver')} open={open}/>}
    {screen==='settings'&&<Settings profile={profile} keyRef={key} data={data} commit={commit} lock={lock} goDriver={()=>navigate('driver')} removeProfile={async()=>{await deleteProfile(profile.id);lock();}}/>}
    {notice&&<p className="notice" role="status">{notice}</p>}</main><nav className="bottom-nav" aria-label="Navegação móvel"><button className={screen==='home'?'active':''} onClick={()=>navigate('home')}><House size={22}/><small>Início</small></button><button className={screen==='cards'?'active':''} onClick={()=>navigate('cards')}><CreditCard size={22}/><small>Cartões</small></button><button className="nav-add" aria-label="Novo lançamento" onClick={()=>add()}><Plus size={30}/></button><button className={screen==='reports'?'active':''} onClick={()=>navigate('reports')}><BarChart3 size={22}/><small>Relatórios</small></button><button className={screen==='settings'||screen==='driver'?'active':''} onClick={()=>navigate('settings')}><MoreHorizontal size={22}/><small>Mais</small></button></nav>

    {modal&&<Modal title={modal.initial?'Editar lançamento':'Novo lançamento'} close={()=>setModal(null)}><TransactionForm data={data} initial={modal.initial} area={modal.area} close={()=>setModal(null)} save={items=>commit(current=>({...current,transactions:[...current.transactions.filter(item=>!items.some(entry=>entry.id===item.id)),...items]}))} remove={(id,seriesId)=>commit(current=>({...current,transactions:current.transactions.filter(item=>seriesId?item.seriesId!==seriesId:item.id!==id)}))}/></Modal>}
  </div>;
}
