/* ---------- shared screen logic ---------- */
S.towns=[{n:"Riverhead",lat:TOWNS.Riverhead[0],lon:TOWNS.Riverhead[1]}];
const TITLE=s=>String(s).replace(/(^|[\s-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
function townByName(n){const k=Object.keys(TOWNS).find(x=>x.toLowerCase()===String(n).toLowerCase());return k?{n:k,lat:TOWNS[k][0],lon:TOWNS[k][1]}:null}
let toastT=0;function toast(t){const e=$("#toast");e.textContent=t;e.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove("show"),3800)}

/* weather signs: flat, one weight, white with one warm accent */
const CL="M17 47h29a10.5 10.5 0 0 0 1.6-20.9A15 15 0 0 0 19 23.6 12 12 0 0 0 17 47z";
function glyph(kind,day){const cl=(t,o)=>`<path d="${CL}" fill="#fff" ${o?`fill-opacity="${o}"`:""} transform="${t||""}"/>`,
 sun=(x,y,r)=>{let s="";for(let i=0;i<8;i++){const a=i*Math.PI/4;s+=`M${(x+Math.cos(a)*(r+4)).toFixed(1)} ${(y+Math.sin(a)*(r+4)).toFixed(1)}L${(x+Math.cos(a)*(r+9)).toFixed(1)} ${(y+Math.sin(a)*(r+9)).toFixed(1)}`}return`<circle cx="${x}" cy="${y}" r="${r}" fill="#ff8a5c"/><path d="${s}" stroke="#ff8a5c" stroke-width="3.2" stroke-linecap="round"/>`},
 moon=(x,y,k)=>`<path transform="translate(${x} ${y}) scale(${k})" d="M22 2a20 20 0 1 0 20 27A17 17 0 0 1 22 2z" fill="#fff3dc"/>`,up='translate(0 -7)';
 const B={clear:day?sun(32,32,12):moon(10,11,1),partly:(day?sun(42,22,9):moon(33,2,.6))+cl("translate(-5 8) scale(.95)"),cloudy:cl("translate(14 -7) scale(.8)",.5)+cl("translate(-4 6)"),
  rain:cl(up)+'<path d="M22 47l-3 9M32 47l-3 9M42 47l-3 9" stroke="#a9ecdd" stroke-width="3.6" stroke-linecap="round"/>',
  storm:cl(up)+'<path d="M35 38l-9 13h7l-3 10 11-14h-7l4-9z" fill="#ff8a5c"/>',
  snow:cl(up)+'<path d="M21 48v8M17.5 50l7 4M24.5 50l-7 4M40 48v8M36.500 50l7 4M43.500 50l-7 4" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>',
  fog:cl("translate(3 -9) scale(.9)",.8)+'<path d="M12 45h40M18 52h34M12 59h28" stroke="#fff" stroke-width="3.200" stroke-linecap="round"/>',
  wind:'<path d="M8 24h30a7 7 0 1 0-7-7M8 34h42a7 7 0 1 1-7 7M8 44h22" fill="none" stroke="#fff" stroke-width="3.800" stroke-linecap="round"/>'};
 return`<svg viewBox="0 0 64 64" aria-hidden="true">${B[kind]||B.partly}</svg>`}

/* ---------- words made from the live forecast ---------- */
function outlook(){const H=(S.hourly&&S.hourly.properties.periods)||[],now=Date.now();
 const h=H.filter(p=>new Date(p.endTime)>now).slice(0,48).map(p=>({t:new Date(p.startTime),pop:(p.probabilityOfPrecipitation&&p.probabilityOfPrecipitation.value)||0,x:String(p.shortForecast||"").toLowerCase(),temp:p.temperature}));
 if(!h.length)return null;const key=dayKey(new Date()),tom=dayKey(new Date(now+864e5)),when=d=>{const k=dayKey(d),t=hr12(d);return k===key?"around "+t:k===tom?"tomorrow around "+t:dowL(d)+" around "+t};
 const wet=x=>x.pop>=45,i0=h.findIndex(wet);if(i0<0){const m=h.reduce((a,b)=>b.pop>a.pop?b:a,h[0]);return{wet:false,head:"Dry for the next "+h.length+" hours",text:m.pop>=15?"Best chance of anything is "+m.pop+"%, "+when(m.t)+".":"Nothing falling in the hourly forecast.",h}}
 let gap=0,i1=i0;for(let i=i0;i<h.length&&gap<3;i++){if(wet(h[i])){i1=i;gap=0}else gap++}
 const run=h.slice(i0,i1+1),t=run.map(x=>x.x).join(" "),hasS=/snow|flurr/.test(t),hasR=/rain|shower|drizzle/.test(t),name=/freezing|sleet|ice/.test(t)?"Ice and mix":hasS&&hasR?"Rain and snow":hasS?"Snow":/thunder/.test(t)?"Storms":"Rain",v=/s$|and/.test(name)?"":"s",pk=run.reduce((a,b)=>b.pop>a.pop?b:a,run[0]),end=i1+1<h.length?h[i1+1].t:null;
 return{wet:true,head:i0===0?name+" likely now":name+" start"+v+" "+when(h[i0].t),text:"Peak chance "+pk.pop+"% "+when(pk.t)+(end?", done "+when(end):", lasting past the next two days")+".",h}}
function twoLows(){const p=(S.daily&&S.daily.properties.periods)||[];return p.slice(0,2).map(x=>({n:x.name==="x"?(x.isDaytime?"Day":"Night"):x.name,t:x.temperature,d:x.isDaytime}))}

const AREA_Z="NYZ078,NYZ079,NYZ080,NYZ081,NYZ176,NYZ177,NYZ178,NYZ179,ANZ332,ANZ335,ANZ338,ANZ340,ANZ345,ANZ350,ANZ353,ANZ355";let AL=[];
async function loadAlerts(){try{const j=await J("https://api.weather.gov/alerts/active?zone="+AREA_Z,90000);AL=(j.features||[]).map(f=>f.properties).filter(p=>p&&p.status==="Actual")}catch(e){AL=null}paintAlerts()}
const ACOL=e=>/Tornado|Flash Flood|Hurricane|Blizzard/.test(e)?"#e0162b":/Warning/.test(e)?"#e8442a":/Watch/.test(e)?"#d9731a":"#2f7f78";
function paintAlerts(){const here=(S.alerts||[]).map(f=>f.properties).filter(Boolean),m=new Map();here.forEach(p=>m.set(p.event,{p,here:true}));(AL||[]).forEach(p=>{if(!m.has(p.event)){const u=((p.geocode||{}).UGC||[]);m.set(p.event,{p,here:false,sea:u.length&&u.every(z=>z[0]==="A")})}});
 const rank=e=>/Warning/.test(e)?0:/Watch/.test(e)?1:2,L=[...m.values()].sort((a,b)=>(b.here-a.here)||rank(a.p.event)-rank(b.p.event));
 $$(".alerts").forEach(box=>{box.replaceChildren();if(!L.length){const d=el("div","calm");d.append(el("i"),document.createTextNode(AL===null?"Alerts are not loading right now. Check weather.gov.":"No weather alerts on Long Island"));box.append(d);return}
  L.slice(0,3).forEach(({p,here,sea})=>{const d=el("details","alert"),s=el("summary");d.style.setProperty("--a",ACOL(p.event));s.append(el("b",null,p.event),el("span",null,(here?S.town:sea?"On the water":"Part of Long Island")+(p.ends||p.expires?", until "+fmtT(new Date(p.ends||p.expires),{weekday:"short",hour:"numeric"}):"")));
   const b=el("div");b.append(el("p",null,String(p.description||p.headline||"").replace(/\n(?!\n)/g," ").slice(0,700)),el("small",null,"Official alert, National Weather Service"));d.append(s,b);box.append(d)})})}

/* ---------- live cameras: only ones that really send a picture ---------- */
/* 0 = not usable (black, or the lower part is one line smeared down), 1 = very dark, 2 = good */
function picGrade(im){try{const c=mkCanvas(40),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0,40,40);const d=g.getImageData(0,0,40,40).data,L=(x,y)=>{const i=(y*40+x)*4;return(d[i]+d[i+1]+d[i+2])/3};let sum=0,k=0,smear=0;
 for(let y=5;y<40;y++)for(let x=0;x<40;x++){const v=L(x,y);sum+=v;if(v<24)k++}for(let y=27;y<37;y++){let df=0;for(let x=0;x<40;x++)df+=Math.abs(L(x,y)-L(x,y+1));if(df/40<1.1)smear++}
 const mean=sum/1400;if(k>1400*.9||(smear>=5&&mean>12))return 0;return mean<42?1:2}catch(e){return 2}}
function camImg(c){return new Promise(ok=>{const src=c.p||(isStill(c)?c.u:"");if(!src)return ok(null);const go=cors=>{const im=new Image();if(cors)im.crossOrigin="anonymous";im.decoding="async";im.alt="";im.onload=()=>{const q=cors?picGrade(im):2;im.grade=q;ok(q?im:null)};im.onerror=()=>cors?go(false):ok(null);im.src=stamp(src)};go(true);setTimeout(()=>ok(null),30000)})}
let camTok=0;async function fillCams(){const my=++camTok,boxes=$$("[data-cams]");if(!boxes.length)return;if(!RC.list.length){if(RC.bad&&performance.now()>26000)boxes.forEach(b=>b.replaceChildren(el("p","soft","The state's road cameras are not answering. Trying again shortly.")));return}
 const want=Math.max(...boxes.map(b=>+b.dataset.cams+ +(b.dataset.from||0))),near=nearCams(want*3,40),found=[];let left=near.length,last="";
 const show=()=>{if(my!==camTok)return;const got=found.slice().sort((a,b)=>b.im.grade-a.im.grade||a.x.d-b.x.d).slice(0,want),key=got.map(o=>o.x.c.id).join();if(key===last)return;last=key;drawTiles(boxes,got,!left)};
 near.forEach(x=>camImg(x.c).then(im=>{left--;if(im)found.push({x,im});if(!left||found.length===want||(found.length>want&&im&&im.grade>1))show()}));if(!left)drawTiles(boxes,[],true)}
function drawTiles(boxes,got,done){if(!got.length){if(done)boxes.forEach(b=>{if(!b.children.length)b.append(el("p","soft","No road camera near "+S.town+" is sending a picture right now."))});return}
 boxes.forEach(b=>{b.replaceChildren();const from=+(b.dataset.from||0);got.slice(from,from+ +b.dataset.cams).forEach(({x,im})=>{const t=el("button","cam"),p=el("span","shot");t.type="button";const i=im.cloneNode();p.append(i,el("span","live","LIVE"),el("span","wmk","Piets Technology Solutions"));t.append(p,el("b",null,x.c.n),el("small",null,fmtMi(x.d)+" from "+S.town));t.setAttribute("aria-label","Watch live: "+x.c.n);t.onclick=()=>openCam(x.c.id);b.append(t)});})}
/* an opened camera always says where it is, what the weather is there and which radio covers it */
const _open=openCam;openCam=function(id){_open(id);const c=RC.byId[id],box=$("#camMore");if(!c||!box)return;const f=nowFacts(),near=Object.keys(TOWNS).map(n=>({n,d:miles(c.lat,c.lon,TOWNS[n][0],TOWNS[n][1])})).sort((a,b)=>a.d-b.d)[0];box.replaceChildren();
 const r=el("div","cfacts"),add=(k,v)=>{const d=el("div");d.append(el("small",null,k),el("b",null,v));r.append(d)};if(f.temp!=null)add(S.town+" now",f.temp+"\u00B0 "+f.cond);if(f.wind!=null)add("Wind",f.wind?(f.dir+" "+f.wind+" mph"):"Calm");add("Closest town",near&&near.d<12?near.n+", "+fmtMi(near.d):fmtMi(miles(S.lat,S.lon,c.lat,c.lon))+" from "+S.town);box.append(r);
 if(CLIENT.radio&&near&&near.d<7){const b=el("button","btn","Hear "+near.n+" live");b.type="button";b.onclick=()=>{closeCam();pickTowns([townByName(near.n)],{listen:true})};box.append(b)}
 const more=el("div","cmini");RC.list.filter(x=>x.id!==id).map(x=>({x,d:miles(c.lat,c.lon,x.lat,x.lon)})).sort((a,b)=>a.d-b.d).slice(0,8).forEach(async o=>{const im=await camImg(o.x);if(!im||more.children.length>2||$("#cam").hidden)return;const t=el("button","cam"),p=el("span","shot");t.type="button";p.append(im);t.append(p,el("b",null,o.x.n));t.onclick=()=>openCam(o.x.id);more.append(t)});box.append(more)};

/* ---------- the scanner ---------- */
const placeWord=()=>S.towns.length>3?S.towns.length+" towns":S.towns.map(t=>t.n).join(", ");
function radioUI(st){const on=!!st.run;document.body.classList.toggle("listening",on);$$("[data-listen]").forEach(b=>{b.textContent=on?"Stop":"Listen live";b.setAttribute("aria-pressed",on)});
 const t={off:st.channels?"Police, fire and ambulance for "+placeWord():"No scanner feed for "+placeWord()+" yet",connecting:"Connecting to the radio",waiting:"Live. Waiting for the next call in "+placeWord(),none:"No scanner feed for "+placeWord()+" yet",lost:"Lost the radio. Reconnecting",full:"The radio server is full. Try again in a minute",blocked:"Tap Stop, then Listen live, to allow sound",call:st.title}[st.s];
 $$("[data-radio]").forEach(n=>{n.textContent=t||""});$$("[data-radio2]").forEach(n=>{n.textContent=st.s==="call"?st.kind+", "+hm12(st.at):""});document.body.classList.toggle("oncall",st.s==="call")}
function listen(){if(Radio.running)return Radio.stop();if(!S.towns.some(t=>Radio.known(t.n)))return toast("No scanner feed for "+placeWord()+" yet. Try a Suffolk town.");Radio.start();if(!W.on.areas){W.on.areas=true;applyLayers()}}

/* ---------- towns: one, or several ---------- */
function pickTowns(list,o){list=list.filter(Boolean);if(!list.length)return;S.towns=list;store.set("towns",list);const t=list[0];S.town=t.n;S.lat=t.lat;S.lon=t.lon;paintTowns();Radio.setPlaces(list.map(x=>x.n));if(o&&o.listen&&!Radio.running)listen();drawTown();drawAreas();if(W.explore&&W.map)W.map.easeTo({center:[t.lon,t.lat],zoom:11.4,duration:calm?0:1600});else fly(1700);load()}
function paintTowns(){$$("[data-towns]").forEach(box=>{box.replaceChildren();S.towns.slice(0,6).forEach((t,i)=>{const c=el("span","town"+(i?"":" on")),b=el("button",null,t.n);b.type="button";b.onclick=()=>pickTowns([t].concat(S.towns.filter(x=>x!==t)));c.append(b);if(S.towns.length>1){const x=el("button","x","\u00D7");x.type="button";x.setAttribute("aria-label","Remove "+t.n);x.onclick=()=>pickTowns(S.towns.filter(y=>y!==t));c.append(x)}box.append(c)});
  if(S.towns.length>6)box.append(el("span","town more","+"+(S.towns.length-6)));const a=el("button","town all",S.towns.length>=19?"Just Riverhead":"East End and North Shore");a.type="button";a.onclick=()=>S.towns.length>=19?pickTowns([townByName("Riverhead")]):pickTowns(Object.keys(TOWNS).map(townByName));box.append(a)})}
async function geo(q){const j=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&viewbox=-74.05,41.25,-71.8,40.5&bounded=1&q="+encodeURIComponent(q)).then(r=>r.json());return(Array.isArray(j)?j:[]).filter(x=>isFinite(+x.lat)&&/boundary|place/.test(x.category||"")).map(x=>({n:String(x.name||q).replace(/^(Town|City|Village) of /,"").slice(0,40),lat:+x.lat,lon:+x.lon}))}
function searchBox(inp){const list=inp.parentNode.querySelector(".tlist"),all=Object.keys(TOWNS);let tm=0,tok=0,items=[];
 const parts=()=>inp.value.split(",").map(s=>s.trim()).filter(Boolean);
 const draw=a=>{items=a;list.replaceChildren();a.forEach(t=>{const r=el("div","opt"),b=el("button",null,t.n),p=el("button","add","+ Add");b.type=p.type="button";b.onclick=()=>{done();pickTowns([t])};p.onclick=()=>{done();pickTowns(S.towns.filter(x=>x.n!==t.n).concat(t))};r.append(b,p);list.append(r)});list.hidden=!a.length};
 const done=()=>{inp.value="";list.hidden=true;inp.blur()};
 inp.addEventListener("input",()=>{clearTimeout(tm);const q=(parts().pop()||"").toLowerCase(),my=++tok;if(!q)return draw([]);const a=all.filter(n=>n.toLowerCase().startsWith(q)).map(townByName);draw(a.slice(0,5));if(q.length>2)tm=setTimeout(()=>geo(q).then(m=>{if(my===tok)draw(a.concat(m.filter(x=>!a.some(y=>y.n===x.n))).slice(0,6))}).catch(()=>{}),350)});
 inp.addEventListener("keydown",async e=>{if(e.key==="Escape")return done();if(e.key!=="Enter")return;e.preventDefault();clearTimeout(tm);tok++;const p=parts();if(!p.length)return;if(p.length===1&&items[0]){const t=items[0];done();return pickTowns([t])}
  const got=[];for(const q of p){let t=townByName(q);if(!t)try{t=(await geo(q))[0]}catch(_){}if(t)got.push(t);else toast("No Long Island town called "+q)}if(got.length){done();pickTowns(got)}});
 document.addEventListener("click",e=>{if(!inp.parentNode.contains(e.target))list.hidden=true})}

/* ---------- paint ---------- */
function paint(){const f=nowFacts(),o=outlook(),tw=twoLows(),set=(k,v)=>$$('[data-f="'+k+'"]').forEach(n=>{n.textContent=v==null?"":v});
 set("town",S.town);set("temp",f.temp!=null?f.temp+"\u00B0":"--");set("cond",f.cond||(S.err?"Live weather is not answering. Trying again.":""));set("feels",f.feels!=null?"Feels like "+f.feels+"\u00B0":"");$$('[data-f="next"]').forEach(n=>{n.replaceChildren(...tw.map(x=>el("span","nx",x.n+" "+x.t+"\u00B0")))});
 set("wind",f.wind==null?"--":f.wind?f.wind+" mph "+(f.dir||""):"Calm");set("gust",f.gust?"Gusts "+f.gust:"");set("hum",f.hum!=null?f.hum+"%":"--");set("dew",f.dew!=null?f.dew+"\u00B0":"--");set("pres",f.pres||"--");set("vis",f.vis?f.vis+" mi":"--");set("rise",S.sun?hm12(S.sun.rise):"--");set("set",S.sun?hm12(S.sun.set):"--");
 set("seen",f.at?"Measured "+hm12(f.at)+", "+String(f.station||"").replace(/^(.*?), /,(m,a)=>a+", "):"");set("head",o?o.head:"");set("headtext",o?o.text:"");$$("[data-g]").forEach(n=>{n.innerHTML=glyph(S.kind,S.day)});
 const H=((S.hourly&&S.hourly.properties.periods)||[]).filter(p=>new Date(p.endTime)>Date.now());
 $$("[data-hours]").forEach(b=>{b.replaceChildren();H.slice(0,+b.dataset.hours).forEach((p,i)=>{const d=el("div","hour"),g=el("span","g"),pop=(p.probabilityOfPrecipitation&&p.probabilityOfPrecipitation.value)||0;g.innerHTML=glyph(kindOf(p.shortForecast),p.isDaytime);d.title=p.shortForecast;d.append(el("small",null,i?hr12(new Date(p.startTime)):"Now"),g,el("b",null,(!i&&f.temp!=null?f.temp:p.temperature)+"\u00B0"),el("em",null,pop>=10?pop+"%":""));b.append(d)})});
 $$("[data-wet]").forEach(b=>{b.replaceChildren();if(!o)return;o.h.slice(0,36).forEach((x,i)=>{const d=el("i");d.style.setProperty("--h",Math.max(3,x.pop)+"%");d.title=dow(x.t)+" "+hr12(x.t)+": "+x.pop+"%";if(x.pop>=45)d.className="w";if(i%9===0)d.dataset.t=i?hr12(x.t):"Now";b.append(d)})});
 $$("[data-days]").forEach(b=>{b.replaceChildren();const P=(S.daily&&S.daily.properties.periods)||[],R=[];for(let i=0;i<P.length;i++){const p=P[i];if(p.isDaytime){const n=P[i+1];R.push({n:i?dow(new Date(p.startTime)):"Today",x:p.shortForecast,hi:p.temperature,lo:n?n.temperature:null,pop:Math.max(pp(p),n?pp(n):0),d:true});i++}else R.push({n:"Tonight",x:p.shortForecast,hi:null,lo:p.temperature,pop:pp(p),d:false})}
  const V=R.flatMap(r=>[r.hi,r.lo]).filter(v=>v!=null),a=Math.min(...V),z=Math.max(1,Math.max(...V)-a);R.slice(0,8).forEach(r=>{const d=el("div","day"),g=el("span","g"),bar=el("span","bar"),i=el("i");g.innerHTML=glyph(kindOf(r.x),r.d);const lo=r.lo==null?r.hi:r.lo,hi=r.hi==null?r.lo:r.hi;i.style.left=(lo-a)/z*100+"%";i.style.right=(100-(hi-a)/z*100)+"%";if(r.lo!=null&&r.hi!=null)bar.append(i);else bar.style.opacity=0;d.append(el("b",null,r.n),g,el("em",null,r.pop>=15?r.pop+"%":""),el("span","lo",r.lo==null?"":r.lo+"\u00B0"),bar,el("span","hi",r.hi==null?"":r.hi+"\u00B0"));d.title=r.x;b.append(d)})});
 paintAlerts();if(typeof pagePaint==="function")pagePaint(f,o)}
const pp=p=>(p.probabilityOfPrecipitation&&p.probabilityOfPrecipitation.value)||0;
/* the state feed sometimes misses a call: ask again after 2, 6 and 15 seconds before saying anything */
function roads(n){return loadRoad().then(()=>{if(RC.list.length){drawCams();return fillCams()}if(n<3)setTimeout(()=>roads(n+1),[2000,6000,15000][n]);else fillCams()})}
let loadN=0;async function load(){const my=++loadN;await loadWeather(S.town,S.lat,S.lon);if(my!==loadN)return;paint();fillCams();drawCams();drawTown()}

function go(view){const sv=store.get("towns",null);if(Array.isArray(sv)){const g=sv.filter(t=>t&&typeof t.n==="string"&&isFinite(t.lat)&&isFinite(t.lon)).slice(0,30);if(g.length){S.towns=g;S.town=g[0].n;S.lat=+g[0].lat;S.lon=+g[0].lon}}
 paintTowns();Radio.on(radioUI);Radio.setPlaces(S.towns.map(t=>t.n));if(!CLIENT.radio)$$(".radio").forEach(r=>r.remove());$$(".search input").forEach(searchBox);
 $$("[data-listen]").forEach(b=>{b.onclick=listen});$$("[data-layer]").forEach(b=>{b.onclick=()=>{W.on[b.dataset.layer]=!W.on[b.dataset.layer];applyLayers()}});$$(".pp").forEach(b=>{b.onclick=()=>play(!W.playing)});$$(".scrub").forEach(s=>{s.oninput=()=>{play(false);showFrame(+s.value)}});
 $$("[data-explore]").forEach(b=>{b.onclick=()=>explore(true)});$$("[data-back]").forEach(b=>{b.onclick=()=>explore(false)});$$("[data-soon]").forEach(b=>{b.onclick=()=>toast(b.dataset.soon+" gets built after this screen is approved.")});addEventListener("keydown",e=>{if(e.key==="Escape"&&W.explore)explore(false)});$("#cam").addEventListener("click",e=>{if(e.target.id==="cam")closeCam()});
 startWorld(Object.assign({},shotNow()||view));if(W.map)sway();load();loadAlerts();roads(0);
 setInterval(()=>{if(!document.hidden){load();loadAlerts();if(W.ok)loadTemps()}},300000);setInterval(()=>{if(!document.hidden&&W.ok){loadRadar()}},360000);setInterval(()=>{if(!document.hidden){if(RC.list.length)fillCams();else roads(3)}},60000)}
