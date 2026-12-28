type Counter = { day: number; count: number };
export function reserve(previous: Counter | undefined, now: number): Counter | null {
  const day = Math.floor(now / 86400000);
  const count = previous?.day === day ? previous.count : 0;
  return count >= 150 ? null : { day, count: count + 1 };
}
