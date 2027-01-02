/* ---------- the screen: words, forecast, cameras, scanner. All of it is live; nothing here is sample data. ---------- */
const TITLE=s=>String(s).replace(/(^|[\s-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
function townByName(n){const k=Object.keys(TOWNS).find(x=>x.toLowerCase()===String(n).toLowerCase());return k?{n:k,lat:TOWNS[k][0],lon:TOWNS[k][1]}:null}
let toastT=0;function toast(t){const e=$("#toast");if(!e)return;e.textContent=t;e.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove("show"),3800)}
const ZC={riverhead:"#ff8f6b",pct7:"#7fe8cf",shamp:"#ffd84a"};
const CAMI='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 7h9a2 2 0 0 1 2 2v1.3l3.6-2.1a1 1 0 0 1 1.5.9v5.8a1 1 0 0 1-1.5.9L15 13.700V15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/></svg>';
S.towns=[{n:"Riverhead",lat:40.917,lon:-72.662}];

/* ---------- weather signs: one family, solid shapes, white cloud, sign-yellow sun, sky-blue rain ---------- */
const CL="M17 47h29a10.5 10.5 0 0 0 1.6-20.9A15 15 0 0 0 19 23.6 12 12 0 0 0 17 47z";
function glyph(kind,day){const cl=(t,o)=>`<path d="${CL}" fill="url(#cg)" ${o?`fill-opacity="${o}"`:""} transform="${t||""}"/>`,
 sun=(x,y,r)=>{let s="";for(let i=0;i<8;i++){const a=i*Math.PI/4;s+=`M${(x+Math.cos(a)*(r+4.5)).toFixed(1)} ${(y+Math.sin(a)*(r+4.5)).toFixed(1)}L${(x+Math.cos(a)*(r+9.5)).toFixed(1)} ${(y+Math.sin(a)*(r+9.5)).toFixed(1)}`}return`<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd84a"/><path d="${s}" stroke="#ffd84a" stroke-width="3.4" stroke-linecap="round"/>`},
 moon=(x,y,k)=>`<path transform="translate(${x} ${y}) scale(${k})" d="M22 2a20 20 0 1 0 20 27A17 17 0 0 1 22 2z" fill="#fff4c9"/>`,up="translate(0 -7)";
 const B={clear:day?sun(32,32,12.5):moon(10,11,1),partly:(day?sun(42,22,9.5):moon(33,2,.6))+cl("translate(-5 8) scale(.95)"),cloudy:cl("translate(14 -7) scale(.8)",.62)+cl("translate(-4 6)"),
  rain:cl(up)+'<path d="M22 46.500l-3 9M32 46.500l-3 9M42 46.500l-3 9" stroke="#9bdcff" stroke-width="3.800" stroke-linecap="round"/>',
  storm:cl(up)+'<path d="M35 38l-9 13h7l-3 10 11-14h-7l4-9z" fill="#ffd84a"/>',
  snow:cl(up)+'<g stroke="#fff" stroke-width="2.600" stroke-linecap="round"><path d="M21 47v9M17 49.300l8 4.400M25 49.300l-8 4.400M40 47v9M36 49.300l8 4.400M44 49.300l-8 4.400"/></g>',
  fog:cl("translate(3 -9) scale(.9)",.85)+'<path d="M12 45h40M18 52h34M12 59h28" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>',
  wind:'<path d="M8 24h30a7 7 0 1 0-7-7M8 34h42a7 7 0 1 1-7 7M8 44h22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'};
 return`<svg viewBox="0 0 64 64" aria-hidden="true">${B[kind]||B.partly}</svg>`}
const TC=[[0,[186,170,255]],[20,[150,186,255]],[32,[155,220,255]],[45,[166,236,214]],[58,[204,240,150]],[70,[255,226,122]],[82,[255,178,104]],[96,[255,124,94]]];
function tcol(t){let i=0;while(i<TC.length-2&&t>TC[i+1][0])i++;const a=TC[i],b=TC[i+1],k=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return"rgb("+a[1].map((v,j)=>Math.round(v+(b[1][j]-v)*k)).join(",")+")"}
const pp=p=>(p.probabilityOfPrecipitation&&p.probabilityOfPrecipitation.value)||0;

/* ---------- a few big words, made from the live hourly forecast ---------- */
function outlook(){const H=(S.hourly&&S.hourly.properties.periods)||[],now=Date.now();
 const h=H.filter(p=>new Date(p.endTime)>now).slice(0,48).map(p=>({t:new Date(p.startTime),pop:pp(p),x:String(p.shortForecast||"").toLowerCase(),temp:p.temperature}));
 if(!h.length)return null;const key=dayKey(new Date()),tom=dayKey(new Date(now+864e5)),when=d=>{const k=dayKey(d),t=hr12(d);return k===key?"around "+t:k===tom?"tomorrow around "+t:dowL(d)+" around "+t};
 const wet=x=>x.pop>=45,i0=h.findIndex(wet);
 if(i0<0){const m=h.reduce((a,b)=>b.pop>a.pop?b:a,h[0]);return{wet:false,head:h.length>=40?"Dry for two days":"Dry for now",text:(m.pop>=15?"Best chance of anything is "+m.pop+"%, "+when(m.t)+".":"Nothing falling in the hourly forecast for the next "+h.length+" hours."),h}}
 let gap=0,i1=i0;for(let i=i0;i<h.length&&gap<3;i++){if(wet(h[i])){i1=i;gap=0}else gap++}
 const run=h.slice(i0,i1+1),t=run.map(x=>x.x).join(" "),hasS=/snow|flurr/.test(t),hasR=/rain|shower|drizzle/.test(t),name=/freezing|sleet|ice/.test(t)?"Ice and mix":hasS&&hasR?"Rain and snow":hasS?"Snow":/thunder/.test(t)?"Storms":"Rain",pk=run.reduce((a,b)=>b.pop>a.pop?b:a,run[0]),end=i1+1<h.length?h[i1+1].t:null,d0=h[i0].t,k0=dayKey(d0);
 const head=i0===0?name+" right now":k0===key?name+" by "+hr12(d0):k0===tom?name+" tomorrow":name+" "+dowL(d0);
 return{wet:true,head,text:(i0===0?"Falling now. ":"Starts "+when(d0)+". ")+"Peak chance "+pk.pop+"%"+(end?", ends "+when(end):", and it lasts past the next two days")+".",h}}

/* ---------- official alerts: this town first, then the rest of the Island and the water ---------- */
const AREA_Z="NYZ078,NYZ079,NYZ080,NYZ081,NYZ176,NYZ177,NYZ178,NYZ179,ANZ332,ANZ335,ANZ338,ANZ340,ANZ345,ANZ350,ANZ353,ANZ355";let AL=[];
async function loadAlerts(){try{const j=await J("https://api.weather.gov/alerts/active?zone="+AREA_Z,90000);AL=(j.features||[]).map(f=>f.properties).filter(p=>p&&p.status==="Actual")}catch(e){AL=null}paintAlerts()}
function paintAlerts(){const here=(S.alerts||[]).map(f=>f.properties).filter(Boolean),m=new Map();here.forEach(p=>m.set(p.event,{p,here:true}));(AL||[]).forEach(p=>{if(!m.has(p.event)){const u=((p.geocode||{}).UGC||[]);m.set(p.event,{p,here:false,sea:u.length&&u.every(z=>z[0]==="A")})}});
 const rank=e=>/Warning/.test(e)?0:/Watch/.test(e)?1:2,L=[...m.values()].sort((a,b)=>(b.here-a.here)||rank(a.p.event)-rank(b.p.event));
 $$(".alerts").forEach(box=>{box.replaceChildren();if(!L.length){const d=el("p","calm");d.append(el("i"),document.createTextNode(AL===null?"Alerts are not loading. Check weather.gov.":"No weather alerts"));box.append(d);return}
  L.slice(0,2).forEach(({p,here,sea})=>{const d=el("details","alert"+(/Warning/.test(p.event)?" warn":"")),s=el("summary");s.append(el("b",null,p.event),el("span",null,(here?S.town:sea?"On the water":"Part of Long Island")+(p.ends||p.expires?", until "+fmtT(new Date(p.ends||p.expires),{weekday:"short",hour:"numeric"}):"")));
   const b=el("div");b.append(el("p",null,String(p.description||p.headline||"").replace(/\n(?!\n)/g," ").slice(0,600)),el("small",null,"Official alert, National Weather Service"));d.append(s,b);box.append(d)});
  if(L.length>2)box.append(el("p","calm","+"+(L.length-2)+" more"));$$(".alert").forEach(d=>{d.addEventListener("toggle",()=>{if(d.open)$$(".alert").forEach(o=>{if(o!==d)o.open=false})})})});const n=$$(".alert").length;if(n!==paintAlerts.n&&ST.W){paintAlerts.n=n;requestAnimationFrame(layoutStage)}}

/* ---------- paint everything that comes from the weather service ---------- */
function paint(){const f=nowFacts(),o=outlook(),set=(k,v)=>$$('[data-f="'+k+'"]').forEach(n=>{n.textContent=v==null?"":v});
 set("town",S.town);set("temp",f.temp!=null?f.temp+"\u00B0":"--");set("cond",f.cond||(S.err?"Live weather is not answering. Trying again.":""));
 set("feels",f.feels!=null?f.feels+"\u00B0":f.temp!=null?f.temp+"\u00B0":"--");set("wind",f.wind==null?"--":f.wind?f.wind+" mph "+(f.dir||""):"Calm");set("gust",f.gust?"gusts "+f.gust:"");set("hum",f.hum!=null?f.hum+"%":"--");set("dew",f.dew!=null?f.dew+"\u00B0":"--");set("pres",f.pres||"--");set("vis",f.vis?f.vis+" mi":"--");set("rise",S.sun?hm12(S.sun.rise):"--");set("set",S.sun?hm12(S.sun.set):"--");
 set("seen",f.at?"Measured "+hm12(f.at)+" at "+String(f.station||"the nearest station").replace(/,.*$/,""):"");set("head",o?o.head:S.err?"Weather is loading":"Live Long Island weather");set("headtext",o?o.text:"");$$("[data-g]").forEach(n=>{n.innerHTML=glyph(S.kind,S.day)});
 paintHours(f);paintDays();paintAlerts();document.body.classList.add("lit")}
function paintHours(f){const H=((S.hourly&&S.hourly.properties.periods)||[]).filter(p=>new Date(p.endTime)>Date.now());
 $$("[data-hours]").forEach(b=>{const L=H.slice(HOFF,HOFF+ +b.dataset.hours);b.replaceChildren();if(!L.length){b.append(el("p","soft","The hourly forecast is not answering. Trying again."));return}
  const T=L.map((p,i)=>!i&&!HOFF&&f.temp!=null?f.temp:p.temperature),lo=Math.min(...T),sp=Math.max(1,Math.max(...T)-lo),row=el("div","hrow");row.style.setProperty("--n",L.length);
  const NS="http://www.w3.org/2000/svg",sv=document.createElementNS(NS,"svg"),ar=document.createElementNS(NS,"path"),pa=document.createElementNS(NS,"path"),pts=T.map((t,i)=>[(i+.5)*100,90-(t-lo)/sp*42]);
  let d="M"+pts[0][0]+" "+pts[0][1].toFixed(1);for(let i=1;i<pts.length;i++){const a=pts[i-1],c=pts[i],mid=(a[0]+c[0])/2;d+=" C"+mid+" "+a[1].toFixed(1)+" "+mid+" "+c[1].toFixed(1)+" "+c[0]+" "+c[1].toFixed(1)}
  sv.setAttribute("viewBox","0 0 "+L.length*100+" 100");sv.setAttribute("preserveAspectRatio","none");sv.setAttribute("aria-hidden","true");sv.setAttribute("class","curve");ar.setAttribute("class","area");ar.setAttribute("d",d+" L"+pts[pts.length-1][0]+" 100 L"+pts[0][0]+" 100 Z");pa.setAttribute("d",d);sv.append(ar,pa);row.append(sv);
  L.forEach((p,i)=>{const c=el("div","hour"),g=el("span","g"),pop=pp(p),ws=parseInt(p.windSpeed,10);g.innerHTML=glyph(dryIf(kindOf(p.shortForecast),pop,45),p.isDaytime);c.title=p.shortForecast;c.style.setProperty("--y",((T[i]-lo)/sp).toFixed(3));c.append(el("small",null,i||HOFF?hr12(new Date(p.startTime)):"Now"),g,el("b",null,T[i]+"\u00B0"),el("em",null,pop>=10?pop+"%":""),el("i",null,isFinite(ws)?(ws?(p.windDirection||"")+" "+ws+" mph":"calm"):""));row.append(c)});b.append(row)})}
let HOFF=0;const dryIf=(k,pop,min)=>(k==="rain"||k==="snow"||k==="storm")&&pop<min?"cloudy":k;
const WORD={clear:["Clear","Sunny"],partly:["Partly cloudy","Partly sunny"],cloudy:["Cloudy","Cloudy"],rain:["Rain","Rain"],snow:["Snow","Snow"],storm:["Storms","Storms"],fog:["Fog","Fog"],wind:["Windy","Windy"]};
function paintDays(){$$("[data-days]").forEach(b=>{b.replaceChildren();const P=(S.daily&&S.daily.properties.periods)||[],R=[];
  for(let i=0;i<P.length;i++){const p=P[i];if(p.isDaytime){const n=P[i+1];R.push({n:i?dow(new Date(p.startTime)):"Today",x:p.shortForecast,hi:p.temperature,lo:n?n.temperature:null,pop:Math.max(pp(p),n?pp(n):0),d:true});i++}else R.push({n:"Tonight",x:p.shortForecast,hi:null,lo:p.temperature,pop:pp(p),d:false})}
  if(!R.length){b.append(el("p","soft","The 7-day forecast is not answering. Trying again."));return}
  const L=R.slice(0,+b.dataset.days||7),V=L.flatMap(r=>[r.hi,r.lo]).filter(v=>v!=null),a=Math.min(...V),z=Math.max(1,Math.max(...V)-a);
  L.forEach(r=>{const c=el("div","day"),g=el("span","g"),bar=el("span","tbar"),i=el("i"),lo=r.lo==null?r.hi:r.lo,hi=r.hi==null?r.lo:r.hi,x=String(r.x||"").toLowerCase(),kd=dryIf(kindOf(r.x),r.pop,35),wd=kd==="rain"&&/snow/.test(x)||kd==="snow"&&/rain/.test(x)?"Rain, snow":(WORD[kd]||WORD.partly)[r.d?1:0];g.innerHTML=glyph(kd,r.d);c.style.setProperty("--a",((lo-a)/z).toFixed(3));c.style.setProperty("--b",((hi-a)/z).toFixed(3));i.style.background="linear-gradient(var(--dir),"+tcol(lo)+","+tcol(hi)+")";bar.append(i);
   c.append(el("b",null,r.n),g,el("small",null,wd),el("em",null,r.pop>=15?r.pop+"%":""),el("span","hi",r.hi==null?"":r.hi+"\u00B0"),bar,el("span","lo",r.lo==null?"":r.lo+"\u00B0"));c.title=r.x;b.append(c)})})}

/* ---------- live cameras: only ones that really send a picture; the best one plays by itself ---------- */
/* 0 = not usable (black, or the lower part is one line smeared down), 1 = very dark, 2 = good */
function picGrade(im){try{const c=mkCanvas(40),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0,40,40);const d=g.getImageData(0,0,40,40).data,L=(x,y)=>{const i=(y*40+x)*4;return(d[i]+d[i+1]+d[i+2])/3};let sum=0,k=0,smear=0;
 for(let y=5;y<40;y++)for(let x=0;x<40;x++){const v=L(x,y);sum+=v;if(v<24)k++}for(let y=27;y<37;y++){let df=0;for(let x=0;x<40;x++)df+=Math.abs(L(x,y)-L(x,y+1));if(df/40<1.1)smear++}
 /* how much real detail the picture holds: edges between normal tones count, blown-out glare counts against it */
 let sh=0,n=0,gl=0;for(let y=5;y<40;y++)for(let x=0;x<39;x++){const a=L(x,y),b=L(x+1,y);if(a>=235)gl++;if(a<225&&b<225){sh+=Math.abs(a-b);n++}}picGrade.sh=(n?sh/n:0)-gl/1365*45;
 const mean=sum/1400;if(k>1400*.9||(smear>=5&&mean>12))return 0;return mean<42?1:2}catch(e){picGrade.sh=0;return 2}}
function camImg(c){return new Promise(ok=>{const src=c.p||(isStill(c)?c.u:"");if(!src)return ok(null);const go=cors=>{const im=new Image();if(cors)im.crossOrigin="anonymous";im.decoding="async";im.alt="";im.onload=()=>{picGrade.sh=0;const q=cors?picGrade(im):2;im.grade=q;im.sharp=picGrade.sh||0;ok(q?im:null)};im.onerror=()=>cors?go(false):ok(null);im.src=stamp(src)};go(true);setTimeout(()=>ok(null),30000)})}
const WC={list:[],i:0,tok:0,v:null,h:null,t:0,st:0};
function findCams(){const my=++WC.tok,box=$("[data-shot]");if(!RC.list.length){if(RC.bad&&performance.now()>26000)$$("[data-cam-n]").forEach(n=>{n.textContent="The state's road cameras are not answering. Trying again shortly."});return}
 const near=nearCams(16,40),found=[];let left=near.length,shown=false;ST.near=near.slice(0,8);drawDots();drawMarks();
 /* the clearest picture wins, but a camera much farther away has to be a lot clearer; once one is showing, the order never changes under it */
 const score=o=>o.im.sharp-o.x.d*.35,show=()=>{if(my!==WC.tok||shown||!found.length)return;shown=true;WC.list=found.slice().sort((a,b)=>(b.x.d<=8)-(a.x.d<=8)||b.im.grade-a.im.grade||score(b)-score(a)).slice(0,6);WC.i=0;showCam()};
 if(!left){$$("[data-cam-n]").forEach(n=>{n.textContent="No state road camera within 40 miles of "+S.town+"."});return}
 near.forEach(x=>camImg(x.c).then(im=>{left--;if(my!==WC.tok)return;if(im){const o={x,im};found.push(o);if(shown&&WC.list.length<6){WC.list.push(o);$$(".shot .nav").forEach(b=>{b.hidden=WC.list.length<2})}}if(!left){if(!shown)show();if(!found.length&&box){$$("[data-cam-n]").forEach(n=>{n.textContent="No road camera near "+S.town+" is sending a picture right now."})}}}));setTimeout(show,2600)}
function stopTile(){clearTimeout(WC.t);clearInterval(WC.st);try{if(WC.h){WC.h.destroy();WC.h=null}if(WC.v){WC.v.pause();WC.v.removeAttribute("src");WC.v.load();WC.v.remove()}}catch(e){}WC.v=null;$$("[data-shot]").forEach(b=>b.classList.remove("playing"))}
function showCam(again){const box=$("[data-shot]");if(!box)return;if(again!==true)WC.retry=0;stopTile();box.classList.remove("rest");const o=WC.list[WC.i];if(!o)return;const c=o.x.c,pic=box.querySelector(".pic"),im=o.im.cloneNode();im.alt="";pic.replaceChildren(im);box.classList.add("has");
 $$("[data-cam-n]").forEach(n=>{n.textContent=c.n});$$("[data-cam-d]").forEach(n=>{n.textContent=fmtMi(o.x.d)+" away"});$$(".shot .nav").forEach(b=>{b.hidden=WC.list.length<2});
 const src=c.p||(isStill(c)?c.u:"");if(isStill(c)){if(src)WC.st=setInterval(()=>{if(!document.hidden)im.src=stamp(src)},20000);return}
 if(document.hidden||($("#cam")&&!$("#cam").hidden))return;const v=el("video");v.muted=true;v.autoplay=true;v.playsInline=true;v.setAttribute("playsinline","");v.setAttribute("muted","");WC.v=v;pic.append(v);
 const fail=()=>{if(WC.v!==v)return;stopTile();if(!WC.retry){WC.retry=1;setTimeout(()=>{if(!WC.v&&WC.list[WC.i]===o)showCam(true)},1800)}};v.onplaying=()=>{if(WC.v===v)box.classList.add("playing")};
 playHls(v,c.u,fail,()=>WC.v===v,h=>{WC.h=h});
 WC.t=setTimeout(()=>{if(WC.v===v){stopTile();box.classList.add("rest")}},90000)}
/* an opened camera always says where it is, what the weather is there and which radio covers it */
const _open=openCam;openCam=function(id){stopTile();_open(id);const c=RC.byId[id],box=$("#camMore");if(!c||!box)return;const f=nowFacts(),near=Object.keys(TOWNS).map(n=>({n,d:miles(c.lat,c.lon,TOWNS[n][0],TOWNS[n][1])})).sort((a,b)=>a.d-b.d)[0];box.replaceChildren();
 const r=el("div","cfacts"),add=(k,v)=>{const d=el("div");d.append(el("small",null,k),el("b",null,v));r.append(d)};if(f.temp!=null)add(S.town+" now",f.temp+"\u00B0 "+f.cond);if(f.wind!=null)add("Wind",f.wind?(f.dir+" "+f.wind+" mph"):"Calm");add("Closest town",near&&near.d<12?near.n+", "+fmtMi(near.d):fmtMi(miles(S.lat,S.lon,c.lat,c.lon))+" from "+S.town);box.append(r);
 if(CLIENT.radio&&near&&near.d<7){const b=el("button","btn","Hear "+near.n+" live");b.type="button";b.onclick=()=>{closeCam();pickTowns([townByName(near.n)],{listen:true})};box.append(b)}
 const more=el("div","cmini");RC.list.filter(x=>x.id!==id).map(x=>({x,d:miles(c.lat,c.lon,x.lat,x.lon)})).sort((a,b)=>a.d-b.d).slice(0,8).forEach(async o=>{const im=await camImg(o.x);if(!im||more.children.length>2||$("#cam").hidden)return;const t=el("button","mini"),p=el("span","mshot");t.type="button";p.append(im);t.append(p,el("b",null,o.x.n));t.onclick=()=>openCam(o.x.id);more.append(t)});box.append(more)};
const _close=closeCam;closeCam=function(){const was=$("#cam")&&!$("#cam").hidden;_close();if(was)showCam()};

/* ---------- the scanner ---------- */
const placeWord=()=>S.towns.length>3?S.towns.length+" towns":S.towns.map(t=>t.n).join(", ");
function radioUI(st){const on=!!st.run;document.body.classList.toggle("listening",on);$$("[data-listen]").forEach(b=>{b.textContent=on?"Stop":"Listen live";b.setAttribute("aria-pressed",on)});
 const t={off:st.channels?"Police, fire and ambulance for "+placeWord():"No scanner feed for "+placeWord()+" yet",connecting:"Connecting to the radio",waiting:"Live. Waiting for the next call in "+placeWord(),none:"No scanner feed for "+placeWord()+" yet",lost:"Lost the radio. Reconnecting",full:"The radio server is full. Try again in a minute",blocked:"Tap Stop, then Listen live, to allow sound",call:st.title}[st.s];
 $$("[data-radio]").forEach(n=>{n.textContent=t||""});$$("[data-radio2]").forEach(n=>{n.textContent=st.s==="call"?st.kind+", "+hm12(st.at):""});document.body.classList.toggle("oncall",st.s==="call")}
function listen(){if(Radio.running)return Radio.stop();if(!S.towns.some(t=>Radio.known(t.n)))return toast("No scanner feed for "+placeWord()+" yet. Try a Suffolk town.");Radio.start();if(!ST.on.areas){ST.on.areas=true;applyLayers()}}

/* ---------- towns: one, or several ---------- */
function pickTowns(list,o){list=list.filter(Boolean);if(!list.length)return;S.towns=list;store.set("towns",list);const t=list[0];S.town=t.n;S.lat=t.lat;S.lon=t.lon;paintTowns();Radio.setPlaces(list.map(x=>x.n));if(o&&o.listen&&!Radio.running)listen();drawMarks();load()}
function paintTowns(){$$("[data-towns]").forEach(box=>{box.replaceChildren();box.hidden=S.towns.length<2;S.towns.slice(0,5).forEach((t,i)=>{const c=el("span","town"+(i?"":" on")),b=el("button",null,t.n);b.type="button";b.onclick=()=>pickTowns([t].concat(S.towns.filter(x=>x!==t)));c.append(b);if(S.towns.length>1){const x=el("button","x","\u00D7");x.type="button";x.setAttribute("aria-label","Remove "+t.n);x.onclick=()=>pickTowns(S.towns.filter(y=>y!==t));c.append(x)}box.append(c)});
  if(S.towns.length>5)box.append(el("span","town more","+"+(S.towns.length-5)));if(S.towns.length>=19){const a=el("button","town all","Just Riverhead");a.type="button";a.onclick=()=>pickTowns([townByName("Riverhead")]);box.append(a)}});if(typeof layoutStage==="function"&&ST.W)requestAnimationFrame(layoutStage)}
async function geo(q){const j=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=us&viewbox=-74.05,41.25,-71.8,40.5&bounded=1&q="+encodeURIComponent(q)).then(r=>r.json());return(Array.isArray(j)?j:[]).filter(x=>isFinite(+x.lat)&&/boundary|place/.test(x.category||"")).map(x=>({n:String(x.name||q).replace(/^(Town|City|Village) of /,"").slice(0,40),lat:+x.lat,lon:+x.lon}))}
function searchBox(inp){const wrap=inp.parentNode,list=wrap.querySelector(".tlist"),all=Object.keys(TOWNS);let tm=0,tok=0,items=[];
 const parts=()=>inp.value.split(",").map(s=>s.trim()).filter(Boolean);
 const draw=a=>{items=a;list.replaceChildren();a.forEach(t=>{const r=el("div","opt"),b=el("button",null,t.n),p=el("button","add","+ Add");b.type=p.type="button";b.onclick=()=>{done();pickTowns([t])};p.onclick=()=>{done();pickTowns(S.towns.filter(x=>x.n!==t.n).concat(t))};r.append(b,p);list.append(r)});list.hidden=!a.length};
 const done=()=>{inp.value="";list.hidden=true;inp.blur()};
 const offer=()=>{if(inp.value.trim()||S.towns.length>=19)return;items=[];list.replaceChildren();const r=el("div","opt"),b=el("button",null,"All 19 East End and North Shore towns");b.type="button";b.onclick=()=>{done();pickTowns(Object.keys(TOWNS).map(townByName))};r.append(b);list.append(r);list.hidden=false};inp.addEventListener("focus",offer);
 const submit=async()=>{clearTimeout(tm);tok++;const p=parts();if(!p.length)return inp.focus();if(p.length===1&&items[0]){const t=items[0];done();return pickTowns([t])}
  const got=[];for(const q of p){let t=townByName(q);if(!t)try{t=(await geo(q))[0]}catch(_){}if(t)got.push(t);else toast("No Long Island town called "+q)}if(got.length){done();pickTowns(got)}};
 inp.addEventListener("input",()=>{clearTimeout(tm);const q=(parts().pop()||"").toLowerCase(),my=++tok;if(!q){draw([]);return offer()}const a=all.filter(n=>n.toLowerCase().startsWith(q)).map(townByName);draw(a.slice(0,5));if(q.length>2)tm=setTimeout(()=>geo(q).then(m=>{if(my===tok)draw(a.concat(m.filter(x=>!a.some(y=>y.n===x.n))).slice(0,6))}).catch(()=>{}),350)});
 inp.addEventListener("keydown",e=>{if(e.key==="Escape")return done();if(e.key==="Enter"){e.preventDefault();submit()}});const go=wrap.querySelector(".go");if(go)go.onclick=submit;
 document.addEventListener("click",e=>{if(!wrap.contains(e.target))list.hidden=true})}

/* ---------- where the words sit: just below the ocean shore, wherever the island lands on this screen ---------- */
function onStage(W,H){const hero=$(".hero");if(!hero)return;const shore=(a,b)=>{const L=SHORE.filter(p=>p[0]>=a&&p[0]<=b).map(p=>scr(p[0],p[1])[1]);return L.length?Math.max(...L):0},col=s=>{const e=$(s);if(!e)return 0;const r=e.getBoundingClientRect(),o=$("#stage").getBoundingClientRect();return shore(lonAt(r.left-o.left),lonAt(r.right-o.left))};
 hero.style.setProperty("--isle",Math.round(Math.max(120,shore(-74.1,-71.8)+14))+"px");
 if(W>=1180){hero.style.setProperty("--l-top",Math.round(Math.max(150,col(".facts")+26))+"px");hero.style.setProperty("--c-top",Math.round(Math.max(150,col(".toprow")+24))+"px");hero.style.setProperty("--r-top",Math.round(Math.max(92,col(".watch")+22))+"px")}}

/* ---------- start ---------- */
function roads(n){return loadRoad().then(()=>{if(RC.list.length){drawDots();return findCams()}if(n<3)setTimeout(()=>roads(n+1),[2000,6000,15000][n]);else findCams()})}
let loadN=0;async function load(){const my=++loadN;await loadWeather(S.town,S.lat,S.lon);if(my!==loadN)return;paint();if(RC.list.length)findCams()}
function clock(){$$('[data-f="clock"]').forEach(n=>{n.textContent=hm12(new Date())})}
function go(){const sv=store.get("towns",null);if(Array.isArray(sv)){const g=sv.filter(t=>t&&typeof t.n==="string"&&isFinite(t.lat)&&isFinite(t.lon)).slice(0,30);if(g.length){S.towns=g;S.town=g[0].n;S.lat=+g[0].lat;S.lon=+g[0].lon}}
 paintTowns();clock();setInterval(clock,15000);Radio.on(radioUI);Radio.setPlaces(S.towns.map(t=>t.n));if(!CLIENT.radio)$$(".radio").forEach(r=>r.remove());$$(".search input").forEach(searchBox);
 $$("[data-listen]").forEach(b=>{b.onclick=listen});$$("[data-layer]").forEach(b=>{b.onclick=()=>{const k=b.dataset.layer;ST.on[k]=!ST.on[k];applyLayers()}});$$(".pp").forEach(b=>{b.onclick=()=>play(!ST.playing)});
 $$(".shot .pic").forEach(b=>{b.onclick=()=>{const o=WC.list[WC.i];if(o)openCam(o.x.c.id)}});$$(".shot .next").forEach(b=>{b.onclick=()=>{if(WC.list.length){WC.i=(WC.i+1)%WC.list.length;showCam()}}});$$(".shot .prev").forEach(b=>{b.onclick=()=>{if(WC.list.length){WC.i=(WC.i+WC.list.length-1)%WC.list.length;showCam()}}});$$(".shot .again").forEach(b=>{b.onclick=()=>showCam()});
 $$("[data-hoff]").forEach(b=>{b.onclick=()=>{HOFF=+b.dataset.hoff;$$("[data-hoff]").forEach(x=>x.setAttribute("aria-pressed",x===b));paintHours(nowFacts())}});
 $$("[data-town-focus]").forEach(b=>{b.onclick=()=>{const i=$$(".search input").find(x=>x.offsetParent);if(i){i.scrollIntoView({block:"center",behavior:"smooth"});setTimeout(()=>i.focus({preventScroll:true}),350)}}});
 $$("[data-nav]").forEach(a=>{a.addEventListener("click",()=>{const k=a.dataset.nav;if(k==="radar"){ST.on.radar=true;applyLayers();play(true)}if(k==="cams"&&!ST.on.cams){ST.on.cams=true;applyLayers()}if(k==="scanner"){if(!ST.on.areas){ST.on.areas=true;applyLayers()}const l=$("[data-listen]");if(l)setTimeout(()=>l.focus({preventScroll:true}),500)}const sh=$("#sheet");if(sh)sh.hidden=true})});
 $$("[data-soon]").forEach(b=>{b.onclick=()=>toast(b.dataset.soon+" gets built after this screen is approved.")});
 const cam=$("#cam");if(cam)cam.addEventListener("click",e=>{if(e.target.id==="cam")closeCam()});
 layoutStage();applyLayers();loadLand();load();loadAlerts();roads(0);
 let rz=0;addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(layoutStage,140)},{passive:true});if(document.fonts&&document.fonts.ready)document.fonts.ready.then(layoutStage);
 setInterval(()=>{if(!document.hidden){load();loadAlerts();if(ST.ready)loadTemps()}},300000);setInterval(()=>{if(!document.hidden&&ST.ready)loadRadar()},360000);setInterval(()=>{if(!document.hidden&&!RC.list.length)roads(3)},60000);
 const sc=$(".ascroll"),away=()=>{const st=$("#stage");if(st)st.classList.toggle("away",(sc?sc.scrollTop:scrollY)>28)};(sc||window).addEventListener("scroll",away,{passive:true});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopTile();else if(WC.list.length&&!WC.v)showCam()})}
