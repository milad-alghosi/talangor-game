const http=require('node:http'), crypto=require('node:crypto')
const html=require('fs').readFileSync(__dirname+'/index.html')
const font=require('fs').readFileSync(__dirname+'/Vazirmatn.woff2')
const users=new Map, rooms=new Map
const distance=Math.hypot
function board(){
 // Space the stones across three sectors, then scatter the coins.
 let b=[],angle=Math.random()*Math.PI*2
 for(let j=0;j<3;j++){
  const a=angle+j*2*Math.PI/3,r=85+Math.random()*85
  b.push({i:12+j,x:r*Math.cos(a),y:r*Math.sin(a),r:25,u:0,v:0})
 }
 for(let attempt=0;b.length<15&&attempt<500;attempt++){
  const x=Math.random()*510-255,y=Math.random()*510-255
  if(distance(x,y)>255||b.some(p=>distance(x-p.x,y-p.y)<p.r+60))continue
  b.push({i:b.length-3,x,y,r:18,u:0,v:0})
 }
 if(b.length<15)return board()
 b.sort((p,q)=>p.i-q.i)
 return b
}
function shoot(g,{i,x,y}){
 let b=g.b.map(p=>({...p})),s=b.find(p=>p.i===i),d=distance(x,y)
 if(!s||i>=12||g.lock!=null&&i!==g.lock||!Number.isFinite(d)||d<5)return

 // Progressive launch speed.
 const power=Math.min(1,d/150),speed=10*power**1.15
 s.u=x/d*speed;s.v=y/d*speed
 let frames=[b.map(p=>[p.i,p.x,p.y])],hits=new Set,fallen=[]
 for(let t=0;t<300;t++){
  for(let p of b){
   p.x+=p.u;p.y+=p.v
   let f=Math.max(0,1-.074/(distance(p.u,p.v)||1))
   p.u*=f;p.v*=f
   if(distance(p.x,p.y)>300){fallen.push(p);p.off=true}
  }
  b=b.filter(p=>!p.off)
  for(let p of b)for(let q of b){
   if(p.i>=q.i||p.i>=12)continue
   let dx=q.x-p.x,dy=q.y-p.y,l=distance(dx,dy)||.001
   if(l>=p.r+q.r)continue
   dx/=l;dy/=l
   let fixed=q.i>=12,a=(p.r+q.r-l)/(fixed?1:2)
   p.x-=dx*a;p.y-=dy*a
   if(!fixed){q.x+=dx*a;q.y+=dy*a}
   let impulse=((p.u-q.u)*dx+(p.v-q.v)*dy)*(fixed?1.74:.94)
   if(impulse<=0)continue
   p.u-=dx*impulse;p.v-=dy*impulse
   if(!fixed){
    q.u+=dx*impulse;q.v+=dy*impulse
    if(p!==s)hits.add(p.i)
    if(q!==s)hits.add(q.i)
   }
  }
  frames.push(b.map(p=>[p.i,+p.x.toFixed(2),+p.y.toFixed(2)]))
  if(!b.some(p=>p.u||p.v))break
 }
 g.lock=null
 const target=[...hits][0]
 if(!fallen.length&&hits.size===1){
  g.score[g.turn]++
  b=b.filter(p=>p!==s)
  g.lock=target;g.msg='یک امتیاز'
 }else{
  g.turn=1-g.turn;g.score[g.turn]+=fallen.length
  if(fallen.length)g.msg='سکه‌های افتاده برای حریف: '+fallen.length.toLocaleString('fa-IR')
  else if(!hits.size)g.msg='ضربهٔ ناموفق'
  else if(hits.size>1)g.msg='برخورد با چند سکه'
 }
 g.b=b;g.win=g.score.findIndex(n=>n>=6)
 g.frames=frames;g.seq++;g.ready=Date.now()+frames.length*10
}
function leave(p){
 let r=p.room
 rooms.delete(r.id)
 users.delete(p.key)
 r.closed=true
}
function api(a){
 let p=users.get(a.key)
 if(!p){
  if(!['create','join','random'].includes(a.op)||!Number.isInteger(a.hero)||a.hero<0||a.hero>21)return {error:'نشست پایان یافت'}
  let r
  if(a.op==='join'){
   r=rooms.get(a.code)
   if(!r||r.random||r.players.length!==1)return {error:'اتاق پیدا نشد یا پر است'}
  }else if(a.op==='random')r=[...rooms.values()].find(v=>v.random&&v.players.length===1)
  if(!r){
   let id
   do{id=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(id))
   r={id,random:a.op==='random',players:[],seq:0,round:0}
   rooms.set(id,r)
  }
  p={key:crypto.randomUUID(),room:r,hero:a.hero,seat:r.players.length}
  r.players.push(p);users.set(p.key,p)
  if(p.seat)start(r)
 }
 let r=p.room;p.last=Date.now()
 if(a.op==='leave'){leave(p);return {}}
 if(r.closed)return {error:'حریف از بازی خارج شد'}
 if(r.b&&Date.now()>=r.ready){
  if(a.op==='shot'&&r.win<0&&r.turn===p.seat&&a.seq===r.seq)shoot(r,a)
  if(a.op==='again'&&r.win>=0){p.again=true;if(r.players.every(v=>v.again))start(r)}
 }
 return {key:p.key,seat:p.seat,code:r.random?null:r.id,heroes:r.players.map(v=>v.hero),again:p.again,
 b:r.b,score:r.score,turn:r.turn,lock:r.lock,msg:r.msg,win:r.win,seq:r.seq,frames:a.seq===r.seq?undefined:r.frames}
}
function start(r){
 Object.assign(r,{b:board(),score:[0,0],lock:null,turn:r.round++%2,win:-1,msg:'شروع بازی',ready:0,frames:null,seq:r.seq+1})
 r.players.forEach(p=>p.again=false)
}
setInterval(()=>{for(let p of users.values())if(Date.now()-p.last>45000)leave(p)},5000).unref()
if(require.main===module)http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/Vazirmatn.woff2'){res.setHeader('Content-Type','font/woff2');return res.end(font)}
 if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
 let data=''
 req.on('data',v=>{data+=v;if(data.length>2048)req.destroy()})
 req.on('end',()=>{try{res.end(JSON.stringify(api(JSON.parse(data))))}catch{res.writeHead(400);res.end()}})
}).listen(process.env.PORT||3000,()=>console.log('تلنگر روی درگاه '+(process.env.PORT||3000)))
module.exports={api,shoot,board}
