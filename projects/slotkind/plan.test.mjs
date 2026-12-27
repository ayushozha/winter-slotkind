import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,check,normalize,clock,invalidTopic,sample,summary,exportPlan} from './plan.mjs'

const ids=a=>a.groups.map(group=>group.map(x=>x.id))
function invariant(state,a=plan(state)){
  const assigned=a.groups.flat()
  assert.equal(a.served,assigned.length)
  assert.equal(a.used,a.groups.filter(g=>g.length).length)
  assert.equal(a.served+a.waiting.length,state.requests.length)
  assert.equal(new Set(assigned.concat(a.waiting).map(r=>r.id)).size,state.requests.length)
  a.groups.forEach((group,t)=>{
    assert.ok(group.length<=state.seats)
    for(const row of group){
      assert.ok(row.times&(1<<t))
      assert.equal(normalize(row.topic).toLowerCase(),normalize(group[0].topic).toLowerCase())
      if(row.solo)assert.equal(group.length,1)
    }
  })
  if(a.repair){
    const {ask,slot,gains,moved}=a.repair
    const edited=structuredClone(state),row=edited.requests.find(r=>r.id===ask)
    assert.equal(row.times&(1<<slot),0)
    row.times|=1<<slot
    const after=plan(edited),selected=new Set(ids(after).flat())
    assert.equal(after.served,a.served+1)
    for(const r of assigned)assert.ok(selected.has(r.id))
    assert.ok(selected.has(gains))
    assert.ok(a.waiting.some(r=>r.id===gains))
    assert.equal(moved,ids(a).reduce((n,g,t)=>n+g.filter(id=>!ids(after)[t].includes(id)).length,0))
  }
}

test('Six requests fit around a single private question',()=>{
  const state=sample()
  assert.deepEqual(ids(plan(state)),[[101,104],[103,106],[102],[105]])
  assert.equal(summary(state),'All 6 fit this hour.')
  assert.equal(plan(state).repair,null)
  invariant(state)
})
test('A single extra time can rescue a waiting request',()=>{
  const state=sample()
  state.requests[5].times=12
  const before=JSON.stringify(state),a=plan(state)
  assert.equal(a.served,5)
  assert.equal(a.waiting[0].id,106)
  assert.ok(a.repair)
  invariant(state,a)
  assert.equal(JSON.stringify(state),before)
})
test('An already seated student can be the right person to ask',()=>{
  const state=sample()
  state.requests=[{id:101,topic:'Graphs',solo:true,times:1},{id:102,topic:'Graphs',solo:true,times:1}]
  const a=plan(state)
  assert.equal(a.repair.gains,102)
  assert.equal(a.repair.ask,102)
  // The extra request cannot move into a different occupied slot with another topic.
  state.requests=[
    {id:101,topic:'Trees',solo:false,times:1},
    {id:102,topic:'Trees',solo:false,times:2},
    {id:103,topic:'Sorting',solo:true,times:4},
    {id:104,topic:'Mapping',solo:true,times:8},
    {id:105,topic:'Logic',solo:true,times:15}
  ]
  const b=plan(state)
  assert.equal(b.served,4)
  assert.ok([101,102].includes(b.repair.ask))
  assert.equal(b.repair.gains,105)
  invariant(state,b)
})
test('Private sessions cannot be merged even with matching topics',()=>{
  const state=sample()
  state.requests.forEach(r=>{r.solo=true;r.times=15;r.topic='Loops'})
  const a=plan(state)
  assert.deepEqual(ids(a),[[101],[102],[103],[104]])
  assert.deepEqual(a.waiting.map(r=>r.id),[105,106])
  assert.equal(a.repair,null)
  invariant(state,a)
})
test('Priority favors more people before queue order',()=>{
  const state=sample()
  state.requests=state.requests.slice(0,3)
  for(const row of state.requests)row.times=1
  state.requests[0].solo=true
  state.requests[1].solo=false
  state.requests[1].topic=' GRAPHs  '
  const a=plan(state)
  assert.deepEqual(ids(a),[[102,103],[],[],[]])
  invariant(state,a)
})
test('Compatible topics share the latest common time to save a slot',()=>{
  const state=sample()
  state.requests=[{id:101,topic:'Binary    Trees',solo:false,times:9},{id:102,topic:'BINARY trees',solo:false,times:10}]
  assert.deepEqual(ids(plan(state)),[[],[],[],[101,102]])
  state.seats=1
  assert.deepEqual(ids(plan(state)),[[101],[102],[],[]])
})
test('Zero availability is visible, never silently reassigned',()=>{
  const state=sample()
  state.requests=[{id:101,topic:'Logic',solo:false,times:0}]
  const a=plan(state)
  assert.equal(a.served,0)
  assert.equal(a.waiting[0].id,101)
  invariant(state,a)
  state.requests=[]
  assert.equal(summary(state),'Add a request to start.')
  assert.equal(plan(state).used,0)
})
test('Midnight rollover and partial seat limits are explicit',()=>{
  assert.equal(clock(0,true),'12:00 AM')
  assert.equal(clock(720,true),'12:00 PM')
  assert.equal(clock(1425),'11:45')
  assert.equal(clock(1455,true),'12:15 AM next day')
  for(const s of [{begin:1439},{begin:-15},{seats:0},{seats:4},{next:105},{requests:[...sample().requests,...sample().requests]}]){
    assert.throws(()=>check({...sample(),...s}))
  }
})
test('Topics allow Unicode but reject empty, overlong or deceptive text',()=>{
  for(const text of ['','   ','_','A\nB','\u202ehidden','y'.repeat(25)])assert.ok(invalidTopic(text))
  assert.equal(normalize('   Paths   and   edges  '),'Paths and edges')
  assert.equal(invalidTopic('उदाहरण'),false)
})
test('Text export hides every topic by default and private topics always',()=>{
  const state=sample()
  state.requests[1].topic='Sensitive issue'
  const bare=exportPlan(state),expanded=exportPlan(state,true)
  assert.doesNotMatch(bare,/Sensitive|Sorting|Recursion|Graphs/)
  assert.match(expanded,/Recursion/)
  assert.doesNotMatch(expanded,/Sensitive/)
  assert.match(bare,/#102/)
  assert.match(bare,/2:00 PM to 3:00 PM/)
})

// Independent exhaustive reference. Assign one person at a time instead of
// enumerating candidate groups. Bound the tiny cases to keep this test fast.
function exhaustive({requests,seats}){
  const groups=[[],[],[],[]]
  let best=[-1]
  function visit(i,count,mask,delay){
    if(i===requests.length){
      const rank=[count,mask,-groups.filter(g=>g.length).length,-delay]
      for(let k=0;k<rank.length;k++){
        if(rank[k]===best[k])continue
        if(rank[k]>best[k])best=rank
        break
      }
      return
    }
    visit(i+1,count,mask*2,delay)
    const row=requests[i]
    for(let t=0;t<4;t++){
      const g=groups[t]
      if(!(row.times&(1<<t))||g.length===seats)continue
      if(g.length&&(row.solo||g[0].solo||g[0].topic!==row.topic))continue
      g.push(row)
      visit(i+1,count+1,mask*2+1,delay+t)
      g.pop()
    }
  }
  visit(0,0,0,0)
  return best
}
test('Optimality and concrete repairs against 180 exhaustive sample queues',()=>{
  let seed=7159
  const pick=n=>(seed=Math.imul(seed,48271)>>>0)%n
  for(let trial=0;trial<180;trial++){
    const state=sample()
    state.seats=1+pick(3)
    state.requests=Array.from({length:1+pick(6)},(_,i)=>({id:101+i,topic:['Graphs','Math','Logic'][pick(3)],times:pick(16),solo:pick(5)===0}))
    const a=plan(state),served=new Set(ids(a).flat())
    const rank=[a.served,state.requests.reduce((r,row)=>2*r+Number(served.has(row.id)),0),-a.used,-a.groups.reduce((r,g,t)=>r+t*g.length,0)]
    assert.deepEqual(rank,exhaustive(state))
    invariant(state,a)
  }
})
test('Ten requests, one matching topic, four unconstrained times',()=>{
  const state={begin:0,seats:3,next:111,requests:Array.from({length:10},(_,i)=>({id:101+i,topic:'Linear algebra',times:15,solo:false}))}
  const a=plan(state)
  assert.equal(a.served,10)
  assert.deepEqual(a.groups.map(g=>g.length),[3,3,3,1])
  invariant(state,a)
})
