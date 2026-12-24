const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const page=path.join(__dirname,'index.html'),db=path.join(__dirname,'worlds.json');
let worlds={};try{worlds=JSON.parse(fs.readFileSync(db))}catch(e){}
let dirty=false;const own=db+'.owners';let owners={};try{owners=JSON.parse(fs.readFileSync(own))}catch(e){}
const locked=ws=>!!owners[ws.world]&&owners[ws.world]!==ws.key;
const tell=w=>{for(const c of wss.clients)if(c.world===w)send(c,{t:'lock',on:locked(c)})};setInterval(()=>{if(dirty){fs.writeFileSync(db,JSON.stringify(worlds));dirty=false}},5000);
const server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(r)});
const wss=new WebSocketServer({server,maxPayload:100000});let nextId=1;
const send=(ws,o)=>ws.readyState===1&&ws.send(JSON.stringify(o));
const others=(ws,o)=>{for(const c of wss.clients)if(c!==ws&&c.world===ws.world)send(c,o)};
wss.on('connection',ws=>{
  ws.id=nextId++;
  ws.on('message',raw=>{let d;try{d=JSON.parse(raw)}catch(e){return}if(!d)return;
    if(d.t==='join'){if(ws.world)others(ws,{t:'left',id:ws.id});
      ws.world='w:'+String(d.world).slice(0,18);ws.nick=String(d.name).slice(0,16);ws.key=String(d.key||ws.id).slice(0,40);send(ws,{t:'lock',on:locked(ws)});
      if(worlds[ws.world])send(ws,{t:'map',map:worlds[ws.world]});
      else if(typeof d.map==='string'&&d.map.length<60000){worlds[ws.world]=d.map;dirty=true}
      return}
    if(!ws.world)return;
    if(d.t==='p')others(ws,{t:'p',id:ws.id,name:ws.nick,x:+d.x,y:+d.y});
    if(d.t==='c')others(ws,{t:'c',name:ws.nick,text:String(d.text).slice(0,80)});
    const m=worlds[ws.world];
    if(d.t==='b'&&m&&Number.isInteger(d.i)&&d.i>=0&&d.i<m.length&&[0,1,2,3,12,13,14].includes(d.v)){
      const old=m.charCodeAt(d.i)-48;if(locked(ws)){send(ws,{t:'b',i:d.i,v:old});return}
      if(d.v===12&&!owners[ws.world]){owners[ws.world]=ws.key;fs.writeFileSync(own,JSON.stringify(owners));tell(ws.world)}
      else if(old===12&&d.v!==12&&!m.split('').some((c,i)=>i!==d.i&&c==='<')){delete owners[ws.world];fs.writeFileSync(own,JSON.stringify(owners));tell(ws.world)}
      worlds[ws.world]=m.slice(0,d.i)+String.fromCharCode(48+d.v)+m.slice(d.i+1);dirty=true;others(ws,{t:'b',i:d.i,v:d.v})}
  });
  ws.on('close',()=>others(ws,{t:'left',id:ws.id}));
});
server.listen(process.env.PORT||3000,()=>console.log('Toprakhane hazır'));
