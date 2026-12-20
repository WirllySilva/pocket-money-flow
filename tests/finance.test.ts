import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, createSchedule, firstInvoiceDate, formatMoneyInput, parseMoneyInput, settleCardInvoice, summarize, toCents, weekStart } from '../src/domain/finance.ts';
import type { Card, Transaction } from '../src/domain/model.ts';

const base: Omit<Transaction,'id'> = { type:'expense', area:'personal', amount:10001, description:'Test', categoryId:'housing', date:'2026-01-31', status:'settled', method:'pix', notes:'' };
const card: Card = { id:'card', name:'Card', owner:'Owner', limit:100000, closingDay:3, dueDay:10, color:'#123456' };
test('currency parsing rejects fractional cents and supports Brazilian notation',()=>{assert.equal(toCents('1.234,56'),123456);assert.equal(toCents('0.01'),1);assert.ok(Number.isNaN(toCents('1,001')));assert.ok(Number.isNaN(toCents('-1')));});
test('currency input advances the decimal separator and preserves exact cents',()=>{assert.equal(formatMoneyInput(1),'0,01');assert.equal(formatMoneyInput(12),'0,12');assert.equal(formatMoneyInput(123),'1,23');assert.equal(formatMoneyInput(123456),'1.234,56');assert.equal(parseMoneyInput('R$ 1.234,56'),123456);assert.equal(parseMoneyInput(''),null);assert.equal(parseMoneyInput('99999999999999999999'),null);assert.equal(formatMoneyInput(Number.MAX_SAFE_INTEGER),'90.071.992.547.409,91');});
test('month arithmetic clamps short months without losing the original day',()=>{assert.equal(addMonths('2026-01-31',1),'2026-02-28');assert.equal(addMonths('2026-01-31',2),'2026-03-31');});
test('installment splits preserve every cent and generate distinct due dates',()=>{const items=createSchedule(base,'installment',3);assert.equal(items.reduce((sum,item)=>sum+item.amount,0),10001);assert.deepEqual(items.map(item=>item.date),['2026-01-31','2026-02-28','2026-03-31']);assert.equal(items[1].status,'pending');});
test('recurring entries keep the full monthly amount',()=>{const items=createSchedule(base,'recurring',3);assert.equal(summarize(items).expense,30003);});
test('credit closing rules correctly place invoices in the next cycle',()=>{assert.equal(firstInvoiceDate('2026-12-02',card),'2026-12-10');assert.equal(firstInvoiceDate('2026-12-03',card),'2027-01-10');assert.equal(firstInvoiceDate('2026-12-24',{...card,closingDay:25,dueDay:5}),'2027-01-05');});
test('invoice settlement does not add a second expense',()=>{const items=createSchedule({...base,method:'credit',cardId:card.id,date:'2026-12-01'},'installment',2,card);const before=summarize(items);const after=summarize(settleCardInvoice(items,card.id,'2026-12'));assert.equal(before.expense,after.expense);assert.equal(after.paid,5001);assert.equal(after.toPay,5000);});
test('driver and personal summaries can be filtered without copying entries',()=>{const personal={...base,id:'one'};const driver={...base,id:'two',area:'driver' as const};const all=[personal,driver];assert.equal(summarize(all).expense,20002);assert.equal(summarize(all.filter(item=>item.area==='driver')).expense,10001);});
test('week starts on Monday across month boundaries',()=>{assert.equal(weekStart('2026-12-20'),'2026-12-14');assert.equal(weekStart('2027-01-01'),'2026-12-28');});
