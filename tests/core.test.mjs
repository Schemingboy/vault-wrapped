// Run node --test tests/core.test.mjs. Exercise browser analysis with synthetic files only.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {File} from 'node:buffer'
const load=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const core=Function(load('src/core.js')+'\nreturn Core')()
const stamp=new Date(2025,7,1,2).getTime()
const note=(path,s)=>core.analyze(path,s,stamp)
test('Date precedence, leap years, and duplicate days',()=>{
  assert.equal(note('Journal/2024-02-29.md','---\ncreated: 2023-04-07\n---\n').d,'2023-04-07')
  assert.equal(core.date('2023-02-29'),'')
  assert.equal(core.date('20240301'),'2024-03-01')
  assert.equal(note('Plain.md','').src,'mtime')
  assert.equal(note('Plain.md','').d,'2025-08-01')
  const r=core.streak(['2024-03-01','2024-02-29','2024-02-28','2024-02-29'].map(d=>({d})))
  assert.deepEqual(r,{days:3,max:3,start:'2024-02-28',end:'2024-03-01'})
})
test('Paths, properties, unreadable frontmatter and restricted notes',()=>{
  for(const p of ['.obsidian/a.md','Archive/x.md','sub/.trash/z.md','templates/a.md'])assert(core.blocked(p))
  for(const h of ['scope: meta','sensitive: true','"sensitive": true','  sensitive: yes','{scope: "meta"}'])assert.equal(note('x.md','---\n'+h+'\n---\nBODY'),null)
  assert.equal(note('bad.md','---\ndate: 2024-03-01'),null)
})
test('Deduplicate targets, resolve relative Markdown paths, skip ambiguous and self links',()=>{
  const a=core.resolve([note('x.md','[[one]] [[B C]] [link](a/B%20C.md) [[x]]'),note('a/one.md','[[one]] [[../x]]'),note('b/one.md',''),note('a/B C.md','')])
  assert.deepEqual(a[0].out,[3]);assert.deepEqual(a[1].out,[0])
})
test('Common tags, task counts, and no body retention',()=>{
  const a=note('x.md','---\ntags:\n - a\n - b\nsource: https://example.org/path\n---\n#tag\n- [x] finished\n- [ ] todo\nBODY')
  assert.equal(a.host,'example.org');assert.deepEqual(a.tags,['a','b','tag'])
  assert.equal(a.tasks,2);assert.equal(a.done,1)
  assert(!JSON.stringify(a).includes('BODY'))
})
test('Real File objects honor exclusions and manual classification',async()=>{
  const entries=['Public/keep.md','Restricted/ignore.md','Archive/old.md','img.jpg'].map(p=>({p,f:new File(['#content [[Example]]'],p,{lastModified:stamp})}))
  const d=await core.read(entries,{metaOnly:true,ignore:['restricted'],mapping:[{kind:'day',folder:'public'}],cancelled:()=>false},()=>{})
  assert.equal(d.notes.length,1);assert.equal(d.assets.images.n,1);assert.equal(d.ignored,2)
  assert.equal(d.notes[0].kind,'day');assert.equal(d.notes[0].units,0);assert.deepEqual(d.notes[0].tags,[])
})
test('Distributable page has no snapshot, remote scripts, or network calls',()=>{
  const page=load('docs/index.html')
  assert.match(page,/<script id="snapshot" type="application\/json">null<\/script>/)
  assert.match(page,/connect-src 'none'/)
  assert.doesNotMatch(page,/<script[^>]+src=|fetch\(|XMLHttpRequest|sendBeacon\(|localStorage|indexedDB/i)
})
