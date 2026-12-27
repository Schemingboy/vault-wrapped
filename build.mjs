// Build both editions with node build.mjs. A single self-contained page keeps file:// and HTTPS identical.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
const read = file => readFileSync(new URL('src/'+file,import.meta.url),'utf8').replaceAll('\r\n','\n').trimEnd()
const source = ['core.js','visual.js','story.js','app.js'].map(read).join('\n\n')
if(/<\/script/i.test(source)) throw Error('Inline script terminator in source')
const page=read('index.html').replace('/*css*/',()=>read('style.css')).replace('/*app*/',()=>source)+'\n'
mkdirSync(new URL('docs/',import.meta.url),{recursive:true})
writeFileSync(new URL('docs/index.html',import.meta.url),page)
console.log('Vault Wrapped · '+Buffer.byteLength(page)+' bytes')
