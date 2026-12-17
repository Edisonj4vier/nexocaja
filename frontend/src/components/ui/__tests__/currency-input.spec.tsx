import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CurrencyInput } from '../currency-input';

describe('CurrencyInput', () => {
  it('completes .00 in real time as digits are typed', () => {
    const onValueChange = vi.fn();
    render(<CurrencyInput value="" onValueChange={onValueChange} />);

    const input = screen.getByPlaceholderText('0.00') as HTMLInputElement;

    fireEvent.change(input, { target: { value: '100', selectionEnd: 3 } });
    expect(input.value).toBe('100.00');
    expect(onValueChange).toHaveBeenLastCalledWith(100);

    fireEvent.change(input, { target: { value: '1000.00', selectionEnd: 4 } });
    expect(input.value).toBe('1,000.00');
    expect(onValueChange).toHaveBeenLastCalledWith(1000);
  });

  it('supports typing decimals in real time while keeping 2 decimal places', () => {
    const onValueChange = vi.fn();
    render(<CurrencyInput value="" onValueChange={onValueChange} />);

    const input = screen.getByPlaceholderText('0.00') as HTMLInputElement;

    fireEvent.change(input, { target: { value: '2.2', selectionEnd: 3 } });
    expect(input.value).toBe('2.20');
    expect(onValueChange).toHaveBeenLastCalledWith(2.2);

    fireEvent.change(input, { target: { value: '2.250', selectionEnd: 4 } });
    expect(input.value).toBe('2.25');
    expect(onValueChange).toHaveBeenLastCalledWith(2.25);
  });

  it('clears the field when deleting the last integer digit leaving .00', () => {
    const onValueChange = vi.fn();
    render(<CurrencyInput value={1} onValueChange={onValueChange} />);

    const input = screen.getByPlaceholderText('0.00') as HTMLInputElement;
    expect(input.value).toBe('1.00');

    fireEvent.change(input, { target: { value: '.00', selectionEnd: 0 } });
    expect(input.value).toBe('');
    expect(onValueChange).toHaveBeenLastCalledWith('');
  });
});
