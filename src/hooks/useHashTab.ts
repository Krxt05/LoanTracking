// ─────────────────────────────────────────────────────────────
// hooks/useHashTab.ts — ซิงค์แท็บปัจจุบันกับ URL hash (#loans, #stats, #settings)
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useState } from 'react';
import type { AppTab } from '../types/loan';

const VALID_TABS: AppTab[] = ['today', 'loans', 'stats', 'settings'];

function parseHashToTab(): AppTab {
  if (typeof window === 'undefined') return 'today';
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (raw === 'dashboard') return 'today';
  if (raw === 'analytics') return 'stats';
  if (raw === 'you') return 'settings';
  return (VALID_TABS as string[]).includes(raw) ? (raw as AppTab) : 'today';
}

export function useHashTab() {
  const [activeTab, setActiveTabState] = useState<AppTab>(parseHashToTab);

  const setActiveTab = useCallback((tab: AppTab) => {
    setActiveTabState(tab);
    const nextUrl = tab === 'today' ? window.location.pathname : `#${tab}`;
    const currentHash = window.location.hash || '';
    const targetHash = tab === 'today' ? '' : `#${tab}`;
    if (currentHash !== targetHash) {
      window.history.pushState(null, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setActiveTabState(parseHashToTab());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return [activeTab, setActiveTab] as const;
}
