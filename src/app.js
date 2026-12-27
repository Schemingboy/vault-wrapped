// UI, import and exports. Keep user data in memory, outside of the clean downloadable page.
const snapshotNode=$('#snapshot'),saved=JSON.parse(snapshotNode.textContent)
snapshotNode.textContent='null'
const pristine='<!doctype html>\n'+document.documentElement.outerHTML
let lang=saved?.lang||(/^en\b/i.test(navigator.language)?'en':'zh')
let year='',vault=null,rows=[],chapters=[],summary=[],incoming=new Map(),pinned=null,active=0,steps=[],strict=false,job=0,listing=null
const logo=`<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path fill="#c7a9ff" d="M1 8l13 6v15L1 23zM31 8l-13 6v15l13-6z"/><path fill="#ffcc55" d="M16 0q.8 5 5.5 6Q17 7 16 12q-1-5-5.5-6Q15 5 16 0Z"/></svg>`
const brand=()=>`<button id="home" aria-label="Vault Wrapped" class="brand">${logo}<span>Vault Wrapped</span></button>`
const langButton=()=>`<button class="small" id="lang">${L('English','中文')}</button>`
function setLang(){document.documentElement.lang=L('zh-CN','en');document.title='Vault Wrapped · '+L('你的笔记年报','Your year in notes')}
function home(){
  job++;stop();setLang();scrollTo(0,0)
  vault=null;rows=[];steps=[];chapters=[];points=[];pinned=null;listing=null;incoming.clear();strict=false
  $('#app').innerHTML=`<main class="start"><header>${brand()}<div class="actions">${langButton()}<button class="small" id="offline">${L('下载离线版 ↓','Offline HTML ↓')}</button><a class="small wide" href="https://github.com/Schemingboy/vault-wrapped" target="_blank" rel="noopener noreferrer">GitHub ↗</a></div></header>
  <div class="intro"><div class="copy"><div class="eyebrow">OBSIDIAN &nbsp; / &nbsp; MARKDOWN</div>
  <h1>${L('这一年，<br>你写下了什么？','Your year,<br>in notes.')}</h1>
  <p class="lead">${L('选一个笔记文件夹，看这一年的每一天、每个主题，还有那些跨越时间的连接。','Turn a folder of Markdown notes into an interactive story of the days, ideas and connections that shaped your year.')}</p>
  <div class="flex cta">${btn('choose',`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 19V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M3 10h18"/></svg>${L('选择笔记库','Choose folder')}`,'primary')}${btn('demo',L('体验示例 ↗','Try a demo ↗'),'ghost')}</div>
  <div class="secure"><svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="#77e2b9" stroke-width="1.6"><rect x="3" y="7.5" width="12" height="9" rx="2"/><path d="M5.5 7.5V5a3.5 3.5 0 0 1 7 0v2.5"/></svg>${L('浏览器本地分析，笔记不会上传。','Analyzed in your browser. Your notes stay on this device.')}</div>
  <div id="status" role="status"></div>
  <details><summary>${L('读取范围与隐私设置','What gets read & privacy settings')}</summary>
  <p>${L('只读 Markdown，统计附件类型和大小。自动跳过隐藏目录、Archive、模板、系统目录，跳过头部含 sensitive 或 scope 字段的笔记。担心隐私时，先排除相关文件夹，或下载离线版后断网使用。','Reads Markdown and counts attachment types and sizes. Skips hidden paths, Archive, templates, system folders and notes with sensitive or scope fields. Exclude private folders first, or download the app and disconnect.')}</p>
  <label>${L('额外排除的目录名，用逗号隔开','Extra folder names to exclude, comma-separated')}<input id="exclude" type="text" placeholder="Private, Work"></label>
  <label>${L('自定义分类，可留空','Optional folder mapping')}</label>
  <div class="flex">${['day','word','clip'].map(k=>`<input type="text" id="map-${k}" style="flex:1;min-width:105px" aria-label="${styleTypes()[k]}" placeholder="${L(({day:'日记',word:'词卡',clip:'剪藏'})[k]+'目录',({day:'Diary',word:'Vocab',clip:'Clips'})[k]+' folder')}">`).join('')}</div>
  <label><input type="checkbox" id="meta"> ${L('仅分析属性与文件名，跳过正文统计','Properties and filenames only, skip body analysis')}</label>
  <p>${L('浏览器可能把选择文件夹称为“上传”。本页没有上传接口。移动端如无法选择目录，可改选多个文件。','Your browser may call folder access “Upload”. This page has no upload endpoint. On mobile, select individual files if folders are unavailable.')}</p>
  <button class="link" id="individual">${L('改选多个 Markdown 文件','Select individual Markdown files')}</button></details>
  <input id="folder" type="file" multiple webkitdirectory hidden><input id="files" type="file" accept=".md" multiple hidden></div>
  <div class="hero"><canvas id="art" width="1440" height="1440" aria-label="Vault Wrapped"></canvas><button class="hint" id="replay">↻　${L('重播点阵动画','Replay animation')}</button></div></div>
  <footer><span>${L('也可把文件夹拖到这里','Drop a folder anywhere on this page')}</span><span>${L('免注册 · 无追踪 · ','No account · No tracking · ')}<a target="_blank" rel="noopener noreferrer" href="https://github.com/Schemingboy/vault-wrapped">MIT · GitHub ↗</a></span></footer></main>`
  $('#folder').onchange=e=>loadFiles(fileEntries(e.target.files,true))
  $('#files').onchange=e=>loadFiles(fileEntries(e.target.files,false))
  openArt(true)
}
function fileEntries(files,folder){
  return Array.from(files,f=>({f,p:folder&&f.webkitRelativePath?f.webkitRelativePath.split('/').slice(1).join('/'):f.name}))
}
async function walk(entry,prefix,out,ignore){
  if(entry.isFile){
    const f=await new Promise((res,rej)=>entry.file(res,rej));out.push({f,p:prefix+f.name});return
  }
  if(prefix&&Core.blocked(prefix.slice(0,-1),ignore))return
  const reader=entry.createReader()
  for(;;){
    const batch=await new Promise((res,rej)=>reader.readEntries(res,rej))
    if(!batch.length)break
    for(const child of batch)await walk(child,prefix+(child.isDirectory?child.name+'/':''),out,ignore)
  }
}
const ignoreList=()=>$('#exclude').value.split(/[,，]/).map(t=>t.trim().normalize('NFC').toLowerCase()).filter(Boolean)
for(const evt of ['dragover','drop'])addEventListener(evt,async e=>{
  e.preventDefault()
  if(vault)return
  if(evt==='dragover'){document.body.dataset.drop=L('松开以生成报告','Drop to generate');document.body.classList.add('dropping');return}
  document.body.classList.remove('dropping')
  const roots=Array.from(e.dataTransfer.items,x=>x.webkitGetAsEntry?.()).filter(Boolean)
  if(!roots.length)return loadFiles(fileEntries(e.dataTransfer.files,false))
  const ignore=ignoreList(),items=[],token=++job
  $('#status').textContent=L('正在读取目录…','Reading directory…')
  try{
    for(const root of roots)await walk(root,root.isDirectory&&roots.length>1?root.name+'/':'',items,ignore)
    if(token===job)loadFiles(items)
  }catch{if(token===job)$('#status').textContent=L('无法读取拖入的目录，请使用选择按钮。','Cannot read this drop. Use the folder button.')}
})
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dropping')})
async function loadFiles(files){
  const token=++job,el=$('#status')
  $('#folder').value='';$('#files').value=''
  el.innerHTML=`<progress></progress><div class="line small"><span></span><button id="cancel">${L('取消','Cancel')}</button></div>`
  try{
    const data=await Core.read(files,{ignore:ignoreList(),mapping:['day','word','clip'].map(kind=>({kind,folder:$('#map-'+kind).value.trim().normalize('NFC').toLowerCase()})).filter(r=>r.folder),metaOnly:$('#meta').checked,cancelled:()=>token!==job},(n,max)=>{
      el.querySelector('progress').max=max;el.querySelector('progress').value=n
      el.querySelector('span').textContent=L('本地分析 ','Analyzing ')+n+' / '+max
    })
    if(token!==job)return
    if(!data.notes.length){el.innerHTML=`<p class="notice">${L('未找到可统计的 .md 文件，请检查文件夹和排除范围。','No eligible .md files found. Check the folder and exclusions.')} ${data.skip+data.ignored} ${L('已跳过','skipped')} · ${data.errors} ${L('读取失败','errors')}</p>`;return}
    begin(data)
  }catch(e){if(token===job){el.textContent=L('分析中断，请换一个更小的目录或启用仅属性模式。','Could not analyze this folder. Try fewer files or properties only.');console.error(e.name)}}
}
function demo(){
  const notes=[],yy=new Date().getFullYear()
  const folders=L(['随笔','阅读','实验室','旅行','草稿'],['Ideas','Reading','Studio','Travel','Drafts'])
  const subjects=L(['窗边的光','潮汐表','山径','夜班列车','银杏树下','屋顶的花园','一杯手冲','星图','城市的声音','厨房笔记'],['Window light','Tide tables','Mountain paths','Night train','Ginkgo trees','Rooftop garden','Slow coffee','Star atlas','City sounds','Kitchen notes'])
  for(let y=yy-2;y<=yy;y++){
    const days=new Date(y,1,29).getMonth()===1?366:365
    for(let i=0;i<days;i++){
      const d=Core.iso(new Date(y,0,i+1)),r=i+days*(y-yy+2)
      const count=Math.floor(rnd(r,12)*(y-yy+3)*3)
      for(let k=0;k<count;k++){
        const n=notes.length,j=Math.floor(rnd(n,2)*10)
        const p=!k&&rnd(i,7)>.3?'Journal/'+d+'.md':k===2?'Words/word-'+n+'.md':folders[Math.floor(rnd(n,8)**2*5)]+'/'+subjects[j]+' '+n+'.md'
        const txt='---\ncreated: '+d+'\ntags: ['+['music','reading','design','plants','photography','science'][j%6]+']\n'+(k===3?'source: https://example.org\n':'')+'---\n'+'quiet river '.repeat(10+Math.floor(rnd(r,1)*350))+(k===1?'\n- [x] walk\n- [ ] tea':'')
        const a=Core.analyze(p,txt,0);a.id=n;delete a.refs
        if(n>2&&rnd(n,9)>.18)a.out=[n-1,Math.floor(rnd(n,4)*(n-1))]
        notes.push(a)
      }
    }
  }
  begin({notes,demo:true,assets:{images:{n:386,size:350000000},pdf:{n:63,size:58800000},audio:{n:19,size:19500000}},ignored:0,errors:0,skip:0,large:0})
}
function begin(data,y){
  job++;stop();vault=data;pinned=null;listing=null;active=0;points=[]
  const years=[...new Set(data.notes.map(a=>a.d.slice(0,4)))].sort().reverse()
  year=y||years.find(t=>t<=String(new Date().getFullYear()))||years[0]
  setLang();buildStory()
  $('#app').innerHTML=`<main class="report"><header>${brand()}<div class="actions">
    <button id="restart" class="small">${L('换库','New')}</button>${langButton()}
    <select id="year" aria-label="${L('切换年份','Year')}">${years.map(t=>`<option ${year===t?'selected':''}>${t}</option>`).join('')}</select>
    <button id="chapter" aria-expanded="false"></button>${btn('share',L('导出','Save'),'small')}</div>
    <nav id="toc" hidden>${chapters.map((s,i)=>`<button data-jump="${i}"><span class="dim num">${pad(i+1)}</span>${esc(s.label)}</button>`).join('')}</nav></header>
    <div class="layout"><div class="story">${chapters.map((s,i)=>`<section class="step" id="step${i}"><div><div class="eyebrow">${pad(i+1)} / ${esc(s.label)}</div><h2>${esc(s.title)}</h2>${s.html}<div class="result" hidden></div></div><button class="link next" data-jump="${(i+1)%chapters.length}">${i===chapters.length-1?L('↑ 回到开头','↑ Back to top'):'↓　'+esc(chapters[i+1].label)}</button></section>`).join('')}</div>
    <figure id="stage"><div class="bar"><b class="clip" id="chartName"></b><div id="tabs"></div></div><div id="plot"><canvas id="art" aria-label="${L('交互点阵图','Interactive chart')}"></canvas><div id="marks"></div></div><div class="read"><div class="pin" hidden></div><div id="peek" class="hint clip"></div></div></figure></div></main>`
  steps=$$('.step')
  $('#year').onchange=e=>switchYear(e.target.value)
  $('#search').oninput=search
  $('#art').onpointermove=e=>{if(!busy&&e.pointerType!=='touch'){hover=hit(e);paint(points);readout()}}
  $('#art').onpointerleave=()=>{hover=null;if(!busy)paint(points);readout()}
  $('#art').onclick=e=>{
    if(busy)return
    const p=hit(e);if(p?.rows?.length)list(active,p.rows,p.label)
    else if(p?.item)select(active,p.item)
  }
  scrollTo(0,0);activate(0,true)
}
function hit(e){
  const b=$('#art').getBoundingClientRect(),x=(e.clientX-b.left)*800/b.width,y=(e.clientY-b.top)*800/b.height
  let best=null,d=Infinity
  for(const p of points){
    const r=Math.hypot(x-p.x,y-p.y)
    if(r<d&&r<Math.max(p.w*.78,9)){d=r;best=p}
  }
  return best
}
function readout(){
  const s=chapters[active],pin=$('.pin')
  pin.hidden=!pinned||s.files||s.modes[0]==='poster'
  if(!pin.hidden){
    const pos=points.find(p=>p.item===pinned||p.rows?.includes(pinned))
    pin.innerHTML=`■ <b class="clip">${esc(pinned.base)}</b><span class="clip">${pos?esc(pos.label||pinned.d):L('未在图中','Not shown')}</span><button id="unpin" aria-label="${L('取消跟随','Unpin')}">×</button>`
  }
  const n=sum(s.groups,g=>g.rows.length)||rows.length
  $('#peek').textContent=hover?.rows?hover.label+' · '+hover.rows.length:hover?.item?hover.item.d+' · '+hover.item.base:
    s.files?L('全库文件 · 按类型着色','All files · by type'):s.modes[0]==='poster'?L('仅含汇总数字','Totals only'):
    n>8800?L('图中抽样展示，数字为完整统计','Dots sampled · counts include all records'):
    !active&&n<860?L('彩色方点对应笔记，灰点填充轮廓','Colored dots are notes · gray dots fill the outline'):
    (s.mode||s.modes[0])==='calendar'?L('一个格子是一天','One square per day'):L('点击方点跟随笔记','Choose a dot to follow a note')
}
function switchYear(y){strict=false;begin(vault,y)}
function menu(open){
  $('#toc').hidden=!open;$('#chapter').setAttribute('aria-expanded',open)
  if(open)$('#toc').scrollTop=Math.max(0,$('#toc').children[active].offsetTop-100)
}
function activate(i,instant=false){
  active=i
  $('#chapter').textContent=pad(i+1)+' / '+pad(chapters.length)+' ⌄'
  $('header').style.setProperty('--done',(i+1)/chapters.length*100+'%')
  Array.from($('#toc').children).forEach((b,j)=>b.classList.toggle('here',i===j))
  renderPlot(instant)
}
function jump(i,key=false){
  menu(false);if(!steps[i])return
  steps[i].scrollIntoView({block:'start',behavior:key||reduced.matches||Math.abs(active-i)>2?'instant':'smooth'})
  if(key||reduced.matches||Math.abs(active-i)>2)activate(i,key)
}
function topSpace(){return (innerWidth<=780?$('#stage'):$('header')).getBoundingClientRect().bottom}
let scrollId=0
addEventListener('scroll',()=>{
  if(!vault||scrollId)return
  scrollId=requestAnimationFrame(()=>{
    scrollId=0;if(!vault)return
    const h=topSpace(),y=h+(innerHeight-h)*.45
    let i=0;steps.forEach((s,j)=>{if(s.getBoundingClientRect().top<=y)i=j})
    if(Math.ceil(scrollY+innerHeight)>=document.documentElement.scrollHeight-2)i=steps.length-1
    if(i!==active)activate(i)
  })
},{passive:true})
let resizeTimer
addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(vault)renderPlot(true)},110)})
function result(i,content,reveal=true){
  const el=steps[i].querySelector('.result');el.hidden=!content;el.innerHTML=content
  if(!content||!reveal)return
  const r=el.getBoundingClientRect(),top=topSpace()+16
  if(r.top<top||r.bottom>innerHeight-12)scrollBy({top:Math.min(r.top-top,r.bottom-innerHeight+30),behavior:reduced.matches?'instant':'smooth'})
}
function list(i,data,name,page=0,reveal=true){
  listing={i,data,name,page}
  const n=6,start=n*page
  result(i,`<div class="line"><b>${esc(name)} · ${fmt(data.length)}</b><button data-close>×</button></div>
    ${data.slice(start,start+n).map(a=>entry(a)).join('')||L('没有匹配的笔记。','No matches.')}
    ${data.length>n?`<div class="line">${page?'<button data-page="-1">←</button>':'<span></span>'}${page+1} / ${Math.ceil(data.length/n)}${start+n<data.length?'<button data-page="1">→</button>':'<span></span>'}</div>`:''}`,reveal)
}
function relatives(a){return [...new Set([...a.out.map(i=>vault.notes[i]),...incoming.get(a.id)])]}
function select(i,a){
  if(!a)return
  pinned=a;readout();if(!busy)paint(points)
  const rel=relatives(a)
  result(i,`<div class="line">${a.d}<button data-close>×</button></div><h3>${esc(a.base)}</h3>
    <div class="hint">${esc(a.p)}</div><div class="hint">${L('入链','In')} ${incoming.get(a.id).length} · ${L('出链','Out')} ${a.out.length}　${esc(a.tags.slice(0,3).map(t=>'#'+t).join(' '))}</div>
    ${rel.slice(0,3).map(x=>entry(x,x.d)).join('')}
    <div class="line">${listing?.i===i?`<button class="link" data-page="0">← ${L('列表','List')}</button>`:'<span></span>'}${rel.length>3?`<button class="link" data-rel="${a.id}">${L('全部关联','All links')} · ${rel.length} →</button>`:''}</div>`)
}
function matches(){
  const q=$('#search').value.trim().toLowerCase().replace(/^#/,'')
  return rows.filter(a=>a.p.toLowerCase().includes(q)||a.d.includes(q)||a.tags.some(t=>t.includes(q)))
}
function search(){if(!$('#search').value)result(0,'');else list(0,matches(),L('匹配结果','Matches'),0,false)}
function pick(i,rs){
  if(!rs.length)return list(i,rs,L('匹配结果','Matches'))
  const pool=rs.length===1?rs:rs.filter(a=>a!==pinned);select(i,pool[Math.floor(Math.random()*pool.length)])
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(vault&&!e.target.closest('header'))menu(false)
  if(!b)return
  const id=b.id,d=b.dataset,i=b.closest('.step')?steps.indexOf(b.closest('.step')):active,s=chapters[i]
  if(id==='home'||id==='restart')home()
  else if(id==='lang'){lang=lang==='zh'?'en':'zh';if(vault){const j=active;begin(vault,year);if(j)jump(j,true)}else home()}
  else if(id==='choose')$('#folder').click()
  else if(id==='individual')$('#files').click()
  else if(id==='demo')demo()
  else if(id==='cancel'){job++;$('#status').replaceChildren()}
  else if(id==='offline')save(new Blob([pristine],{type:'text/html;charset=utf-8'}),'Vault-Wrapped.html')
  else if(id==='replay')openArt(!vault,true)
  else if(id==='chapter')menu($('#toc').hidden)
  else if(id==='share')jump(chapters.length-1,true)
  else if(id==='strict'){strict=!strict;begin(vault,year)}
  else if(id==='unpin'){pinned=null;readout();paint(points)}
  else if(id==='random')pick(0,matches())
  else if(id==='draw')pick(i,rows.filter(a=>a.kind==='word'))
  else if(id==='png')poster().toBlob(blob=>save(blob,'Vault-Wrapped-'+year+'.png'))
  else if(id==='movie')record(b)
  else if(id==='private'){
    const data=JSON.stringify({vault,year,lang,strict}).replaceAll('<','\\u003c')
    const html=pristine.replace(/(<script id="snapshot" type="application\/json">)null/,(_,head)=>head+data)
    save(new Blob([html],{type:'text/html;charset=utf-8'}),'Vault-Wrapped-'+year+'.private.html')
  }
  else if('mode'in d){s.mode=d.mode;renderPlot(e.detail===0)}
  else if('jump'in d)jump(+d.jump,e.detail===0)
  else if('group'in d){
    const g=s.groups[+d.group]
    if(s.years&&/^\d{4}$/.test(g.name))switchYear(g.name)
    else if(!s.files)list(i,g.rows,g.name)
  }
  else if('date'in d)list(i,rows.filter(a=>a.d===d.date),d.date)
  else if('close'in d)result(i,'')
  else if('id'in d)select(i,vault.notes[+d.id])
  else if('page'in d&&listing?.i===i)list(i,listing.data,listing.name,listing.page+Number(d.page))
  else if('rel'in d)list(i,relatives(vault.notes[+d.rel]),L('关联','Connected'))
})
document.addEventListener('keydown',e=>{
  if(!vault||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select'))return
  if(e.key==='Escape'){if(!$('#toc').hidden)menu(false);else result(active,'')}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(active+(e.key==='ArrowRight'?1:-1),true)}
})


function save(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
// The rendering closure only receives totals and a year, never filenames or tags.
function cardRenderer(c,y,totals){
  const ctx=c.getContext('2d'),art=cover([],y,true),title=L('笔记年度回顾','A YEAR IN NOTES')
  const write=(value,x,b,size,col,align='left',weight=500)=>{
    ctx.fillStyle=col;ctx.textAlign=align;ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.fillText(value,x,b,align==='right'?320:210)
  }
  return t=>{
    ctx.setTransform(c.width/720,0,0,c.height/960,0,0)
    ctx.fillStyle='#050506';ctx.fillRect(0,0,720,960)
    write('Vault Wrapped',46,71,27,'#f5f4fa','left',710)
    write(title,674,69,17,colors[8],'right')
    ctx.fillStyle='#39393d';ctx.fillRect(46,99,628,1)
    ctx.save();ctx.translate(360,438-57*smooth(t));const s=.78-.09*smooth(t);ctx.scale(s,s);ctx.translate(-400,-400)
    pixels(ctx,scatter(art,t));ctx.restore()
    ctx.save();ctx.globalAlpha=smooth((t-.78)/.22)
    totals.forEach(([value,label],i)=>{
      const x=47+(i%3)*218,b=712+Math.floor(i/3)*112
      write(value,x,b,43,colors[[0,2,5,4,6,1][i]],'left',640);write(label,x,b+35,20,'#ccc')
    })
    ctx.restore()
    ctx.fillStyle='#39393d';ctx.fillRect(46,885,628,1)
    write(y,46,927,18,'#bbb');write('VAULT WRAPPED',674,927,15,'#aaa','right')
  }
}
function poster(){
  const c=surface(1440,1920);cardRenderer(c,year,summary)(1);return c
}
async function record(button){
  const status=$('#movieStatus'),y=year,c=surface(900,1200)
  let stream
  button.disabled=true
  try{
    const mime=['video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))
    if(!mime)throw Error('Recorder unavailable')
    const render=cardRenderer(c,y,summary)
    stream=c.captureStream(30)
    const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5400000}),parts=[]
    const complete=new Promise((resolve,reject)=>{
      rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      rec.onstop=resolve;rec.onerror=reject
    })
    render(0);rec.start()
    const start=performance.now()
    await new Promise(resolve=>{
      function tick(now){
        const elapsed=now-start
        render(clamp((elapsed-1400)/3800))
        status.textContent=L('正在生成，请保持页面可见 ','Keep this tab visible ')+Math.min(100,Math.floor(elapsed/80))+'%'
        if(elapsed<8000)requestAnimationFrame(tick);else resolve()
      }
      requestAnimationFrame(tick)
    })
    rec.stop();await complete
    if(!parts.length)throw Error('Empty recording')
    const blob=new Blob(parts,{type:mime})
    save(blob,'Vault-Wrapped-'+y+(mime.includes('mp4')?'.mp4':'.webm'))
    status.textContent=L('短片已生成','Video ready')
  }catch{status.textContent=L('当前浏览器无法录制短片，请用新版桌面 Chrome 或导出 PNG。','Recording unavailable. Try a recent desktop Chrome or export a PNG.')}
  finally{stream?.getTracks().forEach(t=>t.stop());button.disabled=false}
}
if(saved){strict=saved.strict;begin(saved.vault,saved.year)}else home()
