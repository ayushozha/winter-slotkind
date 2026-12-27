// A slot is a quarter-hour. Bit zero is the first possible time.
export const LIMIT=10, SLOTS=[0,1,2,3]
export function sample(){
  const rows=[['Recursion',5],['Sorting',6,true],['Graphs',2],['Recursion',9],['Sorting',12],['Graphs',14]]
  return {begin:840,seats:3,next:107,requests:rows.map(([topic,times,solo=false],i)=>({id:101+i,topic,times,solo}))}
}
export function normalize(value){
  return String(value).normalize('NFKC').trim().replace(/\s+/gu,' ')
}
export function key(topic){
  return normalize(topic).toLowerCase()
}
export function invalidTopic(input){
  return typeof input!=='string' || /[\x00-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]/u.test(input)
    || !/[\p{L}\p{N}]/u.test(input) || Array.from(normalize(input)).length>24
}
export function clock(mins,full=false){
  const h=Math.floor(mins/60)%24,minute=String(mins%60).padStart(2,'0')
  return (h%12||12)+':'+minute+(full?' '+(h>=12?'PM':'AM')+(mins>=1440?' next day':''):'')
}
export function check(state){
  if(!Number.isInteger(state?.begin) || state.begin<0 || state.begin>=1440 || state.begin%15) throw Error('Pick a quarter-hour start time.')
  if(![1,2,3].includes(state.seats)) throw Error('Use 1, 2 or 3 seats.')
  if(!Array.isArray(state.requests)||state.requests.length>LIMIT) throw Error('Use up to ten requests.')
  let last=100
  for(const row of state.requests){
    if(!Number.isSafeInteger(row.id)||row.id<=last) throw Error('Request numbers must increase.')
    last=row.id
    if(invalidTopic(row.topic)) throw Error('Use a topic of up to 24 characters with a letter or number.')
    if(typeof row.solo!=='boolean' || !Number.isInteger(row.times)||row.times<0||row.times>15)throw Error('Check the availability and privacy options.')
  }
  if(!Number.isSafeInteger(state.next)||state.next<=last)throw Error('Invalid next request number.')
}
const bits=new Uint8Array(1<<LIMIT)
for(let i=1;i<bits.length;i++)bits[i]=bits[i>>1]+(i&1)

// Enumerate valid groups once. A private request can only appear by itself.
// Earlier requests receive higher bits, making larger equal-size masks FIFO.
function options(requests,seats){
  const end=1<<requests.length
  const choices=SLOTS.map(()=>[{group:0,extra:0}])
  const topics=requests.map(r=>key(r.topic))
  for(let group=end-1;group>0;group--){
    const size=bits[group]
    if(size>seats)continue
    let topic=null,valid=true
    const missing=[0,0,0,0]
    for(let rest=group;rest;rest&=rest-1){
      const bit=rest&-rest, i=requests.length-1-Math.log2(bit)
      const row=requests[i]
      if((row.solo&&size>1)||(topic!==null&&topics[i]!==topic)){ valid=false;break }
      topic=topics[i]
      for(const t of SLOTS)if(!(row.times&(1<<t)))missing[t]|=bit
    }
    if(valid)for(const t of SLOTS){
      if(bits[missing[t]]<=1)choices[t].push({group,extra:missing[t]})
    }
  }
  return choices
}
function cheaper(a,b){
  return !b || a.moved<b.moved || (a.moved===b.moved &&
    (a.used<b.used || (a.used===b.used &&
      (a.wait<b.wait || (a.wait===b.wait && a.order>b.order)))))
}
// Across four layers, keep just the best partial plan for each served set.
// For a repair, keep a separate layer for paths using exactly one new time.
function search(choices,base=null){
  let paths=[new Map([[0,{mask:0,groups:[],used:0,wait:0,order:0,moved:0,extra:0}]]),new Map()]
  for(const t of SLOTS){
    const next=[new Map(),new Map()]
    for(const layer of paths)for(const a of layer.values())for(const {group,extra} of choices[t]){
      if((a.mask&group)||(extra&&(!base||a.extra)))continue
      const mask=a.mask|group,exception=a.extra||extra
      const table=next[exception?1:0]
      const candidate={
        mask,extra:exception,when:extra?t:a.when,
        moved:a.moved+(base?bits[base.groups[t]&~group]:0),
        used:a.used+(group?1:0),wait:a.wait+t*bits[group],
        order:a.order*(1<<LIMIT)+group
      }
      if(!cheaper(candidate,table.get(mask)))continue
      candidate.groups=[...a.groups,group]
      table.set(mask,candidate)
    }
    paths=next
  }
  let best=null
  for(const p of paths[base?1:0].values()){
    if(base&&((p.mask&base.mask)!==base.mask || bits[p.mask]<=bits[base.mask]))continue
    if(!best || bits[p.mask]>bits[best.mask] || (bits[p.mask]===bits[best.mask]&&p.mask>best.mask))best=p
  }
  return best
}
export function plan(state){
  check(state)
  const {requests,seats}=state
  const choices=options(requests,seats)
  const best=search(choices)
  const people=mask=>requests.filter((row,i)=>mask&(1<<(requests.length-i-1)))
  const waiting=people(~best.mask)
  const proposal=waiting.length?search(choices,best):null
  let repair=null
  if(proposal){
    // Preview the exact result a person will see on confirming the one change.
    const ask=people(proposal.extra)[0].id
    const slot=proposal.when
    const edited=requests.map(r=>r.id===ask?{...r,times:r.times|(1<<slot)}:r)
    const after=search(options(edited,seats))
    if((after.mask&best.mask)===best.mask&&bits[after.mask]>bits[best.mask]){
      const moved=SLOTS.reduce((n,t)=>n+bits[best.groups[t]&~after.groups[t]],0)
      repair={ask,slot,gains:people(after.mask&~best.mask)[0].id,moved}
    }
  }
  return {groups:best.groups.map(people),served:bits[best.mask],waiting,used:best.used,repair}
}
export function summary(state,result=plan(state)){
  const count=state.requests.length
  if(!count)return 'Add a request to start.'
  if(result.served===count)return count===1?'The request fits.':'All '+count+' fit this hour.'
  return result.served+' of '+count+' fit. '+result.waiting.length+' waiting.'
}
// Exports contain numbers, no names. Private topics stay out even on opt-in.
export function exportPlan(state,includeTopics=false){
  const answer=plan(state)
  const text=['Office hours','Local time · '+clock(state.begin,true)+' to '+clock(state.begin+60,true),'']
  const ids=rows=>rows.map(r=>'#'+r.id).join(', ')
  for(const t of SLOTS){
    const group=answer.groups[t],first=group[0]
    let detail=first?ids(group):'Open'
    if(includeTopics&&first&&!first.solo)detail+=' — '+normalize(first.topic)
    text.push(clock(state.begin+t*15,true)+'  '+detail)
  }
  if(answer.waiting.length)text.push('','Waiting    '+ids(answer.waiting))
  text.push('','Proposed schedule. Confirm each slot before meeting.')
  return text.join('\n')+'\n'
}
