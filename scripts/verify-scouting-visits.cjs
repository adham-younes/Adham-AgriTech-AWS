const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const ts = require('typescript')

function loadSource(relative, imports = {}) {
  const source = fs.readFileSync(path.join(__dirname, '../src', relative), 'utf8')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', js)(name => imports[name] ?? require(name), module, module.exports)
  return module.exports
}

class ScopeError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status }
}

const visit = loadSource('lib/scouting/visit.ts')
const legacy = { id: 'old', field_id: 'field', observed_on: '2025-06-17', note: 'Original note' }
const note = { kind: 'scouting', field_id: 'field', observed_on: '2025-06-18', note: 'Yellowing lower leaves' }
function fixture({ writable = true, oldSchema = false } = {}) {
  const rows = [{ ...legacy, tenant_id: 'team' }]
  const scopedFilters = []
  const supabase = {
    from(name) {
      assert.equal(name, 'field_scouting_notes')
      const query = {
        select() { return this },
        insert(input) { this.input = input; return this },
        in(key, value) { scopedFilters.push([key, value]); return this },
        eq(key, value) { scopedFilters.push([key, value]); return this },
        order() { return this },
        limit() { return Promise.resolve({ data: rows.filter(row => row.tenant_id === 'team') }) },
        single() {
          const data = this.input
          if (oldSchema && ['category','action_taken','follow_up_on'].some(key => key in data))
            return Promise.resolve({ error: { code: 'PGRST204' } })
          const id = 'new-' + rows.length
          rows.push({ ...data, id })
          return Promise.resolve({ data: { id } })
        }
      }
      return query
    }
  }
  const scope = { tenantIds: ['team'], supabase }
  const route = loadSource('app/api/field-records/route.ts', {
    '@/lib/scouting/visit': visit,
    '@/lib/supabase/tenant-scope': { ScopeError, resolveTenantScope: async () => scope },
    '@/lib/supabase/mvp-data': {
      body: request => request.json(), checkedId: value => value, canWrite: () => writable,
      fieldFor: async (_scope, id) => {
        if (id !== 'field') throw new ScopeError('FIELD_NOT_FOUND', 404)
        return { id, tenant_id: 'team' }
      },
      ok: (value, status=200) => Response.json(value, {status}),
      errorResponse: err => Response.json({error:err.code}, {status:err.status ?? 500})
    }
  })
  return { rows, scopedFilters, post: input => route.POST(new Request('http://localhost/api/field-records', {
    method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify(input)
  })), list: () => route.GET(new Request('http://localhost/api/field-records?kind=scouting&field_id=field')) }
}

test('field scouting preserves older notes and scopes typed follow-up records', async () => {
  const api = fixture()
  const details = { category: 'crop_condition', action_taken: 'Checked two rows', follow_up_on: '2025-06-21' }
  assert.equal((await api.post({...note,...details})).status,201)
  const {records} = await (await api.list()).json()
  assert.deepEqual(records[0],legacy)
  assert.equal(records[1].note,note.note)
  for(const [key,value] of Object.entries(details)) assert.equal(records[1][key],value)
  assert.equal('tenant_id' in records[1],false)
  assert.deepEqual(api.scopedFilters,[['tenant_id',['team']],['field_id','field'],['tenant_id','team']])
})

test('note-only submissions still work before the migration and expanded notes never silently lose data', async () => {
  const api = fixture({oldSchema:true})
  assert.equal((await api.post({...note,note:'ع'.repeat(1500),category:null,follow_up_on:'',action_taken:'  '})).status,201)
  assert.equal(Object.hasOwn(api.rows[1],'category'),false)
  const rejected=await api.post({...note,category:'other'})
  assert.equal(rejected.status,503)
  assert.deepEqual(await rejected.json(),{error:'SCOUTING_DETAILS_UNAVAILABLE'})
  assert.equal(api.rows.length,2)
})

test('validates optional category, action length and follow-up calendar date independently', async () => {
  const api=fixture()
  for(const field of [{category:'unverified'},{category:'__proto__'},{action_taken:42},{action_taken:'x'.repeat(501)},
    {follow_up_on:'2025-06-17'},{follow_up_on:'2025-02-30'},{follow_up_on:'not a date'}])
    assert.equal((await api.post({...note,...field})).status,400)
  assert.equal(api.rows.length,1)
  assert.equal((await api.post({...note,follow_up_on:note.observed_on})).status,201)
})

test('scouting checks field membership and write permission before persistence', async () => {
  const api=fixture({writable:false})
  assert.equal((await api.post({...note,field_id:'foreign'})).status,404)
  assert.equal((await api.post({...note,action_taken:'Visited'})).status,403)
  assert.equal(api.rows.length,1)
})
