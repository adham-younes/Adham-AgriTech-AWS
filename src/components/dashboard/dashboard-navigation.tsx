'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Bell,
  BrainCircuit,
  ChartColumn,
  Cloud,
  Code,
  Droplets,
  FileText,
  Handshake,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Satellite,
  Settings,
  ShoppingCart,
  Sprout,
  Users,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n/use-language';
import { useNavigationField } from './field-navigation';
import { withFieldId } from '@/lib/domain/field-tools';
import { cn } from '@/lib/utils';

const groups = [
  {
    key: 'overview',
    items: [
      { path: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
      { path: '/dashboard/fields/map', label: ['خريطة الحقل', 'Field map'], icon: Satellite },
      {
        path: '/dashboard/ai-assistant',
        key: 'ai_assistant',
        icon: MessageSquare,
      },
    ],
  },
  {
    key: 'operations',
    items: [
      { path: '/dashboard/farms', key: 'farms', icon: Sprout },
      { path: '/dashboard/fields', key: 'fields', icon: MapPin },
      {
        path: '/dashboard/soil-analysis',
        key: 'soil_analysis',
        icon: Droplets,
      },
      {
        path: '/dashboard/crop-monitoring',
        key: 'crop_monitoring',
        icon: Sprout,
      },
      { path: '/dashboard/irrigation', key: 'irrigation', icon: Droplets },
    ],
  },
  {
    key: 'insights',
    items: [
      { path: '/dashboard/weather', key: 'weather', icon: Cloud },
      {
        path: '/dashboard/agronomy-insights',
        key: 'agronomy_insights',
        icon: BrainCircuit,
      },
      { path: '/dashboard/reports', key: 'reports', icon: FileText },
      {
        path: '/dashboard/revolutionary-analytics',
        label: ['مقارنة صور الحقل', 'Compare field images'],
        icon: ChartColumn,
      },
    ],
  },
  {
    key: 'engagement',
    items: [
      { path: '/dashboard/notifications', key: 'notifications', icon: Bell },
      {
        path: '/dashboard/marketplace',
        key: 'marketplace',
        icon: ShoppingCart,
      },
      { path: '/dashboard/forum', key: 'forum', icon: Users },
      { path: '/partners', key: 'partners', icon: Handshake },
    ],
  },
  {
    key: 'platform',
    items: [
      { path: '/dashboard/services', key: 'services', icon: Activity },
      { path: '/dashboard/features', key: 'features', icon: Code },
      {
        path: '/dashboard/ai-diagnostics',
        label: ['فحص النبات والتربة', 'Inspect plants and soil'],
        icon: Activity,
      },
      { path: '/dashboard/settings', key: 'settings', icon: Settings },
    ],
  },
];

const fieldDestinations = new Set([
  '/dashboard/fields', '/dashboard/ai-assistant', '/dashboard/fields/map', '/dashboard/services',
  '/dashboard/weather', '/dashboard/agronomy-insights', '/dashboard/revolutionary-analytics', '/dashboard/crop-monitoring',
]);

export function DashboardNavigation({ directory = false }: { directory?: boolean }) {
  const pathname = usePathname();
  const fieldId = useNavigationField();
  const { t, language } = useTranslation();
  return (
    <nav
      aria-label={
        language === 'ar' ? 'أقسام لوحة التحكم' : 'Dashboard sections'
      }
      className={directory ? 'grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3' : 'min-h-0 flex-1 space-y-4 overflow-y-auto p-4'}
    >
      {groups.map(group => (
        <section key={group.key} className='space-y-1'>
          <h2 className='px-3 text-xs font-semibold text-muted-foreground'>
            {t('navigation_groups.' + group.key)}
          </h2>
          {group.items.map(({ path, icon: Icon, ...item }) => {
            const active =
              pathname === path ||
              (path !== '/dashboard' && pathname?.startsWith(path + '/') && !(path === '/dashboard/fields' && pathname === '/dashboard/fields/map'));
            const label =
              'label' in item && item.label
                ? item.label[language === 'ar' ? 0 : 1]
                : t('navigation.' + item.key);
            return (
              <Link
                key={path}
                href={fieldDestinations.has(path) ? withFieldId(path, fieldId) : path}
                aria-current={
                  active ? (pathname === path ? 'page' : 'location') : undefined
                }
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&_svg]:shrink-0',
                  active
                    ? 'border-white/10 bg-white/[0.06] text-white [&_svg]:text-primary'
                    : 'text-sidebar-foreground/75 hover:bg-white/[0.04] hover:text-white'
                )}
              >
                <Icon aria-hidden='true' className='h-5 w-5 shrink-0' />
                {label}
              </Link>
            );
          })}
        </section>
      ))}
    </nav>
  );
}
