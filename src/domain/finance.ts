import type { Card, Transaction, ScheduleType } from './model.ts';

export const currency = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
// Currency entry uses the typed digits as integer cents, so decimal separators
// move automatically without introducing floating-point rounding.
export function formatMoneyInput(cents: number | null): string {
  if (cents === null) return '';
  const digits = String(cents).padStart(3, '0');
  return `${digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${digits.slice(-2)}`;
}

export function parseMoneyInput(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  const cents = Number(digits);
  return Number.isSafeInteger(cents) ? cents : null;
}
export function toCents(value: string): number {
  const normalized = value.trim().replace(/\s/g, '').replace(/^R\$/, '');
  const standard = normalized.includes(',') ? normalized.replace(/\./g, '').replace(',', '.') : normalized;
  if (!/^\d+(\.\d{1,2})?$/.test(standard)) return NaN;
  const cents = Math.round(Number(standard) * 100);
  return Number.isSafeInteger(cents) ? cents : NaN;
}

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export const parseDate = (date: string) => new Date(`${date}T12:00:00`);
export const displayDate = (date: string) => parseDate(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
export const monthOf = (date: string) => date.slice(0, 7);

export function addMonths(date: string, offset: number, preferredDay = Number(date.slice(8, 10))): string {
  const value = parseDate(date);
  const target = new Date(value.getFullYear(), value.getMonth() + offset, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(preferredDay, last));
  return localDate(target);
}
export function monthLabel(month: string): string {
  const label = parseDate(`${month}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label[0].toUpperCase() + label.slice(1);
}
export function weekStart(date: string): string {
  const value = parseDate(date);
  value.setDate(value.getDate() - (value.getDay() + 6) % 7);
  return localDate(value);
}
export function addDays(date: string, days: number): string {
  const value = parseDate(date);
  value.setDate(value.getDate() + days);
  return localDate(value);
}

// A purchase on or after the closing date rolls over into the following cycle.
export function firstInvoiceDate(date: string, card: Card): string {
  const value = parseDate(date);
  const monthStart = `${monthOf(date)}-01`;
  const closingDate = addMonths(monthStart, 0, card.closingDay);
  const cycleOffset = value >= parseDate(closingDate) ? 1 : 0;
  const dueOffset = card.dueDay <= card.closingDay ? 1 : 0;
  return addMonths(monthStart, cycleOffset + dueOffset, card.dueDay);
}

export function createSchedule(base: Omit<Transaction, 'id'>, schedule: ScheduleType, count: number, card?: Card): Transaction[] {
  if (!Number.isSafeInteger(base.amount) || base.amount <= 0) throw new Error('Invalid amount');
  const length = schedule === 'single' ? 1 : count;
  if (!Number.isInteger(length) || length < 1 || length > 60 || (schedule === 'installment' && base.amount < length)) throw new Error('Invalid schedule');
  const start = card ? firstInvoiceDate(base.date, card) : base.date;
  const seriesId = schedule === 'single' ? undefined : crypto.randomUUID();
  const share = Math.floor(base.amount / length);
  const remainder = base.amount % length;
  return Array.from({ length }, (_, index) => ({
    ...base, id: crypto.randomUUID(), date: addMonths(start, index, card?.dueDay),
    amount: schedule === 'installment' ? share + (index < remainder ? 1 : 0) : base.amount,
    purchaseDate: card ? addMonths(base.date, schedule === 'recurring' ? index : 0) : undefined,
    status: card || index > 0 ? 'pending' : base.status,
    seriesId, seriesType: schedule === 'single' ? undefined : schedule,
    installmentNumber: schedule === 'installment' ? index + 1 : undefined,
    installmentCount: schedule === 'installment' ? length : undefined,
  }));
}

export function summarize(items: Transaction[]) {
  let income = 0, expense = 0, received = 0, paid = 0;
  for (const item of items) {
    if (item.type === 'income') { income += item.amount; if (item.status === 'settled') received += item.amount; }
    else { expense += item.amount; if (item.status === 'settled') paid += item.amount; }
  }
  return { income, expense, balance: income - expense, received, paid, realized: received - paid, toReceive: income - received, toPay: expense - paid };
}

export function settleCardInvoice(items: Transaction[], cardId: string, month: string): Transaction[] {
  return items.map(item => item.cardId === cardId && monthOf(item.date) === month ? { ...item, status: 'settled' } : item);
}
