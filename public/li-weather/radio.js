/* ---------- the live scanner: one WebSocket to an Rdio Scanner server, same as its own app uses. Tables copied from Piet Area Watch. ---------- */
const Radio=(()=>{
const GROUPS={
 riverhead:[[1,103,"Riverhead Police","P"],[1,105,"Riverhead Police car to car","P"],[1,10301,"Riverhead Fire and Rescue","F"],[1,10303,"Riverhead Ambulance","E"]],
 pct7:[[1,3711,"7th Precinct Police","P"],[51,2522,"Rocky Point Fire","F"],[5,3945,"Brookhaven Fire (5th Division scan)","F"],[1,85,"County fire dispatch (FRES)","F"]],
 shamp:[[7,2523,"Southampton Town Police","P"],[7,2524,"Southampton Police 967","P"],[7,2525,"Southampton Ambulance","E"],[7,2527,"Westhampton Ambulance","E"],[1,10401,"Southampton Fire 1","F"]]};
const RT={"riverhead":[40.9170,-72.6620,["riverhead"]],"calverton":[40.9210,-72.7640,["riverhead","pct7"]],"baiting hollow":[40.9540,-72.7300,["riverhead"]],"aquebogue":[40.9430,-72.6180,["riverhead"]],"jamesport":[40.9480,-72.5810,["riverhead"]],"wading river":[40.9490,-72.8380,["riverhead","pct7"]],"northville":[40.9650,-72.6530,["riverhead"]],
 "rocky point":[40.9540,-72.9380,["pct7"]],"sound beach":[40.9560,-72.9700,["pct7"]],"shoreham":[40.9570,-72.9050,["pct7"]],"manorville":[40.8650,-72.8010,["pct7","riverhead"]],"east yaphank":[40.8340,-72.8760,["pct7"]],"ridge":[40.8990,-72.8920,["pct7"]],
 "hampton bays":[40.8690,-72.5180,["shamp"]],"flanders":[40.8970,-72.6010,["shamp"]],"east quogue":[40.8490,-72.5800,["shamp"]],"quogue":[40.8090,-72.6090,["shamp"]],"westhampton":[40.8280,-72.6460,["shamp"]],"westhampton beach":[40.8030,-72.6430,["shamp"]]};
/* ---------- all of Suffolk County ----------
   Police areas: Suffolk County Police's own list of the places each precinct covers (suffolkpd.org, Neighborhood Watch contact sheet).
   Channels: the server's own list. Nothing here is guessed: a place that is not listed gets its town from the map search. */
const SUFF=[1,7,111,2,3,4,5,51,11];                     // the Suffolk County systems on suffolkscanner.com
const PCT={1:3111,2:3211,3:3311,4:3411,5:3511,6:3611,7:3711},ORD={1:"1st",2:"2nd",3:"3rd",4:"4th",5:"5th",6:"6th",7:"7th"};
const TW={babylon:{n:"Babylon",pc:[1],p:[],f:["111/11101","111/2503"]},huntington:{n:"Huntington",pc:[2],p:[],f:["2/2020"]},
 islip:{n:"Islip",pc:[3,5],p:[],f:["3/3000","1/10101"]},smithtown:{n:"Smithtown",pc:[4],p:[],f:["4/470675","4/460512","1/10151"]},
 brookhaven:{n:"Brookhaven",pc:[5,6,7],p:[],f:["5/3945"]},riverhead:{n:"Riverhead",pc:[],p:["1/103","1/105"],f:["1/10301","1/10303"]},
 southold:{n:"Southold",pc:[],p:["1/111"],f:["1/10351","1/10355"]},southampton:{n:"Southampton",pc:[],p:["7/2523","7/2524"],f:["7/2525","7/2527","1/10401"]},
 easthampton:{n:"East Hampton",pc:[],p:["1/40305"],f:["1/40909","1/10451","1/10453"]},shelterisland:{n:"Shelter Island",pc:[],p:[],f:[]}};
const WEST=["babylon","huntington","islip","smithtown","brookhaven"],FRES="1/85",OFF0={"1/85":1};
const VPD={"northport":["1/67"],"asharoken":["1/79"],"lloyd harbor":["1/69"],"huntington bay":["1/31"],"ocean beach":["1/59"],"southampton":["1/22001","1/22003","1/22005"],"sag harbor":["1/40605"],"east hampton":["1/40405"]};
const H={};
function hm(town,pct,list){list.split(",").forEach(n=>{n=n.trim().toLowerCase();if(!n)return;if(H[n]){if(pct&&!H[n][1].includes(pct))H[n][1].push(pct)}else H[n]=[town,pct?[pct]:[]]})}
hm("babylon",1,"Babylon,Copiague,Deer Park,East Farmingdale,Lindenhurst,North Amityville,North Lindenhurst,North Babylon,West Babylon,Wyandanch");
hm("huntington",2,"Centerport,Cold Spring Harbor,Commack,Dix Hills,East Half Hollow Hills,East Northport,Eatons Neck,Elwood,Fort Salonga,Greenlawn,Half Hollow Hills,Huntington,Huntington Station,Melville,Northport,South Huntington,West Hills,West Neck");
hm("islip",3,"Bay Shore,Brentwood,Brightwaters,Central Islip,East Islip,Great River,Islip,Islip Manor,Islip Terrace,West Islip,Islandia");
hm("smithtown",4,"Commack,Fort Salonga,Hauppauge,Kings Park,Nesconset,St. James,Smithtown,Village of the Branch");
hm("islip",4,"Islandia,Lakeland,Ronkonkoma");hm("brookhaven",4,"Lake Grove,Lake Ronkonkoma");
hm("islip",5,"Bayport,Bohemia,Holbrook,Oakdale,Sayville,West Sayville");
hm("brookhaven",5,"Blue Point,Brookhaven,East Patchogue,Holtsville,Medford,North Bellport,North Patchogue,Patchogue,Yaphank");
hm("brookhaven",6,"Belle Terre,Centereach,Coram,East Setauket,Farmingville,Holtsville,Medford,Middle Island,Miller Place,Mount Sinai,Old Field,Poquott,Port Jefferson,Port Jefferson Station,Selden,Setauket,South Setauket,Stony Brook,Terryville,Yaphank");
hm("brookhaven",7,"Center Moriches,Eastport,East Moriches,Mastic,Mastic Beach,Middle Island,Moriches,Shirley,South Haven,Upton,Yaphank");
hm("huntington",0,"Asharoken,Lloyd Harbor,Huntington Bay");hm("islip",0,"Ocean Beach");
hm("riverhead",0,"South Jamesport");
hm("southold",0,"Southold,Greenport,Mattituck,Cutchogue,Peconic,Orient,East Marion,New Suffolk,Laurel,Fishers Island");
hm("southampton",0,"Southampton,Riverside,Northampton,Remsenburg,Speonk,Quiogue,Water Mill,Bridgehampton,Sagaponack,Sag Harbor,Noyack,North Sea,Shinnecock Hills,Tuckahoe,North Haven");
hm("easthampton",0,"East Hampton,Amagansett,Montauk,Springs,Wainscott,Napeague");
hm("shelterisland",0,"Shelter Island,Shelter Island Heights,Dering Harbor");
function kindOf(t,sl){const tg=String(t.tag||"").toLowerCase(),s=[t.tag,t.group,t.name,t.label].join(" ").toLowerCase();
 if(/ems|hospital/.test(tg))return"E";if(/fire/.test(tg))return"F";if(/law/.test(tg))return"P";
 if(/\b(ems|ambulance|amb|medic|rescue squad|first aid|vac)\b/.test(s))return"E";if(/\b(fire|fd|firecom)\b/.test(s))return"F";if(/\b(police|pd|law|sheriff|precinct|pct|trooper|public safety|ps)\b/.test(s))return"P";
 if(/^division/i.test(String(sl||"")))return"F";return"O"}
const NOPRE=/^(suffolk|miscellaneous|interop|county police|county fire|medcom|fire (west|central|east)|new york state|sheriff|county services|county transit|radio techs|other law enforcement)$/i;
function nice(g){let n=String(g.name||g.label||("Channel "+g.id)).trim();const lb=String(g.label||"").trim(),grp=String(g.group||"").trim();
 if(/^fire (west|central|east)$/i.test(grp)&&/^[a-z .]+ \d+$/i.test(n))return n.replace(/ (\d+)$/," Fire $1");
 if(lb.length>n.length&&lb.toLowerCase().includes(n.toLowerCase()))n=lb;
 if(grp&&!NOPRE.test(grp)){const w=grp.replace(/\(.*?\)/g,"").trim().split(/\s+/)[0].toLowerCase();if(w&&!n.toLowerCase().includes(w))n=grp+" "+n}
 return n}
const SKIPTAG=/transport|public works|schools|security|hospital|interop/i;
function nameMatch(name){const rx=new RegExp("(^|[^a-z])"+String(name).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"([^a-z]|$)");
 return Object.keys(IDX).filter(id=>{const c=IDX[id];return SUFF.includes(c.s)&&!SKIPTAG.test(c.tg)&&rx.test(c.hay2)})}
function bytesOf(a){if(!a)return null;if(a.data){return (Array.isArray(a.data)||ArrayBuffer.isView(a.data))&&a.data.length<=12e6?new Uint8Array(a.data):null}if(typeof a==="string"){if(a.length>16e6)return null;try{const b=atob(a),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}catch(e){return null}}return null}
function cleanCfg(d){if(!d||!Array.isArray(d.systems))return null;const S=v=>String(v==null?"":v).slice(0,160),ID=v=>typeof v==="number"&&isFinite(v)?v:String(v==null?"":v).slice(0,40);
 return Object.assign({},d,{systems:d.systems.slice(0,400).filter(s=>s&&typeof s==="object").map(s=>Object.assign({},s,{id:ID(s.id),label:S(s.label),
  talkgroups:(Array.isArray(s.talkgroups)?s.talkgroups:[]).slice(0,5000).filter(g=>g&&typeof g==="object").map(g=>Object.assign({},g,{id:ID(g.id),label:S(g.label),name:S(g.name),group:S(g.group),tag:S(g.tag)}))}))})}
const SILENT="data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
let IDX={},cfg=null,ws=null,run=false,q=[],cur=null,url=null,tries=0,tm=0,ACT={},places=[],cb=()=>{};const au=new Audio();
const KN={P:"Police",F:"Fire",E:"Ambulance",O:"Radio"};
const zoneOf={riverhead:{n:"Riverhead Town Police",c:"#ff6b57"},pct7:{n:"Suffolk Police 7th Precinct",c:"#b6f0dc"},shamp:{n:"Southampton Town Police",c:"#ffe08a"}};
function idsFor(name){const k=String(name).toLowerCase(),o=[],add=i=>{if(i&&!o.includes(i)&&i!==FRES)o.push(i)};
 if(RT[k]){RT[k][2].forEach(g=>GROUPS[g].forEach(([s,t])=>add(s+"/"+t)));return o}
 if(H[k]){const[town,pc]=H[k],tw=TW[town];(pc.length?pc:tw.pc).forEach(p=>add("1/"+PCT[p]));tw.p.forEach(add);(VPD[k]||[]).forEach(add);nameMatch(k).forEach(add);tw.f.forEach(add)}
 return o}
const preName={};for(const g in GROUPS)GROUPS[g].forEach(([s,t,n,k])=>{preName[s+"/"+t]={n,k}});for(const p in PCT)preName["1/"+PCT[p]]={n:ORD[p]+" Precinct Police",k:"P"};
const info=id=>preName[id]||IDX[id]||{n:"Radio call",k:"O"};
const match=c=>[c.talkgroup].concat(c.patches||[]).map(g=>c.system+"/"+g).find(i=>ACT[i]);
function calc(){ACT={};places.forEach(p=>idsFor(p).forEach(i=>{ACT[i]=1}))}
function state(s,extra){cb(Object.assign({s,run,channels:Object.keys(ACT).length},extra||{}))}
function lfm(){if(!ws||ws.readyState!==1||!cfg)return;const m={};cfg.systems.forEach(s=>{m[s.id]={};(s.talkgroups||[]).forEach(g=>{m[s.id][g.id]=!!(run&&ACT[s.id+"/"+g.id])})});try{ws.send(JSON.stringify(["LFM",m]))}catch(e){}}
function shut(){clearTimeout(tm);const w=ws;ws=null;if(w){w.onclose=w.onmessage=null;try{w.close()}catch(e){}}}
function open(){shut();state("connecting");let w;try{w=new WebSocket(CLIENT.radioHost)}catch(e){return retry()}ws=w;
 w.onopen=()=>{try{w.send('["CFG"]')}catch(e){}};
 w.onmessage=e=>{if(w!==ws||typeof e.data!=="string"||e.data.length>4e7)return;let x;try{x=JSON.parse(e.data)}catch(_){return}if(!Array.isArray(x))return;
  if(x[0]==="CFG"){const d=cleanCfg(x[1]);if(!d)return;cfg=d;tries=0;IDX={};d.systems.forEach(s=>(s.talkgroups||[]).forEach(g=>{IDX[s.id+"/"+g.id]={s:s.id,n:nice(g),k:kindOf(g,s.label),tg:String(g.tag||""),hay2:[g.label,g.name,g.group].join(" ").toLowerCase()}}));calc();lfm();state(Object.keys(ACT).length?"waiting":"none")}
  else if(x[0]==="CAL"&&x[1]&&x[1].audio&&run&&match(x[1])){q.push(x[1]);if(q.length>30)q.shift();next()}
  else if(x[0]==="MAX")state("full")};
 w.onclose=()=>{if(w===ws){ws=null;retry()}}}
function retry(){if(!run)return;state("lost");tm=setTimeout(open,Math.min(30000,2000*2**tries++))}
function next(){if(cur)return;q=q.filter(match);const c=q.shift();if(!c)return;const b=bytesOf(c.audio);if(!b)return next();cur=c;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([b],{type:c.audioType||"audio/mp4"}));au.src=url;const i=info(match(c));
 state("call",{title:i.n,kind:KN[i.k]||"Radio",at:new Date(c.dateTime||Date.now())});const p=au.play();if(p)p.catch(e=>{if(e&&e.name==="NotAllowedError")state("blocked");else end()})}
function end(){cur=null;state("waiting");next()}
au.onended=()=>{if(cur)end()};au.onerror=()=>{if(cur)end()};
return{towns:RT,zoneOf,known:n=>!!(RT[String(n).toLowerCase()]||H[String(n).toLowerCase()]),on:f=>{cb=f},
 setPlaces(a){places=a.slice();calc();q=[];if(cur&&!match(cur)){au.pause();cur=null}if(run){lfm();state(Object.keys(ACT).length?"waiting":"none")}else state("off")},
 start(){if(run)return;run=true;try{au.src=SILENT;const p=au.play();if(p)p.catch(()=>{})}catch(e){}open()},
 stop(){run=false;q=[];cur=null;try{au.pause()}catch(e){}shut();state("off")},get running(){return run}}})();
