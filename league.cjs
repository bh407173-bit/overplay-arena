// Fictional fixtures only. Simulated scores are generated without access to picks or balances.
const {randomInt,randomUUID}=require('node:crypto')
const squads=[
 'A Mishra,R Khan,S Kapoor,V Rai,K Iyer,N Kumar,T Roy,P Joshi,A Mistry,R Gill,J Suri'.split(','),
 'D Malik,F Bhat,M Rao,V Das,B Nair,P Sharma,H Shetty,O Shah,N Jha,J Sen,J Gupta'.split(',')
]
const schedule=[
 ['Delhi Blaze','Kolkata Royals','T20','IPL practice','Riverbank Oval',20],
 ['Chennai Waves','Pune Kings','T20','City league','Marina Park',20],
 ['Cape Coast','Harbour XI','ODI','International','Coastal Oval',50],
 ['North XI','West XI','Test','International','Hill Grounds',50],
 ['Jaipur Stars','Mumbai Fire','T10','City league','Central Park',1]
]
async function questions(c,m){
 if(m.winner)return
 const s=m.scores[m.innings-1],n=Math.floor(s.legal/6)+1,b=s.legal%6+1
 const list=[['ball',n,b,1]]
 if(b===1)list.push(['over',n,0,8],['boundaries',n,0,1],['total',n,0,s.runs+9])
 if(n===1&&b===1){
  for(const over of [2,5,10,15,20])if(over<=m.overs)list.push(['total',over,0,over*8])
 }
 for(const [kind,over,ball,target] of list)await c.query('INSERT INTO challenges(id,match,kind,innings,over_no,ball_no,target) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',[randomUUID(),m.id,kind,m.innings,over,ball,target])
}
async function createFixture(c,id,idx,start,cycle){
 const [home,away,fmt,cup,venue,overs]=schedule[idx]
 const row=await c.query(`INSERT INTO matches(id,home,away,format,competition,venue,overs,starts,next_tick,simulation,home_xi,away_xi,auto_series)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8,true,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING id`,[id,home,away,fmt,cup,venue,overs,start,...squads.map(x=>JSON.stringify(x)),cycle])
 if(!row.rows.length)return false
 for(const kind of ['winner','toss'])await c.query('INSERT INTO challenges(id,match,kind,cutoff) VALUES($1,$2,$3,$4)',[kind==='winner'?id:randomUUID(),id,kind,start])
 return true
}
function event(m,fixed){
 const s=m.scores[m.innings-1],teams=s.team==='home'?[0,1]:[1,0]
 const side=i=>m[(teams[i]?'away':'home')+'_xi'].length?m[(teams[i]?'away':'home')+'_xi']:squads[teams[i]]
 let on=0,off=1,entry=2
 for(const x of m.balls.filter(x=>x.innings===m.innings)){
  if(x.wicket)on=entry++
  if((x.runs%2===1)!==(x.ball===6))[on,off]=[off,on]
 }
 const batter=side(0)[on],bowler=side(1)[10-Math.floor(s.legal/6)%5]
 const deck=[0,0,0,1,1,1,1,2,2,3,4,4,6,'W']
 const value=fixed??deck[randomInt(deck.length)]
 const wicket=value==='W',runs=wicket?0:value
 const msg=wicket?'Caught in the deep':["Defended back to the bowler","Pushed to mid-on for one","In the gap for two","Three through cover","Four through point","","Six over long-on"][runs]
 return [m.id,m.innings,runs,wicket,msg,batter,bowler]
}
function startLeague({db,transaction,one,publish,getMatch,settle,scoreboard}){
 async function bowl(c,m,fixed){
  if(!m.toss){
   m.toss=randomInt(2)?'home':'away'
   m.decision='bat'
   Object.assign(m,scoreboard(m,m.balls))
  }
  const b=await one(c,'INSERT INTO balls(match,innings,runs,wicket,commentary,batter,bowler,caught) VALUES($1,$2,$3,$4,$5,$6,$7,$4) RETURNING *',event(m,fixed))
  m.balls.push(b)
  await settle(c,{id:null},m)
  await questions(c,m)
  await c.query("UPDATE matches SET next_tick=CASE WHEN winner IS NULL THEN now()+interval '25 seconds' END WHERE id=$1",[m.id])
 }
 const auto=process.env.SHOW_LEAGUE==='1'||(process.env.NODE_ENV==='production'&&process.env.SHOW_LEAGUE!=='0')
 let init=auto,busy=false
 async function step(){
  if(busy)return
  busy=true
  try{await db(c=>transaction(c,async()=>{
   let changed=false
   if(init){
    for(const [i,offset] of [-320,3600,14400,36000,-7200].entries()){
     const id='7a28e362-3e88-46af-a8ad-cb5dbb3a0dd'+i
     if(!await createFixture(c,id,i,new Date(Date.now()+offset*1000),true))continue
     changed=true
     const m=await getMatch(c,id)
     await questions(c,m)
     if(!i||i===4)for(const n of (i===4?[0,1,4,2,0,1,2,0,0,4,6]:[0,4,1,0,1,6,2,'W',1,4])){
      if(!m.winner)await bowl(c,m,n)
     }
    }
   }
   const due=await c.query("SELECT id FROM matches WHERE simulation AND NOT interrupted AND winner IS NULL AND next_tick<=now() ORDER BY next_tick LIMIT 5 FOR UPDATE SKIP LOCKED")
   for(const {id} of due.rows){
    const m=await getMatch(c,id)
    await bowl(c,m)
    if(m.winner&&m.auto_series&&auto){
     const next=randomUUID()
     await createFixture(c,next,randomInt(2),new Date(Date.now()+90000),true)
     await questions(c,await getMatch(c,next))
    }
    changed=true
   }
   if(changed)await publish(c,'matches')
  }));init=false}catch(e){console.error(JSON.stringify({event:'simulation.tick',error:e.code||e.name}))}
  finally{busy=false}
 }
 step()
 setInterval(step,5000).unref()
}
module.exports={startLeague,squads,questions}
