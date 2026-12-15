/** Split "Lesson 3 · Names" into { number: '3', name: 'Names' }. */
export function parseLessonTitle(title: string): { number: string; name: string } | null {
  const match = title.match(/^Lesson\s+(\d+)\s*[·•\-–—]\s*(.+)$/i);
  return match ? { number: match[1], name: match[2] } : null;
}
