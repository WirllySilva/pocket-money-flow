import { useState, type FormEvent } from 'react';
import { createSchedule, localDate, toCents } from '../domain/finance';
import type { Transaction, TransactionArea, TransactionType, TransactionStatus, PaymentMethod, ScheduleType, VaultData } from '../domain/model';

interface Props { data: VaultData; initial?: Transaction; area?: TransactionArea; save: (items: Transaction[]) => Promise<void>; remove: (id: string, seriesId?: string) => Promise<void>; close: () => void; }

export default function TransactionForm({ data, initial, area: initialArea, save, remove, close }: Props) {
  const [type, setType] = useState<TransactionType>(initial?.type || 'expense');
  const [area, setArea] = useState<TransactionArea>(initial?.area || initialArea || 'personal');
  const [amount, setAmount] = useState(initial ? (initial.amount / 100).toFixed(2).replace('.', ',') : '');
  const [description, setDescription] = useState(initial?.description || '');
  const [category, setCategory] = useState(initial?.categoryId || (initialArea === 'driver' ? 'fuel' : 'housing'));
  const [date, setDate] = useState(initial?.date || localDate());
  const [status, setStatus] = useState<TransactionStatus>(initial?.status || 'settled');
  const [method, setMethod] = useState<PaymentMethod>(initial?.method || 'pix');
  const [cardId, setCardId] = useState(initial?.cardId || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [platform, setPlatform] = useState(initial?.driverPlatform || 'Uber');
  const [schedule, setSchedule] = useState<ScheduleType>('single');
  const [count, setCount] = useState(6);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const categories = data.categories.filter(item => item.type === type);
  const effectiveCategory = categories.some(item => item.id === category) ? category : categories[0]?.id || '';
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    const cents = toCents(amount);
    if (!Number.isSafeInteger(cents) || cents <= 0 || !description.trim() || !date || !effectiveCategory) { setError('Preencha um valor válido, descrição, data e categoria.'); return; }
    if (area === 'driver' && !data.preferences.driverEnabled && !initial) { setError('Ative o módulo motorista nas configurações.'); return; }
    const card = method === 'credit' && type === 'expense' ? data.cards.find(item => item.id === cardId) : undefined;
    if (method === 'credit' && !card) { setError('Selecione um cartão de crédito.'); return; }
    const base = { type, area, amount: cents, description: description.trim(), categoryId: effectiveCategory, date, status, method, cardId: card?.id, driverPlatform: area === 'driver' && type === 'income' ? platform : undefined, notes: notes.trim() };
    setBusy(true);
    try {
      const items = initial ? [{ ...initial, ...base }] : createSchedule(base, schedule, count, card);
      await save(items); close();
    } catch { setError('Não foi possível salvar. Confira os dados e tente novamente.'); }
    finally { setBusy(false); }
  }
  async function deleteItem(all: boolean) {
    if (!initial || !confirm(all ? 'Excluir todos os lançamentos desta série?' : 'Excluir este lançamento?')) return;
    setBusy(true);
    try { await remove(initial.id, all ? initial.seriesId : undefined); close(); }
    catch { setError('Não foi possível excluir. Tente novamente.'); }
    finally { setBusy(false); }
  }
  return <form className="form-stack" onSubmit={submit}>
    <div className="segmented"><button type="button" className={type === 'expense' ? 'active expense-tab' : ''} onClick={() => setType('expense')}>Despesa</button><button type="button" className={type === 'income' ? 'active' : ''} onClick={() => { setType('income'); if (method === 'credit') setMethod('pix'); }}>Receita</button></div>
    <label>Valor (R$)<input className="amount-input" inputMode="decimal" placeholder="0,00" value={amount} onChange={event => setAmount(event.target.value)} required /></label>
    <label>Descrição<input placeholder="Ex.: supermercado" value={description} onChange={event => setDescription(event.target.value)} maxLength={100} required /></label>
    <div className="form-grid"><label>Categoria<select value={effectiveCategory} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>{initial?.cardId ? 'Vencimento da parcela' : 'Data'}<input type="date" value={date} onChange={event => setDate(event.target.value)} required /></label></div>
    {data.preferences.driverEnabled && <label>Área<select value={area} onChange={event => setArea(event.target.value as TransactionArea)}><option value="personal">Pessoal</option><option value="driver">Motorista</option></select></label>}
    {area === 'driver' && type === 'income' && <label>Plataforma<select value={platform} onChange={event => setPlatform(event.target.value)}>{['Uber', '99', 'inDrive', 'Particular', 'Outros'].map(name => <option key={name}>{name}</option>)}</select></label>}
    <div className="form-grid"><label>Pagamento<select value={method} onChange={event => setMethod(event.target.value as PaymentMethod)}><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="debit">Débito</option>{type === 'expense' && <option value="credit">Crédito</option>}<option value="transfer">Transferência</option></select></label><label>Situação<select value={status} onChange={event => setStatus(event.target.value as TransactionStatus)} disabled={!initial && method === 'credit'}><option value="settled">{type === 'income' ? 'Recebido' : 'Pago'}</option><option value="pending">Pendente</option></select></label></div>
    {method === 'credit' && <label>Cartão<select value={cardId} onChange={event => setCardId(event.target.value)} required><option value="">Selecione</option>{data.cards.map(item => <option value={item.id} key={item.id}>{item.name} · {item.owner}</option>)}</select></label>}
    {!initial && <><label>Repetição<select value={schedule} onChange={event => setSchedule(event.target.value as ScheduleType)}><option value="single">Única</option><option value="installment">Parcelada (valor total)</option><option value="recurring">Recorrente (valor mensal)</option></select></label>{schedule !== 'single' && <label>{schedule === 'installment' ? 'Número de parcelas' : 'Número de meses'}<input type="number" min="2" max="60" value={count} onChange={event => setCount(Number(event.target.value))} required/></label>}</>}
    <label>Observação<textarea rows={2} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Opcional" /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary-button" disabled={busy} type="submit">{busy ? 'Salvando…' : 'Salvar lançamento'}</button>
    {initial && <div className="form-grid"><button type="button" className="danger-button" disabled={busy} onClick={() => void deleteItem(false)}>Excluir lançamento</button>{initial.seriesId && <button type="button" className="danger-button" disabled={busy} onClick={() => void deleteItem(true)}>Excluir série</button>}</div>}
  </form>;
}
