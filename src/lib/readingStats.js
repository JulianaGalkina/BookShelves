const emptyCounts = () => ({ read: 0, reading: 0, planned: 0, paused: 0 });

function localCalendarDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getReadingStats(books, year, month, today) {
  const yearPrefix = String(year).padStart(4, '0');
  const monthPrefix = `${yearPrefix}-${String(month).padStart(2, '0')}`;
  const counts = { all: emptyCounts(), year: emptyCounts(), month: emptyCounts() };
  const years = new Set([year]);
  const completed = [];

  for (const book of books) {
    const { status } = book;
    if (!Object.hasOwn(counts.all, status)) continue;
    counts.all[status] += 1;

    const date = status === 'read' ? book.finishedAt : localCalendarDate(book.addedAt);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || date > today) continue;

    const dateYear = date.slice(0, 4);
    years.add(Number(dateYear));
    if (dateYear !== yearPrefix) continue;

    counts.year[status] += 1;
    if (date.startsWith(monthPrefix)) counts.month[status] += 1;
    if (status === 'read') completed.push(book);
  }

  completed.sort((left, right) => right.finishedAt.localeCompare(left.finishedAt));
  return { counts, years, completed };
}
