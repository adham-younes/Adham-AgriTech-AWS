const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/lib/maps/saved-field-boundary.ts'), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
const compiled = {exports: {}};
new Function('exports', code)(compiled.exports);
const {savedFieldBoundary} = compiled.exports;

test('a southern hemisphere field retains every saved ring regardless of stored centroid', () => {
  const polygon = {type: 'Polygon', coordinates: [
    [[-53,-28],[-52,-28],[-52,-27],[-53,-27],[-53,-28]],
    [[-52.8,-27.8],[-52.8,-27.4],[-52.5,-27.4],[-52.8,-27.8]],
  ]};
  assert.deepEqual(savedFieldBoundary(polygon), polygon);
  assert.deepEqual(savedFieldBoundary(JSON.stringify(polygon)), polygon);
});
test('absent, malformed, unclosed and out-of-range geometry never creates a footprint', () => {
  for (const raw of [null, '', '{', {type:'Point',coordinates:[0,0]}, {type:'Polygon', coordinates:[]},
    {type:'Polygon', coordinates:[[[0,0],[1,0],[1,1],[2,2]]]},
    {type:'Polygon', coordinates:[[[0,0],[181,0],[1,1],[0,0]]]}]) assert.equal(savedFieldBoundary(raw), null);
});

test('a delayed fields response preserves GPS or a pan, while intentional selection and Fit boundaries reclaim the camera', () => {
  const source=fs.readFileSync(path.join(__dirname,'../src/lib/maps/field-viewport.ts'),'utf8');
  const result={};
  new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(result);
  const empty={hasFields:false,selectedId:'',fitRequest:0};
  const all={...empty,hasFields:true};
  const one={...all,selectedId:'single-auto-selected-field'};
  for (const arriving of [all,one]) {
    assert.equal(result.footprintView(empty,arriving,true),'keep');
    assert.equal(result.footprintView(empty,arriving,false),'initial');
    assert.equal(result.footprintView(arriving,{...arriving},true),'keep');
    assert.equal(result.footprintView(arriving,{...arriving,fitRequest:1},true),'requested');
  }
  assert.equal(result.footprintView(all,one,true),'requested');
  assert.equal(result.footprintView(one,all,true),'requested');
});
