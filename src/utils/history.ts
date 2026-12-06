import type { HistoryEntry, Report } from '../types/sorot';

// Riwayat & pengingat disimpan di localStorage (hanya di perangkat ini).
const KEY = 'sorot.history.v1';
const REMINDER_KEY = 'sorot.reminder.v1';

export function loadHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function saveToHistory(report: Report): HistoryEntry[] {
  const entry: HistoryEntry = {
    createdAt: report.createdAt,
    band: report.band,
    asrsTotal: report.asrs.complete ? report.asrs.total : undefined,
  };
  const next = [entry, ...loadHistory().filter((h) => h.createdAt !== entry.createdAt)].slice(0, 20);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage penuh / diblokir: abaikan */
  }
  return next;
}

export function getReminder(): string | null {
  try {
    return localStorage.getItem(REMINDER_KEY);
  } catch {
    return null;
  }
}

export function setReminder(on: boolean): string | null {
  try {
    if (!on) {
      localStorage.removeItem(REMINDER_KEY);
      return null;
    }
    const d = new Date();
    d.setDate(d.getDate() + 28);
    localStorage.setItem(REMINDER_KEY, d.toISOString());
    return d.toISOString();
  } catch {
    return null;
  }
}

export function clearAll() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(REMINDER_KEY);
  } catch {
    /* abaikan */
  }
}

// Menyimpan status "sudah pernah lihat tutorial" di perangkat
const TOUR_KEY = 'sorot.tour.v1';
export const tourSeen = () => {
  try {
    return localStorage.getItem(TOUR_KEY) === '1';
  } catch {
    return true;
  }
};
export const markTourSeen = () => {
  try {
    localStorage.setItem(TOUR_KEY, '1');
  } catch {
    /* abaikan */
  }
};
