import type { InputHTMLAttributes } from 'react';
import { formatMoneyInput, parseMoneyInput } from '../domain/finance';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> {
  value: number | null;
  onValueChange: (value: number | null) => void;
}

export default function MoneyInput({ value, onValueChange, ...props }: Props) {
  return <input
    {...props}
    type="text"
    inputMode="numeric"
    placeholder={props.placeholder ?? '0,00'}
    value={formatMoneyInput(value)}
    onChange={event => {
      const next = parseMoneyInput(event.target.value);
      if (next !== null || !/\d/.test(event.target.value)) onValueChange(next);
    }}
  />;
}
