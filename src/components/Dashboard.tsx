import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Eye, EyeOff, Plus, Search, Wallet, Clock3 } from 'lucide-react';
import type { Transaction, VaultData } from '../domain/model';
import { addMonths, monthLabel, monthOf, summarize } from '../domain/finance';
import { Amount, Panel, TransactionList } from './ui';

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return <div className="period-control"><button className="icon-button" aria-label="Mês anterior" onClick={() => onChange(monthOf(addMonths(`${month}-01`, -1)))}><ChevronLeft size={19}/></button><strong>{monthLabel(month)}</strong><button className="icon-button" aria-label="Próximo mês" onClick={() => onChange(monthOf(addMonths(`${month}-01`, 1)))}><ChevronRight size={19}/></button></div>;
}
export function CategoryBreakdown({ items, data }: { items: Transaction[]; data: VaultData }) {
  const groups = new Map<string, number>(); for (const item of items) groups.set(item.categoryId, (groups.get(item.categoryId) || 0) + item.amount);
  const total = [...groups.values()].reduce((sum, item) => sum + item, 0);
  let angle = 0;
  const entries = [...groups].sort((a,b) => b[1]-a[1]).map(([id, amount]) => { const category = data.categories.find(item => item.id === id); const start = angle; angle += total ? amount / total * 360 : 0; return { id, amount, name: category?.name || 'Sem categoria', color: category?.color || '#89938d', start, end: angle }; });
  return <div className="breakdown"><div className="donut" style={{ background: total ? `conic-gradient(${entries.map(entry => `${entry.color} ${entry.start}deg ${entry.end}deg`).join(',')})` : 'var(--line)' }}><div><small>Total</small><strong><Amount value={total} hide={data.preferences.hideAmounts}/></strong></div></div><div className="breakdown-legend">{entries.length ? entries.map(entry => <div key={entry.id}><span className="legend-dot" style={{ background: entry.color }}/><span>{entry.name}</span><strong><Amount value={entry.amount} hide={data.preferences.hideAmounts}/></strong></div>) : <p>Sem movimentações neste período.</p>}</div></div>;
}
export default function Dashboard({ data, month, onMonth, name, add, open, toggleHide }: { data: VaultData; month: string; onMonth: (s: string) => void; name: string; add: () => void; open: (item: Transaction) => void; toggleHide: () => void }) {
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState('all');
  const all = data.transactions.filter(item => data.preferences.includeDriver || item.area === 'personal');
  const monthItems = all.filter(item => monthOf(item.date) === month);
  const summary = summarize(monthItems); const prior = summarize(all.filter(item => monthOf(item.date) < month));
  const balance = summary.balance + (data.preferences.cumulativeBalance ? prior.balance : 0);
  const visible = monthItems.filter(item => (filter === 'all' || filter === item.type || filter === item.status) && `${item.description} ${data.categories.find(c => c.id === item.categoryId)?.name || ''}`.toLowerCase().includes(query.toLowerCase()));
  const hide = data.preferences.hideAmounts;
  return <>
    <header className="page-heading"><div><p className="eyebrow">SUAS FINANÇAS</p><h1>Olá, {name.split(' ')[0]}<span className="heading-dot">.</span></h1><p>Acompanhe o que entra, o que sai e o que fica.</p></div><MonthPicker month={month} onChange={onMonth}/></header>
    <section className="balance-card"><div className="balance-top"><span><Wallet size={18}/> {data.preferences.cumulativeBalance ? 'Saldo acumulado previsto' : 'Saldo previsto do mês'}</span><button aria-label={hide ? 'Mostrar valores' : 'Ocultar valores'} onClick={toggleHide}><span>{hide ? <EyeOff size={20}/> : <Eye size={20}/>}</span></button></div><div className="balance-value"><Amount value={balance} hide={hide}/></div><div className="balance-bottom"><span>Saldo realizado <strong><Amount value={summary.realized + (data.preferences.cumulativeBalance ? prior.realized : 0)} hide={hide}/></strong></span><span className="balance-decoration"/></div></section>
    <div className="summary-grid"><Panel><span className="metric-icon income-icon"><ArrowDownLeft size={22}/></span><small>Receitas</small><strong><Amount value={summary.income} hide={hide}/></strong><span className="muted">Recebido: <Amount value={summary.received} hide={hide}/></span></Panel><Panel><span className="metric-icon expense-icon"><ArrowUpRight size={22}/></span><small>Despesas</small><strong><Amount value={summary.expense} hide={hide}/></strong><span className="muted">Pago: <Amount value={summary.paid} hide={hide}/></span></Panel><Panel><span className="metric-icon pending-icon"><Clock3 size={22}/></span><small>A pagar</small><strong><Amount value={summary.toPay} hide={hide}/></strong><span className="muted">A receber: <Amount value={summary.toReceive} hide={hide}/></span></Panel></div>
    <div className="dashboard-columns"><Panel><div className="section-heading"><div><h2>Movimentações</h2><p>Todos os lançamentos do mês</p></div><button className="primary-button compact" onClick={add}><Plus size={18}/> Novo</button></div><div className="search-row"><div className="search-input"><Search size={17}/><input aria-label="Buscar lançamentos" placeholder="Buscar lançamento" value={query} onChange={event => setQuery(event.target.value)}/></div><select aria-label="Filtrar lançamentos" value={filter} onChange={event => setFilter(event.target.value)}><option value="all">Todos</option><option value="expense">Despesas</option><option value="income">Receitas</option><option value="pending">Pendentes</option><option value="settled">Realizados</option></select></div><TransactionList items={visible} data={data} onSelect={open}/></Panel><Panel><div className="section-heading"><div><h2>Despesas por categoria</h2><p>Veja para onde vai seu dinheiro.</p></div></div><CategoryBreakdown items={monthItems.filter(item => item.type === 'expense')} data={data}/></Panel></div>
  </>;
}
