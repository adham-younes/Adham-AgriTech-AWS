import { z } from 'zod';
import { resolveTenantScope, ScopeError } from '@/lib/supabase/tenant-scope';
import { body, ok, errorResponse } from '@/lib/supabase/mvp-data';
import { analyzeWithAgents } from '@/lib/ai/mvp-advisor';
import { specialistInputs } from '@/lib/ai/specialist-inputs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 45;
const schema = z.object({
  field_id: z.string(),
  question: z.string().trim().min(3).max(1200),
  language: z.enum(['ar', 'en']),
});
const busy = new Set<string>(),
  last = new Map<string, number>();
export async function POST(request: Request) {
  let user: string | null = null;
  try {
    const scope = await resolveTenantScope(),
      input = schema.safeParse(await body(request));
    if (!input.success) throw new ScopeError('INVALID_REQUEST', 400);
    if (!process.env.GROQ_API_KEY)
      throw new ScopeError('AI_PROVIDER_NOT_CONFIGURED', 503);
    if (
      busy.has(scope.userId) ||
      (last.get(scope.userId) ?? 0) > Date.now() - 15000
    )
      throw new ScopeError('TRY_LATER', 429);
    user = scope.userId;
    busy.add(user);
    last.set(user, Date.now());
    if (last.size > 1000) {
      for (const [k, v] of last) if (v < Date.now() - 60000) last.delete(k);
    }
    const records = await specialistInputs(scope, input.data.field_id);
    if (
      !records.sources.some(
        s => s.kind !== 'visit' || s.category === 'pests_disease'
      )
    ) {
      if (records.unavailableRecords.length)
        throw new ScopeError('REVIEW_RECORDS_UNAVAILABLE', 503);
      throw new ScopeError('VERIFIED_OBSERVATIONS_REQUIRED', 422);
    }
    const result = await analyzeWithAgents({
      ...records,
      question: input.data.question,
      language: input.data.language,
    });
    return ok({
      ...result,
      report: { ...result.report, fieldId: input.data.field_id },
    });
  } catch (e) {
    return e instanceof ScopeError
      ? errorResponse(e)
      : ok({ error: 'AI_PROVIDER_UNAVAILABLE' }, 503);
  } finally {
    if (user) busy.delete(user);
  }
}
