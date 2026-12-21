import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { uuidPattern } from '@/lib/supabase/tenant-scope';
import AssistantReply from '@/components/assistants/assistant-reply';
import { Card } from '@/components/ui/card';

export default async function SavedAnswer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidPattern.test(id)) notFound();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) notFound();
  const { data, error } = await db.from('mvp_private_assistant_history')
    .select('message,response,created_at,language').eq('user_id', user.id).eq('id', id).maybeSingle();
  const ar = (await cookies()).get('adham-agritech-language')?.value !== 'en';
  if (error) return <p role="alert">{ar ? 'تعذّر فتح السجل. أعد تحميل الصفحة للمحاولة مجددًا.' : 'Your saved answer could not be loaded. Refresh to try again.'}</p>;
  if (!data) notFound();
  return <article className="mx-auto max-w-3xl space-y-4">
    <Link className="text-primary underline" href="/dashboard/ai-assistant">{ar ? 'سجل المساعد الزراعي' : 'Assistant history'}</Link>
    <h1 className="text-2xl font-semibold">{ar ? 'التفسير المحفوظ' : 'Saved interpretation'}</h1>
    <Card className="space-y-3 p-5" lang={data.language} dir={data.language === 'ar' ? 'rtl' : 'ltr'}>
      <h2 className="font-semibold">{data.message}</h2>
      <time className="text-sm text-muted-foreground" dateTime={data.created_at}>
        {new Intl.DateTimeFormat(ar ? 'ar' : 'en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(data.created_at))}
      </time>
      <AssistantReply text={data.response} language={data.language ?? (ar ? 'ar' : 'en')} />
    </Card>
  </article>;
}
