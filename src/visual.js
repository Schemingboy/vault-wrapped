// All artwork is rasterized locally. Point identity survives changes in chart type.
const colors=['#36dceb','#ff8951','#b3e945','#539cff','#ef8af1','#ffd047','#42deb1','#ff647d','#b49aff','#87bed9','#c2c4d3','#efb472']
const rnd=(i,k=0)=>{const a=Math.sin((i+4)*71.73+k*39.811)*18126.7;return a-Math.floor(a)}
const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const tau=Math.PI*2
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function surface(n,h=n){
  const c=document.createElement('canvas');c.width=n;c.height=h;return c
}
function shapeMask(year){
  const ctx=surface(800).getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='#fff'
  if(year){
    ctx.font='900 450px Arial,sans-serif'
    for(const [i,t] of [...year].entries()){
      const m=ctx.measureText(t)
      ctx.save();ctx.translate(28+i%2*382,380+Math.floor(i/2)*362)
      ctx.scale(353/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),325/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
      ctx.fillText(t,m.actualBoundingBoxLeft,-m.actualBoundingBoxDescent);ctx.restore()
    }
  }else{
    for(const side of [1,-1]){
      ctx.save();ctx.translate(400,0);ctx.scale(side,1)
      for(const path of [
        'M12 313 Q98 130 227 84 L227 438 Q92 494 12 669Z',
        'M244 167 L325 133 L325 494 Q172 522 48 664 Q132 509 244 453Z',
        'M343 225 L391 214 L391 581 Q251 588 55 686 Q171 551 343 510Z'
      ])ctx.fill(new Path2D(path))
      ctx.restore()
    }
    ctx.fill(new Path2D('M400 43 Q410 143 485 157 Q410 170 400 248 Q390 170 315 157 Q390 144 400 43Z'))
  }
  return ctx.getImageData(0,0,800,800).data
}
function shape(year,count){
  const data=shapeMask(year)
  let grid=[],step
  for(let cols=Math.max(18,Math.floor(Math.sqrt(count*1.7)));cols<340;cols+=2){
    step=800/cols;grid=[]
    for(let j=0;j<cols;j++)for(let i=0;i<cols;i++){
      const x=(i+.5)*step,y=(j+.5)*step
      if(data[4*(Math.floor(y)*800+Math.floor(x))+3]>100)grid.push([x,y])
    }
    if(grid.length>=count)break
  }
  return Array.from({length:count},(_,i)=>{
    const [x,y]=grid[Math.floor(i*grid.length/count)]
    return {x,y,w:step*.72}
  })
}
function cover(rows,year,promo=false){
  const n=promo?2720:Math.min(8800,Math.max(860,rows.length)),a=shape('',n),b=shape(year,n)
  const items=sample(rows,n).slice().sort((x,y)=>rnd(x.id)-rnd(y.id))
  const used=new Map(items.map((row,i)=>[Math.floor(i*n/items.length),row]))
  return a.map((p,i)=>{
    const item=used.get(i)
    const tone=p.y<248&&Math.abs(p.x-400)<82?'#ece1ff':colors[Math.floor(rnd(i)*9)]
    const col=promo?tone:item?colors[(item.id*7+3)%9]:'#333138'
    return {...p,end:b[i],item,col,r:Math.pow(rnd(i,4),.65)*360,angle:rnd(i,2)*tau,lag:rnd(i,3)*.15}
  })
}
function sample(rows,max=8800){
  if(rows.length<=max)return rows
  const subset=Array.from({length:max},(_,i)=>rows[Math.floor(i*rows.length/max)])
  if(pinned&&rows.includes(pinned)&&!subset.includes(pinned))subset[0]=pinned
  return subset
}
function scatter(points,time){
  return points.map(p=>{
    const v=clamp((time-p.lag)/.85),l=smooth(v/.52),r=smooth((v-.48)/.52)
    const x=400+Math.cos(p.angle+v*2)*p.r,y=400+Math.sin(p.angle+v*2)*p.r
    return {...p,x:(p.x+(x-p.x)*l)*(1-r)+p.end.x*r,y:(p.y+(y-p.y)*l)*(1-r)+p.end.y*r,w:(p.w*(1-r)+p.end.w*r)*(1-l*(1-r)*.42)}
  })
}
function pixels(c,points,mark=false){
  const focus=[]
  for(const p of points){
    c.fillStyle=p.col;c.fillRect(p.x-p.w/2,p.y-p.w/2,p.w,p.w)
    if(mark&&(p===hover||(pinned&&(p.item===pinned||p.rows?.includes(pinned)))))focus.push(p)
  }
  for(const p of focus){
    const w=Math.max(p.w,12)
    c.fillStyle='#050506';c.fillRect(p.x-w/2-4,p.y-w/2-4,w+8,w+8)
    c.fillStyle='#fff';c.fillRect(p.x-w/2,p.y-w/2,w,w)
    c.strokeStyle='#fff';c.lineWidth=2;c.strokeRect(p.x-w/2-6,p.y-w/2-6,w+12,w+12)
  }
}
let frame=0,points=[],hover=null,busy=false
function stop(){cancelAnimationFrame(frame);busy=false;hover=null}
function paint(ps,mark=true){
  const cv=$('#art');if(!cv)return
  const c=cv.getContext('2d'),s=cv.width/800
  c.setTransform(s,0,0,s,0,0);c.clearRect(0,0,800,800);pixels(c,ps,mark)
}
function motion(fn,ms,finish){
  const start=performance.now()
  busy=true
  function tick(t){
    const f=clamp((t-start)/ms)
    paint(fn(f))
    if(f<1)frame=requestAnimationFrame(tick)
    else{busy=false;finish?.()}
  }
  frame=requestAnimationFrame(tick)
}
function openArt(promo=false,replay=false){
  stop()
  const ps=cover(promo?[]:rows,promo?String(new Date().getFullYear()):year,promo)
  points=ps;paint(ps)
  if(reduced.matches&&!replay)return
  motion(f=>f<.28?ps:scatter(ps,(f-.28)/.72),promo?5600:3950,()=>{
    points=scatter(ps,1);paint(points)
  })
}
function label(x,y,text,col='#ddd',align='',cls='',index=-1,width=0){
  const el=document.createElement('div')
  el.className='mark '+align+' '+cls
  el.style.cssText=`left:${x/8}%;top:${y/8}%;color:${col};${width?'width:'+width/8+'%':''}`
  if(index>=0){
    const b=document.createElement('button');b.dataset.group=index;b.textContent=text;b.title=text
    el.append(b)
  }else el.textContent=text
  $('#marks').append(el)
}
function chartGroups(groups,kind){
  const dots=[],n=sum(groups,g=>g.rows.length)
  const visible=groups.map(g=>sample(g.rows,Math.max(1,Math.round(g.rows.length/Math.max(1,n)*8800))))
  const count=sum(visible,a=>a.length)
  const put=(i,j,x,y,w)=>dots.push({x,y,w,col:groups[i].col,item:visible[i][j],label:groups[i].name})
  if(kind==='bars'){
    const band=Math.min(112,748/groups.length),max=Math.max(...visible.map(v=>v.length))
    const num=Math.max(1,Math.round(Math.sqrt(max*band*.49/742))),step=Math.min(742/Math.ceil(max/num),band*.46/num,35)
    groups.forEach((g,i)=>{
      const y=(800-groups.length*band)/2+band*i
      label(24,y+band*.17,g.name,'#eeeeef','','',i,440)
      label(778,y+band*.17,fmt(g.rows.length)+'   '+pct(g.rows.length,n),g.col,'right','',i)
      visible[i].forEach((a,j)=>put(i,j,25+(Math.floor(j/num)+.5)*step,y+band*.43+(j%num+.5)*step,step*.75))
    })
  }else if(kind==='months'){
    const max=Math.max(...visible.map(v=>v.length)),num=Math.max(1,Math.round(Math.sqrt(max*49/594))),step=Math.min(49/num,594/Math.ceil(max/num),30)
    groups.forEach((g,i)=>{
      const x=54+i*63
      label(x,734,g.name,g.col,'center','fine',i)
      label(x,672-Math.ceil(visible[i].length/num)*step,short(g.rows.length),'#ddd','center','fine',i)
      visible[i].forEach((a,j)=>put(i,j,x+(j%num-(num-1)/2)*step,699-(Math.floor(j/num)+.5)*step,step*.76))
    })
  }else if(kind==='ring'){
    const outer=302,inner=153,slots=[]
    const levels=Math.max(1,Math.round((outer-inner)/Math.sqrt(Math.PI*(outer*outer-inner*inner)/count)))
    const step=(outer-inner)/levels
    let used=0
    for(let i=0;i<levels;i++){
      const r=inner+(i+.5)*step
      const num=Math.round(count*((inner+(i+1)*step)**2-inner**2)/(outer**2-inner**2))-used
      used+=num
      for(let j=0;j<num;j++)slots.push({angle:tau*(j+.5)/num,r})
    }
    slots.sort((a,b)=>a.angle-b.angle)
    let k=0
    visible.forEach((v,i)=>v.forEach((a,j)=>{
      const {angle,r}=slots[k++],ang=angle*(1-.022*groups.length/tau)+.022*(i+.5)
      put(i,j,400+r*Math.sin(ang),359-r*Math.cos(ang),Math.min(step*.69,100))
    }))
    const top=[...groups].sort((a,b)=>b.rows.length-a.rows.length)[0]
    label(400,343,pct(top.rows.length,n),top.col,'center','big')
    label(400,404,fmt(top.rows.length),'#eee','center')
    label(400,719,cut(top.name,26)+'  ·  '+fmt(top.rows.length),top.col,'center','',groups.indexOf(top))
  }else{
    let k=0
    const side=Math.ceil(Math.sqrt(count)),step=Math.min(650/side,128)
    visible.forEach((v,i)=>v.forEach((a,j)=>{
      const r=330*Math.sqrt((k+.5)/count),angle=k*2.399963
      if(kind==='grid')put(i,j,400+(k%side-(side-1)/2)*step,392+(Math.floor(k/side)-(Math.ceil(count/side)-1)/2)*step,step*.75)
      else put(i,j,400+r*Math.cos(angle),393+r*Math.sin(angle),step*.62)
      k++
    }))
    label(400,770,fmt(n)+'  /  '+groups.length+' '+L('组','groups'),'#aaa','center')
  }
  return dots
}
function calendar(g){
  const dots=[],byDay=groupMap(g.flatMap(b=>b.rows),a=>a.d)
  for(let i=0;i<12;i++){
    const x=28+(i%3)*258,y=30+Math.floor(i/3)*186
    label(x,y,monthName(i+1),'#fff','','',i)
    label(x+213,y,fmt(g[i].rows.length),'#bfbfc7','right','fine',i)
    const days=new Date(+year,i+1,0).getDate(),offset=(new Date(+year,i,1).getDay()+6)%7
    for(let j=1;j<=days;j++){
      const k=offset+j-1,name=year+'-'+pad(i+1)+'-'+pad(j),rs=byDay.get(name)||[],n=rs.length
      dots.push({x:x+12+k%7*32,y:y+34+Math.floor(k/7)*23,w:18,col:!n?'#202024':n===1?'#208491':n<4?'#32cddd':n<9?'#b0ec59':'#ffce54',rows:rs,item:rs[0],label:name})
    }
  }
  label(400,780,L('周一 → 周日   ·   0 / 1 / 2–3 / 4–8 / 9+','Mon → Sun   ·   0 / 1 / 2–3 / 4–8 / 9+'),'#aaa','center','fine')
  return dots
}
function renderPlot(instant=false){
  stop()
  const s=chapters[active],v=s.mode||s.modes[0],plot=$('#plot'),stage=$('#stage')
  const height=parseFloat(getComputedStyle(stage).gridTemplateRows.split(' ')[1])
  const size=Math.floor(Math.min(stage.clientWidth,height))
  plot.style.width=plot.style.height=size+'px'
  $('#marks').replaceChildren()
  $('#chartName').textContent=s.label
  $('#tabs').innerHTML=v==='cover'?`<button class="small" id="replay">↻ ${L('重播','Replay')}</button>`:s.modes.length<2?'':`<div class="tabs">${s.modes.map(k=>`<button data-mode="${k}" class="${v===k?'on':''}" aria-pressed="${v===k}">${modeLabel(k)}</button>`).join('')}</div>`
  const cv=$('#art')
  cv.hidden=v==='poster';cv.width=cv.height=Math.max(1,Math.round(size*Math.max(1.5,Math.min(devicePixelRatio,3))))
  if(v==='poster'){
    points=[];$('#marks').innerHTML=`<img alt="Vault Wrapped ${year}" src="${poster().toDataURL()}">`
  }else if(v==='cover')openArt()
  else{
    const prev=points
    points=v==='calendar'?calendar(s.groups):chartGroups(s.groups,v)
    if(instant||reduced.matches||!prev.length)paint(points)
    else{
      const from=new Map(prev.filter(p=>p.item).map(p=>[p.item.id,p]))
      const origin=points.map((p,i)=>from.get(p.item?.id)||prev[i%prev.length])
      motion(f=>points.map((p,i)=>{
        const a=origin[i],t=smooth((f-rnd(i)*.1)/.9)
        return {...p,x:a.x+(p.x-a.x)*t,y:a.y+(p.y-a.y)*t,w:a.w+(p.w-a.w)*t}
      }),475)
    }
  }
  readout()
}
