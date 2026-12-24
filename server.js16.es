const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const page=path.join(__dirname,'index.html'),db=path.join(__dirname,'worlds.json');
let worlds={};try{worlds=JSON.parse(fs.readFileSync(db))}catch(e){}
let dirty=false;setInterval(()=>{if(dirty){fs.writeFileSync(db,JSON.stringify(worlds));dirty=false}},5000);
const server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(r)});
const wss=new WebSocketServer({server,maxPayload:100000});let nextId=1;
const send=(ws,o)=>ws.readyState===1&&ws.send(JSON.stringify(o));
const others=(ws,o)=>{for(const c of wss.clients)if(c!==ws&&c.world===ws.world)send(c,o)};
wss.on('connection',ws=>{
  ws.id=nextId++;
  ws.on('message',raw=>{let d;try{d=JSON.parse(raw)}catch(e){return}if(!d)return;
    if(d.t==='join'){if(ws.world)others(ws,{t:'left',id:ws.id});
      ws.world='w:'+String(d.world).slice(0,18);ws.nick=String(d.name).slice(0,16);
      if(worlds[ws.world])send(ws,{t:'map',map:worlds[ws.world]});
      else if(typeof d.map==='string'&&d.map.length<60000){worlds[ws.world]=d.map;dirty=true}
      return}
    if(!ws.world)return;
    if(d.t==='p')others(ws,{t:'p',id:ws.id,name:ws.nick,x:+d.x,y:+d.y});
    if(d.t==='c')others(ws,{t:'c',name:ws.nick,text:String(d.text).slice(0,80)});
    const m=worlds[ws.world];
    if(d.t==='b'&&m&&Number.isInteger(d.i)&&d.i>=0&&d.i<m.length&&[0,1,2,3,12,13,14].includes(d.v)){
      worlds[ws.world]=m.slice(0,d.i)+String.fromCharCode(48+d.v)+m.slice(d.i+1);dirty=true;others(ws,{t:'b',i:d.i,v:d.v})}
  });
  ws.on('close',()=>others(ws,{t:'left',id:ws.id}));
});
server.listen(process.env.PORT||3000,()=>console.log('Toprakhane hazır'));
