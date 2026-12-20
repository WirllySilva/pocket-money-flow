import { ArrowDownLeft, ArrowUpRight, BriefcaseBusiness, CarFront, Ellipsis, Fuel, Gift, GraduationCap, HeartPulse, House, ShoppingBasket, Sparkles, TrendingUp, Utensils, Wallet, Wrench, X, type LucideIcon } from 'lucide-react';
import { useLayoutEffect, type ReactNode } from 'react';
import type { Category, Transaction, VaultData } from '../domain/model';
import { currency, displayDate } from '../domain/finance';

const icons: Record<string, LucideIcon> = { home: House, 'shopping-basket': ShoppingBasket, utensils: Utensils, car: CarFront, 'heart-pulse': HeartPulse, 'graduation-cap': GraduationCap, sparkles: Sparkles, wrench: Wrench, fuel: Fuel, ellipsis: Ellipsis, wallet: Wallet, gift: Gift, 'trending-up': TrendingUp, briefcase: BriefcaseBusiness };
export const iconOptions = Object.keys(icons);
export function CategoryIcon({ category }: { category?: Category }) {
  const Icon = icons[category?.icon || 'ellipsis'] || Ellipsis;
  return <span className="category-icon" style={{ color: category?.color || '#7c8a84', background: `${category?.color || '#7c8a84'}20` }}><Icon size={20} /></span>;
}
export function Logo() {
  return <div className="brand"><span className="brand-mark"><Wallet size={22}/><span /></span><div><strong>pocket<span>.</span></strong><small>MONEY FLOW</small></div></div>;
}
export function Amount({ value, hide = false, className = '' }: { value: number; hide?: boolean; className?: string }) {
  return <span className={className}>{hide ? '••••••' : currency(value)}</span>;
}
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`panel ${className}`}>{children}</section>; }
export function Empty({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Wallet size={25}/></span><strong>{title}</strong><p>{detail}</p>{action}</div>;
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  useLayoutEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const scrollX = window.scrollX;
    const previousBody = body.style.cssText;
    const previousHtml = html.style.cssText;
    // Keep the mobile page behind the sheet stationary, including on iOS.
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    Object.assign(body.style, { position: 'fixed', top: `-${scrollY}px`, left: `-${scrollX}px`, width: '100%', overflow: 'hidden' });
    return () => {
      body.style.cssText = previousBody;
      html.style.cssText = previousHtml;
      window.scrollTo(scrollX, scrollY);
    };
  }, []);
  return <div className="modal-backdrop" onClick={close}><section className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()}><div className="modal-header"><h2>{title}</h2><button className="icon-button" aria-label="Fechar" onClick={close}><X size={22}/></button></div>{children}</section></div>;
}
export function TransactionList({ items, data, onSelect }: { items: Transaction[]; data: VaultData; onSelect: (item: Transaction) => void }) {
  if (!items.length) return <Empty title="Nenhum lançamento" detail="Os lançamentos deste período aparecerão aqui."/>;
  return <div className="transaction-list">{[...items].sort((a, b) => b.date.localeCompare(a.date)).map(item => {
    const category = data.categories.find(category => category.id === item.categoryId);
    const Icon = item.type === 'income' ? ArrowDownLeft : ArrowUpRight;
    return <button key={item.id} className="transaction-row" onClick={() => onSelect(item)}>
      <CategoryIcon category={category}/><div className="transaction-description"><strong>{item.description}{item.installmentCount && <small> {item.installmentNumber}/{item.installmentCount}</small>}</strong><span>{category?.name || 'Sem categoria'} · {displayDate(item.date)}{item.area === 'driver' && ' · Motorista'}</span></div>
      <div className="transaction-amount"><strong className={item.type === 'income' ? 'positive' : 'negative'}><Icon size={13}/> <Amount value={item.amount} hide={data.preferences.hideAmounts}/></strong><small>{item.status === 'pending' ? 'Pendente' : item.type === 'income' ? 'Recebido' : 'Pago'}</small></div>
    </button>;
  })}</div>;
}
