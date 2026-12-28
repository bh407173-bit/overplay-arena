const econ=require('./economy.cjs'),store=require('./economy-store.cjs')
const {randomUUID}=require('node:crypto')
const opposite=s=>s==='away'?'home':'away'
const teamKinds=['toss','winner']
const plus=b=>Number(b.extra!=='legal')+b.runs
const overEvents={
 ov_fours:['fours',x=>x.extra!=='wide'&&x.runs===4],
 ov_sixes:['sixes',x=>x.extra!=='wide'&&x.runs===6],
 ov_wickets:['wickets',x=>x.wicket],
 ov_dots:['dot balls',x=>x.extra==='legal'&&x.total===0]
}
function overStat(kind,balls){
 if(Object.hasOwn(overEvents,kind))return balls.filter(overEvents[kind][1]).length
 return balls.reduce((sum,x)=>sum+x.total,0)
}
function scoreboard(m,balls){
 const first=m.toss&&m.decision==='field'?opposite(m.toss):m.toss||'home'
 const scores=[first,opposite(first)].map(team=>({team,runs:0,wickets:0,legal:0,overs:'0.0',ended:false}))
 for(const b of balls){
  const s=scores[b.innings-1]
  b.over=Math.floor(s.legal/6)+1
  b.ball=s.legal%6+1
  b.total=plus(b)
  s.runs+=b.total
  s.wickets+=Number(b.wicket)
  s.legal+=Number(b.extra==='legal')
  b.score=s.runs
  b.wickets=s.wickets
  s.overs=Math.floor(s.legal/6)+'.'+s.legal%6
  s.ended=s.legal>=m.overs*6||s.wickets>=10||b.innings===2&&s.runs>scores[0].runs
 }
 const [a,b]=scores
 return {scores,innings:a.ended?2:1,winner:!b.ended?null:a.runs===b.runs?'tie':a.runs>b.runs?a.team:b.team}
}

function title(q){
 const {kind:k,over_no:n,ball_no:b,target:t,innings:i}=q
 if(Object.hasOwn(overEvents,k))return `Innings ${i} · Over ${n} · ${t}+ ${overEvents[k][0]}?`
 const name={
  exact:`Over ${n} · Exactly ${t} runs?`,
  match_runs:`Match total · ${t}+ runs?`,match_bounds:`Match boundaries · ${t}+ fours and sixes combined?`,
  runs:q.batter+' · '+t+'+ runs?',fours:q.batter+' · '+t+'+ boundaries?',
  pair:'Partnership '+b+' · '+t+'+ boundaries?',caught:t+'+ caught dismissals?',
  toss:'Who wins the toss?',winner:'Who wins the match?',tie:'Will the match end in a tie?',
  over:`Over ${n} only · ${t}+ runs?`,total:`${t}+ runs by ${n} overs?`,odd:`Over ${n} · odd total?`,
  boundaries:`Over ${n} · ${t}+ boundaries?`,ball:`Ball ${n-1}.${b} · ${t}+ runs?`,
  fall:`${t}+ runs at wicket ${b}?`
 }[k]
 return i?`Innings ${i} · ${name}`:name
}
// A ball market covers the next legal ball AND extras at that ball number.
// Over and session totals include extras. An unfinished interval is refunded.
function evaluate(q,m){
 const {kind:k,over_no:n,ball_no:b,target:t,innings:i}=q
 const lock=q.locked||Boolean(q.cutoff&&+new Date(q.cutoff)<=Date.now())
 const finish=(closed,result=null)=>({closed:!!(lock||closed||result),result})
 const yes=truth=>truth?'yes':'no'
 if(q.cancelled)return finish(true,'refund')
 if(k==='match_runs'||k==='match_bounds'){
  const count=k==='match_runs'?m.scores.reduce((v,x)=>v+x.runs,0):m.balls.filter(x=>x.extra!=='wide'&&[4,6].includes(x.runs)).length
  return finish(m.balls.length>0,m.winner?yes(count>=t):null)
 }
 if(k==='toss')return finish(!!m.balls.length,m.toss||(m.balls.length?'refund':null))
 if(k==='winner')return finish(!!m.balls.length,m.winner==='tie'?'refund':m.winner)
 if(k==='tie')return finish(!!m.balls.length,m.winner?yes(m.winner==='tie'):null)
 const s=m.scores[i-1]
 const innings=m.balls.filter(x=>x.innings===i)
 if(['runs','fours','caught','pair'].includes(k)){
  const boundary=x=>x.extra!=='wide'&&[4,6].includes(x.runs)
  if(k==='pair'){
   const deliveries=innings.filter(x=>x.wickets-Number(x.wicket)===b-1)
   return finish(deliveries.length,s.wickets>=b||s.ended?deliveries.length?yes(deliveries.filter(boundary).length>=t):'refund':null)
  }
  if(!s.ended)return finish(innings.length)
  if(k==='caught')return finish(true,yes(innings.filter(x=>x.caught).length>=t))
  const faced=innings.filter(x=>x.batter.toLowerCase()===q.batter.toLowerCase()&&x.extra!=='wide')
  return finish(true,faced.length?yes((k==='runs'?faced.reduce((sum,x)=>sum+x.runs,0):faced.filter(boundary).length)>=t):'refund')
 }
 if(k==='fall'){
  const fall=innings.find(x=>x.wicket&&x.wickets===b)
  return finish(innings.length>0&&(b===1||s.wickets>=b-1)||s.runs>=t,fall?yes(fall.score>=t):s.ended?'refund':null)
 }
 const balls=innings.filter(x=>k==='total'?x.over<=n:x.over===n&&(k!=='ball'||x.ball===b))
 const runs=balls.reduce((v,x)=>v+x.total,0)
 const closed=balls.length>(q.opening_balls||0)||Boolean(q.opening_balls&&runs>=t)
 const full=s.legal>=(n-1)*6+(k==='ball'?b:6)
 if(!full)return finish(closed,s.ended?'refund':null)
 if(k==='exact')return finish(true,yes(runs===t))
 if(Object.hasOwn(overEvents,k))return finish(true,yes(overStat(k,balls)>=t))
 if(k==='odd')return finish(true,yes(runs%2===1))
 if(k==='boundaries')return finish(true,yes(balls.filter(x=>x.extra!=='wide'&&[4,6].includes(x.runs)).length>=t))
 return finish(true,yes(runs>=t))
}
const state=(q,m)=>q.result==='refund'?'refunded':q.result?'settled':evaluate(q,m).closed?'locked':(q.paused||m.stopped||m.interrupted)?'suspended':'open'
const earned=(p,result)=>result==='refund'?p.stake:p.side===result?econ.price(p.economy,p.stake,Math.floor(p.stake*p.rate10/10)):0
async function history(c,id){
 const rows=(await c.query(`SELECT p.side,p.stake,p.reward,p.at,q.*,p.rate10 AS accepted_rate,p.at AS picked_at,m.home,m.away
  FROM cricket_picks p JOIN challenges q ON q.id=p.challenge JOIN matches m ON m.id=q.match
  WHERE p.player=$1 ORDER BY p.at DESC LIMIT 100`,[id])).rows
 return rows.map(x=>({match:x.match,home:x.home,away:x.away,title:title(x),at:x.picked_at,
  rate10:x.accepted_rate,side:x.side,result:x.result,reward:x.reward,stake:x.stake,note:x.note}))
}
function register({db,surface,route,transaction,one,fail,amount,label,iso,uuid,audit,publish,change}){
 const admin=surface==='admin'
 const getMatch=async(c,id)=>{
  const m=await one(c,'SELECT * FROM matches WHERE id=$1 FOR UPDATE',[uuid(id)])
  if(!m)fail('Match not found.',404)
  m.balls=(await c.query('SELECT * FROM balls WHERE match=$1 ORDER BY id',[id])).rows
  return Object.assign(m,scoreboard(m,m.balls))
 }
 route('get','/matches',async(c,req,res,u)=>{
  // A single read snapshot prevents a score from racing its corresponding results.
  if(!admin&&req.query.featured==='1'&&!req.query.id){
   const m=await one(c,`SELECT m.*,COALESCE((SELECT json_agg(b ORDER BY b.id) FROM balls b WHERE b.match=m.id),'[]') balls
    FROM matches m ORDER BY (status='live' AND NOT interrupted) DESC,(status='scheduled') DESC,
    (status='live') DESC,CASE WHEN status='scheduled' THEN starts END,starts DESC LIMIT 1`)
   if(!m)return []
   const {id,home,away,home_logo,away_logo,format,competition,status,interrupted,starts,winner}=m
   return [{id,home,away,home_logo,away_logo,format,competition,status,interrupted,starts,winner,
    scores:scoreboard(m,m.balls).scores,balls:m.balls.slice(-6),challenges:[]}]
  }
  const id=req.query.id?uuid(req.query.id):null
  const rows=(await c.query(`SELECT m.*,EXISTS(SELECT 1 FROM match_favorites f WHERE f.match=m.id AND f.player=$1) favorite,
   COALESCE((SELECT json_agg(b ORDER BY b.id) FROM balls b WHERE b.match=m.id),'[]') balls,
   COALESCE((SELECT json_agg(row_to_json(y) ORDER BY y.at,y.id) FROM (
    SELECT q.*,${admin?"(SELECT json_build_object('entries',count(*),'points',coalesce(sum(stake),0)) FROM cricket_picks WHERE challenge=q.id) totals,":""}
    CASE WHEN p.player IS NULL THEN NULL ELSE json_build_object('side',p.side,'stake',p.stake,'reward',p.reward,'version',p.version,'rate10',p.rate10,'economy',p.economy) END mine
    FROM challenges q LEFT JOIN cricket_picks p ON p.challenge=q.id AND p.player=$1
    WHERE q.match=m.id) y),'[]') challenges
   FROM matches m WHERE ($2::uuid IS NULL OR m.id=$2)
   ORDER BY (status='live') DESC,(status='scheduled') DESC,CASE WHEN status='scheduled' THEN starts END,starts DESC LIMIT 100`,[u?.id||null,id])).rows
  const policy=await store.terms(c,econ.PICK)
  for(const m of rows){
   Object.assign(m,scoreboard(m,m.balls))
   if(!admin)m.challenges=m.challenges.filter(q=>!q.replaced_by||q.mine)
   for(const q of m.challenges){
    Object.assign(q,{economy:q.mine?q.mine.economy||econ.fallback:policy,title:title(q),status:state(q,m),teams:teamKinds.includes(q.kind)})
    if(q.kind==='exact'||Object.hasOwn(overEvents,q.kind)){
     const balls=m.balls.filter(x=>x.innings===q.innings&&x.over===q.over_no)
     if(balls.length)q.measured=overStat(q.kind,balls)
    }
   }
  }
  return rows
 },admin?'games':false)
 if(!admin){
  require('./league.cjs').startLeague({db,transaction,one,publish,getMatch,settle,scoreboard})
  route('post','/match/favorite',async(c,req,res,u)=>transaction(c,async()=>{
   const id=uuid(req.body.match),star=req.body.favorite
   if(typeof star!=='boolean'||!await one(c,'SELECT id FROM matches WHERE id=$1',[id]))fail('Unknown fixture.')
   await c.query(star?'INSERT INTO match_favorites(player,match) VALUES($1,$2) ON CONFLICT DO NOTHING':'DELETE FROM match_favorites WHERE player=$1 AND match=$2',[u.id,id])
   await publish(c,'player:'+u.id)
   return {favorite:star}
  }),true)
  route('post','/predict',async(c,req,res,u)=>transaction(c,async()=>{
   const b=req.body,m=await getMatch(c,b.match)
   const q=await one(c,'SELECT * FROM challenges WHERE match=$1 AND id=$2',[m.id,uuid(b.challenge||m.id)])
   if(!q)fail('Challenge unavailable.',404)
   if(!(teamKinds.includes(q.kind)?['home','away']:['yes','no']).includes(b.side))fail('Choose one of the two options.')
   const id=uuid(b.request)
   const prior=await one(c,'SELECT * FROM cricket_picks WHERE challenge=$1 AND player=$2',[q.id,u.id])

   if((await one(c,"SELECT value FROM settings WHERE key='maintenance'"))?.value)fail('Maintenance in progress.',409)
   if(state(q,m)!=='open')fail('Predictions are closed.',409)
   if((b.gate??0)!==m.gate||(b.marketGate??0)!==q.gate)fail('Market changed. Reopen the slip.',409)
   if(prior?.id===id||prior?.side===b.side)return prior
   await publish(c,'player:'+u.id)
   if(prior){
    if(prior.version!==b.version)fail('Your pick changed. Refresh and try again.',409)
    await audit(c,u,'cricket.switch',{challenge:q.id,from:prior.side,to:b.side})
    return one(c,'UPDATE cricket_picks SET side=$2,version=version+1,at=now() WHERE id=$1 RETURNING *',[prior.id,b.side])
   }
   const stake=amount(b.stake,10000)
   if(stake<100)fail('Minimum entry is 100 PTS.')
   if((b.rate10??20)!==q.rate10)fail('Rate changed. Reopen the slip.',409)
   if(await one(c,'SELECT id FROM ledger WHERE id=$1',[id]))fail('Request ID already used.',409)
   const economy=store.accept(await store.terms(c,econ.PICK),b,stake)
   await change(c,id,u.id,-stake,'Cricket · '+title(q),id)
   await publish(c,'cricket-entries')
   return one(c,'INSERT INTO cricket_picks(id,challenge,player,side,stake,rate10,economy) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[id,q.id,u.id,b.side,stake,q.rate10,JSON.stringify(economy)])
  }),true)
  return
 }
 const write=(path,fn)=>route('post',path,async(c,req,res,u)=>transaction(c,async()=>{
  const b=req.body
  const m=path==='/match'?null:await getMatch(c,b.match)
  const response=await fn(c,b,u,m)
  await publish(c,'matches')
  return response
 }),'games')
 write('/match/interrupt',async(c,b,u,m)=>{
  if(m.winner||typeof b.pause!=='boolean'||b.revision!==m.revision||b.pause===m.interrupted)fail('Refresh this fixture first.',409)
  await c.query("UPDATE matches SET interrupted=$2,revision=revision+1,gate=gate+1,next_tick=CASE WHEN simulation THEN greatest(starts,now()+interval '25 seconds') END WHERE id=$1",[m.id,b.pause])
  await audit(c,u,b.pause?'cricket.interrupted':'cricket.resumed',{match:m.id})
 })
 write('/match',async(c,b,u)=>{
  const home=label(b.home,70),away=label(b.away,70),starts=iso(b.starts)
  if(home.toLowerCase()===away.toLowerCase())fail('Choose two different teams.')
  for(const url of [b.homeLogo,b.awayLogo])if(url&&!/^(https:\/\/|\/media\/)/.test(url))fail('Use a secure logo URL.')
  const id=randomUUID()
  await c.query('INSERT INTO matches(id,home,away,home_logo,away_logo,format,starts,overs) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,home,away,b.homeLogo||null,b.awayLogo||null,label(b.format,30),starts,amount(b.overs,50)])
  await c.query("INSERT INTO challenges(id,match,kind,cutoff,rate10) VALUES($1,$1,'winner',$2,$3)",[id,starts,rate(b.winRate??20)])
  const sim=b.simulation===true||b.simulation==='on'
  const xi=(value,i)=>{
   const rows=value?label(value,570).split(',').map(x=>label(x,50)):sim?require('./league.cjs').squads[i]:[]
   if(rows.length&&(rows.length!==11||new Set(rows.map(r=>r.toLowerCase())).size!==11))fail('Enter 11 different players separated by commas.')
   return JSON.stringify(rows)
  }
  await c.query('UPDATE matches SET competition=$2,venue=$3,home_xi=$4,away_xi=$5,simulation=$6,next_tick=CASE WHEN $6 THEN starts END WHERE id=$1',[id,b.competition?label(b.competition,60):'',b.venue?label(b.venue,90):'',xi(b.homeXI,0),xi(b.awayXI,1),sim])
  if(sim||b.addToss==='on'||b.addToss===true){
   await c.query("INSERT INTO challenges(id,match,kind,cutoff,rate10) VALUES($1,$2,'toss',$3,$4)",[randomUUID(),id,starts,rate(b.tossRate??20)])
  }
  if(sim){
   await require('./league.cjs').questions(c,await getMatch(c,id))
  }
  await audit(c,u,'cricket.create',{id,home,away,starts,overs:b.overs})
  return {id}
 })
 function rate(value){
  if(!Number.isInteger(value)||value<11||value>100)fail('Choose 1.1× to 10.0×.')
  return value
 }
 write('/challenge/revise',async(c,b,u,m)=>{
  const q=await one(c,'SELECT * FROM challenges WHERE match=$1 AND id=$2',[m.id,uuid(b.challenge)])
  if(!q||!['over','total'].includes(q.kind)||q.result||q.replaced_by||m.winner||
     !(m.stopped||q.paused)||q.gate!==b.marketGate||m.gate!==b.matchGate||m.revision!==b.revision)
   fail('Stop the match or suspend this market and refresh before editing.',409)
  const target=amount(b.target,5000),next=rate(b.rate10)
  if(target===q.target)fail('Choose a different target. Use Save rate for rate changes.')
  const balls=m.balls.filter(x=>x.innings===q.innings&&(q.kind==='total'?x.over<=q.over_no:x.over===q.over_no))
  const current=balls.reduce((sum,x)=>sum+x.total,0)
  if(target<=current||evaluate({...q,locked:false,target,opening_balls:balls.length},m).closed)
   fail('Choose a target above the score in an unfinished interval before cutoff.',409)
  const id=randomUUID()
  const created=await one(c,`INSERT INTO challenges(id,match,kind,innings,over_no,target,cutoff,rate10,opening_balls)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING id`,
   [id,m.id,q.kind,q.innings,q.over_no,target,q.cutoff,next,balls.length])
  if(!created)fail('This target already exists. Choose another.',409)
  await c.query('UPDATE challenges SET replaced_by=$2,locked=true,gate=gate+1 WHERE id=$1',[q.id,id])
  await audit(c,u,'cricket.revise',{match:m.id,previous:q.id,id,oldTarget:q.target,target,current,rate10:next,revision:m.revision})
  return created
 })
 write('/challenge/rate',async(c,b,u,m)=>{
  const q=await one(c,'SELECT * FROM challenges WHERE id=$1 AND match=$2',[uuid(b.challenge),m.id])
  if(!q||q.gate!==b.gate||!['open','suspended'].includes(state(q,m)))fail('Refresh this market first.',409)
  const next=rate(b.rate10)
  if(next===q.rate10)return
  await c.query('UPDATE challenges SET rate10=$2,gate=gate+1 WHERE id=$1',[q.id,next])
  await audit(c,u,'cricket.rate',{match:m.id,challenge:q.id,from:q.rate10,to:next})
 })
 write('/challenge',createChallenge)
 write('/challenge/batch',async(c,b,u,m)=>{
  if(!Array.isArray(b.rows)||!b.rows.length||b.rows.length>50)fail('Enter 1–50 targets.')
  for(const row of b.rows){
   if(!['over','total'].includes(row?.kind)||!Number.isInteger(row.over)||row.over<1||row.over>m.overs||!Number.isInteger(row.target)||row.target<1||row.target>5000)fail('Check over and run limits.')
   await createChallenge(c,{kind:row.kind,innings:b.innings,over:row.over,target:row.target,cutoff:b.cutoff,rate10:b.rate10},u,m)
  }
  return {count:b.rows.length}
 })
 async function createChallenge(c,b,u,m){
  const {kind}=b
  const fullMatch=['match_runs','match_bounds'].includes(kind)
  const global=fullMatch||kind==='toss'||kind==='tie'
  if(!global&&!['over','total','odd','boundaries','ball','fall','runs','fours','pair','caught','exact',...Object.keys(overEvents)].includes(kind))fail('Invalid challenge type.')
  const max={ov_dots:6,ov_wickets:10}[kind]||5000
  const q={id:randomUUID(),match:m.id,kind,innings:global?0:amount(b.innings,2),
   over_no:global||['fall','runs','fours','pair','caught'].includes(kind)?0:amount(b.over,m.overs),
   ball_no:['ball','fall','pair'].includes(kind)?amount(b.ball,kind==='ball'?6:10):0,
   target:(global&&!fullMatch)||kind==='odd'||(kind==='exact'&&b.target===0)?0:amount(b.target,max),
   cutoff:b.cutoff?iso(b.cutoff):global?m.starts:null,batter:['runs','fours'].includes(kind)?label(b.batter,50):'',rate10:rate(b.rate10??20)}
  if(kind==='toss'&&+new Date(q.cutoff)>+new Date(m.starts))fail('Close toss predictions by match start.')
  if(m.winner||evaluate(q,m).closed)fail('This interval has started or the cutoff has passed. Choose a future interval.',409)
  const created=await one(c,`INSERT INTO challenges(id,match,kind,innings,over_no,ball_no,target,cutoff,batter,rate10)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING RETURNING id`,Object.values(q))
  if(!created)fail('That question already exists.',409)
  await audit(c,u,'cricket.challenge',q)
  return created
 }
 // Serialize all changes on the match, then lock affected players in ID order.
 // A correction either adjusts all affected balances or rolls back the whole edit.
 async function settle(c,u,m,reason=null){
  Object.assign(m,scoreboard(m,m.balls))
  const status=m.winner?'completed':m.balls.length?'live':'scheduled'
  await c.query('UPDATE matches SET status=$2,winner=$3,toss=$4,decision=$5,revision=revision+1 WHERE id=$1',[m.id,status,m.winner,m.toss,m.decision])
  const questions=(await c.query('SELECT * FROM challenges WHERE match=$1 ORDER BY id',[m.id])).rows
  const changes=[]
  for(const q of questions){
   const {closed,result}=evaluate(q,m)
   if(closed===q.locked&&result===q.result)continue
   await c.query('UPDATE challenges SET locked=$2,result=$3,note=coalesce($4,note) WHERE id=$1',[q.id,closed,result,result!==q.result?reason:null])
   if(q.result!==result)changes.push({id:q.id,before:q.result,result,title:title(q)})
  }
  if(!changes.length)return
  const picks=(await c.query('SELECT * FROM cricket_picks WHERE challenge=ANY($1::uuid[]) ORDER BY player,challenge',[changes.map(x=>x.id)])).rows
  const index=new Map(changes.map(x=>[x.id,x]))
  const transfers=picks.map(p=>{
   const q=index.get(p.challenge),reward=earned(p,q.result)
   return {p,q,reward,delta:reward-p.reward}
  }).filter(x=>x.delta)
  // Credit positive adjustments before debits within each player's settlement.
  transfers.sort((a,b)=>a.p.player.localeCompare(b.p.player)||b.delta-a.delta)
  for(const {p,q,reward,delta} of transfers){
   await change(c,randomUUID(),p.player,delta,(q.before?'Correction':q.result==='refund'?'Refund':'Reward')+' · '+q.title,p.id)
   await c.query('UPDATE cricket_picks SET reward=$2 WHERE id=$1',[p.id,reward])
  }
  await audit(c,u,'cricket.settle',{match:m.id,changes,reason,adjustments:transfers.length})
  if(transfers.length)await publish(c,'points')
 }
 write('/match/gate',async(c,b,u,m)=>{
  if(m.winner||typeof b.stop!=='boolean'||m.gate!==b.gate||b.stop===m.stopped)fail('Refresh match controls.',409)
  await c.query('UPDATE matches SET stopped=$2,gate=gate+1 WHERE id=$1',[m.id,b.stop])
  await audit(c,u,b.stop?'cricket.stop_all':'cricket.resume_all',{match:m.id})
 })
 write('/challenge/status',async(c,b,u,m)=>{
  const q=await one(c,'SELECT * FROM challenges WHERE match=$1 AND id=$2',[m.id,uuid(b.challenge)])
  if(!q||q.result)fail('Question is already closed.',409)
  const action=b.action
  const status=state(q,m)
  if(action==='lock'&&!q.locked){
   await c.query('UPDATE challenges SET locked=true,gate=gate+1 WHERE id=$1',[q.id])
  }else if(action==='void'){
   const reason=label(b.reason,250)
   await c.query('UPDATE challenges SET cancelled=true,note=$2 WHERE id=$1',[q.id,reason])
   await settle(c,u,m)
  }else if(action==='pause'&&status==='open'||action==='resume'&&status==='suspended'&&!m.stopped){
   await c.query('UPDATE challenges SET paused=$2,gate=gate+1 WHERE id=$1',[q.id,action==='pause'])
  }else fail('Cannot change that question now.',409)
  await audit(c,u,'cricket.'+action,{match:m.id,challenge:q.id,reason:action==='void'?b.reason:null})
 })
 write('/toss',async(c,b,u,m)=>{
  if(m.interrupted||m.simulation)fail('Staff scoring is disabled during interruptions and automated play.',409)
  if(m.balls.length||b.revision!==m.revision)fail('The score has changed or play has begun.',409)
  if(!['home','away'].includes(b.side)||!['bat','field'].includes(b.decision))fail('Select the toss winner and decision.')
  const reason=m.toss?label(b.reason,250):null
  await audit(c,u,'cricket.toss',{match:m.id,before:[m.toss,m.decision],after:[b.side,b.decision],reason})
  m.toss=b.side
  m.decision=b.decision
  await settle(c,u,m,reason)
 })
 write('/ball',async(c,b,u,m)=>{
  if(m.interrupted||m.simulation)fail('Staff scoring is disabled during interruptions and automated play.',409)
  const correct=b.correct===true
  if((m.winner&&!correct)||new Date(m.starts)>new Date())fail('Match unavailable. Check the start time.')
  if(b.expected!==m.balls.length||b.revision!==m.revision)fail('Score changed. Refresh before adding the ball.',409)
  if(!m.toss&&await one(c,"SELECT id FROM challenges WHERE match=$1 AND kind='toss' AND NOT cancelled",[m.id]))fail('Record the toss first.')
  const extra=b.extra??'legal',wicket=b.wicket===true
  if(!['legal','no-ball','wide'].includes(extra)||!Number.isInteger(b.runs)||b.runs<0||b.runs>6)fail('Invalid delivery.')
  const reason=correct?label(b.reason,250):null
  const before=correct?m.balls.pop():null
  if(correct&&!before)fail('No ball to correct.')
  const delivery={match:m.id,innings:before?.innings||m.innings,runs:b.runs,wicket,commentary:label(b.commentary,500),extra}
  delivery.batter=b.batter?label(b.batter,50):''
  delivery.caught=b.caught===true
  if(delivery.caught&&(!wicket||extra!=='legal'))fail('Caught requires a legal delivery and a wicket.')
  if(!delivery.batter&&await one(c,"SELECT id FROM challenges WHERE match=$1 AND innings=$2 AND kind IN ('runs','fours') AND NOT cancelled",[m.id,delivery.innings]))fail('Enter the striker name for player markets.')
  const params=Object.values(delivery)
  if(correct)await c.query('UPDATE balls SET runs=$3,wicket=$4,commentary=$5,extra=$6,batter=$7,caught=$8 WHERE match=$1 AND innings=$2 AND id=$9',[...params,before.id])
  else await c.query('INSERT INTO balls(match,innings,runs,wicket,commentary,extra,batter,caught) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',params)
  delivery.bowler=b.bowler?label(b.bowler,50):''
  await c.query('UPDATE balls SET bowler=$2 WHERE id=(SELECT id FROM balls WHERE match=$1 ORDER BY id DESC LIMIT 1)',[m.id,delivery.bowler])
  m.balls.push(delivery)
  await audit(c,u,correct?'cricket.correct':'cricket.ball',{before,delivery,reason})
  await settle(c,u,m,reason)
 })
}
module.exports={register,history,scoreboard,evaluate}
