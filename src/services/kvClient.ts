// ─────────────────────────────────────────────────────────────
// services/kvClient.ts — เชื่อมต่อ Vercel KV APIs (/api/capital & /api/reminder)
// พร้อม localStorage cache สำหรับโหมดออฟไลน์และโหมดรัน Vite dev ในเครื่อง
// ─────────────────────────────────────────────────────────────
import type { CapitalConfig } from '../types/loan';

export const DEFAULT_CAPITAL = 11980;

const CAPITAL_CACHE_KEY = 'lt_capital_cache_v1';
const REMINDER_CACHE_KEY = 'lt_reminder_cache_v1';

export function readCachedCapital(): CapitalConfig {
  try {
    const cached = localStorage.getItem(CAPITAL_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as CapitalConfig;
      if (typeof parsed?.capital === 'number' && parsed.capital > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return { capital: DEFAULT_CAPITAL };
}

export function writeCachedCapital(cfg: CapitalConfig): void {
  try {
    localStorage.setItem(CAPITAL_CACHE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function readCachedReminderTemplate(): string | null {
  try {
    const val = localStorage.getItem(REMINDER_CACHE_KEY);
    return val && val.trim() ? val : null;
  } catch {
    return null;
  }
}

export function writeCachedReminderTemplate(template: string): void {
  try {
    localStorage.setItem(REMINDER_CACHE_KEY, template);
  } catch {
    // ignore
  }
}

export async function fetchCapital(): Promise<CapitalConfig> {
  try {
    const res = await fetch('/api/capital', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const json = (await res.json()) as CapitalConfig;
      if (typeof json?.capital === 'number' && json.capital > 0) {
        writeCachedCapital(json);
        return json;
      }
    }
  } catch {
    // fallback below
  }

  return readCachedCapital();
}

export async function saveCapital(
  capital: number,
  bankBalance?: number
): Promise<CapitalConfig | null> {
  const rounded = Math.round(capital);
  try {
    const res = await fetch('/api/capital', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capital: rounded, bankBalance }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const saved = (await res.json()) as CapitalConfig;
      try {
        localStorage.setItem(CAPITAL_CACHE_KEY, JSON.stringify(saved));
      } catch {
        // ignore
      }
      return saved;
    }
  } catch {
    // fallback for local Vite dev
  }

  if (import.meta.env.DEV) {
    const localCfg: CapitalConfig = {
      capital: rounded,
      updatedAt: new Date().toISOString(),
      history: [{ capital: rounded, bankBalance, at: new Date().toISOString() }],
    };
    try {
      localStorage.setItem(CAPITAL_CACHE_KEY, JSON.stringify(localCfg));
    } catch {
      // ignore
    }
    return localCfg;
  }

  return null;
}

export async function fetchReminderTemplate(): Promise<string | null> {
  try {
    const res = await fetch('/api/reminder', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const json = await res.json();
      if (typeof json?.template === 'string' && json.template.trim()) {
        writeCachedReminderTemplate(json.template);
        return json.template;
      }
    }
  } catch {
    // fallback below
  }

  return readCachedReminderTemplate();
}

export async function saveReminderTemplate(template: string): Promise<boolean> {
  try {
    const res = await fetch('/api/reminder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      try {
        localStorage.setItem(REMINDER_CACHE_KEY, template);
      } catch {
        // ignore
      }
      return true;
    }
  } catch {
    // fallback below
  }

  if (import.meta.env.DEV) {
    try {
      localStorage.setItem(REMINDER_CACHE_KEY, template);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
