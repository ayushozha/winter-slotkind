import {LIMIT,SLOTS,sample,normalize,key,clock,check,plan,summary,invalidTopic,exportPlan} from './plan.mjs'

const $=id=>document.getElementById(id)
let state=sample(),answer,editing=null
const history=[]
const pad=n=>String(n).padStart(2,'0')
const swatches=['#daf878','#ffbcb4','#adb5ff','#abe2ca','#ffd579','#e3bbff','#a0e5f4','#f6b7d0','#b9df93','#dacdb5']
const labels=['Recursion','Sorting','Graphs']
function node(tag,cls='',text=''){
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(text)n.textContent=text
  return n
}
function icon(id){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const link=document.createElementNS('http://www.w3.org/2000/svg','use')
  svg.setAttribute('aria-hidden','true')
  link.setAttribute('href','#'+id);svg.append(link)
  return svg
}
function action(cls,title,mark,fn){
  const b=node('button',cls)
  b.setAttribute('aria-label',title);b.title=title
  b.append(icon(mark));b.onclick=fn
  return b
}
function at(t,full=false){return clock(state.begin+15*t,full)}
function paint(){
  answer=plan(state)
  const count=state.requests.length
  const topics=[...new Set(state.requests.map(row=>row.topic))]
  const map=new Map(labels.map((v,i)=>[key(v),swatches[i]]))
  for(const name of topics)if(!map.has(key(name)))map.set(key(name),swatches[map.size%swatches.length])
  $('topics').replaceChildren(...topics.map(value=>new Option(value,value)))
  $('stats').replaceChildren(...[count+(count===1?' request':' requests'),'60 minutes',state.seats===1?'1 seat per group':state.seats+' seats per group'].map(x=>node('span','',x)))
  $('times').replaceChildren(...SLOTS.map(t=>node('b','',at(t))))
  const period=x=>x%1440<720?'AM':'PM'
  $('period').textContent=period(state.begin)===period(state.begin+60)?period(state.begin):period(state.begin)+'–'+period(state.begin+60)
  $('period').title=at(0,true)+' to '+at(4,true)+' local time'
  $('requests').replaceChildren(...state.requests.map(row=>{
    const li=node('li','request matrix')
    li.id='q'+row.id
    li.style.setProperty('--tint',map.get(key(row.topic)))
    const entry=node('div','entry'),first=Array.from(row.topic)[0].toUpperCase()
    const initial=node('span','letter',first)
    initial.setAttribute('aria-hidden','true')
    const info=node('div','info')
    const num=node('span','number','#'+row.id)
    if(row.solo){
      num.append(icon('lock'))
      num.setAttribute('aria-label','#'+row.id+' private session')
      num.title='Private session'
    }
    info.append(node('span','title',row.topic),num)
    entry.append(initial,info);li.append(entry)
    for(const t of SLOTS){
      const id='q'+row.id+'t'+t
      const b=action('toggle','#'+row.id+' '+row.topic+' available at '+at(t,true),'tick',()=>{
        const next=structuredClone(state)
        next.requests.find(r=>r.id===row.id).times^=1<<t
        apply(next,id)
      })
      b.id=id
      b.setAttribute('aria-pressed',String(!!(row.times&(1<<t))))
      b.append(node('span','',at(t)))
      li.append(b)
    }
    const edit=action('edit','Edit request #'+row.id+(row.solo?', private':'')+' · '+row.topic,'pen',()=>editRequest(row))
    edit.id='edit'+row.id
    li.append(edit)
    return li
  }))
  $('plan').replaceChildren(...answer.groups.map((group,t)=>{
    const li=node('li','slot'),first=group[0]
    li.id='slot'+t
    li.setAttribute('aria-label',at(t,true)+' to '+at(t+1,true))
    const start=node('span','hourTag',at(t))
    const band=node('div','band'+(first?'':' empty'))
    if(first){
      band.style.setProperty('--tint',map.get(key(first.topic)))
      const ids=node('small','',group.map(r=>'#'+r.id).join(', '))
      if(first.solo){
        ids.append(icon('lock'))
        ids.setAttribute('aria-label','#'+first.id+' private session')
        ids.title='Private session'
      }
      band.append(node('b','',first.topic),ids)
    }else band.append(node('b','','Open'))
    li.append(start,band)
    if(t===3)li.append(node('span','hourTag end',at(4)))
    return li
  }))
  $('waiting').hidden=!answer.waiting.length
  $('jump').textContent=answer.waiting.length?answer.waiting.length+' waiting':'View plan'
  $('waitTitle').textContent='Waiting · '+answer.waiting.map(r=>'#'+r.id).join(', ')
  const ask=answer.repair
  $('waitText').textContent=ask?'Check whether #'+ask.ask+' can also come at '+at(ask.slot,true)+'. That could fit #'+ask.gains+'.':'The other requests need another time or a separate hour.'
  $('reviewBtn').hidden=!ask
  $('empty').hidden=count!==0
  $('saveBtn').disabled=!count
  $('undoBtn').disabled=!history.length
  $('addBtn').disabled=count>=LIMIT
  $('addBtn').title=count>=LIMIT?'This prototype supports up to 10 requests.':'Add request'
  $('status').textContent=summary(state,answer)+(count===LIMIT?' Limit reached.':'')
}
function apply(next,focus){
  check(next)
  if(history.length>=30)history.shift()
  history.push(state)
  state=next;paint()
  if(focus&&$(focus))$(focus).focus({preventScroll:true})
}
$('undoBtn').onclick=()=>{
  if(!history.length)return
  state=history.pop();paint()
  if(!history.length)$('addBtn').focus({preventScroll:true})
}
$('helpBtn').onclick=()=>$('guide').showModal()
$('restoreBtn').onclick=()=>{
  $('guide').close()
  apply(sample(),'helpBtn')
}
$('setupBtn').onclick=()=>{
  $('begin').value=pad(Math.floor(state.begin/60))+':'+pad(state.begin%60)
  $('keep').checked=false
  $('seats').value=String(state.seats)
  $('settingsError').textContent=''
  $('hour').showModal()
}
$('settings').onsubmit=e=>{
  e.preventDefault()
  const [h,m]=$('begin').value.split(':').map(Number)
  const next=$('keep').checked?structuredClone(state):{requests:[],next:101}
  next.begin=60*h+m
  next.seats=Number($('seats').value)
  try{check(next)}catch(err){$('settingsError').textContent=err.message;return}
  $('hour').close()
  apply(next,'addBtn')
}

function editRequest(row){
  editing=row?.id??null
  $('topic').value=row?.topic||''
  $('personTitle').textContent=editing?'Edit #'+editing:'Add request'
  $('submitBtn').textContent=editing?'Save changes':'Add request'
  $('editorError').textContent=''
  $('removeBtn').hidden=!editing
  $('solo').checked=!!row?.solo
  $('editorTimes').replaceChildren(...SLOTS.map(t=>{
    const lab=node('label','row')
    const input=node('input')
    input.type='checkbox';input.id='avail'+t
    input.checked=!!(row?.times&(1<<t))
    lab.append(input,at(t,true))
    return lab
  }))
  $('person').showModal()
  $('topic').focus()
}
$('addBtn').onclick=()=>{if(state.requests.length<LIMIT)editRequest(null)}
$('editor').oninput=()=>{$('editorError').textContent=''}
$('editor').onsubmit=e=>{
  e.preventDefault()
  const name=$('topic').value
  if(invalidTopic(name)){
    $('editorError').textContent='Use a short topic with a letter or number, up to 24 characters.'
    $('topic').focus();return
  }
  const times=SLOTS.reduce((mask,t)=>mask|($('avail'+t).checked?1<<t:0),0)
  if(!times){
    $('editorError').textContent='Choose at least one available time.'
    $('avail0').focus();return
  }
  const next=structuredClone(state)
  const row={topic:normalize(name),id:editing??next.next++,times,solo:$('solo').checked}
  if(editing)next.requests[next.requests.findIndex(r=>r.id===editing)]=row
  else next.requests.push(row)
  $('person').close()
  apply(next,'edit'+row.id)
  if(!editing)$('edit'+row.id).scrollIntoView({block:'nearest'})
}
$('removeBtn').onclick=()=>{
  if(!editing)return
  const next=structuredClone(state)
  next.requests=next.requests.filter(r=>r.id!==editing)
  $('person').close()
  apply(next,'undoBtn')
}
$('reviewBtn').onclick=()=>{
  const change=answer.repair
  if(!change)return
  $('question').textContent='Could #'+change.ask+' also attend at '+at(change.slot,true)+'?'
  $('effect').textContent='This fits #'+change.gains+' into the hour. '+(change.moved?change.moved+' existing '+(change.moved===1?'assignment moves.':'assignments move.'):'Everyone else keeps their time.')
  $('review').showModal()
}
$('confirmBtn').onclick=()=>{
  const change=answer.repair
  if(!change)return
  const next=structuredClone(state)
  next.requests.find(r=>r.id===change.ask).times|=1<<change.slot
  $('review').close()
  apply(next,'q'+change.ask+'t'+change.slot)
}
function updateDownload(){
  $('output').textContent=exportPlan(state,$('include').checked)
}
$('saveBtn').onclick=()=>{
  $('include').checked=false
  updateDownload()
  $('save').showModal()
}
$('include').onchange=updateDownload
$('downloadBtn').onclick=()=>{
  const file=new Blob([exportPlan(state,$('include').checked)],{type:'text/plain;charset=utf-8'})
  const address=URL.createObjectURL(file)
  const a=node('a')
  a.href=address;a.download='slotkind-plan.txt'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(address),1500)
  $('save').close()
}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
paint()
