/**
 * Temperate road day. The hour says whether the company is marching.
 * It does not assign breakfast, chores, or sleep.
 */

export type RoadPlace = 'road' | 'camp';

function hourOf(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  return ((hour % 24) + 24) % 24;
}

/** Morning road 8:15–12:00. Afternoon road 13:00–16:30. Every other hour is camp. */
export function roadBlockAt(hour: number): RoadPlace {
  const h = hourOf(hour);
  if (h >= 8.25 && h < 12) return 'road';
  if (h >= 13 && h < 16.5) return 'road';
  return 'camp';
}

/** Player-facing name for the clock line. */
export function roadBlockLabel(hour: number): string {
  const h = hourOf(hour);
  if (h >= 8.25 && h < 12) return 'Morning road';
  if (h >= 12 && h < 13) return 'Lunch halt';
  if (h >= 13 && h < 16.5) return 'Afternoon road';
  return 'In camp';
}
