/** Format milliseconds as M:SS. */
export function formatTime(millis: number): string {
  const safe = Math.max(0, millis);
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
