// Build chapters from evidence available in a given folder and year.
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s))
const fmt=n=>n.toLocaleString('en-US'),pad=n=>String(n).padStart(2,'0')
const sum=(a,fn)=>a.reduce((s,x)=>s+fn(x),0)
const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
const short=n=>n>=10000?(n/1000).toFixed(1)+'k':fmt(n)
const cut=(t,n)=>t.length<=n?t:t.slice(0,n-1)+'…'
const esc=x=>String(x).replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
const L=(zh,en)=>lang==='zh'?zh:en
const monthName=i=>L(i+'月','Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i-1])
const modeLabel=k=>({bars:L('条形','Bars'),grid:L('方阵','Grid'),ring:L('圆环','Ring'),cloud:L('星云','Cloud'),months:L('月度','Months'),calendar:L('日历','Calendar')})[k]
const btn=(id,t,cls='')=>`<button class="btn ${cls}" id="${id}">${t}</button>`
const fact=(...items)=>`<div class="stats">${items.map(([v,t],i)=>`<div><b style="color:${colors[[0,2,5][i]]}">${v}</b><small>${t}</small></div>`).join('')}</div>`
function groupMap(a,fn){
  const map=new Map()
  for(const item of a){const name=fn(item);if(!map.has(name))map.set(name,[]);map.get(name).push(item)}
  return map
}
const group=(name,rows,i)=>({name,rows,col:colors[i%colors.length]})
function rank(map,limit=8,rest=true){
  const a=Array.from(map).sort((a,b)=>b[1].length-a[1].length)
  if(rest&&a.length>limit)a.push([L('其他','Other'),a.splice(limit-1).flatMap(x=>x[1])])
  return a.slice(0,limit).map(([name,rs],i)=>group(name,rs,i))
}
const counts=(g,den=sum(g,x=>x.rows.length))=>`<div class="list">${g.map((b,i)=>`<button data-group="${i}" class="row" style="--c:${b.col}"><span class="clip">${esc(b.name)}</span><b>${fmt(b.rows.length)} <small>${pct(b.rows.length,den)}</small></b></button>`).join('')}</div>`
const entry=(a,detail=a.d.slice(5))=>`<button class="entry" data-id="${a.id}"><span class="clip">${esc(a.base)}</span><small>${esc(detail)} ↗</small></button>`
const monthGroups=rs=>Array.from({length:12},(_,i)=>group(monthName(i+1),rs.filter(a=>+a.d.slice(5,7)===i+1),i))
const topOf=g=>g.reduce((a,b)=>a.rows.length>=b.rows.length?a:b)
const styleTypes=()=>({day:L('日记','Daily notes'),clip:L('剪藏与来源','Clips & sources'),word:L('词卡','Vocabulary'),note:L('其他笔记','Other notes')})
function buildStory(){
  const {notes}=vault
  rows=notes.filter(a=>a.d.startsWith(year+'-')&&(!strict||a.src!=='mtime'))
  const n=rows.length,ids=new Set(rows.map(a=>a.id)),all=vault.notes
  incoming=new Map(all.map(a=>[a.id,[]]))
  for(const a of all)for(const i of a.out)incoming.get(i)?.push(a)
  const {days,max,start,end}=Core.streak(rows)
  const daily=rows.filter(a=>a.kind==='day'),vocab=rows.filter(a=>a.kind==='word')
  const links=sum(rows,a=>a.out.filter(i=>ids.has(i)).length)
  const listMonths=monthGroups(rows),peak=topOf(listMonths),topDays=rank(groupMap(rows,a=>a.d),5,false)
  const folders=rank(groupMap(rows,a=>a.folder||L('根目录','Root')))
  const tags=new Map()
  for(const a of rows)for(const t of a.tags){if(!tags.has(t))tags.set(t,[]);tags.get(t).push(a)}
  const units=sum(rows,a=>a.units),byDate=rank(groupMap(rows,a=>({front:L('笔记属性','Properties'),name:L('文件名','File name'),mtime:L('修改时间','Modified time')})[a.src]))
  const fallback=notes.filter(a=>a.d.startsWith(year+'-')&&a.src==='mtime').length
  const num=fmt(n),dayCount=fmt(days),nLinks=fmt(links)
  const chapterList=[]
  const add=(label,title,html,groups,modes=['bars','ring','grid','cloud'])=>chapterList.push({label,title,html,groups,modes})
  const intro=vault.demo?L('示例笔记库','Sample vault'):L('我的笔记年报','My year in notes')
  const years=rank(groupMap(notes.filter(a=>!strict||a.src!=='mtime'),a=>a.d.slice(0,4)),10)
  const highlight=first=>`<strong style="color:var(--p)">${first}</strong>`
  add(intro,year+' · '+L('笔记里的这一年','Your year in notes'),
    `<p>${L(`这一年，${highlight(num+' 篇笔记')}分布在 ${dayCount} 天里。第一篇的日期是 ${rows[0].d}。`,`${highlight(num+' notes')} across ${dayCount} days. The first one is dated ${rows[0].d}.`)}</p>`+
    fact([short(days),L('有记录的天数','Days with notes')],[max,L('最长连续天数','Longest streak')],[short(links),L('年度链接','Internal links')])+
    (fallback?`<div class="notice">${strict?L(`已排除 ${fallback} 篇仅有修改日期的笔记。`,`Excluded ${fallback} notes dated only by modification time.`):L(`${fallback} 篇依赖修改日期。同步或迁移可能改变年份。`,`${fallback} notes use file modification dates. Syncing can shift these dates.`)} ${fallback<n||strict?`<button class="link" id="strict">${strict?L('纳入','Include'):L('排除','Exclude')}</button>`:''}</div>`:'')+
    (vault.errors?`<div class="notice">${L('读取失败','Read errors')} · ${vault.errors}</div>`:'')+
    `<h3>■ &nbsp;${L('跟随一篇笔记','Follow a note')}</h3><div class="hint">${L('选一篇，跟着白点往下看。','Choose a note and follow its white square as you scroll.')}</div>
    <div class="flex"><input id="search" style="flex:1" type="search" placeholder="${L('搜索标题、标签、日期','Title, tag or date')}">${btn('random',L('随机一篇','Surprise me'))}</div>`,[],['cover'])
  if(years.length>1){
    const prev=notes.filter(a=>a.d.startsWith(String(+year-1)+'-')&&(!strict||a.src!=='mtime')).length
    add(L('历年对比','Across years'),L('把这一年放回时间里','The longer view'),`<p>${L(`库里有 ${fmt(notes.length)} 篇可用笔记。${prev?`${+year-1} 年留下 ${fmt(prev)} 篇，${year} 年留下 ${num} 篇。`:''}点年份可切换整份报告。`,`This folder holds ${fmt(notes.length)} eligible notes. ${prev?`${fmt(prev)} are dated ${+year-1}, compared with ${num} in ${year}. `:''}Choose a year to explore it.`)}</p>`+counts(years),years)
    chapterList.at(-1).years=true
  }
  if(folders.length>1)add(L('目录分布','Folders'),L('笔记都放在哪儿？','Where notes live'),`<p>${L(`「${esc(folders[0].name)}」占全年笔记的 ${pct(folders[0].rows.length,n)}。点目录翻看其中的笔记。`,`“${esc(folders[0].name)}” accounts for ${pct(folders[0].rows.length,n)} of your year. Pick a folder to browse it.`)}</p>`+counts(folders),folders)
  const types=rank(groupMap(rows,a=>styleTypes()[a.kind]))
  if(types.length>1)add(L('笔记类型','Note types'),L('留下了哪些记录？','What you kept'),counts(types)+`<p class="hint">${L('按日期文件名、来源网址及常见目录名识别。','Estimated from dated filenames, source URLs and common folder names.')}</p>`,types,['ring','bars','grid'])
  add(L('十二个月','Twelve months'),L(`${peak.name}的记录最多`,`${peak.name} led the year`),`<p>${L(`这个月有 ${peak.rows.length} 篇，占全年的 ${pct(peak.rows.length,n)}。记录最多的一天是 ${topDays[0].name}。`,`${peak.rows.length} notes, or ${pct(peak.rows.length,n)} of the year. Your busiest date was ${topDays[0].name}.`)}</p><div class="list">${topDays.slice(0,4).map(b=>`<button class="row" data-date="${b.name}">${b.name}<b>${fmt(b.rows.length)}</b></button>`).join('')}</div><div class="hint">${L('点月份查看当月的记录。批量导入也会形成高峰。','Select a month to see its notes. Bulk imports can create peaks.')}</div>`,listMonths,['months','grid','cloud'])
  add(L('日历','Calendar'),L(`连续 ${max} 天都有记录`,`${max} days in a row`),`<p>${L(`最长的一段从 ${start} 到 ${end}。每个格子代表一天，点亮的格子可以打开当日清单。`,`The longest run was ${start} to ${end}. Select a lit square to see that day’s notes.`)}</p>`+fact([dayCount,L('天有记录','Days')],[listMonths.filter(g=>g.rows.length).length,L('个月有记录','Months')],[short(topDays[0].rows.length),L('单日最高','Peak day')]),listMonths,['calendar','months'])
  const wd=Array.from({length:7},(_,i)=>group(L('星期'+'一二三四五六日'[i],'Mon Tue Wed Thu Fri Sat Sun'.split(' ')[i]),rows.filter(a=>(new Date(a.d).getUTCDay()+6)%7===i),i))
  add(L('一周节奏','Weekdays'),L('哪一天最常留下记录？','Which day stands out?'),`<p>${L(`${topOf(wd).name}留下的笔记最多。按篇数统计，同一天可以有多篇。`,`${topOf(wd).name} has the most notes. Each note counts once, even on the same day.`)}</p>`+counts(wd),wd,['bars','grid','cloud'])
  if(daily.length){
    const r=Core.streak(daily)
    add(L('日记','Journal'),L(`${r.days} 天的日记`,`${r.days} journal days`),`<p>${L(`最长连续 ${r.max} 天，从 ${r.start} 到 ${r.end}。根据日期文件名和自定义日记目录识别。`,`The longest stretch ran for ${r.max} days, ${r.start} to ${r.end}. Identified by dated filenames or a custom journal folder.`)}</p><div class="list">${[...new Set([daily[0],daily.at(-1)])].map(a=>entry(a)).join('')}</div>`,monthGroups(daily),['calendar','months'])
  }
  if(vocab.length)add(L('词卡','Vocabulary'),L(`回看 ${fmt(vocab.length)} 张词卡`,`Revisit ${fmt(vocab.length)} flashcards`),`<p>${L('按词头的第一个字符分组，抽一张回忆当时学过的词。','Grouped by the first character. Draw one and see what you remember.')}</p><div class="flex" style="margin-top:20px">${btn('draw',L('抽一张','Draw one'))}</div>`,rank(groupMap(vocab,a=>Array.from(a.base)[0]?.toUpperCase()||'…')))
  const sources=groupMap(rows.filter(a=>a.host),a=>a.host)
  if(sources.size){
    const g=rank(sources)
    add(L('来源','Sources'),L(`资料来自 ${sources.size} 个域名`,`${sources.size} source domains`),`<p>${L('读取 source 和 url 属性，只保留域名。','Only domains from source and url properties are retained.')}</p>`+counts(g),g)
  }
  if(tags.size){
    const g=rank(tags,8,false)
    add(L('标签','Tags'),L(`出现了 ${fmt(tags.size)} 个标签`,`${fmt(tags.size)} distinct tags`),`<p>${L(`「${esc(g[0].name)}」出现在 ${Core.streak(g[0].rows).days} 个不同的日期。下图统计最常出现的标签，同一篇可以出现在多行。`,`“${esc(g[0].name)}” appeared on ${Core.streak(g[0].rows).days} different dates. Notes can carry multiple tags. Percentages use the displayed tag assignments.`)}</p>`+counts(g),g,['bars','grid'])
  }
  const tasks=sum(rows,x=>x.tasks),checked=sum(rows,x=>x.done)
  if(tasks){
    const g=rank(groupMap(rows.filter(a=>a.tasks),a=>a.tasks===a.done?L('全部打勾','All checked'):a.done?L('部分打勾','Partly checked'):L('还没打勾','Unchecked')))
    add(L('任务','Tasks'),L(`${fmt(checked)} 个勾，${fmt(tasks)} 项任务`,`${fmt(checked)} of ${fmt(tasks)} tasks checked`),`<p>${L('图中每一点是一篇含任务的笔记。任务按所在笔记的日期归年。','Each dot is a note with tasks. The year follows the note date.')}</p>`+counts(g),g,['ring','grid'])
  }
  if(units){
    const g=rank(groupMap(rows,x=>x.units<100?'0 – 99':x.units<500?'100 – 499':x.units<2000?'500 – 1,999':'2,000+'))
    add(L('文本长度','Text length'),L(`约 ${fmt(units)} 个字词`,`About ${fmt(units)} text units`),`<p>${L('中文逐字、英文按单词估算。包含摘录和格式文字，不能据此推算原创量。','An estimate using individual Chinese characters and Latin words. Includes clippings and Markdown text.')}</p>`+counts(g),g,['ring','bars','grid'])
  }
  const edges=rows.flatMap(a=>a.out.map(id=>[a,all[id]]))
  if(edges.length||rows.some(a=>incoming.get(a.id).length)){
    const g=rank(groupMap(rows,a=>incoming.get(a.id).length?(a.out.length?L('有进有出','In and out'):L('只有入链','Inbound only')):a.out.length?L('只有出链','Outbound only'):L('未见连接','No detected links')))
    const best=[...rows].filter(a=>incoming.get(a.id).length).sort((a,b)=>incoming.get(b.id).length-incoming.get(a.id).length)
    add(L('内部链接','Internal links'),L(`${nLinks} 条年度连接`,`${nLinks} links within the year`),`<p>${L('年度链接的两端都属于这一年。图里展示这些笔记在整个库中的连接方向。','Annual links join two notes from this year. The chart shows how these notes connect across the folder.')}</p>`+counts(g)+`<div class="list">${best.slice(0,4).map(a=>entry(a,'← '+incoming.get(a.id).length)).join('')}</div>`,g,['ring','grid','cloud'])
    const old=edges.filter(([a,b])=>b.d.slice(0,4)<year).sort((a,b)=>(Date.parse(b[0].d)-Date.parse(b[1].d))-(Date.parse(a[0].d)-Date.parse(a[1].d)))
    if(old.length){
      const [a,b]=old[0],age=(Date.parse(a.d)-Date.parse(b.d))/86400000
      const g=rank(groupMap([...new Set(old.map(x=>x[1]))],a=>a.d.slice(0,4)))
      add(L('旧笔记','Older notes'),L(`两篇笔记，相隔 ${fmt(age)} 天`,`Two notes, ${fmt(age)} days apart`),`<p>${L(`${a.d} 的笔记连向了 ${b.d} 的一篇。今年的记录共指向 ${sum(g,v=>v.rows.length)} 篇旧笔记。`,`A note dated ${a.d} links back to ${b.d}. This year’s notes point to ${sum(g,v=>v.rows.length)} older notes.`)}</p><div class="list">${entry(a,a.d)}${entry(b,b.d)}</div>`,g,['bars','grid'])
    }
  }
  const assetList=Object.entries(vault.assets)
  if(assetList.length){
    const labels={images:L('图片','Images'),audio:L('音频','Audio'),video:L('视频','Video')}
    const g=assetList.map(([k,x],i)=>group(labels[k]||k.toUpperCase(),Array.from({length:Math.min(x.n,8800)},()=>null),i))
    const total=sum(assetList,([,x])=>x.n)
    add(L('文件存量','Files'),L(`${fmt(total)} 个附件与其他文件`,`${fmt(total)} media and other files`),`<p>${L('这里统计整个文件夹当前的常见文件格式，仅使用数量和大小。','Current folder totals across years. Only names and file sizes are inspected.')}</p><div class="list">${assetList.map(([k,x],i)=>`<div class="row" style="--c:${g[i].col}"><span>${g[i].name}</span><b>${fmt(x.n)}　${(x.size/1e6).toFixed(2)} MB</b></div>`).join('')}</div>`,g,['grid','cloud'])
    chapterList.at(-1).files=true
  }
  add(L('统计说明','Method'),L('日期从哪里来？','How notes were dated'),counts(byDate)+`<p class="hint">${L('优先取创建属性或 date，再找文件名日期，最后使用修改时间。连续天数仅表示有记录。链接按来源和目标去重，忽略自链，未解析的格式可能漏计。','Priority goes to creation properties or date, then a date in the filename, then modification time. Days indicate dated notes. Links are deduplicated per source and target. Self-links and unsupported formats are omitted.')}</p>
    <p class="hint">${L('全库跳过','Whole folder exclusions')} · ${vault.ignored} ${L('路径','paths')} / ${vault.skip} ${L('受限或异常头部','protected or invalid headers')} / ${vault.errors} ${L('读取失败','read errors')}<br>${vault.metaOnly?L('已启用仅属性模式','Properties only'):L('仅统计属性的大文件','Large files counted by properties only')+' · '+vault.large}</p>`,byDate,['ring','bars'])
  summary=[[num,L('笔记','Notes')],[dayCount,L('有记录的天数','Days')],[fmt(max),L('最长连续天数','Longest streak')],[fmt(tags.size),L('标签','Tags')],[nLinks,L('年度链接','Annual links')],[fmt(listMonths.filter(g=>g.rows.length).length),L('有记录的月份','Months')]]
  add(L('年度卡片','Your card'),L('把这一年带走','Keep this year'),`<p>${L('卡片和无声短片只带年份与汇总数字。','The card and silent video include just the year and totals.')}</p>
    <div class="flex" style="margin-top:24px">${btn('png',L('保存卡片 ↓','Save PNG ↓'),'primary')}${btn('movie',L('生成短片','Make video'))}</div><div class="hint" id="movieStatus" role="status"></div>
    <details><summary>${L('保存可交互的私人副本','Save a private interactive copy')}</summary><p>${L('含整个所选库的标题、路径、标签和链接关系。请自行保留，勿公开分享。','Includes titles, paths, tags and link relationships across all years. Keep this file private.')}</p>${btn('private',L('保存私人 HTML','Save private HTML'))}</details>`,[],['poster'])
  chapters=chapterList
}
