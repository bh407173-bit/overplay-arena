const express=require('express')
const {Pool}=require('pg')
const {PGlite}=require('@electric-sql/pglite')
const bcrypt=require('bcryptjs')
const {createServer}=require('node:http')
const {randomUUID,randomBytes,createHash}=require('node:crypto')
const {readFileSync}=require('node:fs')
const {Server}=require('socket.io')
const {games,init,view,step}=require('./games.cjs')
const production=process.env.NODE_ENV==='production'
if(production&&!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required in production.')
const pool=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL}):null
const embedded=pool?null:new PGlite(process.env.LOCAL_DB||'./.data')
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
const current=(con,id)=>one(con,'SELECT id,username,role,pts,avatar,suspended FROM players WHERE id=$1',[id])
const audit=(c,u,action,detail)=>c.query('INSERT INTO activity(actor,action,detail) VALUES($1,$2,$3)',[u.id,action,json(detail)])
async function change(c,id,user,delta,reason){
 const existing=await one(c,'SELECT player,delta,reason FROM ledger WHERE id=$1',[id])
 if(existing){
  if(existing.player!==user||existing.delta!==delta||existing.reason!==reason)fail('Request ID already used.',409)
  return
 }
 const row=await one(c,'UPDATE players SET pts=pts+$2 WHERE id=$1 AND pts+$2>=0 RETURNING pts',[user,delta])
 if(!row)fail('Insufficient points.',409)
 await c.query('INSERT INTO ledger(id,player,delta,balance,reason) VALUES($1,$2,$3,$4,$5)',[id,user,delta,row.pts,reason])
}
const active='enabled AND (starts IS NULL OR starts<=now()) AND (ends IS NULL OR ends>now())'
const roundView=r=>({id:r.id,game:r.game,template:r.template,state:view(r.template,r.state,r.done),done:r.done,won:r.won,corrected:r.corrected,reward:r.reward,version:r.version,expiresAt:r.expires_at})
const signupAttempts=new Map()
const feeds=[]
const broadcast=(event)=>feeds.forEach(io=>io.emit('refresh',event))
async function publish(c,event){
 if(pool)await c.query("SELECT pg_notify('overplay_refresh',$1)",[event])
 else pendingEvents.set(c,[...(pendingEvents.get(c)||[]),event])
}
function appFor(surface,port){
 const app=express()
 const server=createServer(app)
 const io=new Server(server)
 feeds.push(io)
 app.disable('x-powered-by')
 app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'"})
  if(req.path.startsWith('/api/'))res.set('Cache-Control','no-store')
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
   const origin=req.get('origin')
   if(origin){
    const configured=process.env[surface==='admin'?'ADMIN_ORIGIN':'PLAYER_ORIGIN']||process.env.RENDER_EXTERNAL_URL
    const allowed=production?[configured]:[configured,`http://${req.get('host')}`]
    if(!allowed.includes(origin))return res.status(403).json({error:'Invalid origin.'})
   }
   if(!req.is('application/json'))return res.status(415).json({error:'Expected JSON.'})
  }
  next()
 })
 app.use(express.json({limit:'3mb'}))
 const cookieName='overplay_'+surface
 function handler(fn,role){
  return async(req,res,next)=>{
   try{
    const result=await db(async c=>{
     const cookie=(req.headers.cookie||'').split(/;\s*/).find(i=>i.startsWith(cookieName+'='))?.split('=')[1]
     const user=cookie? await one(c,'SELECT p.id,p.username,p.role,p.pts,p.avatar FROM players p JOIN sessions s ON s.player=p.id WHERE s.token=$1 AND s.surface=$2 AND s.expires>now() AND NOT p.suspended',[digest(cookie),surface]):null
     if(role&&!user)fail('Sign in to continue.',401)
     if(role==='admin'&&user.role!=='admin')fail('Administrator permission required.',403)
     return fn(c,req,res,user,cookie)
    })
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
  if(record.count>=12)fail('Too many attempts. Try again later.',429)
  record.count++
  signupAttempts.set(key,record)
  const u=await one(c,'SELECT * FROM players WHERE username=$1',[name])
  if(!u||u.suspended||(surface==='player'?u.role!=='player':u.role==='player')||!await bcrypt.compare(password(req.body.password),u.hash))fail('Invalid login.',401)
  signupAttempts.delete(key)
  const token=randomBytes(32).toString('hex')
  await transaction(c,async()=>{
   await c.query('INSERT INTO sessions(token,player,surface) VALUES($1,$2,$3)',[digest(token),u.id,surface])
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
   await c.query('UPDATE players SET hash=$2 WHERE id=$1',[u.id,digestNew])
   await c.query('DELETE FROM sessions WHERE player=$1',[u.id])
  })
 },true)
 app.get('/media/:id',async(q,r,next)=>{
  try{const m=await db(c=>one(c,'SELECT mime,data FROM media WHERE id=$1',[uuid(q.params.id)]));if(!m)return r.sendStatus(404);r.set('Cache-Control','public,max-age=31536000,immutable');r.type(m.mime).send(Buffer.from(m.data))}catch(e){next(e)}
 })
 if(surface==='player'){
  route('get','/lobby',async(c)=>{
   const list=(await c.query('SELECT * FROM catalog WHERE '+active+' ORDER BY position,id')).rows
   const settings=Object.fromEntries((await c.query('SELECT * FROM settings')).rows.map(x=>[x.key,x.value]))
   return {games:list.map(x=>({...games[x.template],...x,art:x.art||games[x.template].art})),settings}
  })
  route('get','/game/:id',async(c,q,r,u)=>{
   const game=await one(c,'SELECT * FROM catalog WHERE id=$1 AND '+active,[q.params.id])
   if(!game)fail('Game unavailable.',404)
   if(u)await c.query("UPDATE rounds SET done=true,won=false,version=version+1,events=events||jsonb_build_array(jsonb_build_object('expired',true)) WHERE player=$1 AND game=$2 AND NOT done AND expires_at<=now()",[u.id,game.id])
   const recent=(await c.query('SELECT id,won,reward,at,state,template,corrected FROM rounds WHERE game=$1 AND done ORDER BY at DESC LIMIT 8',[game.id])).rows
   const saved=u?await one(c,'SELECT * FROM rounds WHERE player=$1 AND game=$2 AND NOT done',[u.id,game.id]):null
   return {game:{...games[game.template],...game},recent:recent.map(x=>({...x,state:view(x.template,x.state,true)})),round:saved&&roundView(saved),demo:view(game.template,init(game.template),false)}
  })
  route('post','/game/:id/start',async(c,q,r,u)=>transaction(c,async()=>{
   await one(c,'SELECT id FROM players WHERE id=$1 FOR UPDATE',[u.id])
   const game=await one(c,'SELECT * FROM catalog WHERE id=$1 AND '+active,[q.params.id])
   const maintenance=await one(c,"SELECT value FROM settings WHERE key='maintenance'")
   if(!game||maintenance?.value)fail('Game unavailable.',409)
   await c.query("UPDATE rounds SET done=true,won=false,version=version+1,events=events||jsonb_build_array(jsonb_build_object('expired',true)) WHERE player=$1 AND game=$2 AND NOT done AND expires_at<=now()",[u.id,game.id])
   const id=uuid(q.body.request)
   const existing=await one(c,'SELECT * FROM rounds WHERE player=$1 AND game=$2 AND (id=$3 OR NOT done) ORDER BY (id=$3) DESC LIMIT 1',[u.id,game.id,id])
   if(existing)return roundView(existing)
   const stake=amount(q.body.stake,100)
   await change(c,id,u.id,-stake,'Play '+game.name)
   const round=await one(c,"INSERT INTO rounds(id,player,game,template,stake,state,expires_at) VALUES($1,$2,$3,$4,$5,$6,now()+$7::int*interval '1 second') RETURNING *",[id,u.id,game.id,game.template,stake,json(init(game.template)),game.duration_seconds])
   return roundView(round)
  }),true)
  route('post','/round/:id',async(c,q,r,u)=>{
   const result=await transaction(c,async()=>{
    await one(c,'SELECT id FROM players WHERE id=$1 FOR UPDATE',[u.id])
    const round=await one(c,'SELECT * FROM rounds WHERE id=$1 AND player=$2 FOR UPDATE',[uuid(q.params.id),u.id])
    if(!round)fail('Round not found.',404)
    if(round.done||q.body.version!==round.version)return roundView(round)
    if(round.expires_at&&new Date(round.expires_at)<=new Date())
     return roundView(await one(c,"UPDATE rounds SET done=true,won=false,version=version+1,events=events||jsonb_build_array(jsonb_build_object('expired',true)) WHERE id=$1 RETURNING *",[round.id]))
    let result
    try{result=step(round.template,structuredClone(round.state),q.body.move)}catch(e){fail(e.message)}
    const finished=result.multiple!==undefined
    const payout=finished?Math.floor(result.multiple*round.stake+1e-9):0
    if(payout)await change(c,randomUUID(),u.id,payout,'Reward '+round.game)
    const event={move:q.body.move, outcome:view(round.template,result.state,finished),at:new Date().toISOString()}
    return roundView(await one(c,'UPDATE rounds SET state=$2,events=events||$3::jsonb,version=version+1,done=$4,won=$5,reward=$6 WHERE id=$1 RETURNING *',[round.id,json(result.state),json([event]),finished,finished?result.win:null,payout]))
   })
   if(result.done){
    if(pool)await c.query("SELECT pg_notify('overplay_refresh','results')")
    else broadcast('results')
   }
   return result
  },true)
  route('get','/profile',async(c,q,r,u)=>({
   user:u,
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
  route('post','/predict',async(c,q,r,u)=>transaction(c,async()=>{
   const match=await one(c,'SELECT * FROM matches WHERE id=$1 FOR UPDATE',[uuid(q.body.match)])
   if(!match||match.status!=='scheduled'||new Date(match.starts)<=new Date())fail('Predictions are closed.')
   if(!['home','away'].includes(q.body.side))fail('Choose a team.')
   const stake=amount(q.body.stake,100)
   const id=uuid(q.body.request)
   const prior=await one(c,'SELECT * FROM predictions WHERE match=$1 AND player=$2',[match.id,u.id])
   if(prior){if(prior.id===id&&prior.side===q.body.side&&prior.stake===stake)return prior;fail('Prediction already submitted.',409)}
   await change(c,id,u.id,-stake,'Cricket prediction')
   return one(c,'INSERT INTO predictions VALUES($1,$2,$3,$4,$5) RETURNING *',[id,match.id,u.id,q.body.side,stake])
  }),true)
 }
 route('get','/matches',async c=>{
  const matches=(await c.query('SELECT * FROM matches ORDER BY starts DESC LIMIT 50')).rows
  const balls=(await c.query('SELECT * FROM balls WHERE match IN (SELECT id FROM matches ORDER BY starts DESC LIMIT 50) ORDER BY id')).rows
  return matches.map(match=>({...match,balls:balls.filter(b=>b.match===match.id)}))
 })
 if(surface==='admin'){
  route('get','/dashboard',async(c,q,r,u)=>({
   user:u, players:(await c.query("SELECT id,username,role,pts,suspended FROM players WHERE role='player' OR $1='admin' ORDER BY username",[u.role])).rows,
   games:(await c.query('SELECT * FROM catalog ORDER BY position,id')).rows,
   totals:await one(c,'SELECT (SELECT count(*) FROM players WHERE role=\'player\') players,(SELECT count(*) FROM rounds WHERE done) rounds,(SELECT coalesce(sum(pts),0) FROM players) points'),
   settings:Object.fromEntries((await c.query('SELECT * FROM settings')).rows.map(x=>[x.key,x.value])),
   logs:u.role==='admin'?(await c.query('SELECT a.*,p.username FROM activity a JOIN players p ON p.id=a.actor ORDER BY a.id DESC LIMIT 70')).rows:[],
   loginHistory:u.role==='admin'?(await c.query('SELECT l.at,l.surface,p.username FROM login_history l JOIN players p ON p.id=l.player ORDER BY l.id DESC LIMIT 70')).rows:[],
   rounds:u.role==='admin'?(await c.query('SELECT r.id,r.at,r.game,r.done,r.won,r.stake,r.reward,r.corrected,r.version,p.username FROM rounds r JOIN players p ON p.id=r.player ORDER BY r.at DESC LIMIT 70')).rows:[]
  }),true)
  route('post','/results',async(c,q,r,u)=>transaction(c,async()=>{
   const id=uuid(q.body.round),request=uuid(q.body.request),reason=label(q.body.reason,300)
   const result=q.body.result
   if(!['win','loss','refund'].includes(result))fail('Choose a correction.')
   const row=await one(c,'SELECT player FROM rounds WHERE id=$1',[id])
   if(!row)fail('Round not found.',404)
   await one(c,'SELECT id FROM players WHERE id=$1 FOR UPDATE',[row.player])
   const round=await one(c,'SELECT * FROM rounds WHERE id=$1 FOR UPDATE',[id])
   if(!round.done)fail('Only completed rounds can be corrected.',409)
   const before={won:round.won,reward:round.reward,version:round.version}
   const after={won:result==='refund'?null:result==='win',reward:result==='refund'?round.stake:result==='loss'?0:amount(q.body.reward,round.stake*100)}
   if(after.won&&after.reward<=round.stake)fail('A win must return more than the stake.')
   const saved=await one(c,'SELECT * FROM result_overrides WHERE id=$1',[request])
   if(saved){
    if(saved.round!==id||saved.actor!==u.id||saved.reason!==reason||saved.after_state.won!==after.won||saved.after_state.reward!==after.reward)fail('Request ID already used.',409)
    return
   }
   if(q.body.version!==before.version)fail('Result changed. Reload before correcting.',409)
   if(after.won===before.won&&after.reward===before.reward)fail('This result is already recorded.')
   const delta=after.reward-before.reward
   if(delta)await change(c,request,round.player,delta,'Result correction · '+round.game+' · '+id)
   await c.query('INSERT INTO result_overrides(id,round,actor,before_state,after_state,reason) VALUES($1,$2,$3,$4,$5,$6)',[request,id,u.id,json(before),json(after),reason])
   await c.query('UPDATE rounds SET won=$2,reward=$3,version=version+1,corrected=true WHERE id=$1',[id,after.won,after.reward])
   await audit(c,u,'round.correct',{round:id,before,after,reason,delta})
   await publish(c,'points')
  }),'admin')
  route('post','/account',async(c,q,r,u)=>transaction(c,async()=>{
   const name=username(q.body.username),role=q.body.role||'player'
   if(!['player','operator'].includes(role)||(role==='operator'&&u.role!=='admin'))fail('Permission denied.',403)
   const created=await one(c,'INSERT INTO players(id,username,hash,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id',[randomUUID(),name,await bcrypt.hash(password(q.body.password),12),role])
   if(!created)fail('Username already exists.',409)
   await audit(c,u,'account.create',{name,role})
  }),true)
  route('post','/points',async(c,q,r,u)=>transaction(c,async()=>{
   const name=username(q.body.username),n=amount(q.body.amount)
   const player=await one(c,"SELECT * FROM players WHERE username=$1 AND role='player' FOR UPDATE",[name])
   if(!player)fail('Player not found.',404)
   const id=uuid(q.body.request)
   const existing=await one(c,'SELECT id FROM ledger WHERE id=$1',[id])
   await change(c,id,player.id,n,'Admin grant')
   if(!existing)await audit(c,u,'points.grant',{name,n})
   await publish(c,'points')
  }),'admin')
  route('post','/account/status',async(c,q,r,u)=>transaction(c,async()=>{
   const name=username(q.body.username)
   const user=await one(c,"UPDATE players SET suspended=$2 WHERE username=$1 AND role<>'admin' RETURNING id",[name,q.body.suspended===true])
   if(!user)fail('Account not found.',404)
   await c.query('DELETE FROM sessions WHERE player=$1',[user.id])
   await audit(c,u,'account.status',{name,suspended:q.body.suspended===true})
  }),'admin')
  route('post','/account/reset',async(c,q,r,u)=>transaction(c,async()=>{
   const name=username(q.body.username)
   const user=await one(c,"UPDATE players SET hash=$2 WHERE username=$1 AND role<>'admin' RETURNING id",[name,await bcrypt.hash(password(q.body.password),12)])
   if(!user)fail('Account not found.',404)
   await c.query('DELETE FROM sessions WHERE player=$1',[user.id])
   await audit(c,u,'account.password_reset',{name})
  }),'admin')
  route('post','/media',async(c,q)=>{
   const m=/^data:(image\/(?:png|jpeg|webp));base64,([a-zA-Z0-9+/=]+)$/.exec(q.body.image||'')
   if(!m)fail('Upload PNG, JPEG or WebP.')
   const data=Buffer.from(m[2],'base64')
   if(data.length>2000000)fail('Image exceeds 2 MB.')
   const valid=m[1]==='image/png'?data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):m[1]==='image/jpeg'?data.subarray(0,3).equals(Buffer.from('ffd8ff','hex')):data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'
   if(!valid)fail('Invalid image data.')
   const id=randomUUID()
   await c.query('INSERT INTO media VALUES($1,$2,$3)',[id,m[1],data])
   return {url:'/media/'+id}
  },'admin')
  route('post','/catalog',async(c,q,r,u)=>transaction(c,async()=>{
   const {id,template,enabled,position,starts,ends,art,duration}=q.body
   if(typeof id!=='string'||!/^[a-z0-9-]{1,40}$/.test(id)||!Object.hasOwn(games,template)||!Number.isInteger(position))fail('Invalid game configuration.')
   const start=starts?iso(starts):null,end=ends?iso(ends):null
   const seconds=duration?amount(duration,86400):null
   if(seconds&&seconds<10)fail('Round duration must be at least 10 seconds.')
   if(start&&end&&start>=end)fail('End must follow start.')
   if(art&&!/^\/media\/[0-9a-f-]{36}$/.test(art))fail('Upload an image first.')
   const old=await one(c,'SELECT template FROM catalog WHERE id=$1',[id])
   if(old&&old.template!==template)fail('Use a new ID for a different template.')
   await c.query('INSERT INTO catalog(id,template,name,art,enabled,position,starts,ends,duration_seconds) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO UPDATE SET name=excluded.name,art=excluded.art,enabled=excluded.enabled,position=excluded.position,starts=excluded.starts,ends=excluded.ends,duration_seconds=excluded.duration_seconds',[id,template,label(q.body.name),art||null,enabled===true,position,start,end,seconds])
   await audit(c,u,'catalog.save',{id})
   await publish(c,'lobby')
  }),'admin')
  route('post','/settings',async(c,q,r,u)=>transaction(c,async()=>{
   const {maintenance,announcement,banners}=q.body
   if(typeof announcement!=='string'||announcement.length>500||!Array.isArray(banners)||banners.length>6)fail('Invalid lobby settings.')
   for(const b of banners){
    label(b.title,80)
    if(typeof b.subtitle!=='string'||b.subtitle.length>150||!/^[a-z0-9-]{1,40}$/.test(b.game)||!await one(c,'SELECT id FROM catalog WHERE id=$1',[b.game])||(b.art&&!/^\/media\/[0-9a-f-]{36}$/.test(b.art)))fail('Invalid banner.')
   }
   for(const [k,v] of Object.entries({maintenance:maintenance===true,announcement,banners}))await c.query('INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value',[k,json(v)])
   await audit(c,u,'settings.save',{})
   await publish(c,'lobby')
  }),'admin')
  route('post','/match',async(c,q,r,u)=>transaction(c,async()=>{
   const b=q.body,home=label(b.home,70),away=label(b.away,70)
   if(home.toLowerCase()===away.toLowerCase())fail('Choose two different teams.')
   for(const url of [b.homeLogo,b.awayLogo])if(url&&!/^(https:\/\/|\/media\/)/.test(url))fail('Use a secure logo URL.')
   const id=randomUUID()
   await c.query('INSERT INTO matches(id,home,away,home_logo,away_logo,format,starts,overs) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,home,away,b.homeLogo||null,b.awayLogo||null,label(b.format,30),iso(b.starts),amount(b.overs,50)])
   await audit(c,u,'cricket.create',{id})
   await publish(c,'matches')
  }),true)
  route('post','/ball',async(c,q,r,u)=>transaction(c,async()=>{
   const b=q.body
   const m=await one(c,'SELECT * FROM matches WHERE id=$1 FOR UPDATE',[uuid(b.match)])
   if(!m||m.status==='completed'||new Date(m.starts)>new Date())fail('Match unavailable.')
   if(!Number.isInteger(b.runs)||b.runs<0||b.runs>6)fail('Invalid runs.')
   const balls=(await c.query('SELECT * FROM balls WHERE match=$1 ORDER BY id',[m.id])).rows
   const score=i=>balls.filter(x=>x.innings===i).reduce((s,x)=>({runs:s.runs+x.runs,w:s.w+Number(x.wicket),b:s.b+1}),{runs:0,w:0,b:0})
   const capped=s=>s.w>=10||s.b>=m.overs*6
   const first=score(1)
   const innings=capped(first)?2:1
   const expected=b.expected
   if(expected!==balls.length)fail('Score changed. Reload before adding the ball.',409)
   const wicket=b.wicket===true
   await c.query('INSERT INTO balls(match,innings,runs,wicket,commentary) VALUES($1,$2,$3,$4,$5)',[m.id,innings,b.runs,wicket,label(b.commentary,500)])
   balls.push({innings,runs:b.runs,wicket})
   const last=score(2)
   const complete=innings===2&&(last.runs>first.runs||capped(last))
   const winner=complete?(last.runs>first.runs?'away':last.runs<first.runs?'home':'tie'):null
   await c.query('UPDATE matches SET status=$2,winner=$3 WHERE id=$1',[m.id,complete?'completed':'live',winner])
   if(complete){
    const predictions=(await c.query('SELECT * FROM predictions WHERE match=$1 AND (side=$2 OR $2=\'tie\') ORDER BY player',[m.id,winner])).rows
    for(const p of predictions)await change(c,randomUUID(),p.player,p.stake*(winner==='tie'?1:2),'Cricket prediction result')
   }
   await audit(c,u,'cricket.ball',{match:m.id,innings})
   await publish(c,'matches')
  }),true)
 }
 app.get('/health',async(_,res)=>{
  try{
   await db(c=>c.query('SELECT 1 FROM catalog LIMIT 1'))
   res.json({ok:true,surface})
  }catch{res.status(503).json({ok:false,surface})}
 })
 app.use((req,res,next)=>{
  if(['/admin.html','/player.html','/admin.js','/player.js'].includes(req.path)&&!req.path.startsWith('/'+surface+'.'))return res.sendStatus(404)
  next()
 })
 app.use(express.static('public',{index:false}))
 app.get(/^(?!\/api\/).*/,(_,res)=>res.sendFile(require('node:path').resolve('public',surface+'.html')))
 app.use((e,q,r,n)=>{
  if(!e.status)console.error(e.code||e.name)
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
   await c.query(readFileSync('schema.sql','utf8'))
  })
  else await c.exec(readFileSync('schema.sql','utf8'))
  await transaction(c,async()=>{
   for(const [i,g] of Object.values(games).entries()){
    await c.query('INSERT INTO game_templates(id,title) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET title=excluded.title WHERE game_templates.title<>excluded.title',[g.id,g.name])
    await c.query('INSERT INTO catalog(id,template,name,position) VALUES($1,$1,$2,$3) ON CONFLICT DO NOTHING',[g.id,g.name,i])
   }
   // Restore the intended game for the ten pack entries that previously used unrelated templates.
   for(const [key,alias] of Object.entries(require('./pack.cjs').previousAliases)){
    await c.query('UPDATE catalog SET template=id WHERE id=$1 AND template=$2',[key,alias])
   }
  })
  for(const [role,name,pass] of [['admin',process.env.ADMIN_USERNAME,process.env.ADMIN_PASSWORD],['player',process.env.TEST_USERNAME,process.env.TEST_PASSWORD]]){
   if(name&&pass){
    const id=randomUUID()
    await transaction(c,async()=>{
     const created=await one(c,'INSERT INTO players(id,username,hash,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id',[id,username(name),await bcrypt.hash(password(pass),12),role])
     if(created&&role==='player'&&!production)await change(c,randomUUID(),id,500,'Test points')
    })
   }
  }
 })
 if(process.env.SURFACE==='admin')appFor('admin',process.env.PORT||3001)
 else if(process.env.SURFACE==='player')appFor('player',process.env.PORT||3000)
 else {appFor('player',process.env.PORT||3000);appFor('admin',process.env.ADMIN_PORT||3001)}
}
start().catch(e=>{ console.error(e.message);process.exit(1) })
