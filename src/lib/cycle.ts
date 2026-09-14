export const CYCLE_START_DATE = new Date(2026, 8, 14); // 14 de Setembro de 2026 (Segunda-feira)
export const CYCLE_END_DATE = new Date(2026, 9, 25); // 25 de Outubro de 2026 (Domingo)

export function getCycleInfo(customStart?: Date | string, customEnd?: Date | string) {
  const start = customStart 
    ? (typeof customStart === 'string' ? new Date(customStart + 'T00:00:00') : new Date(customStart))
    : new Date(CYCLE_START_DATE);
  start.setHours(0, 0, 0, 0);

  const end = customEnd
    ? (typeof customEnd === 'string' ? new Date(customEnd + 'T23:59:59') : new Date(customEnd))
    : new Date(CYCLE_END_DATE);
  end.setHours(23, 59, 59, 999);

  // Calcula total de dias
  const diffTotalTime = end.getTime() - start.getTime();
  const totalDays = Math.max(1, Math.round(diffTotalTime / (1000 * 60 * 60 * 24)));
  const totalWeeks = Math.max(1, Math.ceil(totalDays / 7));
  
  const today = new Date();
  const now = new Date(today);
  now.setHours(0, 0, 0, 0);

  const diffTime = now.getTime() - start.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
  
  let currentDay = diffDays;
  if (diffDays < 1) currentDay = 0;
  if (diffDays > totalDays) currentDay = totalDays;
  
  // Cálculo dinâmico de semana
  let currentWeek = Math.ceil(currentDay / 7);
  if (currentWeek < 1) currentWeek = 1;
  if (currentWeek > totalWeeks) currentWeek = totalWeeks;
  
  const cycleProgress = Math.round((currentDay / totalDays) * 100);

  return {
    startDate: start,
    endDate: end,
    totalDays,
    totalWeeks,
    currentDay,
    currentWeek,
    cycleProgress
  };
}

