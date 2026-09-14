import React, { useState, useEffect } from "react";
import { 
  TrendingUp, 
  Target, 
  Trophy,
  Flame,
  CheckCircle2,
  Calendar,
  Sparkles,
  Info,
  ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUser } from "@/hooks/useUser";
import { supabase } from "@/lib/supabase";
import { useCycle } from "@/hooks/useCycle";
import { parseISO, format, addDays, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";

type Habit = {
  id: string;
  name: string;
  color?: string;
  frequency_per_week: number;
  goal_id?: string;
  area?: string;
};

type HabitLog = {
  id: string;
  habit_id: string;
  date: string;
  completed: boolean;
};

export function Estatisticas() {
  const user = useUser();
  const { cycle } = useCycle();
  const [loading, setLoading] = useState(true);
  const [habitsData, setHabitsData] = useState<any[]>([]);
  const [weeklyData, setWeeklyData] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [overview, setOverview] = useState({
    aderenciaSemanal: 0,
    aderenciaMensal: 0,
    aderenciaTotal: 0,
    totalConcluido: 0,
    habitosAtivos: 0,
    maisConsistente: { name: "---", val: "0%" },
    maiorStreak: { name: "---", val: "0 dias" },
    maisExecutado: { name: "---", val: "0 conclusões" }
  });

  useEffect(() => {
    if (user) {
      fetchStats();
    }
  }, [user, cycle]);

  const fetchStats = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [habitsRes, logsRes, goalsRes] = await Promise.all([
        supabase.from('habits').select('*').eq('user_name', user.name),
        supabase.from('habit_logs').select('*').eq('user_name', user.name),
        supabase.from('cycle_outcomes').select('*').eq('user_name', user.name).order('created_at', { ascending: true })
      ]);

      const habits = (habitsRes.data || []) as Habit[];
      const logs = (logsRes.data || []) as HabitLog[];
      const outcomes = goalsRes.data || [];
      
      setGoals(outcomes);

      const activeHabits = habits.length || 0;
      const completedLogs = logs.filter(l => l.completed && l.date);
      const totalConcluido = completedLogs.length;

      const now = new Date();
      
      // Calculate Monday of current week (Calendar)
      const currentWeekMonday = new Date(now);
      const dayOfWeek = now.getDay();
      const diffDay = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
      currentWeekMonday.setDate(diffDay);
      currentWeekMonday.setHours(0, 0, 0, 0);

      const lastWeekMonday = new Date(currentWeekMonday);
      lastWeekMonday.setDate(currentWeekMonday.getDate() - 7);

      const nextMonday = new Date(currentWeekMonday);
      nextMonday.setDate(currentWeekMonday.getDate() + 7);

      // Process each habit statistics and calculate streaks
      let globalBestStreakHabit = { name: "---", streak: 0 };

      const processedHabits = habits.map(h => {
        const allHLogs = completedLogs.filter(l => l.habit_id === h.id);
        
        const getWeekAdherence = (start: Date, end: Date) => {
          const count = allHLogs.filter(l => {
            const d = new Date(l.date + 'T12:00:00');
            return d >= start && d < end;
          }).length;
          const expected = h.frequency_per_week || 7;
          return Math.min(100, Math.round((count / expected) * 100));
        };

        const currentWeekAd = getWeekAdherence(currentWeekMonday, nextMonday);
        const lastWeekAd = getWeekAdherence(lastWeekMonday, currentWeekMonday);
        
        let cycleAd = 0;
        if (cycle) {
          const cycleStart = new Date(cycle.start_date + 'T00:00:00');
          const cycleLogs = allHLogs.filter(l => {
            const d = new Date(l.date + 'T12:00:00');
            return d >= cycleStart && d <= now;
          });

          const elapsedMs = Math.max(1, now.getTime() - cycleStart.getTime());
          const weeksElapsed = Math.max(1, elapsedMs / (1000 * 3600 * 24 * 7));
          const totalExpectedSoFar = weeksElapsed * (h.frequency_per_week || 7);
          
          cycleAd = Math.min(100, Math.round((cycleLogs.length / totalExpectedSoFar) * 100));
        }

        // Calculate max streak of consecutive days for this specific habit
        const uniqueDates = Array.from(new Set(allHLogs.map(l => l.date))).sort();
        let habitMaxStreak = 0;
        let tempStreak = 0;
        let prevDate: Date | null = null;

        for (const dStr of uniqueDates) {
          const currentDate = new Date(dStr + 'T12:00:00');
          if (!prevDate) {
            tempStreak = 1;
            habitMaxStreak = 1;
          } else {
            const diffTime = currentDate.getTime() - prevDate.getTime();
            const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
            if (diffDays === 1) {
              tempStreak += 1;
              if (tempStreak > habitMaxStreak) {
                habitMaxStreak = tempStreak;
              }
            } else if (diffDays > 1) {
              tempStreak = 1;
            }
          }
          prevDate = currentDate;
        }

        if (habitMaxStreak > globalBestStreakHabit.streak) {
          globalBestStreakHabit = {
            name: h.name,
            streak: habitMaxStreak
          };
        }

        return {
          ...h,
          totalDone: allHLogs.length,
          adCurrent: currentWeekAd,
          adLast: lastWeekAd,
          adCycle: cycleAd,
          maxStreak: habitMaxStreak
        };
      });

      // Weekly score calculation for the Cycle
      let weeklyScores: number[] = [];
      let currentWeekScore = 0;
      let cycleWeeks: any[] = [];

      if (cycle) {
        const cycleStart = parseISO(cycle.start_date);
        const cycleEnd = cycle.end_date ? parseISO(cycle.end_date) : addDays(cycleStart, 42);
        const totalWeeks = Math.max(1, Math.ceil((cycleEnd.getTime() - cycleStart.getTime()) / (1000 * 3600 * 24 * 7)));
        const totalExpectedPerWeek = habits.reduce((acc, h) => acc + (h.frequency_per_week || 7), 0) || 0;

        for (let i = 0; i < totalWeeks; i++) {
          const weekStart = addDays(cycleStart, i * 7);
          weekStart.setHours(0, 0, 0, 0);

          const weekEnd = addDays(weekStart, 6);
          weekEnd.setHours(23, 59, 59, 999);

          const weekStartStr = format(weekStart, 'yyyy-MM-dd');
          const weekEndStr = format(weekEnd, 'yyyy-MM-dd');

          const weekLogs = completedLogs.filter(l => {
            return l.date >= weekStartStr && l.date <= weekEndStr;
          });

          // Capped adherence per habit to avoid single habit overloading
          let validCompletions = 0;
          habits.forEach(h => {
            const hCount = weekLogs.filter(l => l.habit_id === h.id).length;
            validCompletions += Math.min(hCount, h.frequency_per_week || 7);
          });

          const score = totalExpectedPerWeek > 0 
            ? Math.min(100, Math.round((validCompletions / totalExpectedPerWeek) * 100)) 
            : 0;
          
          const isCurrent = now >= weekStart && now <= weekEnd;
          const isPast = now > weekEnd;
          const isFuture = now < weekStart;
          
          if (isCurrent) {
            currentWeekScore = score;
            // Set current week as initially highlighted if none selected
            if (selectedWeek === null) {
              setSelectedWeek(i + 1);
            }
          }
          
          if (isPast || isCurrent) {
            weeklyScores.push(score);
          }

          cycleWeeks.push({
            week: i + 1,
            score,
            totalDone: validCompletions,
            totalExpected: totalExpectedPerWeek,
            weekStartStr: format(weekStart, 'dd/MM', { locale: ptBR }),
            weekEndStr: format(weekEnd, 'dd/MM', { locale: ptBR }),
            isCurrent,
            isPast,
            isFuture
          });
        }
        setWeeklyData(cycleWeeks);
      }

      setHabitsData(processedHabits);

      // Calculations for the Highlight Cards
      // Most Consistent
      const sortedByConsistency = [...processedHabits].sort((a, b) => b.adCycle - a.adCycle);
      const mostConsistent = sortedByConsistency[0];

      // Most Executed
      const sortedByDone = [...processedHabits].sort((a, b) => b.totalDone - a.totalDone);
      const mostExecuted = sortedByDone[0];

      // Streak fallback if no individual habit has consecutive days
      if (globalBestStreakHabit.streak === 0 && completedLogs.length > 0) {
        // Global consecutive active days check
        const allUniqueDates = Array.from(new Set(completedLogs.map(l => l.date))).sort();
        let globalTemp = 0;
        let globalMax = 0;
        let pDate: Date | null = null;
        for (const dStr of allUniqueDates) {
          const cDate = new Date(dStr + 'T12:00:00');
          if (!pDate) {
            globalTemp = 1;
            globalMax = 1;
          } else {
            const diffTime = cDate.getTime() - pDate.getTime();
            const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
            if (diffDays === 1) {
              globalTemp += 1;
              if (globalTemp > globalMax) globalMax = globalTemp;
            } else if (diffDays > 1) {
              globalTemp = 1;
            }
          }
          pDate = cDate;
        }
        if (globalMax > 0) {
          globalBestStreakHabit = {
            name: "Dias Ativos Gerais",
            streak: globalMax
          };
        }
      }

      setOverview({
        aderenciaSemanal: currentWeekScore,
        aderenciaMensal: weeklyScores.length > 0 ? Math.round(weeklyScores.reduce((a, b) => a + b, 0) / weeklyScores.length) : 0,
        aderenciaTotal: weeklyScores.length > 0 ? Math.round(weeklyScores.reduce((a, b) => a + b, 0) / weeklyScores.length) : 0,
        totalConcluido,
        habitosAtivos: activeHabits,
        maisConsistente: mostConsistent && mostConsistent.adCycle > 0 
          ? { name: mostConsistent.name, val: `Melhor média de ciclo (${mostConsistent.adCycle}%)` } 
          : { name: mostConsistent?.name || '---', val: 'Em evolução' },
        maiorStreak: globalBestStreakHabit.streak > 0 
          ? { 
              name: globalBestStreakHabit.name, 
              val: `${globalBestStreakHabit.streak} ${globalBestStreakHabit.streak === 1 ? 'dia consecutivo' : 'dias consecutivos'}` 
            } 
          : { name: 'Sem sequência ativa', val: 'Complete dias seguidos' },
        maisExecutado: mostExecuted && mostExecuted.totalDone > 0 
          ? { 
              name: mostExecuted.name, 
              val: `${mostExecuted.totalDone} ${mostExecuted.totalDone === 1 ? 'conclusão' : 'conclusões'}` 
            } 
          : { name: '---', val: '0 conclusões' }
      });

    } catch (error) {
       console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const activeSelectedWeekData = weeklyData.find(w => w.week === selectedWeek);

  return (
    <div className="max-w-5xl mx-auto space-y-8 md:space-y-12 pb-16 px-4 md:px-0">
      <header className="space-y-3 md:space-y-4">
        <h1 className="text-3xl md:text-5xl font-display font-bold text-secondary tracking-tight">
          Estatísticas
        </h1>
        <p className="text-text-muted text-base md:text-lg max-w-lg font-medium">
          Acompanhamento de execução e métricas no Sprint de 6 Semanas (Missão Europa).
        </p>
      </header>

      {/* Hero Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        <StatCard 
          label="ADERÊNCIA DA SEMANA" 
          value={`${overview.aderenciaSemanal}%`} 
          icon={TrendingUp}
          color="text-primary"
          description="Meta de excelência: 85%"
        />
        <StatCard 
          label="TOTAL CONCLUÍDO" 
          value={overview.totalConcluido.toString()} 
          icon={Target}
          color="text-accent"
          description="Evolução acumulada no banco"
        />
        <StatCard 
          label="HÁBITOS ATIVOS" 
          value={overview.habitosAtivos.toString()} 
          icon={Trophy}
          color="text-orange-500"
          description="Disciplinas em foco"
        />
      </div>

      {/* Cycle Weekly performance */}
      {cycle && (
        <section className="bg-surface border border-surface-border rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-display font-bold text-secondary">Execução Semanal</h2>
              <p className="text-xs text-text-muted font-medium mt-1">
                Sua jornada e taxa de adesão nas {weeklyData.length || 6} semanas do ciclo
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto px-3.5 py-1.5 bg-primary/10 rounded-full border border-primary/20">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span className="text-[11px] font-bold text-primary uppercase tracking-widest">Meta de Excelência: 85%</span>
            </div>
          </div>

          {/* Dica amigável no mobile sobre o scroll e toque */}
          <div className="flex items-center justify-between text-xs text-text-muted bg-surface-hover/40 px-3.5 py-2 rounded-xl border border-surface-border/50 md:hidden">
            <span className="flex items-center gap-1.5">
              <span>💡</span>
              <span>Deslize para navegar pelas {weeklyData.length || 6} semanas</span>
            </span>
            <span className="font-bold text-primary text-[10px] uppercase tracking-wider">⟵ Deslize ⟶</span>
          </div>

          {/* Container Scrollável no Mobile com respiração e visual 100% livre no Desktop */}
          <div className="overflow-x-auto pb-4 pt-4 -mx-2 px-2 scrollbar-none">
            <div className="min-w-[620px] md:min-w-0 md:w-full flex flex-col h-64 md:h-72 justify-end">
              {/* Arena do gráfico com linha guia de 85% */}
              <div className="relative flex-1 flex gap-2 md:gap-3 items-stretch">
                {/* Linha guia de 85% */}
                <div 
                  className="absolute left-0 right-0 border-t-2 border-dashed border-primary/40 pointer-events-none z-0" 
                  style={{ bottom: '85%' }} 
                />
                <span 
                  className="absolute right-0 -top-3 text-[9px] md:text-[10px] font-extrabold text-primary bg-surface px-1.5 py-0.5 rounded-md border border-primary/20 tracking-wider uppercase pointer-events-none shadow-xs z-10"
                  style={{ bottom: '85%' }}
                >
                  Meta 85%
                </span>
                
                {weeklyData.map((w) => {
                  const isSelected = selectedWeek === w.week;
                  return (
                    <div 
                      key={w.week} 
                      onClick={() => setSelectedWeek(isSelected ? null : w.week)}
                      className={cn(
                        "flex-1 flex flex-col justify-end items-center h-full group relative z-10 cursor-pointer transition-transform",
                        isSelected && "scale-[1.02]"
                      )}
                    >
                      {/* Percentual SEMPRE VISÍVEL no topo da barra (Desktop e Mobile) */}
                      <div className="h-7 flex items-center justify-center w-full mb-1">
                        {!w.isFuture ? (
                          <span className={cn(
                            "text-[10px] md:text-xs font-black tracking-tight px-1.5 py-0.5 rounded transition-all select-none",
                            w.score >= 85 
                              ? "bg-primary text-white shadow-xs" 
                              : "bg-surface-hover border border-surface-border text-secondary",
                            w.isCurrent && "ring-2 ring-primary ring-offset-1 ring-offset-surface font-black",
                            isSelected && "bg-secondary text-white ring-2 ring-primary"
                          )}>
                            {w.score}%
                          </span>
                        ) : (
                          <span className="text-[10px] text-text-muted/30 font-bold select-none">-</span>
                        )}
                      </div>

                      {/* Container da barra */}
                      <div className="relative w-full flex-1 flex items-end justify-center min-h-[50px]">
                        <div 
                          className={cn(
                            "w-full max-w-[32px] md:max-w-[38px] rounded-t-xl transition-all duration-300 relative flex flex-col justify-end",
                            w.isFuture 
                              ? "bg-surface-border/20 border border-dashed border-surface-border/50 h-[8%]" 
                              : w.score >= 85 
                                ? "bg-primary hover:brightness-105 shadow-sm shadow-primary/20" 
                                : "bg-accent/45 hover:brightness-105 border border-accent/20",
                            w.isCurrent && "ring-2 ring-primary ring-offset-2 ring-offset-surface",
                            isSelected && "ring-4 ring-primary ring-offset-2 ring-offset-surface z-20"
                          )}
                          style={{ height: w.isFuture ? '8%' : `${Math.max(10, w.score)}%` }}
                        >
                          {/* Efeito sutil no topo da barra cheia */}
                          {w.score >= 85 && (
                            <div className="h-1.5 w-full bg-white/20 rounded-t-xl" />
                          )}
                        </div>
                      </div>

                      {/* Rótulo da semana abaixo da barra */}
                      <div className={cn(
                        "mt-2 text-center w-full transition-all duration-200 select-none",
                        w.isCurrent 
                          ? "text-primary font-black" 
                          : isSelected 
                            ? "text-secondary font-bold" 
                            : "text-text-muted font-bold"
                      )}>
                        <span className={cn(
                          "text-[10px] md:text-xs block",
                          w.isCurrent && "text-primary font-black scale-105",
                          isSelected && "text-secondary font-black"
                        )}>
                          S{w.week}
                        </span>
                        {w.isCurrent && (
                          <span className="text-[8px] uppercase tracking-wider text-primary font-extrabold block -mt-0.5">
                            Atual
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Painel de detalhes da semana selecionada */}
          {activeSelectedWeekData && (
            <div className="bg-surface-hover/50 border border-surface-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-sm text-white shadow-xs",
                  activeSelectedWeekData.score >= 85 ? "bg-primary" : "bg-accent"
                )}>
                  S{activeSelectedWeekData.week}
                </div>
                <div>
                  <h4 className="font-bold text-secondary text-sm">
                    Semana {activeSelectedWeekData.week} ({activeSelectedWeekData.weekStartStr} - {activeSelectedWeekData.weekEndStr})
                  </h4>
                  <p className="text-xs text-text-muted mt-0.5">
                    {activeSelectedWeekData.isFuture 
                      ? "Semana futura ainda não iniciada." 
                      : `${activeSelectedWeekData.totalDone} de ${activeSelectedWeekData.totalExpected} conclusões planejadas realizadas.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-auto">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">Aderência</span>
                  <span className={cn(
                    "font-display font-extrabold text-base md:text-lg",
                    activeSelectedWeekData.score >= 85 ? "text-primary" : "text-secondary"
                  )}>
                    {activeSelectedWeekData.isFuture ? "-" : `${activeSelectedWeekData.score}%`}
                  </span>
                </div>
                <span className={cn(
                  "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                  activeSelectedWeekData.score >= 85 
                    ? "bg-primary/10 text-primary border border-primary/20" 
                    : "bg-accent/15 text-accent border border-accent/25"
                )}>
                  {activeSelectedWeekData.score >= 85 ? "Meta Batida" : "Abaixo de 85%"}
                </span>
              </div>
            </div>
          )}

          {/* Legenda */}
          <div className="pt-4 border-t border-surface-border flex flex-wrap items-center gap-4 md:gap-8">
            <div className="flex items-center gap-2">
              <div className="w-3.5 h-3.5 bg-primary rounded-md shadow-xs" />
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">META ALCANÇADA (85%+)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3.5 h-3.5 bg-accent/45 rounded-md border border-accent/20" />
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">ABAIXO DA META</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3.5 h-3.5 bg-surface-border/30 rounded-md border border-dashed border-surface-border" />
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">SEMANA FUTURA</span>
            </div>
          </div>
        </section>
      )}

      {/* Mini Stats Grid - Consistência, Maior Streak e Mais Executado */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        <MiniStatCard 
          label="MAIS CONSISTENTE" 
          value={overview.maisConsistente.name} 
          subtext={overview.maisConsistente.val}
          icon={Sparkles}
        />
        <MiniStatCard 
          label="MAIOR STREAK" 
          value={overview.maiorStreak.name} 
          subtext={overview.maiorStreak.val} 
          icon={Flame} 
        />
        <MiniStatCard 
          label="MAIS EXECUTADO" 
          value={overview.maisExecutado.name} 
          subtext={overview.maisExecutado.val} 
          icon={Target}
        />
      </div>

      {/* Por Hábito Section */}
      <section className="space-y-8 pt-4">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-display font-bold text-secondary">Aderência por Hábito</h2>
            <p className="text-xs text-text-muted font-medium mt-1">
              Visão detalhada do seu compromisso com cada disciplina e histórico de conclusões
            </p>
          </div>
          <span className="text-xs font-bold text-text-muted uppercase tracking-widest bg-surface px-3 py-1.5 rounded-xl border border-surface-border self-start sm:self-auto">
            {habitsData.length} Disciplinas Cadastradas
          </span>
        </header>
        
        <div className="space-y-10">
          {[...goals, { id: null, title: 'Hábitos de Manutenção & Rotina' }].map((group) => {
            const groupHabits = habitsData.filter(h => h.goal_id === group.id || (!h.goal_id && group.id === null));
            if (groupHabits.length === 0) return null;

            return (
              <div key={group.id || 'unlinked'} className="space-y-5">
                <div className="flex items-center gap-3 border-b border-surface-border pb-3">
                  <div className={cn(
                    "w-2.5 h-2.5 rounded-full",
                    group.id ? "bg-primary" : "bg-accent"
                  )} />
                  <h3 className="text-xs font-bold text-secondary uppercase tracking-[0.3em] font-display">
                    {group.title}
                  </h3>
                  <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest ml-auto bg-surface-hover px-2.5 py-0.5 rounded-md border border-surface-border/50">
                    {groupHabits.length} {groupHabits.length === 1 ? 'Hábito' : 'Hábitos'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {groupHabits.map(habit => (
                    <div 
                      key={habit.id} 
                      className="bg-surface border border-surface-border rounded-2xl p-5 md:p-6 shadow-sm group hover:border-primary/30 transition-all"
                    >
                      <div className="flex items-start justify-between gap-4 mb-6">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div 
                            className="w-11 h-11 md:w-12 md:h-12 rounded-2xl flex-shrink-0 shadow-sm border border-black/5 flex items-center justify-center transition-transform group-hover:scale-105"
                            style={{ backgroundColor: habit.color || '#5A8D6E' }}
                          >
                            <Sparkles className="w-5 h-5 text-white" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-secondary text-base md:text-lg leading-tight uppercase tracking-tight truncate">
                              {habit.name}
                            </h3>
                            <p className="text-[10px] text-text-muted mt-1 font-bold uppercase tracking-widest flex items-center gap-2">
                               <span>{habit.area || "Geral"}</span>
                               <span>&middot;</span>
                               <span className="text-primary font-extrabold">{habit.frequency_per_week || 7}x / semana</span>
                               {habit.maxStreak > 1 && (
                                 <>
                                   <span>&middot;</span>
                                   <span className="text-orange-600 font-bold flex items-center gap-0.5">
                                     <Flame className="w-3 h-3" /> {habit.maxStreak}d streak
                                   </span>
                                 </>
                               )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-hover rounded-xl border border-surface-border text-xs font-bold text-secondary">
                            <CheckCircle2 className="w-4 h-4 text-primary" /> 
                            <span>{habit.totalDone}</span>
                            <span className="text-[10px] text-text-muted font-normal hidden sm:inline">feitas</span>
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-8 pt-2 border-t border-surface-border/40">
                        <ProgressBar label="Esta Semana" percent={habit.adCurrent} color={habit.color || '#5A8D6E'} />
                        <ProgressBar label="Semana Passada" percent={habit.adLast} color={habit.color || '#5A8D6E'} />
                        <ProgressBar label="Média do Ciclo" percent={habit.adCycle} color={habit.color || '#5A8D6E'} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          
          {habitsData.length === 0 && !loading && (
             <div className="text-center py-12 text-sm text-text-muted bg-surface border border-surface-border rounded-2xl">
               Nenhum hábito cadastrado ainda.
             </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ProgressBar({ label, percent, color }: { label: string, percent: number, color: string }) {
  const displayPercent = Math.min(percent, 100);
  
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[11px] font-bold text-text-muted uppercase tracking-wider">
        <span>{label}</span>
        <span className={cn(
          percent >= 85 ? "text-primary font-black" : "text-secondary font-bold"
        )}>
          {percent}%
        </span>
      </div>
      <div className="h-2.5 w-full bg-background rounded-full overflow-hidden border border-surface-border">
        <div 
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${displayPercent}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, description }: any) {
  return (
    <div className="bg-surface border border-surface-border rounded-2xl p-6 md:p-8 shadow-sm flex items-center justify-between group hover:border-primary/20 transition-all">
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">{label}</span>
        <div className="text-3xl md:text-4xl font-display font-bold text-secondary">{value}</div>
        {description && <p className="text-[10px] font-bold text-primary italic uppercase tracking-wider">{description}</p>}
      </div>
      <div className={cn("p-4 rounded-2xl bg-opacity-10 shadow-xs", color.replace('text-', 'bg-'))}>
        <Icon className={cn("w-7 h-7", color)} />
      </div>
    </div>
  );
}

function MiniStatCard({ label, value, subtext, icon: Icon }: any) {
  return (
    <div className="bg-surface border border-surface-border rounded-2xl p-5 shadow-sm group hover:border-primary/20 transition-all flex flex-col justify-between">
      <div>
        <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">{label}</span>
        <div className="flex items-center gap-2 mt-2">
          {Icon && <Icon className="w-4 h-4 text-orange-500 shrink-0" />}
          <div className="text-base md:text-lg font-display font-bold text-secondary truncate" title={value}>
            {value}
          </div>
        </div>
      </div>
      <div className="text-xs font-semibold text-text-muted mt-2 pt-2 border-t border-surface-border/40 flex items-center justify-between">
        <span>{subtext}</span>
      </div>
    </div>
  );
}


