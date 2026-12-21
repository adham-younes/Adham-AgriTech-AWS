const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const {createElement} = require('react')
const {renderToStaticMarkup} = require('react-dom/server')

const file = path.join(__dirname, '../src/components/assistants/assistant-reply.tsx')
const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
}}).outputText
const rendered = {}
new Function('exports','require',js)(rendered, name =>
  name.endsWith('.module.css') ? {message:'message', tableScroll:'table-scroll'} : require(name))
function reply(text) { return renderToStaticMarkup(createElement(rendered.default, {text,language:'ar'})) }

test('Arabic answers render semantic GFM, soft line breaks and bare line breaks inside table cells', () => {
  const html = reply('**مراجعة الحقل**\nالخطوة التالية\n\n| المؤشر | التفسير |\n| --- | --- |\n| NDVI | نمو<br/>وتغطية |\n\n1. تحقق من الحدود\n2. افتح الصورة')
  assert.match(html, /<strong>مراجعة الحقل<\/strong><br\s*\/>\s*الخطوة التالية/)
  assert.match(html, /<table>[\s\S]+<th>المؤشر<\/th>[\s\S]+<td>نمو<br\s*\/>\s*وتغطية<\/td>/)
  assert.match(html, /<ol>[\s\S]+<li>تحقق من الحدود<\/li>/)
  assert.ok(!html.includes('**') && !html.includes('| ---') && !html.includes('&lt;br'))
})

test('raw HTML and attributes are excluded, remote images stay text, and inline code remains literal', () => {
  const html = reply('قبل<br class="untrusted">بعد. <span onclick="unused()">محتوى</span>\n\n![وصف الصورة](https://example.invalid/tracker.png)\n\n[مصدر](/knowledge-hub/)\n\n[رابط](javascript:void)\n\n`<br>`')
  assert.match(html, /<code>&lt;br&gt;<\/code>/)
  assert.match(html, /href="\/knowledge-hub\/"/)
  assert.ok(html.includes('وصف الصورة'))
  for (const literal of ['onclick=', 'class="untrusted"', '<img', 'tracker.png', 'javascript:', 'href=""'])
    assert.ok(!html.includes(literal), literal)
})
