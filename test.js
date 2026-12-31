const assert=require('node:assert/strict')
const {shoot}=require('./server')
const g={b:[0,70,240].map((x,i)=>({x,y:0,i,r:18,u:0,v:0})),turn:0,score:[0,0],seq:0}
shoot(g,{i:0,x:50,y:0})
assert.equal(g.lock,1)
assert.equal(g.score[0],1)
async function test(){
 const send=async a=>(await fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/',{method:'POST',body:JSON.stringify({hero:21,...a})})).json()
 for(const op of ['create','random']){
 let a=await send({op}),b=await send({op:op==='create'?'join':op,code:a.code})
 assert.equal(b.seat,1)
 let shot={op:'shot',seq:b.seq,i:0,x:80,y:10}
 assert.equal((await send({...shot,key:b.key})).seq,b.seq)
 let next=await send({...shot,key:a.key})
 assert.equal(next.seq,b.seq+1)
 assert.deepEqual((await send({key:b.key})).b,next.b)
 await send({op:'leave',key:a.key})
 console.log(op,'passed')
 }
}
test()
for(let j=0;j<500;j++){
 const b=require('./server').board()
 for(let p of b)for(let q of b)if(p!==q)assert(Math.hypot(p.x-q.x,p.y-q.y)>p.r+q.r+20)
}
const page=require('fs').readFileSync(__dirname+'/index.html','utf8')
const script=page.split('<script>')[1].split('</script>')[0]
new Function(script)
const point=new Function('stage',script.slice(script.indexOf('function point'),script.indexOf('stage.onpointerdown'))+';return point')({getBoundingClientRect:()=>({left:10,top:20,width:320,height:320})})
for(let x=-300;x<=300;x+=20)for(let y=-300;y<=300;y+=20){
 assert.deepEqual(point({clientX:170+x/2,clientY:180+y/2}),[x,y])
}
function practice(power,lock=null){
 const match={b:[0,70,240].map((x,i)=>({x,y:0,i,r:18,u:0,v:0})),lock,turn:0,score:[0,0],seq:0}
 shoot(match,{i:0,x:power,y:0})
 return match
}
for(const power of [45,75]){
 const hit=practice(power)
 assert.deepEqual(hit.score,[1,0])
 assert.equal(hit.turn,0)
}
const second=practice(60,0)
assert.equal(second.turn,0)
assert.equal(second.lock,1)
assert.equal(practice(10).turn,1)
const result=new Function(script.slice(script.indexOf('function showResult'),script.indexOf('function render'))+';return showResult')()
const box={}
for(const seat of [0,1]){
 result(box,seat,seat)
 assert.equal(box.className,'won')
 result(box,1-seat,seat)
 assert.equal(box.className,'lost')
 result(box,-1,seat)
 assert(box.hidden)
}
