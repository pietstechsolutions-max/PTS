"use strict";
/* LI Weather v2 core: live data layer shared by the app screen and the website screen.
   Everything here is LIVE: National Weather Service (forecast, hourly, alerts, observations, discussion),
   NEXRAD radar (Iowa Environmental Mesonet tiles), NY 511 road cameras, OpenFreeMap map. No sample data. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
const store={get(k,d){try{const v=localStorage.getItem("lw_"+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("lw_"+k,JSON.stringify(v))}catch(e){}}};

/* ---------- the towns ---------- (centres from Matt's verified list) */
const TOWNS={"Riverhead":[40.9170,-72.6620],"Calverton":[40.9210,-72.7640],"Jamesport":[40.9480,-72.5810],"Aquebogue":[40.9430,-72.6180],"Wading River":[40.9490,-72.8380],"Baiting Hollow":[40.9540,-72.7300],"Northville":[40.9650,-72.6530],"Rocky Point":[40.9540,-72.9380],"Sound Beach":[40.9560,-72.9700],"Shoreham":[40.9570,-72.9050],"Manorville":[40.8650,-72.8010],"East Yaphank":[40.8340,-72.8760],"Ridge":[40.8990,-72.8920],"Hampton Bays":[40.8690,-72.5180],"Flanders":[40.8970,-72.6010],"East Quogue":[40.8490,-72.5800],"Quogue":[40.8090,-72.6090],"Westhampton":[40.8280,-72.6460],"Westhampton Beach":[40.8030,-72.6430]};

/* ---------- small helpers ---------- */
let TZ="America/New_York";
const fmtT=(d,o)=>new Intl.DateTimeFormat("en-US",Object.assign({timeZone:TZ},o)).format(d);
const hr12=d=>fmtT(d,{hour:"numeric"}),hm12=d=>fmtT(d,{hour:"numeric",minute:"2-digit"}),dow=d=>fmtT(d,{weekday:"short"}),dowL=d=>fmtT(d,{weekday:"long"});
const dayKey=d=>fmtT(d,{year:"numeric",month:"numeric",day:"numeric"});
const cToF=c=>c*9/5+32,kmhToMph=k=>k*0.621371,msToMph=m=>m*2.23694;
const round=n=>Math.round(n);
const compass=deg=>["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"][Math.round(((deg%360)+360)%360/22.5)%16];
const miles=(a,b,c,d)=>{const R=3958.8,r=Math.PI/180,dy=(c-a)*r,dx=(d-b)*r*Math.cos(a*r);return R*Math.sqrt(dx*dx+dy*dy)};
const fmtMi=m=>m<0.1?"right here":m<10?m.toFixed(1)+" mi":Math.round(m)+" mi";
const cache={};
function J(u,ttl){const c=cache[u];if(c&&Date.now()-c.t<(ttl||60000))return c.p;const p=fetch(u).then(r=>{if(!r.ok)throw new Error(u+" "+r.status);return r.json()});cache[u]={t:Date.now(),p};p.catch(()=>{delete cache[u]});return p}

/* ---------- sun: NOAA sunrise equation (no network) ---------- */
function sunTimes(lat,lon,when){
 const pr=new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(when).reduce((o,x)=>(o[x.type]=+x.value,o),{});
 const rad=Math.PI/180,jd=Date.UTC(pr.year,pr.month-1,pr.day,12)/86400000+2440587.5,n=Math.round(jd-2451545.0),Js=n-lon/360;
 const M=(357.5291+0.98560028*Js)%360,C=1.9148*Math.sin(M*rad)+0.02*Math.sin(2*M*rad)+0.0003*Math.sin(3*M*rad),L=(M+C+180+102.9372)%360;
 const Jt=2451545.0+Js+0.0053*Math.sin(M*rad)-0.0069*Math.sin(2*L*rad),dec=Math.asin(Math.sin(L*rad)*Math.sin(23.4397*rad));
 const cw=(Math.sin(-0.833*rad)-Math.sin(lat*rad)*Math.sin(dec))/(Math.cos(lat*rad)*Math.cos(dec));if(cw<-1||cw>1)return null;
 const w=Math.acos(cw)/rad,toD=j=>new Date((j-2440587.5)*86400000);return{rise:toD(Jt-w/360),set:toD(Jt+w/360)}}
function isDayNow(lat,lon,now){const t=sunTimes(lat,lon,now);return{day:!!t&&now>=t.rise&&now<=t.set,sun:t}}

/* ---------- weather words -> one of our kinds ---------- */
function kindOf(txt){const t=String(txt||"").toLowerCase();
 if(/thunder|t-storm/.test(t))return"storm";if(/snow|flurr|blizzard|sleet|wintry|ice pellets|freezing/.test(t))return"snow";
 if(/rain|shower|drizzle/.test(t))return"rain";if(/fog|haze|mist|smoke/.test(t))return"fog";
 if(/overcast|mostly cloudy|^cloudy|cloudy$/.test(t)&&!/partly/.test(t))return"cloudy";if(/partly|mostly sunny|mostly clear|few clouds|scattered clouds|variable/.test(t))return"partly";
 if(/windy|breezy|gust/.test(t)&&!/cloud|rain|snow/.test(t))return"wind";if(/clear|sunny|fair/.test(t))return"clear";if(/cloud/.test(t))return"cloudy";return"partly"}

/* ---------- live weather: National Weather Service ---------- */
const S={town:"Riverhead",lat:40.917,lon:-72.662,pt:null,daily:null,hourly:null,alerts:[],obs:null,disc:null,sun:null,day:true,kind:"partly",at:0,err:null};
async function getObs(stationsUrl){try{const st=await J(stationsUrl,600000);const ids=(st.features||[]).slice(0,5).map(f=>f.id);
  for(const id of ids){try{const o=await J(id+"/observations/latest",120000),p=o.properties;if(p&&p.temperature&&p.temperature.value!=null&&Date.now()-new Date(p.timestamp)<4*3600*1000)return{p,station:id.split("/").pop(),name:(st.features.find(f=>f.id===id)||{}).properties&&st.features.find(f=>f.id===id).properties.name}}catch(e){}}}catch(e){}return null}
async function loadWeather(name,lat,lon){
 S.town=name;S.lat=lat;S.lon=lon;S.err=null;
 try{const pt=await J(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`,3600000);S.pt=pt.properties;if(S.pt.timeZone)TZ=S.pt.timeZone;
  const P=S.pt,[fc,hr,al,ob,ds]=await Promise.allSettled([J(P.forecast,300000),J(P.forecastHourly,300000),J(`https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`,120000),getObs(P.observationStations),getDisc(P.gridId)]);
  S.daily=fc.status==="fulfilled"?fc.value:null;S.hourly=hr.status==="fulfilled"?hr.value:null;S.alerts=al.status==="fulfilled"?(al.value.features||[]):[];S.obs=ob.status==="fulfilled"?ob.value:null;S.disc=ds.status==="fulfilled"?ds.value:null;
  if(!S.daily&&!S.hourly&&!S.obs)throw new Error("no weather came back")}
 catch(e){S.err=String(e.message||e)}
 const sd=isDayNow(lat,lon,new Date());S.day=sd.day;S.sun=sd.sun;S.at=Date.now();
 const per=S.daily&&S.daily.properties.periods[0],txt=(S.obs&&S.obs.p.textDescription)||(per&&per.shortForecast)||"";S.kind=kindOf(txt);S.txt=txt;return S}
async function getDisc(office){if(!office)return null;const l=await J(`https://api.weather.gov/products/types/AFD/locations/${office}`,900000),id=l["@graph"]&&l["@graph"][0]&&l["@graph"][0].id;if(!id)return null;
 const p=await J(`https://api.weather.gov/products/${id}`,900000),t=String(p.productText||"");let m=/\.SYNOPSIS\.\.\.([\s\S]*?)(?:\n&&|\n\.[A-Z ]{4,}\.\.\.)/.exec(t)||/\.(?:NEAR TERM)[^\n]*\n([\s\S]*?)(?:\n&&|\n\.[A-Z ]{4,}\.\.\.)/.exec(t);
 if(!m)return null;const body=m[1].replace(/\n(?!\n)/g," ").replace(/\s+/g," ").trim();return{text:body.slice(0,900),at:new Date(p.issuanceTime),office:p.issuingOffice||office}}

/* ---------- live road cameras: New York State's own 511 feed ---------- */
const RC={list:[],byId:{},bad:false,at:0};
const isStill=c=>/image|still/i.test(c.ty)||/\.(jpe?g|png)(\?|$)/i.test(c.u);
const stamp=u=>u+(u.includes("?")?"&":"?")+"t="+Math.floor(Date.now()/60000);
const homeNet=h=>{if(/^(localhost|.*\.(local|lan|internal|home|arpa))$/i.test(h)||h.includes(":")||h.startsWith("["))return true;const m=/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h);if(!m)return false;const a=+m[1],b=+m[2];return a===0||a===10||a===127||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||a>=224};
const web=u=>{try{u=String(u);if(u.length>2000)return"";const x=new URL(u),h=x.hostname;return x.protocol==="https:"&&!x.username&&!x.password&&h&&h!==location.hostname&&!homeNet(h)?u:""}catch(e){return""}};
function loadRoad(){return fetch("https://api-511x-nysdot.carsprogram.org/cameras/map-features").then(r=>r.ok?r.json():Promise.reject(r.status)).then(j=>{
  const Sx=(v,n)=>String(v==null?"":v).slice(0,n);
  const list=(Array.isArray(j&&j.features)?j.features:[]).slice(0,20000).map(f=>{const g=f&&f.geometry&&f.geometry.coordinates,p=(f&&f.properties)||{},v=(Array.isArray(p.views)?p.views:[]).find(x=>x&&x.url&&!x.broken);
   return Array.isArray(g)&&v&&p.public!==false&&typeof g[0]==="number"&&typeof g[1]==="number"&&g[1]>40.5&&g[1]<41.35&&g[0]>-74.2&&g[0]<-71.7&&web(v.url)?{id:Sx(p.id,60),lat:g[1],lon:g[0],n:Sx(p.name||"Road camera",160),o:Sx(p.cameraOwner,120),u:String(v.url),ty:Sx(v.type,40),p:web(v.videoPreviewUrl||""),rt:Sx(p.route,60)}:null}).filter(Boolean);
  RC.list=list;RC.byId=Object.create(null);list.forEach(c=>{RC.byId[c.id]=c});RC.at=Date.now();RC.bad=!list.length}).catch(()=>{RC.bad=true})}
const nearCams=(n,max)=>RC.list.map(c=>({c,d:miles(S.lat,S.lon,c.lat,c.lon)})).filter(x=>x.d<=(max||30)).sort((a,b)=>a.d-b.d).slice(0,n);
function camTile(c,d){const b=el("button","ctile"),pc=el("span","pic"),src=c.p||(isStill(c)?c.u:"");b.type="button";
 if(src){const im=el("img");im.loading="lazy";im.decoding="async";im.alt="";im.onerror=()=>{im.remove();b.classList.add("off")};im.src=stamp(src);pc.append(im)}else b.classList.add("off");
 const lv=el("span","live");lv.append(el("i"),document.createTextNode("LIVE"));pc.append(lv);b.append(pc,el("span","nm",c.n),el("small",null,fmtMi(d)));b.setAttribute("aria-label","Watch live: "+c.n);b.onclick=()=>openCam(c.id);return b}
function fillCams(box,n,max){box.replaceChildren();if(RC.bad&&!RC.list.length){box.append(el("p","muted","Live road cameras did not load just now. They try again on their own."));return}
 if(!RC.list.length){box.append(el("p","muted","Loading live road cameras\u2026"));return}const l=nearCams(n,max||30);if(!l.length){box.append(el("p","muted","No state road cameras within "+(max||30)+" miles of "+S.town+"."));return}l.forEach(x=>box.append(camTile(x.c,x.d)))}

/* live view (HLS video with a still-picture fallback) */
const SRI={"hls.js":"sha384-OYXwUsBNRex9vwWB4Qxhv5BJQXmysScivKT6Q/AC3xiCOcczxtUcVMrTZ4DbM7M2"};
function needHls(ok,bad){if(window.Hls)return ok();const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js";s.integrity=SRI["hls.js"];s.crossOrigin="anonymous";s.onload=ok;s.onerror=bad;document.head.append(s)}
/* Chrome's own HLS player trips on some state camera streams (seen Jan 1 2027: "could not parse"), so hls.js goes first wherever it can run; Safari and iPhones use their built-in player. */
function playHls(v,u,fail,alive,set){const go=()=>{const p=v.play();if(p)p.catch(()=>{})},own=()=>{if(!alive())return;if(v.canPlayType("application/vnd.apple.mpegurl")){v.onerror=fail;v.src=u;go()}else fail()};
 needHls(()=>{if(!alive())return;if(window.Hls&&Hls.isSupported()){const h=new Hls({maxBufferLength:10});set(h);h.on(Hls.Events.ERROR,(e,x)=>{if(x&&x.fatal)fail()});h.loadSource(u);h.attachMedia(v);go()}else own()},own)}
let vid=null,hlsObj=null,vidT=0;
function stopVid(){clearInterval(vidT);try{if(hlsObj){hlsObj.destroy();hlsObj=null}if(vid){vid.pause();vid.removeAttribute("src");vid.load()}}catch(e){}vid=null}
function closeCam(){const m=$("#cam");if(!m)return;stopVid();m.hidden=true;document.body.classList.remove("modal")}
function openCam(id){const c=RC.byId[id],m=$("#cam");if(!c||!m)return;stopVid();m.hidden=false;document.body.classList.add("modal");
 $("#camTitle").textContent=c.n;const box=$("#camMedia");box.replaceChildren();const age=$("#camAge");age.textContent="";
 const d=miles(S.lat,S.lon,c.lat,c.lon);$("#camSub").textContent=fmtMi(d)+" from "+S.town+(c.rt?" \u00B7 "+c.rt:"");
 const still=isStill(c),poster=c.p||(still?c.u:"");
 const toStill=()=>{stopVid();box.replaceChildren();if(!poster){age.textContent="This camera is not sending a picture right now.";return}const im=el("img");im.alt="";im.onerror=()=>{im.style.visibility="hidden";age.textContent="This camera is not sending a picture right now. Try another one."};im.onload=()=>{im.style.visibility="";age.textContent="Newest picture, "+hm12(new Date())+". Looks again every 20 seconds."};im.src=stamp(poster);box.append(im);vidT=setInterval(()=>{im.src=poster+(poster.includes("?")?"&":"?")+"t="+Date.now()},20000)};
 if(still)toStill();else{const v=el("video");v.muted=true;v.autoplay=true;v.controls=true;v.playsInline=true;v.setAttribute("playsinline","");if(poster)v.poster=stamp(poster);v.onplaying=()=>{age.textContent="Live video, playing now"};box.append(v);vid=v;age.textContent="Starting the live video\u2026";
  const fail=()=>{if(vid!==v)return;toStill();age.textContent=(poster?"The live video is not answering, so this is the newest still picture. ":"")+age.textContent};const go=()=>{const p=v.play();if(p)p.catch(()=>{})};
  playHls(v,c.u,fail,()=>vid===v,h=>{hlsObj=h})}
 const a=$("#camMap");a.href="https://www.google.com/maps?q="+c.lat+","+c.lon;a.rel="noopener"}
addEventListener("keydown",e=>{if(e.key==="Escape")closeCam()});


/* ---------- what it is like right now ---------- */
function nowFacts(){const o=S.obs&&S.obs.p,hp=S.hourly&&S.hourly.properties.periods.find(p=>new Date(p.endTime)>Date.now()),v=(q,f)=>q&&q.value!=null?f(q.value):null,F=c=>Math.round(cToF(c));
 const temp=o?v(o.temperature,F):hp?hp.temperature:null,fe=o?(v(o.heatIndex,F)??v(o.windChill,F)):null;let wind=o?v(o.windSpeed,k=>Math.round(kmhToMph(k))):null;if(wind==null&&hp)wind=parseInt(hp.windSpeed,10);if(!isFinite(wind))wind=null;
 return{temp,feels:fe!=null&&fe!==temp?fe:null,wind,gust:o?v(o.windGust,k=>Math.round(kmhToMph(k))):null,dir:o&&o.windDirection&&o.windDirection.value!=null?compass(o.windDirection.value):hp?hp.windDirection:"",
  hum:o?v(o.relativeHumidity,x=>Math.round(x)):null,dew:o?v(o.dewpoint,F):null,pres:o?v(o.barometricPressure,x=>(x*.0002953).toFixed(2)):null,vis:o?v(o.visibility,x=>{const m=x/1609.34;return m>=9.5?"10+":m.toFixed(m<3?1:0)}):null,
  cond:S.txt||(hp&&hp.shortForecast)||"",at:o?new Date(o.timestamp):null,station:S.obs&&S.obs.name}}
