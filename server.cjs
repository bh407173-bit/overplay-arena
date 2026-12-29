const express=require('express')
const {Pool}=require('pg')
const bcrypt=require('bcryptjs')
const {createServer}=require('node:http')
const gzip=require('node:util').promisify(require('node:zlib').gzip)
const {randomUUID,randomBytes,createHash}=require('node:crypto')
const {readFileSync}=require('node:fs')
const {Server}=require('socket.io')
const {games,init,view,step}=require('./games.cjs')
const scores=require('./feed.cjs').provider(process.env)
const econ=require('./economy.cjs'),store=require('./economy-store.cjs')
const cricket=require('./cricket.cjs')
const hub=require('./hub.cjs')
const production=process.env.NODE_ENV==='production'
if(production&&!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required in production.')
const pool=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL}):null
const embedded=pool?null:new (require('@electric-sql/pglite').PGlite)(process.env.LOCAL_DB||'./.data')
let queue=Promise.resolve()
function db(fn){
 if(pool)return (async()=>{const c=await pool.connect();try{return await fn(c)}finally{c.release()}})()
 const operation=queue.then(()=>fn(embedded))
 queue=operation.catch(()=>{})
 return operation
}
const one=async(c,q,v)=> (await c.query(q,v)).rows[0]
const pendingEvents=new WeakMap()
async function transaction(c,fn){
 await c.query('BEGIN')
 try{
  const result=await fn()
  await c.query('COMMIT')
  for(const event of pendingEvents.get(c)||[])broadcast(event)
  return result
 }catch(e){await c.query('ROLLBACK');throw e}
 finally{pendingEvents.delete(c)}
}
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
const iso=value=>{const d=new Date(value);if(!value||!Number.isFinite(+d))fail('Enter a valid date.');return d.toISOString()}
const amount=(value,max=1000000)=>{if(!Number.isInteger(value)||value<1||value>max)fail('Enter a valid point amount.');return value}
const label=(value,max=120)=>{if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail('Enter a valid name or message.');return value.trim()}
const username=value=>{const name=label(value,32).toLowerCase();if(!/^[a-z0-9_]{3,32}$/.test(name))fail('Use 3–32 letters, digits or underscores.');return name}
const password=value=>{if(typeof value!=='string'||value.length<10||Buffer.byteLength(value)>72)fail('Password must be 10–72 bytes.');return value}
const uuid=value=>{if(typeof value!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value))fail('Invalid request ID.');return value}
const digest=t=>createHash('sha256').update(t).digest('hex')
const json=JSON.stringify
const current=(con,id)=>one(con,'SELECT id,username,role,pts,avatar,arena_blocked(suspended,suspended_until) AS suspended FROM players WHERE id=$1',[id])
const audit=(c,u,action,detail)=>c.query('INSERT INTO activity(actor,action,detail) VALUES($1,$2,$3)',[u.id,action,json(detail)])
async function change(c,id,user,delta,reason,entryRef=null){
 const existing=await one(c,'SELECT player,delta,reason FROM ledger WHERE id=$1',[id])
 if(existing){
  if(existing.player!==user||existing.delta!==delta||existing.reason!==reason)fail('Request ID already used.',409)
  return
 }
 const row=await one(c,'UPDATE players SET pts=pts+$2 WHERE id=$1 AND pts+$2>=0 RETURNING pts',[user,delta])
 if(!row)fail('Insufficient points.',409)
 await c.query('INSERT INTO ledger(id,player,delta,balance,reason,entry_ref) VALUES($1,$2,$3,$4,$5,$6)',[id,user,delta,row.pts,reason,entryRef])
}
async function logDraw(c,id,state,guest){
 await c.query('INSERT INTO extreme_draws(id,guest,seat,winners,commitment,nonce) VALUES($1,$2,$3,$4,$5,$6)',[id,guest,state.seat,state.winners,state.commit,state.nonce])
}
function flightEntry(template,body,first){
 if(body.second===undefined)return {stake:template==='scripted'?0:first,state:init(template)}
 if(template!=='aviator-spribe'||first<100||amount(body.second,10000)<100)fail('Choose 100–10,000 PTS for each flight position.')
 return {stake:first+body.second,state:{...init(template),positions:[{stake:first},{stake:body.second}]}}
}
const active='enabled AND (starts IS NULL OR starts<=now()) AND (ends IS NULL OR ends>now())'
const roundView=r=>({economy:r.economy||null,id:r.id,game:r.game,template:r.template,stake:r.stake??100,state:view(r.template,r.state,r.done),done:r.done,won:r.won,corrected:r.corrected,reward:r.reward,version:r.version,expiresAt:r.state.engine?null:r.expires_at})
const signupAttempts=new Map()
const feeds=[]
const resetHandlers=[]
const broadcast=(event)=>{
 if(event==='demo-reset')resetHandlers.forEach(fn=>fn())
 for(const io of feeds){
  if(event.startsWith('player:'))io.to(event).emit('refresh','progress')
  else io.emit('refresh',event)
 }
}
async function publish(c,event){
 if(pool)await c.query("SELECT pg_notify('overplay_refresh',$1)",[event])
 else pendingEvents.set(c,[...(pendingEvents.get(c)||[]),event])
}
// Serve one compressed bundle per resource type, retaining separate editable files.
function playerBundles(app){
 const {gzipSync}=require('node:zlib')
 const bundle=(ext,files)=>{
  const raw=Buffer.from(files.split(' ').map(file=>readFileSync(`public/${file}.${ext}`,'utf8')).join(ext==='js'?'\n;\n':'\n'))
  const zipped=gzipSync(raw)
  app.get('/assets/player.'+ext,(req,res)=>{
   res.vary('Accept-Encoding').type(ext).set('Cache-Control','public, max-age=0, must-revalidate')
   if(req.acceptsEncodings('gzip','identity')==='gzip')res.set('Content-Encoding','gzip').send(zipped)
   else res.send(raw)
  })
 }
 bundle('css','style exchange pack cricket premium arena pro v5 play picks mobile club pricing hub')
 bundle('js','returns pricing arena pack studio effects quality ground sport play picks member mobile club hub player')
}
function appFor(surface,port){
 const app=express()
 const server=createServer(app)
 const configuredOrigin=process.env[surface==='admin'?'ADMIN_ORIGIN':'PLAYER_ORIGIN']||process.env.RENDER_EXTERNAL_URL
 const allowedOrigin=req=>!req.headers.origin||req.headers.origin===configuredOrigin||(!production&&req.headers.origin==='http://'+req.headers.host)
 const io=new Server(server,{allowRequest:(req,done)=>done(null,allowedOrigin(req)),maxHttpBufferSize:65536})
 feeds.push(io)
 const limits=new Map()
 if(process.env.RENDER)app.set('trust proxy',1)
 const incident=(event,detail)=>{
  console.warn(json({event,surface,detail}))
  db(c=>c.query('INSERT INTO incidents(surface,event,detail) VALUES($1,$2,$3)',[surface,event,detail])).catch(()=>{})
 }
 app.use('/api',(req,res,next)=>{
  if(req.method!=='POST')return next()
  const sensitive=['/register','/recover','/recovery-key','/password','/login'].includes(req.path)
  const key=req.ip+':'+(sensitive?req.path:'write')
  const now=Date.now()
  if(limits.size>5000)for(const [k,v] of limits)if(v.end<now)limits.delete(k)
  let slot=limits.get(key)
  if(!slot||slot.end<now)limits.set(key,slot={end:now+60000,n:0})
  const cap=sensitive?(req.path==='/login'?45:10):360
  if(++slot.n>cap){
   if(slot.n===cap+1)incident('rate_limit',surface)
   return res.status(429).json({error:'Too many requests. Try again in a minute.'})
  }
  next()
 })
 app.disable('x-powered-by')
 app.use((req,res,next)=>{
  if(production)res.set('Strict-Transport-Security','max-age=31536000')
  res.set({'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Cross-Origin-Opener-Policy':'same-origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'"})
  if(req.path.startsWith('/api/'))res.set('Cache-Control','no-store')
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
   if(!allowedOrigin(req)||req.get('Sec-Fetch-Site')==='cross-site')return res.status(403).json({error:'Invalid origin.'})
   if(!req.is('application/json'))return res.status(415).json({error:'Expected JSON.'})
  }
  next()
 })
 app.use(express.json({limit:'3mb'}))
 const cookieName='overplay_'+surface
 if(surface==='player')io.on('connection',async socket=>{
  const token=(socket.request.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(cookieName+'='))?.split('=')[1]
  if(!token)return
  try{
   const session=await db(c=>one(c,"SELECT player FROM sessions WHERE token=$1 AND surface='player' AND expires>now()",[digest(token)]))
   if(session&&socket.connected)socket.join('player:'+session.player)
  }catch{socket.disconnect(true)}
 })
 function handler(fn,role){
  return async(req,res,next)=>{
   try{
    const result=await db(async c=>{
     const cookie=(req.headers.cookie||'').split(/;\s*/).find(i=>i.startsWith(cookieName+'='))?.split('=')[1]
     const user=cookie? await one(c,'SELECT p.id,p.username,p.role,p.pts,p.avatar,p.managed_pts FROM players p JOIN sessions s ON s.player=p.id WHERE s.token=$1 AND s.surface=$2 AND s.expires>now() AND NOT arena_blocked(p.suspended,p.suspended_until)',[digest(cookie),surface]):null
     if(user&&(surface==='player')!==(user.role==='player'))fail('Access denied.',403)
     if(user)await c.query("UPDATE sessions SET last_seen=now() WHERE token=$1 AND (last_seen IS NULL OR last_seen<now()-interval '30 seconds')",[digest(cookie)])
     if(role&&!user)fail('Sign in to continue.',401)
     if(role==='admin'&&user.role!=='admin')fail('Administrator permission required.',403)
     if(role==='games'&&!['admin','game_change'].includes(user.role))fail('Game management permission required.',403)
     return fn(c,req,res,user,cookie)
    })
    if(req.method==='GET'&&req.path==='/api/hub'){
     res.vary('Accept-Encoding')
     if(req.acceptsEncodings('gzip','identity')==='gzip'){
      const compressed=await gzip(JSON.stringify(result),{level:3})
      return res.type('json').set('Content-Encoding','gzip').send(compressed)
     }
    }
    res.json(result??{ok:true})
   }catch(e){next(e)}
  }
 }
 const route=(method,path,fn,role)=>app[method]('/api'+path,handler(fn,role))
 route('get','/me',(c,q,r,user)=>user)
 route('post','/login',async(c,req,res)=>{
  const name=username(req.body.username)
  const key=surface+':'+name
  const now=Date.now()
  if(signupAttempts.size>10000)for(const [id,value] of signupAttempts)if(value.until<=now)signupAttempts.delete(id)
  const prior=signupAttempts.get(key)
  const record=prior?.until>now?prior:{count:0,until:now+900000}
  if(record.count===6)incident('repeated_login_failure','Account '+digest(name).slice(0,10))
  if(record.count>=12)fail('Too many attempts. Try again later.',429)
  record.count++
  signupAttempts.set(key,record)
  const u=await one(c,'SELECT * FROM players WHERE username=$1 AND NOT arena_blocked(suspended,suspended_until)',[name])
  if(!u||(surface==='player'?u.role!=='player':u.role==='player')||!await bcrypt.compare(password(req.body.password),u.hash))fail('Invalid login.',401)
  signupAttempts.delete(key)
  const token=randomBytes(32).toString('hex')
  await transaction(c,async()=>{
   if(!await one(c,'SELECT id FROM players WHERE id=$1 AND hash=$2 AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE',[u.id,u.hash]))fail('Account changed.',401)
   await c.query('INSERT INTO sessions(token,player,surface,last_seen) VALUES($1,$2,$3,now())',[digest(token),u.id,surface])
   await c.query('INSERT INTO login_history(player,surface) VALUES($1,$2)',[u.id,surface])
  })
  res.cookie(cookieName,token,{httpOnly:true,sameSite:'strict',secure:production,maxAge:604800000})
  return current(c,u.id)
 })
 route('post','/logout',async(c,q,r,u,t)=>{
  if(t)await c.query('DELETE FROM sessions WHERE token=$1',[digest(t)])
  r.clearCookie(cookieName,{httpOnly:true,sameSite:'strict',secure:production})
 })
 route('post','/password',async(c,q,r,u)=>{
  const p=await one(c,'SELECT hash FROM players WHERE id=$1',[u.id])
  if(!await bcrypt.compare(password(q.body.old),p.hash))fail('Current password is incorrect.',403)
  const digestNew=await bcrypt.hash(password(q.body.password),12)
  await transaction(c,async()=>{
   if(!(await one(c,'UPDATE players SET hash=$2 WHERE id=$1 AND hash=$3 RETURNING id',[u.id,digestNew,p.hash])))fail('Account changed.',409)
   await c.query('DELETE FROM sessions WHERE player=$1',[u.id])
   await c.query('DELETE FROM player_keys WHERE player=$1',[u.id])
   await publish(c,'player:'+u.id)
  })
 },true)
 app.get('/media/:id',async(q,r,next)=>{
  try{const m=await db(c=>one(c,'SELECT mime,data FROM media WHERE id=$1',[uuid(q.params.id)]));if(!m)return r.sendStatus(404);r.set('Cache-Control','public,max-age=31536000,immutable');r.type(m.mime).send(Buffer.from(m.data))}catch(e){next(e)}
 })
 if(surface==='player'){
// Registration activates an existing staff allocation, never creates points.
  for(const [path,purpose] of [['/register','invite'],['/recover','recovery']]){
   route('post',path,async(c,q)=>transaction(c,async()=>{
    const {code}=q.body
    const denied=()=>fail('This code is invalid or expired. Ask your admin for help.',403)
    if(typeof code!=='string'||!/^[a-f0-9]{32}$/.test(code))denied()
    const name=username(q.body.username)
    const row=await one(c,"SELECT id FROM players WHERE username=$1 AND role='player' AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE",[name])
    if(!row)denied()
    const valid=await one(c,'DELETE FROM player_keys WHERE player=$1 AND purpose=$2 AND digest=$3 AND expires>now() RETURNING player',[row.id,purpose,digest(code)])
    if(!valid)denied()
    const hash=await bcrypt.hash(password(q.body.password),12)
    await c.query('UPDATE players SET hash=$2 WHERE id=$1',[row.id,hash])
    await c.query('DELETE FROM sessions WHERE player=$1',[row.id])
    await c.query('DELETE FROM player_keys WHERE player=$1',[row.id])
    await audit(c,row,'player.'+purpose+'.used',{})
    await publish(c,'player:'+row.id)
   }))
  }
  route('post','/recovery-key',async(c,q,r,u)=>transaction(c,async()=>{
   const p=await one(c,'SELECT hash FROM players WHERE id=$1 AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE',[u.id])
   if(!p||!await bcrypt.compare(password(q.body.password),p.hash))fail('Current password is incorrect.',403)
   const code=randomBytes(16).toString('hex')
   await c.query("INSERT INTO player_keys(player,purpose,digest,expires) VALUES($1,'recovery',$2,now()+interval '90 days') ON CONFLICT(player,purpose) DO UPDATE SET digest=excluded.digest,expires=excluded.expires",[u.id,digest(code)])
   await audit(c,u,'player.recovery.created',{})
   return {code}
  }),true)
  route('post','/signout-others',async(c,q,r,u,t)=>transaction(c,async()=>{
   await c.query('DELETE FROM sessions WHERE player=$1 AND token<>$2',[u.id,digest(t)])
   await audit(c,u,'player.sessions.revoked',{})
   await publish(c,'player:'+u.id)
  }),true)

  route('post','/refill',async(c,q,r,u)=>transaction(c,async()=>{
   if(u.managed_pts)fail('Ask your admin for practice points.',403)
   const row=await one(c,'SELECT pts FROM players WHERE id=$1 FOR UPDATE',[u.id])
   if(row.pts>=100)fail('Refill available below 100 PTS.',409)
   await change(c,randomUUID(),u.id,1000-row.pts,'Practice refill')
   await publish(c,'points')
   await publish(c,'accounts')
  }),true)
  // Ephemeral capability. It never authorizes an account, and is lost on reload.
  const practice=new Map()
  resetHandlers.push(()=>practice.clear())
  setInterval(()=>{for(const [key,d] of practice)if(d.until<Date.now())practice.delete(key)},60000).unref()
  route('post','/practice',async(c,q)=>{
   const b=q.body,now=Date.now()
   if(b.create){
    if(practice.size>=5000)fail('Practice is busy. Try again shortly.',429)
    const token=randomUUID(),ref=randomUUID()
    await store.journal(c,{ref,pts:0},'create',null,null,100,{})
    practice.set(token,{ref,until:now+1800000,pts:100,rounds:new Map(),requests:new Map(),picks:new Map()})
    return {token,pts:100}
   }
   const d=practice.get(uuid(b.token))
   if(!d||d.until<now)fail('Demo expired. Refresh to restart.',409)
   // Serialize moves on the ephemeral wallet across asynchronous DB calls.
   const prior=d.lock
   let release
   d.lock=new Promise(resolve=>{release=resolve})
   await prior
   try{
    const reply=row=>({...roundView(row),pts:d.pts})
    if(b.game||b.pick){
     if((await one(c,"SELECT value FROM settings WHERE key='maintenance'"))?.value)fail('Game unavailable.')
     const id=uuid(b.request)
     if(b.pick){
      const m=await one(c,'SELECT * FROM matches WHERE id=$1',[uuid(b.match)])
      const challenge=await one(c,'SELECT * FROM challenges WHERE id=$1 AND match=$2',[uuid(b.challenge),b.match])
      if(!m||!challenge||challenge.replaced_by||m.gate!==b.gate||challenge.gate!==b.marketGate||challenge.rate10!==b.rate10)fail('Market changed.',409)
      m.balls=(await c.query('SELECT * FROM balls WHERE match=$1 ORDER BY id',[m.id])).rows
      Object.assign(m,cricket.scoreboard(m,m.balls))
      if(challenge.result||challenge.paused||m.stopped||m.interrupted||cricket.evaluate(challenge,m).closed)fail('Challenge closed.',409)
      if(!(['winner','toss'].includes(challenge.kind)?['home','away']:['yes','no']).includes(b.side))fail('Invalid selection.')
      const previous=d.picks.get(challenge.id)
      if(previous){
       if(previous.side!==b.side)await store.journal(c,d,'switch',previous.id,econ.PICK,0,{side:b.side})
       previous.side=b.side
       return {...previous,pts:d.pts}
      }
      const n=amount(b.stake,10000)
      if(n<100||n>d.pts)fail('Not enough demo PTS.',409)
      const economy=store.accept(await store.terms(c,econ.PICK),b,n)
      const pick={id:randomUUID(),economy,side:b.side,stake:n,rate10:challenge.rate10}
      await store.journal(c,d,'start',pick.id,econ.PICK,-n,{challenge:challenge.id,...pick})
      d.pts-=n
      d.picks.set(challenge.id,pick)
      return {...pick,pts:d.pts}
     }
     const g=await one(c,'SELECT template FROM catalog WHERE id=$1 AND '+active,[b.game])
     if(!g)fail('Game unavailable.')
     if(d.requests.has(id))return reply(d.requests.get(id))
     const existing=[...d.rounds.values()].find(x=>x.game===b.game&&!x.done)
     if(existing)return reply(existing)
     if(d.requests.size>=100)fail('Refresh for a new demo.',409)
     const {stake,state}=flightEntry(g.template,b,g.template==='aviator-spribe'?amount(b.stake??100,10000):100)
     if(g.template!=='scripted'&&(stake<100||stake>d.pts))fail('Not enough demo PTS. Refresh for a new demo.',409)
     const economy=store.accept(await store.terms(c,b.game),b,stake)
     const row={economy,stake,id:randomUUID(),game:b.game,template:g.template,state,version:0,done:false,reward:0}
     await transaction(c,async()=>{
      if(g.template==='extreme')await logDraw(c,row.id,row.state,true)
      await store.journal(c,d,'start',row.id,b.game,-stake,{economy,commit:state.commit})
     })
     d.pts-=stake
     d.rounds.set(row.id,row);d.requests.set(id,row)
     return reply(row)
    }
    if(b.settle){
     const pick=d.picks.get(uuid(b.settle))
     if(!pick)fail('Invalid demo pick.')
     const challenge=await one(c,'SELECT result FROM challenges WHERE id=$1',[b.settle])
     if(challenge.result&&!pick.result){
      const reward=challenge.result==='refund'?pick.stake:challenge.result===pick.side?econ.price(pick.economy,pick.stake,Math.floor(pick.stake*pick.rate10/10)):0
      await store.journal(c,d,'settle',pick.id,econ.PICK,reward,{result:challenge.result})
      Object.assign(pick,{result:challenge.result,reward})
      d.pts+=pick.reward
     }
     return {...pick,pts:d.pts}
    }
    const row=d.rounds.get(uuid(b.id))
    if(!row)fail('Unknown demo round.',404)
    if(row.done||row.version!==b.version)return reply(row)
    let result
    try{result=step(row.template,structuredClone(row.state),b.move)}catch(err){fail(err.message)}
    if(result.sync)return reply(row)
    const {done,reward,base,won}=econ.compute(row,result,b.move)
    const delta=reward-row.reward
    if(delta<0)fail('Invalid round credit.',409)
    await store.journal(c,d,done?'settle':'move',row.id,row.game,delta,{version:row.version,base,move:b.move,won,outcome:view(row.template,result.state,done)})
    d.pts+=delta
    Object.assign(row,{state:result.state,version:row.version+1,done,won,reward})
    return reply(row)
   }finally{release()}
  })
  playerBundles(app)
  app.get('/download/OverPlay-Arena.apk',(req,res)=>{
   res.set({'Cache-Control':'private, no-cache','Content-Type':'application/vnd.android.package-archive','Cross-Origin-Resource-Policy':'same-origin'})
   res.download(require('node:path').join(__dirname,'downloads','OverPlay-Arena.apk'),'OverPlay-Arena.apk',err=>{
    if(err&&!res.headersSent)res.status(503).type('text').send('The app download is unavailable. Please try again later.')
   })
  })
  if(scores)app.get('/api/scores',async(req,res)=>res.json(await scores()))
  route('get','/lobby',async(c)=>{
   const list=(await c.query('SELECT * FROM catalog WHERE '+active+' ORDER BY position,id')).rows
   const settings=Object.fromEntries((await c.query('SELECT * FROM settings')).rows.map(x=>[x.key,x.value]))
   return {scoreFeed:!!scores,games:list.map(x=>({...games[x.template],...x,category:x.category||games[x.template].category,help:x.description||games[x.template].help,art:x.art||games[x.template].art})),settings}
  })
  const expireFlights=async c=>{
   const due=await c.query(`UPDATE rounds SET done=true,won=CASE WHEN reward=stake THEN NULL ELSE reward>stake END,version=version+1,
    state=state||jsonb_build_object('settled',true,'phase','SETTLED','collected',reward>0,'ended',(state->>'launch')::bigint+(state->>'lifetime')::int,'cents',floor(100*exp((state->>'lifetime')::float/6000))::int,'timeline',jsonb_build_array('WAITING','RUNNING','FINISHED','SETTLED')),
    events=events||jsonb_build_array(jsonb_build_object('flightEnded',true))
    WHERE NOT done AND expires_at<=now() AND state->>'engine'='sky1'`)
   if(due.rowCount){if(pool)await publish(c,'results');else broadcast('results')}
  }
  setInterval(()=>db(expireFlights).catch(e=>console.error(json({event:'flight_sweep',code:e.code}))),1500).unref()
  route('get','/game/:id',async(c,q,r,u)=>{
   const game=await one(c,"SELECT * FROM catalog WHERE id=$1 AND (("+active+") OR (template='extreme' AND EXISTS(SELECT 1 FROM rounds WHERE game=$1 AND player=$2 AND NOT done)))",[q.params.id,u?.id||null])
   if(!game)fail('Game unavailable.',404)
   if(u&&game.template==='aviator-spribe')await expireFlights(c)
   if(u)await c.query("UPDATE rounds SET done=true,won=false,version=version+1,events=events||jsonb_build_array(jsonb_build_object('expired',true)) WHERE player=$1 AND game=$2 AND NOT done AND expires_at<=now() AND NOT (state ? 'engine')",[u.id,game.id])
   const recent=(await c.query('SELECT id,won,reward,at,state,template,corrected,stake FROM rounds WHERE game=$1 AND done ORDER BY at DESC LIMIT 8',[game.id])).rows
   const saved=u?await one(c,'SELECT * FROM rounds WHERE player=$1 AND game=$2 AND NOT done',[u.id,game.id]):null
   const last=u?await one(c,'SELECT * FROM rounds WHERE player=$1 AND game=$2 AND done ORDER BY at DESC LIMIT 1',[u.id,game.id]):null
   const terms=await store.terms(c,game.id)
   return {economy:econ.rules(game.template,terms),activeEconomy:saved&&econ.rules(saved.template,saved.economy||econ.fallback),last:last&&roundView(last),game:{...games[game.template],...game,help:game.description||games[game.template].help},recent:recent.map(x=>({...x,state:view(x.template,x.state,true)})),round:saved&&roundView(saved),demo:view(game.template,init(game.template),false)}
  })
  route('post','/game/:id/start',async(c,q,r,u)=>transaction(c,async()=>{
   await one(c,'SELECT id FROM players WHERE id=$1 FOR UPDATE',[u.id])
   const game=await one(c,'SELECT * FROM catalog WHERE id=$1 AND '+active,[q.params.id])
   const maintenance=await one(c,"SELECT value FROM settings WHERE key='maintenance'")
   if(!game||maintenance?.value)fail('Game unavailable.',409)
   await c.query("UPDATE rounds SET done=true,won=false,version=version+1,events=events||jsonb_build_array(jsonb_build_object('expired',true)) WHERE player=$1 AND game=$2 AND NOT done AND expires_at<=now() AND NOT (state ? 'engine')",[u.id,game.id])
   const id=uuid(q.body.request)
   const existing=await one(c,'SELECT * FROM rounds WHERE player=$1 AND game=$2 AND (id=$3 OR NOT done) ORDER BY (id=$3) DESC LIMIT 1',[u.id,game.id,id])
   if(existing)return roundView(existing)
   const timed=game.template==='aviator-spribe'
   const {stake,state:initial}=flightEntry(game.template,q.body,amount(q.body.stake,timed?10000:100))
   if(game.template!=='scripted'&&stake<100)fail("Minimum 100 PTS.")
   const policy=store.accept(await store.terms(c,game.id),q.body,stake)
   if(stake)await change(c,id,u.id,-stake,'Play '+game.name,id)
   if(game.template==='extreme')await logDraw(c,id,initial,false)
   const expiry=['extreme','scripted'].includes(game.template)?null:timed?new Date(initial.launch+initial.lifetime):game.duration_seconds?new Date(Date.now()+game.duration_seconds*1000):null
   const round=await one(c,"INSERT INTO rounds(id,player,game,template,stake,state,expires_at,economy) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",[id,u.id,game.id,game.template,stake,json(initial),expiry,json(policy)])
   await publish(c,'player:'+u.id)
   await publish(c,'analytics')
   return roundView(round)
  }),true)
  route('post','/round/:id',async(c,q,r,u)=>{
   const result=await transaction(c,async()=>{
    await one(c,'SELECT id FROM players WHERE id=$1 FOR UPDATE',[u.id])
    const round=await one(c,'SELECT * FROM rounds WHERE id=$1 AND player=$2 FOR UPDATE',[uuid(q.params.id),u.id])
    if(!round)fail('Round not found.',404)
    if(round.done||q.body.version!==round.version)return roundView(round)
    if(!round.state.engine&&round.expires_at&&new Date(round.expires_at)<=new Date())
     return roundView(await one(c,"UPDATE rounds SET done=true,won=false,version=version+1,events=events||jsonb_build_array(jsonb_build_object('expired',true)) WHERE id=$1 RETURNING *",[round.id]))
    let result
    try{result=step(round.template,structuredClone(round.state),q.body.move)}catch(e){fail(e.message)}
    if(result.sync)return roundView(round)
    const {done:finished,reward:payout,base,won}=econ.compute(round,result,q.body.move)
    const credit=payout-round.reward
    if(credit<0)fail('Invalid round credit.',409)
    if(credit)await change(c,randomUUID(),u.id,credit,'Reward '+round.game,round.id)
    await publish(c,'player:'+u.id)
    const event={base,credited:credit,paid:payout,move:q.body.move, outcome:view(round.template,result.state,finished),at:new Date().toISOString()}
    return roundView(await one(c,'UPDATE rounds SET state=$2,events=events||$3::jsonb,version=version+1,done=$4,won=$5,reward=$6 WHERE id=$1 RETURNING *',[round.id,json(result.state),json([event]),finished,won,payout]))
   })
   if(result.done){
    if(pool)await c.query("SELECT pg_notify('overplay_refresh','results')")
    else broadcast('results')
   }
   return result
  },true)
  route('get','/receipt/:id',async(c,req,res,u)=>{
   const row=await one(c,'SELECT id,game,template,at,stake,reward,won,events,corrected,economy FROM rounds WHERE id=$1 AND player=$2 AND done',[uuid(req.params.id),u.id])
   if(!row)fail('Completed round unavailable.',404)
   const record=json(row)
   return {record,checksum:digest(record)}
  },true)
  route('get','/profile',async(c,q,r,u)=>({
   user:u,
   logins:(await c.query("SELECT at FROM login_history WHERE player=$1 AND surface='player' ORDER BY at DESC LIMIT 10",[u.id])).rows,
   sessions:(await one(c,'SELECT count(*)::int n FROM sessions WHERE player=$1 AND expires>now()',[u.id])).n,
   cricket:await cricket.history(c,u.id),
   history:(await c.query('SELECT id,game,stake,reward,won,done,at,corrected FROM rounds WHERE player=$1 ORDER BY at DESC LIMIT 100',[u.id])).rows,
   ledger:(await c.query('SELECT delta,balance,reason,at FROM ledger WHERE player=$1 ORDER BY at DESC LIMIT 100',[u.id])).rows,
   stats:await one(c,'SELECT count(*) FILTER(WHERE won)::int wins,count(*) FILTER(WHERE won=false)::int losses FROM rounds WHERE player=$1',[u.id]),
   favorites:(await c.query('SELECT game FROM favorites WHERE player=$1',[u.id])).rows.map(x=>x.game)
  }),true)
  route('post','/avatar',async(c,q,r,u)=>{
   if(!['⚡','👑','🎯','🦊','🐉','⭐'].includes(q.body.avatar))fail('Invalid avatar.')
   await c.query('UPDATE players SET avatar=$2 WHERE id=$1',[u.id,q.body.avatar])
  },true)
  route('post','/favorite',async(c,q,r,u)=>{
   const {game,on}=q.body
   if(!await one(c,'SELECT id FROM catalog WHERE id=$1',[game]))fail('Game not found.',404)
   await c.query(on?'INSERT INTO favorites VALUES($1,$2) ON CONFLICT DO NOTHING':'DELETE FROM favorites WHERE player=$1 AND game=$2',[u.id,game])
  },true)
 }
 cricket.register({db,surface,route,transaction,one,fail,amount,label,iso,uuid,audit,publish,change})
 if(surface==='admin'){
  store.register({route,transaction,one,audit,publish})
  route('post','/demo-reset',async(c,q,r,u)=>transaction(c,async()=>{
   await audit(c,u,'demo.reset',{})
   await publish(c,'demo-reset')
  }),'admin')
  async function allocate(c,u,id,to,amount){
   if(!Number.isSafeInteger(amount)||amount<1||amount>1000000)fail('Enter 1 to 1,000,000 whole PTS.')
   const from=await one(c,'SELECT id,role,pts,username FROM players WHERE id=$1 AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE',[u.id])
   if(!from||!['admin','operator'].includes(from.role))fail('Access denied.',403)
   const issue=from.role==='admin'
   const target=await one(c,"SELECT id,username,pts FROM players WHERE id=$1 AND NOT arena_blocked(suspended,suspended_until) AND (($2 AND role IN ('operator','player')) OR (role='player' AND creator=$3)) FOR UPDATE",[to,issue,u.id])
   if(!target)fail('Choose an active account under your control.',403)
   const prior=await one(c,'SELECT sender,recipient,amount FROM allocations WHERE id=$1',[id])
   if(prior){
    if(prior.sender!==u.id||prior.recipient!==target.id||prior.amount!==amount)fail('Request already used.',409)
    return {duplicate:true}
   }
   if(await one(c,'SELECT id FROM ledger WHERE id=$1',[id]))fail('Request already used.',409)
   if(!issue&&from.pts<amount)fail('Insufficient balance. Ask the owner for more practice points.',409)
   if(target.pts+amount>1000000000)fail('Balance limit reached.',409)
   if(!issue)await change(c,randomUUID(),u.id,-amount,'Practice PTS to '+target.username)
   await change(c,id,target.id,amount,'Practice PTS from '+from.username)
   await c.query('INSERT INTO allocations(id,sender,recipient,amount) VALUES($1,$2,$3,$4)',[id,u.id,target.id,amount])
   await audit(c,u,issue?'points.issue':'points.allocate',{id,recipient:target.username,amount})
   await publish(c,'points')
   return {duplicate:false}
  }
  route('post','/allocate',async(c,q,r,u)=>transaction(c,()=>allocate(c,u,uuid(q.body.request),uuid(q.body.recipient),q.body.amount)),true)
  route('post','/reduce',async(c,q,r,u)=>transaction(c,async()=>{
   const id=uuid(q.body.request),to=uuid(q.body.recipient),amount=q.body.amount
   const reason=typeof q.body.reason==='string'?q.body.reason.trim():''
   if(!reason||reason.length>100||!Number.isSafeInteger(amount)||amount<1||amount>1000000)fail('Enter whole PTS and a short reason.')
   const actor=await one(c,"SELECT role FROM players WHERE id=$1 AND role IN ('admin','operator') AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE",[u.id])
   if(!actor)fail('Access denied.',403)
   const p=await one(c,"SELECT id,username,pts FROM players WHERE id=$1 AND role='player' AND ($2 OR creator=$3) FOR UPDATE",[to,actor.role==='admin',u.id])
   if(!p)fail('Player unavailable.',403)
   const old=await one(c,'SELECT * FROM deductions WHERE id=$1',[id])
   if(old){
    if(old.actor!==u.id||old.recipient!==p.id||old.amount!==amount||old.reason!==reason)fail('Request already used.',409)
    return {duplicate:true}
   }
   if(await one(c,'SELECT id FROM ledger WHERE id=$1',[id]))fail('Request already used.',409)
   if(amount>p.pts)fail('The player has fewer points than the requested amount.',409)
   await change(c,id,p.id,-amount,'Adjustment by '+u.username+' · '+reason)
   await c.query('INSERT INTO deductions(id,actor,recipient,amount,reason) VALUES($1,$2,$3,$4,$5)',[id,u.id,p.id,amount,reason])
   await audit(c,u,'points.reduce',{id,player:p.username,amount,reason})
   await publish(c,'points')
   return {duplicate:false}
  }),true)
  async function accounts(c,u){
   const args=[u.role==='admin',u.id]
   const players=(await c.query(`SELECT p.id,p.username,p.role,p.pts,arena_blocked(p.suspended,p.suspended_until) AS suspended,
   CASE WHEN p.suspended_until>now() THEN p.suspended_until END AS suspended_until,
   ($1 OR NOT arena_blocked(p.suspended,p.suspended_until) OR p.suspended_by IS NOT DISTINCT FROM $2) AS can_manage_status,
   o.username AS creator,
   coalesce((SELECT sum(amount) FROM allocations WHERE recipient=p.id AND ($1 OR sender=$2)),0) AS received
   FROM players p LEFT JOIN players o ON o.id=p.creator WHERE $1 OR (p.role='player' AND p.creator=$2) ORDER BY p.username`,args)).rows
   const transfers=(await c.query(`SELECT t.at,a.username AS sender,b.username AS recipient,t.amount,'' AS reason FROM allocations t JOIN players a ON a.id=t.sender JOIN players b ON b.id=t.recipient WHERE $1 OR t.sender=$2 OR t.recipient=$2 UNION ALL SELECT d.at,a.username,b.username,-d.amount,d.reason FROM deductions d JOIN players a ON a.id=d.actor JOIN players b ON b.id=d.recipient WHERE $1 OR d.actor=$2 ORDER BY at DESC LIMIT 200`,args)).rows
   return {user:u,players,transfers,serverTime:Date.now()}
  }
  route('get','/dashboard',async(c,q,r,u)=>u.role==='operator'?accounts(c,u):({
   ...(u.role==='admin'?await accounts(c,u):{user:u,players:[]}),
   games:(await c.query('SELECT * FROM catalog ORDER BY position,id')).rows.map(g=>({...g,category:g.category||games[g.template].category,description:g.description||games[g.template].help})),
   media:(await c.query('SELECT id,mime,octet_length(data) AS bytes FROM media ORDER BY id LIMIT 150')).rows,
   analytics:{
    live:await one(c,"SELECT count(*)::int online,count(distinct player)::int active FROM sessions WHERE surface='player' AND last_seen>now()-interval '5 minutes' AND expires>now()"),
    daily:(await c.query("SELECT series.d::date::text AS day,count(r.id)::int plays,count(distinct r.player)::int people FROM generate_series(current_date-6,current_date,interval '1 day') AS series(d) LEFT JOIN rounds r ON r.at>=series.d AND r.at<series.d+interval '1 day' GROUP BY series.d ORDER BY series.d")).rows,
    games:(await c.query('SELECT game,count(*)::int plays FROM rounds GROUP BY game ORDER BY plays DESC LIMIT 6')).rows,
    results:await one(c,'SELECT count(*) FILTER(WHERE won)::int wins,count(*) FILTER(WHERE won=false)::int losses,count(*) FILTER(WHERE done AND won IS NULL)::int returns,count(*) FILTER(WHERE NOT done)::int running FROM rounds'),
    extreme:await one(c,'SELECT count(*)::int draws,count(*) FILTER (WHERE seat=ANY(winners))::int hits,count(*) FILTER (WHERE guest)::int guests FROM extreme_draws'),
    cricket:await one(c,`SELECT count(*) FILTER (WHERE status='live' AND NOT interrupted)::int in_play,
     count(*) FILTER (WHERE simulation AND winner IS NULL)::int automated,
     count(*) FILTER (WHERE interrupted)::int paused,
     count(*) FILTER (WHERE next_tick<now()-interval '40 seconds' AND NOT interrupted AND winner IS NULL)::int stale,
     (SELECT max(at) FROM balls) latest, (SELECT count(*)::int FROM cricket_picks) picks,
     (SELECT count(*)::int FROM rounds WHERE template='scripted' AND done AND version=10) lessons FROM matches`),
    scoreFeed:!!scores,
    backup:u.role==='admin'?await one(c,'SELECT at,bytes,verified FROM backup_checks ORDER BY id DESC LIMIT 1'):null,
    health:await one(c,"SELECT now() db_time, (SELECT count(*)::int FROM ledger) ledger_rows"),
    uptime:Math.round(process.uptime()),memory:Math.round(process.memoryUsage().rss/1048576),
    incidents:u.role==='admin'?(await c.query('SELECT * FROM incidents ORDER BY id DESC LIMIT 50')).rows:[]
   },
   totals:await one(c,'SELECT (SELECT count(*) FROM players WHERE role=\'player\') players,(SELECT count(*) FROM rounds WHERE done) rounds,(SELECT coalesce(sum(pts),0) FROM players) points'),
   settings:Object.fromEntries((await c.query('SELECT * FROM settings')).rows.map(x=>[x.key,x.value])),
   ledger:u.role==='admin'?(await c.query('SELECT l.at,l.id,l.delta,l.balance,l.reason,p.username FROM ledger l JOIN players p ON p.id=l.player ORDER BY l.at DESC LIMIT 150')).rows:[],
   logs:u.role==='admin'?(await c.query('SELECT a.*,p.username FROM activity a LEFT JOIN players p ON p.id=a.actor ORDER BY a.id DESC LIMIT 70')).rows:[],
   loginHistory:u.role==='admin'?(await c.query('SELECT l.at,l.surface,p.username FROM login_history l JOIN players p ON p.id=l.player ORDER BY l.id DESC LIMIT 70')).rows:[],
   rounds:(await c.query('SELECT r.id,r.at,r.game,r.done,r.won,r.stake,r.reward,r.corrected,r.version,p.username FROM rounds r JOIN players p ON p.id=r.player ORDER BY r.at DESC LIMIT 70')).rows
  }),true)
  for(const path of ['/results','/points','/deduct'])route('post',path,()=>fail('Practice balances and outcomes cannot be edited.',403),true)
  route('get','/person/:id',async(c,q,r,u)=>{
   const id=uuid(q.params.id)
   if(u.role!=='admin'||!await one(c,'SELECT id FROM players WHERE id=$1',[id]))fail('Access denied.',403)
   return {ledger:(await c.query('SELECT at,reason,delta,balance FROM ledger WHERE player=$1 ORDER BY at DESC LIMIT 100',[id])).rows,
    logins:(await c.query('SELECT at,surface FROM login_history WHERE player=$1 ORDER BY at DESC LIMIT 20',[id])).rows,
    rounds:(await c.query('SELECT at,game,stake,reward,done FROM rounds WHERE player=$1 ORDER BY at DESC LIMIT 50',[id])).rows}
  },true)
  route('post','/account',async(c,q,r,u)=>transaction(c,async()=>{
   const role=q.body.role||'player'
   if(!['player','operator','game_change'].includes(role)||!(u.role==='admin'||(u.role==='operator'&&role==='player')))fail('Permission denied.',403)
   if(!await one(c,'SELECT id FROM players WHERE id=$1 AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE',[u.id]))fail('Access revoked.',403)
   const initial=q.body.initial??(role==='player'&&u.role==='admin'?1000:0)
   if(!Number.isSafeInteger(initial)||initial<0||initial>1000000||(role==='game_change'&&initial))fail('Choose 0 to 1,000,000 practice PTS.')
   const name=username(q.body.username)
   const activation=role==='player'&&q.body.invite===true?randomBytes(16).toString('hex'):null
   const created=await one(c,'INSERT INTO players(id,username,hash,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id',[randomUUID(),name,await bcrypt.hash(activation?randomBytes(32).toString('hex'):password(q.body.password),12),role])
   if(!created)fail('Username already exists.',409)
   await c.query('UPDATE players SET creator=$1,managed_pts=$3 WHERE id=$2',[u.id,created.id,role==='player'&&(u.role==='operator'||q.body.initial!==undefined)])
   if(initial)await allocate(c,u,randomUUID(),created.id,initial)
   await audit(c,u,'account.create',{name,role,activation:!!activation})
   if(activation){
    await c.query("INSERT INTO player_keys(player,purpose,digest,expires) VALUES($1,'invite',$2,now()+interval '24 hours')",[created.id,digest(activation)])
    return {activation}
   }
  }),true)
  for(const path of ['/account/status','/account/reset'])route('post',path,async(c,q,r,u)=>transaction(c,async()=>{
   const status=path==='/account/status'
   if(u.role!=='admin'&&!(status&&u.role==='operator'))fail('Permission denied.',403)
   const b=q.body,name=username(b.username)
   const actor=await one(c,'SELECT role FROM players WHERE id=$1 AND NOT arena_blocked(suspended,suspended_until) FOR UPDATE',[u.id])
   if(!actor||actor.role!==u.role)fail('Access revoked.',403)
   const owner=actor.role==='admin'
   const p=await one(c,"SELECT *,arena_blocked(suspended,suspended_until) AS blocked FROM players WHERE username=$1 AND role<>'admin' AND ($2 OR (role='player' AND creator=$3)) FOR UPDATE",[name,owner,u.id])
   if(!p)fail('Account outside your access.',403)
   if(path==='/account/reset'){
    await c.query('UPDATE players SET hash=$2 WHERE id=$1',[p.id,await bcrypt.hash(password(b.password),12)])
    await c.query('DELETE FROM player_keys WHERE player=$1',[p.id])
   }
   else{
    if(typeof b.suspended!=='boolean')fail('Choose a status.')
    if(!owner&&p.blocked&&p.suspended_by!==u.id)fail('Only the owner can change this suspension.',403)
    const minutes=b.minutes??0
    if(!Number.isInteger(minutes)||![0,1,5,15,30,60,360,1440].includes(minutes)||(!b.suspended&&minutes))fail('Choose a valid suspension period.')
    if(b.suspended&&!minutes&&!owner)fail('Select a temporary suspension period.',403)
    if(!b.suspended&&!p.blocked)fail('Account is already active.',409)
    await c.query(`UPDATE players SET suspended=$2,suspended_by=$3,
     suspended_until=CASE WHEN $4::integer>0 THEN now()+$4::integer * interval '1 minute' END WHERE id=$1`,
     [p.id,b.suspended,b.suspended?u.id:null,minutes])
   }
   if(!status||b.suspended)await c.query('DELETE FROM sessions WHERE player=$1',[p.id])
   await audit(c,u,path,{name,suspended:b.suspended,minutes:status?(b.minutes??0):undefined})
   await publish(c,'player:'+p.id)
   await publish(c,'accounts')
  }),true)
  route('post','/media',async(c,q,r,u)=>transaction(c,async()=>{
   const m=/^data:(image\/(?:png|jpeg|webp));base64,([a-zA-Z0-9+/=]+)$/.exec(q.body.image||'')
   if(!m)fail('Upload PNG, JPEG or WebP.')
   const data=Buffer.from(m[2],'base64')
   if(data.length>2000000)fail('Image exceeds 2 MB.')
   const valid=m[1]==='image/png'?data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):m[1]==='image/jpeg'?data.subarray(0,3).equals(Buffer.from('ffd8ff','hex')):data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'
   if(!valid)fail('Invalid image data.')
   const id=randomUUID()
   await c.query('INSERT INTO media VALUES($1,$2,$3)',[id,m[1],data])
   await audit(c,u,'graphics.upload',{id,mime:m[1],bytes:data.length})
   return {url:'/media/'+id}
  }),'games')
  route('post','/catalog',async(c,q,r,u)=>transaction(c,async()=>{
   const {id,template,enabled,position,starts,ends,art,duration}=q.body
   if(typeof id!=='string'||!/^[a-z0-9-]{1,40}$/.test(id)||!Object.hasOwn(games,template)||!Number.isInteger(position))fail('Invalid game configuration.')
   const start=starts?iso(starts):null,end=ends?iso(ends):null
   const seconds=template==='extreme'?null:duration?amount(duration,86400):null
   if(seconds&&seconds<10)fail('Round duration must be at least 10 seconds.')
   if(start&&end&&start>=end)fail('End must follow start.')
   if(art&&(!/^\/media\/[0-9a-f-]{36}$/.test(art)||!await one(c,'SELECT id FROM media WHERE id=$1',[uuid(art.slice(7))])))fail('Upload an image first.')
   const old=await one(c,'SELECT template FROM catalog WHERE id=$1',[id])
   if(old&&old.template!==template)fail('Use a new ID for a different template.')
   await c.query('INSERT INTO catalog(id,template,name,art,enabled,position,starts,ends,duration_seconds) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO UPDATE SET name=excluded.name,art=excluded.art,enabled=excluded.enabled,position=excluded.position,starts=excluded.starts,ends=excluded.ends,duration_seconds=excluded.duration_seconds',[id,template,label(q.body.name),art||null,enabled===true,position,start,end,seconds])
   const group=label(q.body.category||games[template].category,45)
   await c.query('INSERT INTO categories VALUES($1) ON CONFLICT DO NOTHING',[group])
   await c.query('UPDATE catalog SET category=$2,description=$3 WHERE id=$1',[id,group,label(q.body.description||games[template].help,500)])
   await audit(c,u,'catalog.save',{id})
   await publish(c,'lobby')
  }) ,'games')
  route('post','/thumbnail',async(c,q,r,u)=>transaction(c,async()=>{
   const id=label(q.body.game,40)
   const media=q.body.media?uuid(q.body.media):null
   if(media&&!await one(c,'SELECT id FROM media WHERE id=$1',[media]))fail('Image missing.',404)
   const game=await one(c,'UPDATE catalog SET art=$2 WHERE id=$1 RETURNING id',[id,media?'/media/'+media:null])
   if(!game)fail('Game unavailable.',404)
   await audit(c,u,'graphics.thumbnail',{id,media})
   await publish(c,'lobby')
  }),'games')
  route('post','/category/move',async(c,q,r,u)=>transaction(c,async()=>{
   const group=label(q.body.group,45),source=label(q.body.source,45)
   if(group===source)fail('Choose a different category.')
   await c.query('INSERT INTO categories VALUES($1) ON CONFLICT DO NOTHING',[group])
   const moved=await c.query('UPDATE catalog SET category=$1 WHERE category=$2 RETURNING id',[group,source])
   if(!moved.rows.length)fail('Category has changed. Refresh and try again.',409)
   await audit(c,u,'category.move',{group,source,games:moved.rows.map(g=>g.id)})
   await publish(c,'lobby')
  }),'games')
  route('post','/difficulty',async(c,q,r,u)=>transaction(c,async()=>{
   if(typeof q.body.enabled!=='boolean')fail('Choose on or off.')
   await c.query("UPDATE catalog SET enabled=$1 WHERE template='extreme'",[q.body.enabled])
   await audit(c,u,'difficulty.availability',{enabled:q.body.enabled})
   await publish(c,'lobby')
  }),'games')
  route('post','/settings',async(c,q,r,u)=>transaction(c,async()=>{
   const {maintenance,announcement,banners,dealerProfile='auto',renderDefault='Auto'}=q.body
   if(!['Auto','Standard','HD','Ultra HD'].includes(renderDefault)||!['auto','hd','compact'].includes(dealerProfile))fail('Unknown playback profile.')
   if(typeof announcement!=='string'||announcement.length>500||!Array.isArray(banners)||banners.length>6)fail('Invalid lobby settings.')
   for(const b of banners){
    label(b.title,80)
    if(typeof b.subtitle!=='string'||b.subtitle.length>150||!/^[a-z0-9-]{1,40}$/.test(b.game)||!await one(c,'SELECT id FROM catalog WHERE id=$1',[b.game])||(b.art&&!/^\/media\/[0-9a-f-]{36}$/.test(b.art)))fail('Invalid banner.')
   }
   for(const [k,v] of Object.entries({brand:label(q.body.brand||'OverPlay Arena',30),maintenance:maintenance===true,announcement,banners,dealerProfile,renderDefault}))await c.query('INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value',[k,json(v)])
   await audit(c,u,'settings.save',{})
   await publish(c,'lobby')
  }),'admin')
 }
 hub({app,surface,db,route,transaction,one,fail,audit,publish,active})
 app.get('/health',async(_,res)=>{
  try{
   await db(c=>c.query('SELECT 1 FROM catalog LIMIT 1'))
   res.json({ok:true,surface})
  }catch{res.status(503).json({ok:false,surface})}
 })
 app.use((req,res,next)=>{
  if(surface==='player'&&['/economy.js','/economy.css','/staff.js','/overs.js','/overs.css','/desk.css'].includes(req.path))return res.sendStatus(404)
  if(['/admin.html','/player.html','/admin.js','/player.js'].includes(req.path)&&!req.path.startsWith('/'+surface+'.'))return res.sendStatus(404)
  next()
 })
 app.get(['/card-studio','/card-studio/index.html','/card-studio/studio.js','/card-studio/studio.css'],(req,res)=>res.redirect('/#game/teen-patti'))
 if(surface==='player')app.get(['/hub','/hub/','/hub.html'],(_,res)=>res.redirect('/#hub'))
 else app.get(['/hub-admin','/hub-admin/'],(_,res)=>res.sendFile(require('node:path').resolve('public','hub-admin.html')))
 app.use(express.static('public',{index:false,setHeaders:(r,path)=>{
  if(/\.(webp|svg|mp4|png|jpg|woff2)$/i.test(path))r.set('Cache-Control','public, max-age=86400, stale-while-revalidate=3600')
  else r.set('Cache-Control','no-cache')
 }}))
 app.use('/api',(req,res)=>res.status(404).json({error:'Route not found.'}))
 app.get(/^(?!\/api\/).*/,(_,res)=>res.sendFile(require('node:path').resolve('public',surface+'.html')))
 app.use((e,q,r,n)=>{
  if(!e.status){incident('server_error',String(e.code||e.name));console.error(json({surface,event:'server_error',code:e.code||e.name}))}
  if(e.type==='entity.parse.failed')return r.status(400).json({error:'Invalid JSON.'})
  r.status(e.status||500).json({error:e.status?e.message:'An unexpected error occurred.'})
 })
 server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log(surface+' listening on '+port))
 return server
}
async function start(){
 if(pool){
  let retry
  const listen=async()=>{
   let connection
   try{
    connection=await pool.connect()
    connection.on('notification',notice=>broadcast(notice.payload))
    connection.once('error',()=>{
     connection.release(true)
     clearTimeout(retry)
     retry=setTimeout(listen,2000)
    })
    await connection.query('LISTEN overplay_refresh')
   }catch{
    if(connection)connection.release(true)
    clearTimeout(retry)
    retry=setTimeout(listen,2000)
   }
  }
  await listen()
 }
 await db(async c=>{
  if(pool)await transaction(c,async()=>{
   await c.query('SELECT pg_advisory_xact_lock(2164561201)')
   await c.query(readFileSync('before-v5.sql','utf8'))
   await c.query(readFileSync('schema.sql','utf8'))
   await c.query(readFileSync('hub.sql','utf8'))
  })
  else await c.exec(readFileSync('schema.sql','utf8')+'\n'+readFileSync('hub.sql','utf8'))
  await transaction(c,async()=>{
   for(const name of new Set(Object.values(games).map(g=>g.category)))await c.query('INSERT INTO categories(name) VALUES($1) ON CONFLICT DO NOTHING',[name])
   for(const [i,g] of Object.values(games).entries()){
    await c.query('UPDATE catalog SET category=$2 WHERE template=$1 AND category IS NULL',[g.id,g.category])
    await c.query('INSERT INTO game_templates(id,title) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET title=excluded.title WHERE game_templates.title<>excluded.title',[g.id,g.name])
    await c.query('INSERT INTO catalog(id,template,name,position,category) VALUES($1,$1,$2,$3,$4) ON CONFLICT DO NOTHING',[g.id,g.name,i,g.category])
   }
   await c.query("UPDATE catalog SET name='Flight Multiplier' WHERE id='aviator-spribe' AND name='Aviator Spribe'")
   // Restore the intended game for the ten pack entries that previously used unrelated templates.
   for(const [key,alias] of Object.entries(require('./pack.cjs').previousAliases)){
    await c.query('UPDATE catalog SET template=id WHERE id=$1 AND template=$2',[key,alias])
   }
  })
  for(const [role,name,pass] of [['admin',process.env.ADMIN_USERNAME,process.env.ADMIN_PASSWORD],['player',process.env.TEST_USERNAME,process.env.TEST_PASSWORD]]){
   if(name&&pass&&(!production||role==='admin')){
    const id=randomUUID()
    await transaction(c,async()=>{
     const created=await one(c,'INSERT INTO players(id,username,hash,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id',[id,username(name),await bcrypt.hash(password(pass),12),role])
     if(created&&role==='player'&&!production)await change(c,randomUUID(),id,10000,'Test points')
    })
   }
  }
 })
 if(process.argv.includes('--migrate'))process.exit(0)
 if(process.env.SURFACE==='admin')appFor('admin',process.env.PORT||3001)
 else if(process.env.SURFACE==='player')appFor('player',process.env.PORT||3000)
 else {appFor('player',process.env.PORT||3000);appFor('admin',process.env.ADMIN_PORT||3001)}
}
start().catch(e=>{ console.error(e.message);process.exit(1) })
