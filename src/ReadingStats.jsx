import { useState } from 'react';
import { getReadingStats } from './lib/readingStats.js';

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];
const PERIODS = [
  { id: 'month', label: 'Месяц' },
  { id: 'year', label: 'Год' },
  { id: 'all', label: 'Всё время' },
];
const CATEGORIES = [
  { id: 'read', label: 'Прочитано', color: 'var(--coral)' },
  { id: 'reading', label: 'Читаю', color: 'var(--indigo)' },
  { id: 'planned', label: 'В планах', color: 'var(--teal)' },
  { id: 'paused', label: 'Отложено', color: 'var(--yellow)' },
];
const MAX_GOAL = 9999;
const bookDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const plural = new Intl.PluralRules('ru');

export default function ReadingStats({ books, today, goals, goalsLoading, goalsError, onReloadGoals, onSaveGoal }) {
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(() => Number(today.slice(5, 7)));
  const [period, setPeriod] = useState('all');
  const { counts, years, completed } = getReadingStats(books, year, month, today);
  const availableYears = [...new Set([currentYear - 1, currentYear, currentYear + 1, ...years, ...goals.keys()])]
    .sort((left, right) => right - left);
  const completedPeriod = period === 'month'
    ? completed.filter((book) => Number(book.finishedAt.slice(5, 7)) === month)
    : completed;

  return (
    <div className="reading-stats">
      <section className="reading-goal-card" aria-labelledby="reading-goal-title">
        <div className="reading-card-heading">
          <h3 id="reading-goal-title">Цель на {year} год</h3>
          <label className="reading-period">Год
            <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {availableYears.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        </div>
        <ReadingGoal key={year} year={year} count={counts.year.read} target={goals.get(year)}
          loading={goalsLoading} loadError={goalsError} onReloadGoal={onReloadGoals} onSaveGoal={onSaveGoal} />
      </section>

      <section className="reading-chart-card" aria-labelledby="reading-stats-title">
        <div className="reading-card-heading">
          <h3 id="reading-stats-title">Статистика чтения</h3>
          <div className="reading-period-switch" role="group" aria-label="Период статистики">
            {PERIODS.map(({ id, label }) => <button key={id} type="button" aria-pressed={period === id}
              onClick={() => setPeriod(id)}>{label}</button>)}
          </div>
        </div>
        {period !== 'all' && <div className="reading-period-caption">
          {period === 'month' && (
            <label className="reading-period"><span className="sr-only">Месяц</span>
              <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
                {MONTHS.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
              </select>
            </label>
          )}
          <span>{year} год</span>
        </div>}
        <ReadingChart counts={counts[period]} />
        {period !== 'all' && <p className="reading-stat-note">Прочитанные книги учитываются по дате завершения, остальные — по дате добавления.</p>}
        {period !== 'all' && completedPeriod.length > 0 && (
          <details className="reading-period-books" key={period + '-' + year + '-' + month}>
            <summary>{period === 'month' ? 'Прочитанные за месяц' : 'Прочитанные за год'}</summary>
            <ul>{completedPeriod.map((book) => <li key={book.id}>
              <span>{book.title}</span><time dateTime={book.finishedAt}>{bookDate.format(new Date(book.finishedAt))}</time>
            </li>)}</ul>
          </details>
        )}
      </section>
    </div>
  );
}

function ReadingChart({ counts }) {
  const total = CATEGORIES.reduce((sum, { id }) => sum + counts[id], 0);
  let offset = 0;
  const segments = CATEGORIES.flatMap(({ id, color }) => {
    if (counts[id] === 0) return [];
    const size = counts[id] / total * 100;
    const segment = { id, color, size, offset };
    offset += size;
    return [segment];
  });

  return (
    <div className="reading-chart" aria-live="polite">
      <div className="reading-ring">
        <svg viewBox="0 0 128 128" aria-hidden="true" focusable="false">
          <circle cx="64" cy="64" r="52" fill="none" stroke="#ededed" strokeWidth="16" />
          {segments.map(({ id, color, size, offset: start }) => (
            <circle key={id} cx="64" cy="64" r="52" pathLength="100" fill="none" stroke={color} strokeWidth="16"
              strokeDasharray={size + ' ' + (100 - size)} strokeDashoffset={-start} transform="rotate(-90 64 64)" />
          ))}
        </svg>
        <div className="reading-ring-total"><strong>{total}</strong><span>Всего книг</span></div>
      </div>
      <dl className="reading-chart-legend">
        {CATEGORIES.map(({ id, label, color }) => (
          <div key={id}><dt><i style={{ backgroundColor: color }} aria-hidden="true" />{label}</dt><dd>{counts[id]}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function ReadingGoal({ year, count, target, loading, loadError, onReloadGoal, onSaveGoal }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function startEditing() {
    setDraft(target ? String(target) : '');
    setError('');
    setEditing(true);
  }

  async function save(event) {
    event.preventDefault();
    const amount = Number(draft);
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_GOAL || saving) return;

    setSaving(true);
    setError('');
    try {
      await onSaveGoal(year, amount);
      setEditing(false);
    } catch {
      setError('Не удалось сохранить цель. Попробуйте ещё раз.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="reading-goal-main">
        <p className="reading-goal-value" aria-live="polite"><strong>{count}</strong>
          <span>{target ? 'из ' + target + ' ' + (plural.select(target) === 'one' ? 'книги' : 'книг') : 'за год'}</span>
        </p>
        {!loading && !loadError && !editing && (target ? (
          <button type="button" className="button button-secondary reading-goal-edit" onClick={startEditing}
            aria-label="Редактировать годовую цель" title="Редактировать цель"><span aria-hidden="true">✎</span></button>
        ) : <button type="button" className="button button-secondary" onClick={startEditing}>Задать цель</button>)}
      </div>
      {target && <>
        <progress className="reading-goal-progress" max={target} value={Math.min(count, target)} aria-label="Прогресс годовой цели" />
        <p className="reading-stat-note">{count >= target ? 'Цель достигнута' : 'До цели: ' + (target - count)}</p>
      </>}
      {loading && <p className="reading-stat-note" role="status">Загружаем цель…</p>}
      {loadError && <div className="reading-goal-error">
        <p className="form-error" role="alert">{loadError}</p>
        <button type="button" className="button button-secondary" onClick={onReloadGoal}>Повторить</button>
      </div>}
      {editing && <form className="reading-goal-form" onSubmit={save}>
        <div className="reading-goal-controls">
          <label className="field">Книг в цели
            <input autoFocus type="number" min="1" max={MAX_GOAL} step="1" required value={draft} disabled={saving}
              onChange={(event) => { setDraft(event.target.value); setError(''); }} />
          </label>
          <button type="submit" className="button button-secondary" disabled={saving || draft === '' || Number(draft) === target}>
            {saving ? 'Сохраняем…' : 'Сохранить'}
          </button>
          <button type="button" className="button button-plain" disabled={saving} onClick={() => setEditing(false)}>Отмена</button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>}
    </>
  );
}
