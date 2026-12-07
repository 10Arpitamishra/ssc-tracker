import { addDays, rangeMinutes, timeToMin } from './dates';
import type { AppData } from './types';

/** Minutes between bedtime on the previous date and wake-up on this date. */
export function sleepMinutes(data: AppData, date: string): number | null {
  const wake = data.days[date]?.lifestyle.wake;
  const bed = data.days[addDays(date, -1)]?.lifestyle.bed;
  if (!wake || !bed) return null;
  let d = timeToMin(wake) - timeToMin(bed);
  if (d <= 0) d += 1440;
  return d;
}
export function plannedSleepMinutes(data: AppData): number {
  return rangeMinutes(data.settings.schedule.sleep.start, data.settings.schedule.sleep.end);
}
function near(actual: string | undefined, target: string, tol = 30): boolean | null {
  if (!actual) return null;
  let d = Math.abs(timeToMin(actual) - timeToMin(target));
  if (d > 720) d = 1440 - d;
  return d <= tol;
}
/** Daily consistency checklist; unknown items (not logged) are excluded from the score. */
export function consistency(data: AppData, date: string, studySec: number, isToday = false) {
  const day = data.days[date];
  const lt = day?.lifestyleTargets ?? data.settings.lifestyle;
  const l = day?.lifestyle ?? {};
  const studyTarget = (day?.targets ?? data.settings.targets).studyHours * 3600;
  const checks: { label: string; ok: boolean | null }[] = [
    { label: 'Woke up on time', ok: near(l.wake, lt.wake) },
    { label: 'Went to bed on time', ok: near(l.bed, lt.bed) },
    { label: 'Study target met', ok: studySec >= studyTarget * 0.9 ? true : isToday ? null : false },
    { label: 'Water target met', ok: l.water === undefined ? null : l.water >= lt.waterGlasses },
    { label: 'Exercise done', ok: l.exerciseMin === undefined ? null : l.exerciseMin >= lt.exerciseMin },
  ];
  const known = checks.filter((c) => c.ok !== null);
  const score = known.length ? known.filter((c) => c.ok).length / known.length : null;
  return { checks, score };
}
