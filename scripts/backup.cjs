const {Client}=require('pg')
const fs=require('node:fs')
const path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')
const {execFileSync}=require('node:child_process')
async function snapshot(){
 const {DATABASE_URL,BACKUP_DIR}=process.env
 if(!DATABASE_URL||!BACKUP_DIR)throw Error('Missing configuration')
 process.umask(0o077)
 const uri=new URL(DATABASE_URL)
 const env={...process.env,PGHOST:uri.hostname,PGPORT:uri.port||'5432',PGUSER:decodeURIComponent(uri.username),PGPASSWORD:decodeURIComponent(uri.password),PGDATABASE:decodeURIComponent(uri.pathname.slice(1))}
 delete env.DATABASE_URL
 if(uri.searchParams.has('sslmode'))env.PGSSLMODE=uri.searchParams.get('sslmode')
 const dir=path.resolve(BACKUP_DIR)
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 if((fs.statSync(dir).mode&0o077)!==0)throw Error('Unsafe permissions')
 const file=path.join(dir,`arena-${Date.now()}-${randomUUID()}.dump`)
 const pg=(cmd,args)=>execFileSync(cmd,args,{env,stdio:'ignore'})
 try{
  pg('pg_dump',['--format=custom','--no-owner','--no-acl','--no-password','--file',file])
  pg('pg_restore',['--list',file])
  pg('pg_restore',['--file=-',file])
 }catch(error){
  fs.rmSync(file,{force:true})
  throw error
 }
 const hash=createHash('sha256')
 for await(const chunk of fs.createReadStream(file))hash.update(chunk)
 const digest=hash.digest('hex')
 fs.writeFileSync(file+'.sha256',`${digest}  ${path.basename(file)}\n`,{mode:0o600})
 const client=new Client({connectionString:DATABASE_URL})
 await client.connect()
 try{
  await client.query('INSERT INTO backup_checks(bytes,checksum,verified) VALUES($1,$2,true)',[fs.statSync(file).size,digest])
 }finally{await client.end()}
 console.log('Archive read successfully:',path.basename(file))
}
snapshot().catch(()=>{console.error('Backup or verification failed. Check the private directory (0700), PostgreSQL tools, schema and connection.');process.exitCode=1})
