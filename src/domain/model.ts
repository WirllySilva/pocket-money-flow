export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'settled' | 'pending';
export type TransactionArea = 'personal' | 'driver';
export type PaymentMethod = 'pix' | 'cash' | 'debit' | 'credit' | 'transfer';
export type ScheduleType = 'single' | 'installment' | 'recurring';

export interface Category {
  id: string;
  type: TransactionType;
  name: string;
  color: string;
  icon: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  area: TransactionArea;
  amount: number; // Integer cents, never floating-point currency.
  description: string;
  categoryId: string;
  date: string; // Local calendar date, YYYY-MM-DD.
  purchaseDate?: string;
  status: TransactionStatus;
  method: PaymentMethod;
  cardId?: string;
  notes: string;
  driverPlatform?: string;
  seriesId?: string;
  seriesType?: Exclude<ScheduleType, 'single'>;
  installmentNumber?: number;
  installmentCount?: number;
}

export interface Card {
  id: string;
  name: string;
  owner: string;
  limit: number;
  closingDay: number;
  dueDay: number;
  color: string;
}

export interface DriverLog {
  id: string;
  date: string;
  distance: number;
  hours: number;
  rides: number;
}

export interface Preferences {
  driverEnabled: boolean;
  includeDriver: boolean;
  cumulativeBalance: boolean;
  hideAmounts: boolean;
  theme: 'light' | 'dark';
  weeklyGoal: number;
}

export interface VaultData {
  schemaVersion: 1;
  transactions: Transaction[];
  categories: Category[];
  cards: Card[];
  driverLogs: DriverLog[];
  preferences: Preferences;
  notes: Record<string, string>;
}

export const defaultCategories: Category[] = [
  { id: 'housing', type: 'expense', name: 'Moradia', color: '#477b65', icon: 'home' },
  { id: 'groceries', type: 'expense', name: 'Supermercado', color: '#cb8b45', icon: 'shopping-basket' },
  { id: 'food', type: 'expense', name: 'Alimentação', color: '#d17f64', icon: 'utensils' },
  { id: 'transport', type: 'expense', name: 'Transporte', color: '#5781b2', icon: 'car' },
  { id: 'health', type: 'expense', name: 'Saúde', color: '#c26a9c', icon: 'heart-pulse' },
  { id: 'education', type: 'expense', name: 'Educação', color: '#8374bb', icon: 'graduation-cap' },
  { id: 'leisure', type: 'expense', name: 'Lazer', color: '#a46bbf', icon: 'sparkles' },
  { id: 'services', type: 'expense', name: 'Serviços', color: '#7895a4', icon: 'wrench' },
  { id: 'fuel', type: 'expense', name: 'Combustível', color: '#e1a53e', icon: 'fuel' },
  { id: 'maintenance', type: 'expense', name: 'Manutenção', color: '#8b8175', icon: 'wrench' },
  { id: 'parking', type: 'expense', name: 'Pedágio e estacionamento', color: '#528d9f', icon: 'car' },
  { id: 'other-expense', type: 'expense', name: 'Outros', color: '#8b9693', icon: 'ellipsis' },
  { id: 'salary', type: 'income', name: 'Salário', color: '#349a74', icon: 'wallet' },
  { id: 'rides', type: 'income', name: 'Corridas', color: '#408a72', icon: 'car' },
  { id: 'bonus', type: 'income', name: 'Bonificações e gorjetas', color: '#bfa54e', icon: 'gift' },
  { id: 'investment', type: 'income', name: 'Investimentos', color: '#7485ba', icon: 'trending-up' },
  { id: 'freelance', type: 'income', name: 'Serviços e renda extra', color: '#6d9a9d', icon: 'briefcase' },
  { id: 'other-income', type: 'income', name: 'Outros', color: '#8b9693', icon: 'ellipsis' },
];

export function emptyVault(): VaultData {
  return {
    schemaVersion: 1, transactions: [], categories: structuredClone(defaultCategories), cards: [], driverLogs: [], notes: {},
    preferences: { driverEnabled: true, includeDriver: true, cumulativeBalance: false, hideAmounts: false, theme: 'light', weeklyGoal: 0 },
  };
}
