// Disposable database only. Never use production bootstrap credentials or DATABASE_URL.
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {randomBytes}=require('node:crypto')
const {Client}=require('pg')
const assert=require('node:assert/strict')
const {setTimeout:delay}=require('node:timers/promises')
const token=()=>randomBytes(18).toString('hex')
const env={...process.env,HOST:'127.0.0.1',PORT:'3135',ADMIN_PORT:'3136',NODE_ENV:'test',SURFACE:'',
 ADMIN_USERNAME:'admin_'+token().slice(0,8),ADMIN_PASSWORD:token(),TEST_USERNAME:'player_'+token().slice(0,8),TEST_PASSWORD:token(),
 DATABASE_URL:process.env.TEST_DATABASE_URL||'',LOCAL_DB:'memory://'}
const servers=[]
async function start(surface,port){
 const proc=spawn(process.execPath,['server.cjs'],{env:{...env,PORT:port,SURFACE:surface},stdio:'inherit'})
 servers.push(proc)
 for(let i=0;i<150;i++){
  if(proc.exitCode!==null)throw Error('Service exited early')
  if((await fetch('http://127.0.0.1:'+port+'/health').catch(()=>null))?.ok)return
  await delay(100)
 }
 throw Error('Startup timed out')
}
async function stop(){
 await Promise.all(servers.splice(0).map(async proc=>{
  if(proc.exitCode!==null||proc.signalCode)return
  const finished=once(proc,'exit')
  proc.kill()
  await finished
 }))
}
function test(file){
 const child=spawn(process.execPath,[file],{env,stdio:'inherit'})
 return once(child,'exit').then(([code])=>assert.equal(code,0,file))
}
async function run(){
 if(env.DATABASE_URL){
  const c=new Client({connectionString:env.DATABASE_URL})
  try{
   await c.connect()
   const {rows:[db]}=await c.query("SELECT current_database() AS name, to_regclass('players') AS players")
   assert.match(db.name,/^overplay_test_[a-z0-9]+$/)
   assert.equal(db.players,null,'Use an empty disposable database')
  }finally{await c.end()}
  await Promise.all([start('player',env.PORT),start('admin',env.ADMIN_PORT)])
 }else await start('',env.PORT)
 await test('test/hub.cjs')
 await test('test/smoke.cjs')
 if(process.env.BROWSER_TEST==='1')await test('test/cricket-browser.cjs')
 if(process.env.BROWSER_TEST==='1')await test('test/browser.cjs')
 await test('test/economy.cjs')
 if(env.DATABASE_URL){
  await stop()
  await start('player',env.PORT)
  const lobby=await (await fetch('http://127.0.0.1:'+env.PORT+'/api/lobby')).json()
  assert.equal(lobby.games.length,40)
  const c=new Client({connectionString:env.DATABASE_URL})
  try{
   await c.connect()
   const {rows:[r]}=await c.query('SELECT count(distinct game)::int AS games, (SELECT count(*)::int FROM game_templates) AS templates FROM rounds')
   assert.deepEqual(r,{games:40,templates:40})
   assert.equal((await c.query('SELECT id FROM players p WHERE pts<>(SELECT coalesce(sum(delta),0) FROM ledger WHERE player=p.id)')).rowCount,0)
   console.log('PASS PostgreSQL persistence, restart, template records and point balances')
  }finally{await c.end()}
 }
}
run().catch(err=>{console.error(err);process.exitCode=1}).finally(stop)
