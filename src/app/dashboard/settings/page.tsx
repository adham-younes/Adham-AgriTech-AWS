'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Database, Globe, Shield, User } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/lib/i18n/use-language';
import { createClient } from '@/lib/supabase/client';

export default function SettingsPage() {
  const { language, setLanguage } = useTranslation();
  const ar = language === 'ar';
  const l = (a: string, e: string) => (ar ? a : e);
  const [client] = useState(createClient);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [initialName, setInitialName] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null);
  useEffect(() => {
    let active = true;
    client.auth
      .getUser()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data.user) {
          setStatus('failed');
          return;
        }
        const label =
          typeof data.user.user_metadata?.full_name === 'string'
            ? data.user.user_metadata.full_name
            : '';
        setName(label);
        setInitialName(label);
        setEmail(data.user.email ?? '');
        setReady(true);
      })
      .catch(() => {
        if (active) setStatus('failed');
      });
    return () => {
      active = false;
    };
  }, [client]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setStatus(null);
    try {
      const { data, error } = await client.auth.updateUser({
        data: { full_name: name.trim() },
      });
      if (error || !data.user) throw Error();
      setInitialName(name.trim());
      setName(name.trim());
      setStatus('saved');
    } catch {
      setStatus('failed');
    } finally {
      setBusy(false);
    }
  }
  const sections = [
    { id: 'account-profile', title: l('الملف الشخصي', 'Profile'), icon: User },
    {
      id: 'appearance',
      title: l('المظهر واللغة', 'Appearance and language'),
      icon: Globe,
    },
    { id: 'notifications', title: l('الإشعارات', 'Notifications'), icon: Bell },
    { id: 'security', title: l('الأمان', 'Security'), icon: Shield },
    {
      id: 'data',
      title: l('إدارة البيانات', 'Data management'),
      icon: Database,
    },
  ];
  return (
    <div className='space-y-6'>
      <header>
        <h1 className='text-3xl font-bold text-primary'>
          {l('الإعدادات', 'Settings')}
        </h1>
      </header>
      <div className='grid gap-6 lg:grid-cols-3'>
        <nav aria-label={l('أقسام الإعدادات', 'Settings sections')}>
          <Card className='glass-card space-y-1 p-3'>
            {sections.map(({ id, title, icon: Icon }) => (
              <a
                key={id}
                className='flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-primary/10'
                href={'#' + id}
              >
                <Icon className='h-4 w-4 text-primary' />
                {title}
              </a>
            ))}
          </Card>
        </nav>
        <div className='space-y-5 lg:col-span-2'>
          {sections.map(({ id, title, icon: Icon }) => (
            <Card
              key={id}
              id={id}
              className='glass-card scroll-mt-24 space-y-4 p-6'
            >
              <h2 className='flex items-center gap-2 font-semibold'>
                <Icon className='h-5 w-5 text-primary' />
                {title}
              </h2>
              {id === 'account-profile' && (
                <form className='space-y-3' onSubmit={save}>
                  <div>
                    <Label htmlFor='account-name'>
                      {l('الاسم الكامل', 'Full name')}
                    </Label>
                    <Input
                      id='account-name'
                      autoComplete='name'
                      value={name}
                      onChange={e => {
                        setName(e.target.value);
                        setStatus(null);
                      }}
                      maxLength={120}
                      required
                      disabled={!ready || busy}
                    />
                  </div>
                  <div>
                    <Label htmlFor='account-email'>
                      {l('البريد الإلكتروني للحساب', 'Account email')}
                    </Label>
                    <Input
                      id='account-email'
                      type='email'
                      readOnly
                      value={email}
                    />
                  </div>
                  <div className='flex gap-2'>
                    <Button
                      disabled={
                        !ready ||
                        busy ||
                        !name.trim() ||
                        name.trim() === initialName
                      }
                      type='submit'
                    >
                      {l('حفظ التغييرات', 'Save changes')}
                    </Button>
                    <Button
                      type='button'
                      variant='outline'
                      disabled={busy || name === initialName}
                      onClick={() => {
                        setName(initialName);
                        setStatus(null);
                      }}
                    >
                      {l('إلغاء', 'Cancel')}
                    </Button>
                  </div>
                  {status && (
                    <p role='status'>
                      {status === 'saved'
                        ? l(
                            'تم حفظ اسم الحساب.',
                            'Your account name was saved.'
                          )
                        : l(
                            'تعذّر إكمال طلب الحساب.',
                            'The account request could not be completed.'
                          )}
                    </p>
                  )}
                </form>
              )}
              {id === 'appearance' && (
                <div className='flex flex-wrap gap-2'>
                  {(['ar', 'en'] as const).map(code => (
                    <Button
                      key={code}
                      lang={code}
                      aria-pressed={language === code}
                      variant={language === code ? 'default' : 'outline'}
                      onClick={() => setLanguage(code)}
                    >
                      {code === 'ar' ? 'العربية' : 'English'}
                    </Button>
                  ))}
                </div>
              )}
              {id === 'notifications' && (
                <>
                  <p className='text-sm text-muted-foreground'>
                    {l(
                      'قنوات البريد والإشعارات الفورية والرسائل النصية غير موصولة حاليًا.',
                      'Email, push, and SMS notification delivery is currently disconnected.'
                    )}
                  </p>
                  <Link
                    className='text-primary underline'
                    href='/dashboard/notifications'
                  >
                    {l('عرض سجل الإشعارات', 'Open notification history')}
                  </Link>
                </>
              )}
              {id === 'security' && (
                <>
                  <p className='text-sm text-muted-foreground'>
                    {l(
                      'إعداد المصادقة الثنائية غير متاح هنا. يمكن طلب رابط آمن لتغيير كلمة المرور.',
                      'Two-factor enrollment is unavailable here. You can request a secure password reset link.'
                    )}
                  </p>
                  <Link
                    className='text-primary underline'
                    href='/auth/forgot-password'
                  >
                    {l('تغيير كلمة المرور', 'Reset password')}
                  </Link>
                </>
              )}
              {id === 'data' && (
                <>
                  <Link
                    className='text-primary underline'
                    href='/dashboard/reports/new'
                  >
                    {l(
                      'تصدير تقرير من سجلات الحقل',
                      'Export a report from field records'
                    )}
                  </Link>
                  <p className='text-sm text-muted-foreground'>
                    {l(
                      'حذف الحساب يتطلب التواصل مع مسؤول مساحة العمل.',
                      'Contact your workspace administrator to request account deletion.'
                    )}
                  </p>
                </>
              )}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
