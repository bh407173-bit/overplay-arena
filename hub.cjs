// Game Hub: catalogue browsing, provider filtering and owner controls.
// Catalogue data (2,880+ games) is shipped in hub-games.json; per-game overrides live in hub_games.
const {readFileSync}=require('node:fs')
const path=require('node:path')
const {challenges,matchPractice,challengeStore}=require('./hub-practice.cjs')

const CATEGORY_ORDER=['Slots','Live Casino','Mini Games','Table Games','Fish Games','Sports']
const CATEGORIES=new Set(CATEGORY_ORDER)

module.exports=function hub({app,surface,db,route,transaction,one,fail,audit,publish,active}){
 const base=JSON.parse(readFileSync(path.join(__dirname,'hub-games.json'),'utf8'))
 const baseById=new Map(base.map(g=>[g.id,g]))
 const DEFAULT_SETTINGS={
  brand:'OverPlay Arena',
  headline:'Game Hub',
  subheading:'',
  announcement:'',
  accent:'#FF5A3D',
  showSports:true,
 }

 function publicSettings(s){
  return {
   brand:s.brand,headline:s.headline,subheading:s.subheading,announcement:s.announcement,
   accent:s.accent,showSports:s.showSports,
  }
 }
 function cleanSettings(input,current){
  const next={...current}
  if(input.brand!==undefined)next.brand=String(input.brand).trim().slice(0,40)||current.brand
  if(input.headline!==undefined)next.headline=String(input.headline).trim().slice(0,80)||current.headline
  if(input.subheading!==undefined)next.subheading=String(input.subheading).trim().slice(0,180)
  if(input.announcement!==undefined)next.announcement=String(input.announcement).trim().slice(0,240)
  if(input.accent!==undefined&&/^#[0-9a-fA-F]{6}$/.test(String(input.accent)))next.accent=String(input.accent)
  if(input.showSports!==undefined)next.showSports=input.showSports===true
  return next
 }

 async function loadSettings(c){
  const row=await one(c,"SELECT value FROM hub_settings WHERE key='hub'")
  return {...DEFAULT_SETTINGS,...(row?.value||{})}
 }

 // Merge the shipped catalogue with the stored overrides.
 async function merged(c){
  const rows=(await c.query('SELECT id,enabled,featured,position,title,category,plays FROM hub_games')).rows
  const byId=new Map(rows.map(r=>[r.id,r]))
  const out=[]
  for(const g of base){
   const o=byId.get(g.id)
   out.push({
    id:g.id,code:g.code,name:(o&&o.title)||g.name,vendor:g.vendor,vendorName:g.vendorName,
    category:(o&&o.category)||g.category,image:g.image,typeId:g.typeId||null,
    enabled:o?o.enabled:true,
    featured:o?o.featured:!!g.popular,
    position:o&&o.position!==null?(o.position??g.order):g.order,
    plays:o?o.plays:0,
   })
  }
  out.sort((a,b)=>a.position-b.position||a.name.localeCompare(b.name))
  return out
 }

 function summarize(list){
  const cats={}
  const vendors={}
  for(const g of list){
   const c=cats[g.category]||(cats[g.category]={name:g.category,total:0,enabled:0})
   c.total++;if(g.enabled)c.enabled++
   const v=vendors[g.vendor]||(vendors[g.vendor]={code:g.vendor,name:g.vendorName,total:0,enabled:0})
   v.total++;if(g.enabled)v.enabled++
  }
  return {
   categories:CATEGORY_ORDER.filter(k=>cats[k]).map(k=>cats[k]),
   vendors:Object.values(vendors).sort((a,b)=>b.enabled-a.enabled||a.name.localeCompare(b.name)),
  }
 }

 const matches=new Map(base.map(g=>[g.id,matchPractice(g)]))
 if(surface==='player'){
  const rooms=challengeStore(fail)
  async function ready(c,id) {
   const game=baseById.get(id)
   if(!game)fail('That listing is not in the hub.',404)
   const row=await one(c,'SELECT * FROM hub_games WHERE id=$1',[id])
   if(row?.enabled===false||((row?.category||game.category)==='Sports'&&!(await loadSettings(c)).showSports))
    fail('This listing is unavailable.',404)
   if((await one(c,"SELECT value FROM settings WHERE key='maintenance'"))?.value)
    fail('Practice is paused for maintenance.',409)
   const key=matches.get(game.id)
   if(!challenges.has(key)&&!await one(c,'SELECT id FROM catalog WHERE id=$1 AND '+active,[key]))
    fail('This practice game is paused.',409)
   return {game,key}
  }
  route('get','/hub',async(c)=>{
   const [list,settings]=await Promise.all([merged(c),loadSettings(c)])
   const visible=list.filter(g=>g.enabled&&(settings.showSports||g.category!=='Sports'))
   const available=new Map((await c.query('SELECT id,name FROM catalog WHERE '+active)).rows.map(r=>[r.id,r.name]))
   const practice=Object.fromEntries([...new Set(matches.values())].map(key=>[key,challenges.get(key)||available.get(key)||null]))
   const counts={};for(const g of visible)counts[g.category]=(counts[g.category]||0)+1
   return {
    settings:publicSettings(settings),practice,free:[...challenges.keys()],
    categories:CATEGORY_ORDER.filter(k=>counts[k]).map(k=>({id:k,name:k,count:counts[k]})),
    vendors:[...new Set(visible.map(g=>g.vendor))].map(code=>({code,name:visible.find(g=>g.vendor===code).vendorName})),
    games:visible.map(g=>({id:g.id,name:g.name,vendor:g.vendor,vendorName:g.vendorName,category:g.category,image:g.image,featured:g.featured,practice:matches.get(g.id)})),
    total:visible.length,
   }
  })

  route('post','/hub/play',async(c,q)=>transaction(c,async()=>{
   const {game,key}=await ready(c,String(q.body?.id||''))
   const row=await one(c,`INSERT INTO hub_games(id,featured,plays) VALUES($1,$2,1)
    ON CONFLICT(id) DO UPDATE SET plays=hub_games.plays+1 WHERE hub_games.enabled RETURNING plays`,
    [game.id,!!game.popular])
   if(!row)fail('This listing is unavailable.',404)
   return {ok:true,practice:key,...(challenges.has(key)?rooms.open(game.id,key):{})}
  }))
  route('post','/hub/move',async(c,q)=>{
   const room=rooms.lookup(q.body?.token)
   await ready(c,room.id)
   return {state:rooms.move(room,q.body)}
  })
 }

 if(surface==='admin'){
  route('get','/hub-admin',async(c)=>{
   const [list,settings]=await Promise.all([merged(c),loadSettings(c)])
   const {categories,vendors}=summarize(list)
   const names=new Map((await c.query('SELECT id,name FROM catalog WHERE '+active)).rows.map(r=>[r.id,r.name]))
   for(const item of list){
    const key=matches.get(item.id)
    item.practice=challenges.get(key)||names.get(key)||'Paused'
   }
   return {settings,categories,vendors,total:list.length,games:list}
  },'games')

  route('post','/hub-admin/game',async(c,q,r,u)=>transaction(c,async()=>{
   const id=String(q.body.id||'')
   const game=baseById.get(id)
   if(!game)fail('Unknown game.',404)
   const prior=await one(c,'SELECT id,enabled,featured,position,title,category,plays FROM hub_games WHERE id=$1',[id])
   const title=q.body.title===undefined?(prior?.title??null):(String(q.body.title).trim().slice(0,80)||null)
   let category=prior?.category??null
   if(q.body.category!==undefined){
    const next=String(q.body.category)
    if(next==='')category=null
    else if(!CATEGORIES.has(next))fail('Unknown category.')
    else category=next
   }
   const position=q.body.position===undefined?prior?.position??null:(Number.isInteger(q.body.position)?q.body.position:fail('Enter a whole number for the position.'))
   const enabled=q.body.enabled===undefined?(prior?.enabled??true):q.body.enabled===true
   const featured=q.body.featured===undefined?(prior?.featured??!!game.popular):q.body.featured===true
   await c.query(`INSERT INTO hub_games(id,enabled,featured,position,title,category)
    VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT(id) DO UPDATE SET enabled=EXCLUDED.enabled,featured=EXCLUDED.featured,position=EXCLUDED.position,
     title=EXCLUDED.title,category=EXCLUDED.category,updated_at=now()`,
    [id,enabled,featured,position,title,category])
   await audit(c,u,'hub.game',{id,enabled,featured,title,category,position})
   await publish(c,'hub')
   return {ok:true}
  }),'games')

  route('post','/hub-admin/bulk',async(c,q,r,u)=>transaction(c,async()=>{
   const {scope,value,action}=q.body||{}
   if(!['enable','disable','feature','unfeature'].includes(action))fail('Unknown bulk action.')
   const list=await merged(c)
   const target=list.filter(g=>{
    if(scope&&scope.category&&g.category!==scope.category)return false
    if(scope&&scope.vendor&&g.vendor!==scope.vendor)return false
    return true
   })
   if(!target.length)fail('No games match that filter.',404)
   const ids=target.map(g=>g.id)
   const enabled=target.map(g=>action==='enable'?true:action==='disable'?false:g.enabled)
   const featured=target.map(g=>action==='feature'?true:action==='unfeature'?false:g.featured)
   await c.query(`INSERT INTO hub_games(id,enabled,featured)
    SELECT * FROM unnest($1::text[],$2::boolean[],$3::boolean[])
    ON CONFLICT(id) DO UPDATE SET enabled=EXCLUDED.enabled,featured=EXCLUDED.featured,updated_at=now()`,
    [ids,enabled,featured])
   await audit(c,u,'hub.bulk',{scope:scope||null,action,count:ids.length})
   await publish(c,'hub')
   return {ok:true,changed:ids.length}
  }),'games')

  route('post','/hub-admin/settings',async(c,q,r,u)=>transaction(c,async()=>{
   const current=await loadSettings(c)
   const next=cleanSettings(q.body||{},current)
   await c.query("INSERT INTO hub_settings(key,value) VALUES('hub',$1) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[JSON.stringify(next)])
   await audit(c,u,'hub.settings',next)
   await publish(c,'hub')
   return {ok:true,settings:next}
  }),'games')

  route('post','/hub-admin/reset',async(c,q,r,u)=>transaction(c,async()=>{
   const id=q.body?.id?String(q.body.id):null
   if(id){
    if(!baseById.has(id))fail('Unknown game.',404)
    await c.query('DELETE FROM hub_games WHERE id=$1',[id])
    await audit(c,u,'hub.reset',{id})
   }else{
    await c.query('DELETE FROM hub_games')
    await c.query("DELETE FROM hub_settings WHERE key='hub'")
    await audit(c,u,'hub.reset',{scope:'all'})
   }
   await publish(c,'hub')
   return {ok:true}
  }),'games')
 }
}
