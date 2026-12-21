import { createClient } from '@supabase/supabase-js';
import { InterpretationRequestError, runFieldInterpretation } from '@/lib/jobs/field-interpretation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  const bearer = /^Bearer ([0-9a-f]{64})$/i.exec(request.headers.get('authorization') ?? '');
  if (!bearer) return reply({ error: 'INVALID_DISPATCH' }, 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url !== 'https://utuhqykvoqurmqzpovuu.supabase.co' || !key) return reply({ error: 'WORKER_UNAVAILABLE' }, 503);
  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(7_000) }) },
    });
    return reply(await runFieldInterpretation(client, bearer[1]));
  } catch (error) {
    return error instanceof InterpretationRequestError ? reply({ error: error.code }, error.status) : reply({ error: 'WORKER_UNAVAILABLE' }, 503);
  }
}
