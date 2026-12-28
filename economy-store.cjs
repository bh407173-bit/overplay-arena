const {PICK,fallback,distributions,rules,targetable}=require('./economy.cjs')
const asPolicy=r=>r?{mode:r.mode,rev:r.rev,bps:r.bps,cap:r.cap}:fallback
function reject(message,status=400){throw Object.assign(Error(message),{status})}
async function terms(c,id){
 const {rows}=await c.query('SELECT * FROM economy_policy WHERE game=$1',[id])
 return asPolicy(rows[0])
}
function accept(policy,body,stake){
 if((body.policyRev??0)!==policy.rev)reject('Terms changed. Reopen this game to review the new rates.',409)
 if(stake>policy.cap)reject('Entry exceeds the published return cap.')
 return policy
}
async function journal(c,session,kind,ref,game,delta,detail){
 await c.query('INSERT INTO practice_journal(session_ref,entry_ref,game,kind,delta,balance,detail) VALUES($1,$2,$3,$4,$5,$6,$7)',[session.ref,ref,game,kind,delta,session.pts+delta,JSON.stringify(detail)])
}
async function report(c){
 const catalog=(await c.query('SELECT id,template,enabled,name,category FROM catalog ORDER BY position,id')).rows
 catalog.push({id:PICK,name:'Cricket match picks',template:PICK,category:'Cricket',enabled:true})
 const policies=new Map((await c.query('SELECT * FROM economy_policy')).rows.map(p=>[p.game,asPolicy(p)]))
 const rows=(await c.query(`WITH events AS (
  SELECT game, stake, reward, done, won, coalesce((economy->>'rev')::int,0) AS rev FROM rounds
  UNION ALL
  SELECT '@picks', p.stake, p.reward, q.result IS NOT NULL, CASE WHEN q.result='refund' THEN NULL ELSE q.result=p.side END,
    coalesce((p.economy->>'rev')::int,0) FROM cricket_picks p JOIN challenges q ON p.challenge=q.id
 ) SELECT game,rev,count(*)::int entries,count(*) FILTER(WHERE done)::int settled,
 count(*) FILTER(WHERE done AND won)::int wins, count(*) FILTER(WHERE done AND won=false)::int losses,
 coalesce(sum(stake) FILTER(WHERE done),0) AS spent,coalesce(sum(reward) FILTER(WHERE done),0) AS returned,
 coalesce(sum(stake) FILTER(WHERE NOT done),0) AS pending FROM events GROUP BY game,rev`)).rows
 const stats=data=>{
  const result={}
  for(const k of ['entries','settled','wins','losses','spent','returned','pending'])result[k]=data.reduce((n,r)=>n+Number(r[k]),0)
  result.rtp=result.spent?100*result.returned/result.spent:null
  result.edge=result.rtp==null?null:100-result.rtp
  return result
 }
 const games=catalog.map(g=>{
  const policy=policies.get(g.id)||fallback,all=rows.filter(x=>x.game===g.id)
  return {...g,...rules(g.template,policy),models:distributions[g.template]||[],stats:stats(all),current:stats(all.filter(x=>x.rev===policy.rev))}
 })
 const balances=(await c.query("SELECT coalesce(sum(pts) FILTER(WHERE role='player'),0) players,coalesce(sum(pts) FILTER(WHERE role<>'player'),0) staff FROM players")).rows[0]
 const audit=(await c.query("SELECT a.at,a.detail,p.username FROM activity a LEFT JOIN players p ON a.actor=p.id WHERE a.action='economy.publish' ORDER BY a.id DESC LIMIT 60")).rows
 const guest=(await c.query("SELECT count(*) FILTER(WHERE kind='start') starts,count(*) FILTER(WHERE kind='settle') settled,count(*) FILTER(WHERE kind='create') sessions FROM practice_journal")).rows[0]
 return {at:new Date(),games,totals:stats(rows),balances,guest,audit}
}
function register({route,transaction,one,audit,publish}){
 route('get','/economy',report,'admin')
 route('post','/economy',async(c,q,r,u)=>transaction(c,async()=>{
  const b=q.body
  if(!b||typeof b.game!=='string'||!['margin','target'].includes(b.mode)||!Number.isInteger(b.bps)||b.bps<0||b.bps>2000||!Number.isInteger(b.cap)||b.cap<100||b.cap>1000000||!Number.isInteger(b.rev)||typeof b.note!=='string'||!b.note.trim()||b.note.length>160)reject('Check the rate (0–20%), return cap (100–1,000,000 PTS) and reason.')
  const game=b.game===PICK?{template:PICK}:await one(c,'SELECT template FROM catalog WHERE id=$1 FOR UPDATE',[b.game])
  if(!game||game.template==='scripted')reject('This entry has no configurable returns.')
  if(b.mode==='target'&&!targetable(game.template))reject('This game has no fixed target model.')
  if(!await one(c,"SELECT id FROM players WHERE id=$1 AND role='admin' AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE",[u.id]))reject('Owner access required.',403)
  const before=await terms(c,b.game)
  if(before.rev!==b.rev)reject('Terms changed. Refresh to review.',409)
  const after=await one(c,`INSERT INTO economy_policy(game,rev,mode,bps,cap) VALUES($1,$2+1,$3,$4,$5)
   ON CONFLICT(game) DO UPDATE SET rev=economy_policy.rev+1,mode=excluded.mode,bps=excluded.bps,cap=excluded.cap
   WHERE economy_policy.rev=$2 RETURNING *`,[b.game,b.rev,b.mode,b.bps,b.cap])
  if(!after)reject('Terms changed. Refresh to review.',409)
  await audit(c,u,'economy.publish',{game:b.game,before,after:asPolicy(after),note:b.note.trim()})
  await publish(c,'economy')
  return {policy:asPolicy(after)}
 }),'admin')
}
module.exports={accept,terms,register,journal}
