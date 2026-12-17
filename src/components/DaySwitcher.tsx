import { addDays, formatWeekday, formatWeekdayLong } from '../lib/dates.ts';

interface Props {
  today: Date;
  offset: number;
  min: number;
  max: number;
  onChange: (offset: number) => void;
}

export function DaySwitcher({ today, offset, min, max, onChange }: Props) {
  const step = (to: number) => {
    const date = addDays(today, to);
    return (
      <button type="button" disabled={to < min || to > max} aria-label={formatWeekdayLong(date)} onClick={() => onChange(to)}>
        {formatWeekday(date)}
      </button>
    );
  };

  return (
    <nav class="days" aria-label="Change day">
      {step(offset - 1)}
      <button type="button" aria-current={offset === 0 ? 'date' : undefined} onClick={() => onChange(0)}>
        Today
      </button>
      {step(offset + 1)}
    </nav>
  );
}
