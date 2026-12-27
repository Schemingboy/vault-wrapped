// Shared browser and Node analysis. Keep note bodies out of the returned data model.
const Core = (() => {
  const norm = s => s.normalize('NFC').toLowerCase()
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  function date(value) {
    const m=String(value||'').match(/(?:^|\D)((?:19|20)\d\d)[-/.年]?(\d{1,2})[-/.月]?(\d{1,2})(?!\d)/)
    if(!m)return ''
    const d=[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-')
    return Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)?d:''
  }
  function blocked(path,ignore=[]){
    return path.split('/').some(x=>!x||x.startsWith('.')||/^(archive|archives|trash|templates?|node_modules|vendor|system|归档|模板|回收站)$/i.test(x)||ignore.includes(norm(x)))||
      /(?:passwords?|credentials?|secrets?|private[-_ ]?keys?|密码|密钥|恢复码|私钥)\.md$/i.test(path)
  }
  function header(s){
    if(!/^\uFEFF?---[ \t]*\r?\n/.test(s))return {text:'',offset:0}
    const m=s.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m)
    if(!m)return null
    // Fail closed even on indented, quoted, non-boolean and inline privacy fields.
    if(/(?:^|[,{ \t])["']?(?:sensitive|scope)["']?\s*:/im.test(m[1]))return null
    return {text:m[1],offset:m[0].length}
  }
  function field(text,keys){
    const m=text.match(new RegExp(`^["']?(?:${keys})["']?[ \\t]*:[ \\t]*([^\\n\\r]*)`,'im'))
    return m?m[1].trim().replace(/^["']|["']$/g,''):''
  }
  function analyze(p,s,stamp,metaOnly=false){
    const h=header(s)
    if(!h)return null
    const base=p.split('/').pop().replace(/\.md$/i,''),folder=p.includes('/')?p.split('/')[0]:''
    const named=date(base),explicit=date(field(h.text,'created|created_at|created-at|date-created|created date|创建时间|创建日期|创建'))||date(field(h.text,'date|日期'))
    const d=explicit||named||iso(new Date(stamp))
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return null
    const src=explicit?'front':named?'name':'mtime'
    const t=h.text.match(/^["']?tags?["']?[ \t]*:[ \t]*([^\n\r]*(?:\r?\n[ \t]*-[ \t]+[^\n\r]*)*)/im)?.[1]||''
    const tags=new Set(t.split(/[\s,'"\[\]，]+/).map(x=>norm(x.replace(/^#/,''))).filter(x=>x&&x!=='-'&&x.length<=64))
    const body=metaOnly?'':s.slice(h.offset).replace(/^(?:\x60\x60\x60|~~~)[\s\S]*?^(?:\x60\x60\x60|~~~)[^\n]*|<!--[\s\S]*?-->|\x60[^\x60\n]*\x60/gm,' ')
    for(const m of body.matchAll(/(?:^|\s)#([\p{L}][\p{L}\p{N}_/-]{0,63})/gu))tags.add(norm(m[1]))
    const refs=new Set()
    for(const m of body.matchAll(/\[\[([^\]#|\n^]+)(?:[^\]\n]*)\]\]|\]\(\s*(<[^>\n]+>|[^\s)]+)\s*\)/g)){
      let link=(m[1]||m[2]).replace(/^<|>$/g,'').split('#')[0].trim()
      if(!link||/^(?:[a-z]+:|\/\/)/i.test(link))continue
      try{link=decodeURIComponent(link)}catch{}
      if(!/\.[A-Za-z0-9]{1,6}$/.test(link)||/\.md$/i.test(link))refs.add(link.replace(/\.md$/i,''))
    }
    const prose=body.replace(/https?:\/\/[^\s)]+/g,'').replace(/\]\([^)]+\)/g,']')
    const units=(prose.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{N}]+(?:['’\-][\p{L}]+)*|[\p{L}]/gu)||[]).length
    let host=''
    try{host=new URL(field(h.text,'source|url')).hostname.replace(/^www\./,'')}catch{}
    const daily=/^(?:19|20)\d\d[-/.年]?\d{1,2}[-/.月]?\d{1,2}日?$/.test(base)&&!!named
    const type=field(h.text,'type|category')
    const kind=daily?'day':/^(?:vocabulary|vocab|words?|词卡|单词|flashcards?)$/i.test(type)||/(^|\/)(?:vocab|vocabulary|words|flashcards|词卡|单词|生词)(\/|$)/i.test(p)?'word':host||/(^|\/)(clippings?|剪藏|bookmarks?)(\/|$)/i.test(p)?'clip':'note'
    return {p,base,folder,d,src,kind,host,units,tags:[...tags],refs:[...refs],out:[],tasks:(body.match(/^\s*[-+*]\s+\[[ xX]\]/gm)||[]).length,done:(body.match(/^\s*[-+*]\s+\[[xX]\]/gm)||[]).length}
  }
  function resolve(notes){
    const index=new Map(),names=new Map()
    const add=(map,key,i)=>map.set(key,map.has(key)?-1:i)
    notes.forEach((a,i)=>{a.id=i;add(index,norm(a.p.slice(0,-3)),i);add(names,norm(a.base),i)})
    for(const a of notes){
      const out=new Set()
      for(let link of a.refs){
        link=norm(link.replaceAll('\\','/'))
        const rel=a.p.split('/').slice(0,-1)
        for(const part of link.split('/')){if(part==='..')rel.pop();else if(part!=='.')rel.push(part)}
        const id=(link.startsWith('/')?index.get(link.slice(1)):index.get(norm(rel.join('/')))??index.get(link))??names.get(link)
        if(id>=0&&id!==a.id)out.add(id)
      }
      a.out=[...out];delete a.refs
    }
    return notes
  }
  async function read(entries,options,progress){
    const data={notes:[],skip:0,errors:0,large:0,ignored:0,assets:{},metaOnly:options.metaOnly}
    const todo=[]
    for(const {p,f} of entries){
      if(blocked(p,options.ignore)){data.ignored++;continue}
      if(!/\.md$/i.test(p)){
        const ext=p.split('.').pop().toLowerCase()
        const type=/^(jpg|jpeg|gif|png|webp|svg|avif|bmp)$/.test(ext)?'images':/^(mp3|wav|m4a|flac|ogg)$/.test(ext)?'audio':/^(mp4|mkv|mov|webm)$/.test(ext)?'video':/^(pdf|canvas|base|html)$/.test(ext)?ext:''
        if(type){const t=data.assets[type]??={n:0,size:0};t.n++;t.size+=f.size}
        continue
      }
      todo.push({p,f})
    }
    let next=0,n=0
    async function worker(){
      while(next<todo.length){
        if(options.cancelled())throw Error('cancelled')
        const {p,f}=todo[next++]
        try{
          // Inspect a bounded header first. Never request the remainder of a restricted file.
          let size=Math.min(8192,f.size),first=await f.slice(0,size).text()
          while(!header(first)&&size<Math.min(f.size,131072)&&!/(sensitive|scope)["']?\s*:/i.test(first)){
            size=Math.min(size*2,f.size);first=await f.slice(0,size).text()
          }
          if(!header(first)){data.skip++;continue}
          const large=f.size>8*1024*1024
          if(large)data.large++
          const content=size===f.size||large||options.metaOnly?first:await f.text()
          const item=analyze(p,content,f.lastModified,options.metaOnly||large)
          if(item){
            const dirs=p.split('/').slice(0,-1).map(norm)
            const override=options.mapping?.find(rule=>dirs.includes(rule.folder))
            if(override)item.kind=override.kind
            data.notes.push(item)
          }else data.skip++
        }catch{data.errors++}
        finally{if(++n%50===0||n===todo.length)progress(n,todo.length)}
      }
    }
    await Promise.all(Array.from({length:6},worker))
    data.notes.sort((a,b)=>a.d.localeCompare(b.d)||a.p.localeCompare(b.p))
    resolve(data.notes)
    return data
  }
  function streak(rows){
    const days=[...new Set(rows.map(a=>a.d))].sort()
    let len=0,last=0,max=0,start='',end=''
    for(const d of days){
      const time=Date.parse(d);len=time-last===86400000?len+1:1;last=time
      if(len>max){max=len;end=d;start=new Date(time-(len-1)*86400000).toISOString().slice(0,10)}
    }
    return {days:days.length,max,start,end}
  }
  const languageFor=locale=>/^zh(?:-|$)/i.test(locale)?'zh':'en'
  return {analyze,resolve,streak,read,date,iso,blocked,header,languageFor}
})()
