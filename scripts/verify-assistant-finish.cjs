const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/app/api/ai-assistant/route.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}}).outputText;

const planModule = { exports: {} };
const planSource = fs.readFileSync(path.join(__dirname, '../src/lib/ai/visit-plan.ts'), 'utf8');
new Function('exports', ts.transpileModule(planSource, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}}).outputText)(planModule.exports);

async function ask(finishReasons, replies = []) {
  const calls = [];
  const provider = { id: 'groq', modelId: 'openai/gpt-oss-120b', capabilities: { vision: false } };
  const imports = {
    ai: { generateText: async options => {
      calls.push(options);
      const finishReason = finishReasons[calls.length - 1];
      assert.ok(finishReason, 'unexpected inference');
      return { finishReason, text: replies[calls.length - 1] ?? (finishReason === 'stop' ? 'إجابة كاملة.' : 'نص مبت') };
    }},
    '@/lib/ai/provider-registry': {
      AIProviderRegistry: class {
        getAvailableProviders() { return [provider]; }
        getActiveModel() { return { provider, model: 'fixture' }; }
      },
      addProviderHeaders: () => {},
    },
    '@/lib/content/articles': { searchArticles: () => [] },
    '@/lib/ai/visit-plan': planModule.exports,
    '@/lib/http/request-policy': { readJsonObject: request => request.json() },
    '@/lib/services/plant-id': {}, '@/lib/ai/field-evidence': {},
    '@/lib/supabase/tenant-scope': {}, '@/lib/supabase/mvp-data': {},
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => {
    assert.ok(Object.hasOwn(imports, name), name);
    return imports[name];
  }, module, module.exports);
  const question = 'اذكر ثلاث ملاحظات لزيارة الحقل.';
  const response = await module.exports.POST(new Request('https://example.test/api/ai-assistant', {
    method: 'POST', body: JSON.stringify({ language: 'ar', messages: [{ role: 'user', content: question }] }),
  }));
  return { response, body: await response.json(), calls, question };
}

test('accepts a complete Arabic answer without another inference', async () => {
  const { response, body, calls } = await ask(['stop']);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-AI-Finish-Reason'), 'stop');
  assert.equal(body.reply, 'إجابة كاملة.');
  assert.equal(calls.length, 1);
});

test('replaces a token-limited answer with a completed reply from the same model', async () => {
  const { response, body, calls, question } = await ask(['length', 'stop']);
  assert.equal(response.status, 200);
  assert.equal(body.reply, 'إجابة كاملة.');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].model, calls[1].model);
  assert.equal(calls[0].abortSignal, calls[1].abortSignal);
  assert.ok(calls[1].messages.some(m => m.content === question));
  assert.ok(calls[1].messages.every(m => m.role !== 'assistant'));
});

test('returns an explicit error without any incomplete answer to display or save', async () => {
  for (const reasons of [['length', 'length'], ['content-filter']]) {
    const { response, body, calls } = await ask(reasons);
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('X-AI-Finish-Reason'), reasons.at(-1));
    assert.deepEqual(body, { error: 'INCOMPLETE_REPLY' });
    assert.equal(calls.length, reasons.length);
  }
});

test('a blank visit plan rejects fabricated results and accepts prospective checks in Arabic and English', async () => {
  const fabricated = 'تم قياس رطوبة التربة وكانت أقل من ١٢٪.';
  const valid = 'افحص التربة. إذا لاحظت بقعة جافة فسجّل موقعها.';
  assert.equal(planModule.exports.asksForVisitPlan('What observations should I record on a field visit?'), true);
  assert.equal(planModule.exports.unsupportedVisitFindings('Record the moisture reading at 13 cm.', 'How can I record readings at 13 cm?'), false);
  assert.equal(planModule.exports.unsupportedVisitFindings('The reading was 28 °C.', 'What should I record?'), true);
  let r = await ask(['stop', 'stop'], [fabricated, valid]);
  assert.equal(r.body.reply, valid);
  assert.equal(r.calls.length, 2);
  r = await ask(['stop', 'stop'], [fabricated, 'لاحظت وجود بقع جافة.']);
  assert.equal(r.response.status, 502);
  assert.deepEqual(r.body, { error: 'UNVERIFIED_REPLY' });
});
