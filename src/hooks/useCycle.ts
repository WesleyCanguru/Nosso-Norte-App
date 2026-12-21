import { useState, useEffect, useCallback } from 'react';
import { useUser } from './useUser';
import { supabase } from '@/lib/supabase';
import { addDays, format, parseISO } from 'date-fns';

export type Cycle = {
  id: string;
  user_name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
};

const DEFAULT_CYCLE_START = '2026-04-06';
const DEFAULT_CYCLE_END = '2026-06-28';

const isTempSixWeekSprint = (c: Cycle | null | undefined) =>
  Boolean(c && c.start_date === '2026-09-14' && c.end_date === '2026-10-25');

const isLocalCycleId = (id: string) =>
  id.startsWith('local_cycle_') || id.startsWith('cycle_');

export function useCycle() {
  const user = useUser();
  const [cycle, setCycle] = useState<Cycle | null>(() => {
    try {
      const saved = localStorage.getItem('w12_active_cycle');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (isTempSixWeekSprint(parsed)) {
          return {
            ...parsed,
            end_date: format(addDays(parseISO(parsed.start_date), 12 * 7), 'yyyy-MM-dd')
          };
        }
        return parsed;
      }
    } catch {}
    return null;
  });
  const [loading, setLoading] = useState(true);

  const fetchCycle = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    
    // Check cached cycle for this user
    let cachedCycle: Cycle | null = null;
    try {
      const cached = localStorage.getItem(`w12_cycle_${user.name}`) || localStorage.getItem('w12_active_cycle');
      if (cached) {
        cachedCycle = JSON.parse(cached);
        if (isTempSixWeekSprint(cachedCycle) && cachedCycle) {
          cachedCycle = {
            ...cachedCycle,
            end_date: format(addDays(parseISO(cachedCycle.start_date), 12 * 7), 'yyyy-MM-dd')
          };
        }
        if (cachedCycle) {
          setCycle(cachedCycle);
        }
      }
    } catch {}

    try {
      const { data, error } = await supabase
        .from('cycles')
        .select('*')
        .eq('user_name', user.name)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }
      
      if (data) {
        if (isTempSixWeekSprint(data)) {
          const twelveWeekEnd = format(addDays(parseISO(data.start_date), 12 * 7), 'yyyy-MM-dd');
          const updatedCycleObj: Cycle = {
            ...data,
            end_date: twelveWeekEnd
          };
          try {
            await supabase
              .from('cycles')
              .update({ end_date: twelveWeekEnd })
              .eq('id', data.id);
          } catch (e) {
            console.warn("Could not update cycle on Supabase, updated locally:", e);
          }
          setCycle(updatedCycleObj);
          localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(updatedCycleObj));
          localStorage.setItem('w12_active_cycle', JSON.stringify(updatedCycleObj));
        } else {
          setCycle(data);
          localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(data));
          localStorage.setItem('w12_active_cycle', JSON.stringify(data));
        }
      } else if (!cachedCycle) {
        // Create initial default 12-week cycle for user
        const defaultCycle: Cycle = {
          id: `local_cycle_${user.name.toLowerCase()}_${Date.now()}`,
          user_name: user.name,
          start_date: DEFAULT_CYCLE_START,
          end_date: DEFAULT_CYCLE_END,
          is_active: true
        };

        try {
          const { data: inserted } = await supabase
            .from('cycles')
            .insert([{
              user_name: user.name,
              start_date: DEFAULT_CYCLE_START,
              end_date: DEFAULT_CYCLE_END,
              is_active: true
            }])
            .select()
            .single();

          if (inserted) {
            setCycle(inserted);
            localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(inserted));
            localStorage.setItem('w12_active_cycle', JSON.stringify(inserted));
            return;
          }
        } catch {
          // Silent catch on insert
        }

        setCycle(defaultCycle);
        localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(defaultCycle));
        localStorage.setItem('w12_active_cycle', JSON.stringify(defaultCycle));
      }
    } catch (e) {
      console.warn("Supabase fetch notice (using cached cycle):", e);
      if (!cycle && !cachedCycle) {
        const fallback: Cycle = {
          id: `local_cycle_${user.name.toLowerCase()}_${Date.now()}`,
          user_name: user.name,
          start_date: DEFAULT_CYCLE_START,
          end_date: DEFAULT_CYCLE_END,
          is_active: true
        };
        setCycle(fallback);
        localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(fallback));
        localStorage.setItem('w12_active_cycle', JSON.stringify(fallback));
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchCycle();
  }, [fetchCycle]);

  const startNewCycle = async (startDate: string) => {
    if (!user) return;

    const start = parseISO(startDate);
    const end = addDays(start, 12 * 7); // 12 semanas (84 dias)
    const endDate = format(end, 'yyyy-MM-dd');

    const newCycleObj: Cycle = {
      id: `local_cycle_${Date.now()}`,
      user_name: user.name,
      start_date: startDate,
      end_date: endDate,
      is_active: true
    };

    try {
      // Deactivate old cycles
      await supabase
        .from('cycles')
        .update({ is_active: false })
        .eq('user_name', user.name);

      const { data, error } = await supabase
        .from('cycles')
        .insert([{
          user_name: user.name,
          start_date: startDate,
          end_date: endDate,
          is_active: true
        }])
        .select()
        .single();

      if (error) throw error;
      if (data) {
        setCycle(data);
        localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(data));
        localStorage.setItem('w12_active_cycle', JSON.stringify(data));
        return;
      }
    } catch (e) {
      console.warn("Failed to start new cycle on Supabase, saving locally:", e);
    }

    setCycle(newCycleObj);
    localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(newCycleObj));
    localStorage.setItem('w12_active_cycle', JSON.stringify(newCycleObj));
  };

  const updateCycleDates = async (newStartDate: string) => {
    if (!user || !cycle) return;

    const start = parseISO(newStartDate);
    const end = addDays(start, 12 * 7); // 12 semanas (84 dias)
    const endDate = format(end, 'yyyy-MM-dd');

    const updatedCycle: Cycle = {
      ...cycle,
      start_date: newStartDate,
      end_date: endDate
    };

    if (!isLocalCycleId(cycle.id)) {
      try {
        const { data, error } = await supabase
          .from('cycles')
          .update({ start_date: newStartDate, end_date: endDate })
          .eq('id', cycle.id)
          .select()
          .single();

        if (error) throw error;
        if (data) {
          setCycle(data);
          localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(data));
          localStorage.setItem('w12_active_cycle', JSON.stringify(data));
          return;
        }
      } catch (e) {
        console.warn("Failed to update cycle dates on Supabase, updating locally:", e);
      }
    }

    setCycle(updatedCycle);
    localStorage.setItem(`w12_cycle_${user.name}`, JSON.stringify(updatedCycle));
    localStorage.setItem('w12_active_cycle', JSON.stringify(updatedCycle));
  };

  return { cycle, startNewCycle, updateCycleDates, loading, refresh: fetchCycle };
}

