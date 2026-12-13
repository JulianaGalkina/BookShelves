import { useEffect, useState } from 'react';
import ReadingStats from './ReadingStats.jsx';
import { supabase } from './lib/supabase.js';

export default function AccountReadingStats({ userId, books, today }) {
  const [goals, setGoals] = useState(() => new Map());
  const [goalsLoading, setGoalsLoading] = useState(true);
  const [goalsError, setGoalsError] = useState('');
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setGoalsLoading(true);
    setGoalsError('');

    async function loadGoals() {
      try {
        const { data, error } = await supabase.from('reading_goals').select('year, target_books')
          .eq('user_id', userId).abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setGoals(new Map(data.map(({ year, target_books }) => [year, target_books])));
      } catch {
        if (!controller.signal.aborted) setGoalsError('Не удалось загрузить годовую цель.');
      } finally {
        if (!controller.signal.aborted) setGoalsLoading(false);
      }
    }

    loadGoals();
    return () => controller.abort();
  }, [userId, loadVersion]);

  async function saveGoal(year, targetBooks) {
    const { error } = await supabase.from('reading_goals').upsert({ user_id: userId, year, target_books: targetBooks },
      { onConflict: 'user_id,year' });
    if (error) throw error;
    setGoals((current) => new Map(current).set(year, targetBooks));
  }

  return <ReadingStats books={books} today={today} goals={goals} goalsLoading={goalsLoading} goalsError={goalsError}
    onReloadGoals={() => setLoadVersion((version) => version + 1)} onSaveGoal={saveGoal} />;
}
