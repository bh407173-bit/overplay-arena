// Read-only boundary for a licensed score provider. Never writes practice tables.
function provider(env,request=fetch){
 const endpoint=env.CRICKET_FEED_URL
 if(!endpoint)return null
 const url=new URL(endpoint)
 if(url.protocol!=='https:'||url.username||url.password)throw Error('Cricket provider must use HTTPS without embedded credentials')
 let cache,pending,next=0
 const text=(v,max=120)=>{
  if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Invalid feed value')
  return v.trim()
 }
 const stamp=value=>{
  if(!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value))throw Error('Time zone missing')
  return new Date(value).toISOString()
 }
 const rows=(v,n,fn)=>{
  if(!Array.isArray(v)||v.length>n)throw Error('Invalid array')
  return v.map(fn)
 }
 const read=async()=>{
  const response=await request(url,{headers:{Accept:'application/json',...(env.CRICKET_FEED_TOKEN?{Authorization:`Bearer ${env.CRICKET_FEED_TOKEN}`}:{})},redirect:'error',signal:AbortSignal.timeout(4500)})
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Score feed unavailable')
  let size=0
  const chunks=[]
  for await(const chunk of response.body){
   size+=chunk.length
   if(size>1048576)throw Error('Oversized feed')
   chunks.push(chunk)
  }
  const raw=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const matches=rows(raw.matches,100,m=>{
   if(!['live','scheduled','completed','interrupted'].includes(m.status)||!/^[a-zA-Z0-9_-]{1,64}$/.test(m.id))throw Error('Invalid game')
   const sides=rows(m.teams,2,t=>({name:text(t.name,64),score:t.score?text(t.score,64):'—'}))
   if(sides.length!==2)throw Error('Two teams required')
   return {id:text(m.id,64),teams:sides,competition:text(m.competition),status:m.status,venue:text(m.venue),starts:stamp(m.starts),updated:stamp(m.updated),
    summary:m.summary?text(m.summary,200):'',scorecard:rows(m.scorecard||[],90,v=>text(v,220)),commentary:rows(m.commentary||[],240,v=>text(v,480))}
  })
  if(new Set(matches.map(m=>m.id)).size!==matches.length)throw Error('Duplicate game')
  cache={matches,source:text(raw.source,80),received:Date.now()}
 }
 let healthy=false
 const get=async()=>{
  if(!pending&&Date.now()>=next)pending=read().then(()=>{healthy=true}).catch(()=>{healthy=false}).finally(()=>{pending=null;next=Date.now()+15000})
  if(pending)await pending
  const now=Date.now()
  if(!cache||now-cache.received>120000)return {offline:true,matches:[],now}
  const offline=!healthy||now-cache.received>20000
  return {...cache,now,offline,matches:cache.matches.map(m=>{
   const age=now-Date.parse(m.updated)
   return m.status==='live'&&(offline||age>90000||age< -5000)?{...m,status:'delayed'}:m
  })}
 }
 return get
}
module.exports={provider}
