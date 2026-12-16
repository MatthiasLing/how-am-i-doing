export default function PeriodNavigation({
  isCurrent,
  label,
  labelId,
  onToday,
}: {
  isCurrent: boolean;
  label: string | number;
  labelId: string;
  onToday: () => void;
}) {
  return (
    <div
      aria-label="Navigate period"
      className="period-navigation"
    >
      <p className="period-label" id={labelId} key={label}>{label}</p>
      {!isCurrent && <button className="period-today-button" onClick={onToday} type="button">Today</button>}
    </div>
  );
}
