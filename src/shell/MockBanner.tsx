'use client';
/**
 * MOCK MODE ONLY (development). Clearly labels synthetic data and lets the
 * developer force the next response outcome. Not the prototype's Design
 * review bar; it never renders in Live mode or production builds.
 */
import { useEffect, useState } from 'react';
import { Icon } from '@/components/og';
import { useMode } from '@/core/data';
import { useI18n } from '@/core/prefs';

type Control = typeof import('@/api/mock/control');

export function MockBanner() {
  const mode = useMode();
  const { t } = useI18n();
  const [ctl, setCtl] = useState<Control | null>(null);
  const [, force] = useState(0);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || mode !== 'mock') return;
    let alive = true;
    import('@/api/mock/control').then((m) => {
      if (!alive) return;
      setCtl(m);
    });
    return () => {
      alive = false;
    };
  }, [mode]);
  useEffect(() => (ctl ? ctl.onMockControl(() => force((x) => x + 1)) : undefined), [ctl]);
  if (process.env.NODE_ENV === 'production' || mode !== 'mock' || !ctl) return null;
  return (
    <div className="banner info" role="status">
      <Icon name="info" size="sm" />
      <b>{t('Mock mode')}</b>
      <span className="f1">{t('Synthetic data · no requests are sent to the backend')}</span>
      <label className="row" style={{ gap: 6, fontSize: 12 }}>
        {t('Next mock response')}
        <select
          className="in"
          style={{ minHeight: 30, padding: '4px 8px', fontSize: 12, width: 'auto' }}
          value={ctl.getNextMockOutcome()}
          onChange={(e) => ctl.setNextMockOutcome(e.target.value as ReturnType<Control['getNextMockOutcome']>)}
        >
          {ctl.MOCK_OUTCOMES.map(([v, l]) => (
            <option key={v} value={v}>
              {t(l)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
