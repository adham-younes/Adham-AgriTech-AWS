'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import type { FarmAnalyticsMap } from './farm-analytics-map';
import { useTranslation } from '@/lib/i18n/use-language';

const InteractiveMap = dynamic(
  () => import('./farm-analytics-map').then(module => module.FarmAnalyticsMap),
  { ssr: false }
);

export function DeferredFarmMap(
  props: ComponentProps<typeof FarmAnalyticsMap>
) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const { language } = useTranslation();

  useEffect(() => {
    if (!host.current || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={host}
      style={{ minHeight: props.height ?? 520 }}
      className='relative w-full rounded-3xl bg-muted/30'
    >
      <span className='sr-only'>
        {language === 'ar' ? 'خريطة حدود الحقول' : 'Field boundary map'}
      </span>
      {visible && <InteractiveMap {...props} />}
    </div>
  );
}
