// Use only on a disposable database initialized with the preceding schema.
const {Client}=require('pg')
const {randomUUID,randomBytes}=require('node:crypto')
const {spawn,execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
;(async()=>{
 const c=new Client({connectionString:process.env.DATABASE_URL})
 const id=randomUUID()
 let service
 try{
  await c.connect()
  const query=async(sql,values=[])=>(await c.query(sql,values)).rows
  assert.match((await query('SELECT current_database() AS db'))[0].db,/^overplay_test_[a-z0-9]+$/)
  assert.equal((await query("SELECT to_regclass('match_favorites') AS t"))[0].t,null)
  assert.equal((await query('select * from players limit 1')).length,0)
  const hash=await require('bcryptjs').hash(randomBytes(18).toString('hex'),10)
  await query("INSERT INTO players(id,username,hash,role,pts) VALUES($1,'migration_test',$2,'player',420)",[id,hash])
  await query("INSERT INTO ledger(id,player,delta,balance,reason) VALUES($1,$2,420,420,'test')",[randomUUID(),id])
  await query("INSERT INTO rounds(id,player,game,template,stake,state,done) VALUES($1,$2,'k3','k3',100,'{}',true)",[randomUUID(),id])
  for(let i=0;i<2;i++)execFileSync(process.execPath,['server.cjs','--migrate'])
  for(const schema of ['public','overplay_before_v5']){
   assert.equal((await query('SELECT pts FROM '+schema+'.players WHERE id=$1',[id]))[0].pts,420)
   assert.equal((await query('SELECT balance FROM '+schema+'.ledger WHERE player=$1',[id]))[0].balance,420)
   assert.equal((await query('SELECT game FROM '+schema+'.rounds WHERE player=$1',[id]))[0].game,'k3')
  }
  console.log('PASS old schema, pre-upgrade private copy, repeat migration, account balance, ledger and history')
  service=spawn(process.execPath,['server.cjs'],{env:{...process.env,PORT:'4949',SURFACE:'player',HOST:'127.0.0.1',SHOW_LEAGUE:'1'},stdio:'inherit'})
  const fixtures=async()=>(await (await fetch('http://127.0.0.1:4949/api/matches')).json())
  let m
  for(let n=0;n<80&&!m;n++){
   await delay(280)
   m=(await fixtures().catch(()=>[])).find(x=>x.simulation&&x.status==='live')
  }
  assert.ok(m)
  const previous=m.balls.length
  await query("UPDATE matches SET next_tick=now() WHERE id=$1",[m.id])
  await delay(5800)
  const next=(await fixtures()).find(x=>x.id===m.id)
  assert.equal(next.balls.length,previous+1)
  assert.ok(next.challenges.some(q=>q.kind==='ball'&&q.status==='open'))
  console.log('PASS automatic PostgreSQL league seed, tick, next delivery challenge and persisted status')
 }finally{service?.kill();await c.end()}
})().catch(err=>{console.error(err);process.exitCode=1})
