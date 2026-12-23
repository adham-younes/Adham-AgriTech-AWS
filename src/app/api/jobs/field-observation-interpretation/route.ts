import { createServiceDbClient } from '@/lib/db/server-client';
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
  try {
    const client = createServiceDbClient();
    return reply(await runFieldInterpretation(client, bearer[1]));
  } catch (error) {
    return error instanceof InterpretationRequestError ? reply({ error: error.code }, error.status) : reply({ error: 'WORKER_UNAVAILABLE' }, 503);
  }
}
