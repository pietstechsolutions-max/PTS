/* ---------- the world: REAL pictures of Long Island, never drawn.
   Day: NASA HLS (Sentinel-2) photo of Sept 8 2026, one clear day, 30 m. Night: the same photo with NASA Black Marble's real city lights.
   Close up: USGS aerials (public domain). Radar: NOAA's own. All free for business use. ---------- */
const GIBS="https://gibs.earthdata.nasa.gov/wmts/epsg3857/best",CLEAR_DAY="2026-09-08";
const ss=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)};
const mkCanvas=n=>{const c=document.createElement("canvas");c.width=c.height=n;return c};
const toBuf=c=>new Promise((ok,no)=>c.toBlob(b=>b?b.arrayBuffer().then(ok,no):no(new Error("tile")),"image/jpeg",.92));
async function bmp(u,sig){const r=await fetch(u,{signal:sig});if(!r.ok)throw new Error("tile "+r.status);return createImageBitmap(await r.blob())}
const lights=new Map();   // the city-light pictures are shared by many tiles: fetch and open each one once
function lightPic(u){if(!lights.has(u)){lights.set(u,bmp(u).catch(()=>{lights.delete(u);return null}));if(lights.size>40)lights.delete(lights.keys().next().value)}return lights.get(u)}
async function islandTile(p,ctl){const [mode,z0,x0,y0]=p.url.slice(7).split("/"),z=+z0,x=+x0,y=+y0,N=256,c=mkCanvas(N),g=c.getContext("2d",{willReadFrequently:true}),sig=ctl&&ctl.signal;
 const k=Math.max(0,z-8),n=2**k,night=mode==="night";
 const [d,b]=await Promise.all([bmp(`${GIBS}/HLS_S30_Nadir_BRDF_Adjusted_Reflectance/default/${CLEAR_DAY}/GoogleMapsCompatible_Level12/${z}/${y}/${x}.jpg`,sig),night?lightPic(`${GIBS}/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z-k}/${Math.floor(y/n)}/${Math.floor(x/n)}.png`):null]);
 g.drawImage(d,0,0,N,N);const im=g.getImageData(0,0,N,N),a=im.data;let B=null;
 if(b){const s=b.width/n;g.imageSmoothingQuality="high";g.drawImage(b,(x%n)*s,(y%n)*s,s,s,0,0,N,N);B=g.getImageData(0,0,N,N).data}
 for(let i=0;i<a.length;i+=4){const r=a[i],q=a[i+1],u=a[i+2],l=(r*.4+q*.45+u*.15)/255,bad=a[i+3]<250||q+u<60&&r<120,w=bad?1:1-ss(14,44,r);let R,G,U;
  if(!night){const f=v=>255*Math.pow(v/255,.86)*1.06;R=f(r);G=f(q);U=f(u);const m=(R+G+U)/3,wl=Math.pow((bad?22:Math.max(r,q,u,22))/255,.8);R=m+(R-m)*1.4+8;G=m+(G-m)*1.15-1;U=m+(U-m)*1.3-2;
   R=R*(1-w)+w*(20+wl*70);G=G*(1-w)+w*(64+wl*160);U=U*(1-w)+w*(78+wl*145)}
  else{const m=Math.pow(bad?.09:Math.max(l,.09),.74);let L=B?Math.min(1,Math.max(0,(B[i]*.5+B[i+1]*.4+B[i+2]*.1)/255-.15)*1.2):0;const t=Math.pow(Math.min(1.15,Math.max(0,l-.19)*3.1),2.1),e=L*(t*1.05+.14)*(1-w);
   R=(24+m*92)*(1-w)+w*(22+m*62);G=(36+m*108)*(1-w)+w*(44+m*98);U=(42+m*106)*(1-w)+w*(52+m*104);R+=e*255;G+=e*172;U+=e*84}
  a[i]=R;a[i+1]=G;a[i+2]=U;a[i+3]=255}
 g.putImageData(im,0,0);return{data:await toBuf(c)}}
async function aerialTile(p,ctl){const [mode,z,x,y]=p.url.slice(7).split("/"),c=mkCanvas(256),g=c.getContext("2d"),d=await bmp(`https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`,ctl&&ctl.signal);
 g.drawImage(d,0,0,256,256);if(mode==="night"){g.globalCompositeOperation="multiply";g.fillStyle="#7c95a0";g.fillRect(0,0,256,256)}return{data:await toBuf(c)}}

const W={map:null,ok:false,night:false,frames:[],fi:0,playing:true,timer:0,on:{radar:true,cams:true,areas:false,readers:false},userAt:0,explore:false,onFrame:()=>{},temps:[]};
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,touch=matchMedia("(pointer: coarse)").matches;
const fc=f=>({type:"FeatureCollection",features:f}),pt=(lon,lat,p)=>({type:"Feature",geometry:{type:"Point",coordinates:[lon,lat]},properties:p||{}});
function ring(lat,lon,km){const a=1/110.574,b=1/(111.32*Math.cos(lat*Math.PI/180)),o=[];for(let i=0;i<=48;i++){const t=i/48*2*Math.PI;o.push([lon+Math.cos(t)*km*b,lat+Math.sin(t)*km*a])}return o}

function startWorld(view){
 const box=$("#world");if(!window.maplibregl){box.classList.add("flat");return}
 maplibregl.addProtocol("isle",islandTile);maplibregl.addProtocol("aero",aerialTile);const want=/[?&]light=(day|night)/.exec(location.search);W.night=want?want[1]==="night":!isDayNow(S.lat,S.lon,new Date()).day;   // ?light=day shows the other look
 
 document.documentElement.dataset.light=W.night?"night":"day";const m=W.night?"night":"day";
 let map;try{map=new maplibregl.Map(Object.assign({container:box,attributionControl:false,maxPitch:70,minZoom:7.4,maxZoom:16.4,fadeDuration:0,pixelRatio:Math.min(devicePixelRatio||1,2),
  style:{version:8,glyphs:"https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
   sources:{isle:{type:"raster",tiles:["isle://"+m+"/{z}/{x}/{y}"],tileSize:devicePixelRatio>1.3&&!touch?160:256,minzoom:6,maxzoom:12},aero:{type:"raster",tiles:["aero://"+m+"/{z}/{x}/{y}"],tileSize:256,minzoom:12,maxzoom:16}},
   layers:[{id:"bg",type:"background",paint:{"background-color":W.night?"#1a343d":"#1d4f5c"}},{id:"isle",type:"raster",source:"isle",paint:{"raster-fade-duration":250}},
    {id:"aero",type:"raster",source:"aero",minzoom:12.4,paint:{"raster-opacity":["interpolate",["linear"],["zoom"],12.4,0,13.2,1]}}]}},view))}
 catch(e){box.classList.add("flat");return}
 W.map=map;map.scrollZoom.disable();map.doubleClickZoom.disable();if(touch){map.dragPan.disable();map.touchZoomRotate.disable();map.touchPitch.disable()}
 map.on("error",()=>{});["mousedown","touchstart","wheel"].forEach(e=>map.on(e,()=>{W.userAt=Date.now()}));
 map.once("style.load",()=>{W.ok=true;addLayers();loadRadar();loadTemps();drawCams();drawAreas();drawTown();applyLayers()});
 map.once("idle",()=>box.classList.add("ready"));return map}

function addLayers(){const m=W.map;
 m.addSource("places",{type:"vector",url:"https://tiles.openfreemap.org/planet"});
 m.addSource("areas",{type:"geojson",data:fc([])});m.addSource("readers",{type:"geojson",data:fc(READERS.map(r=>pt(r[1],r[0])))});m.addSource("cams",{type:"geojson",data:fc([])});
 m.addLayer({id:"area-fill",type:"fill",source:"areas",filter:["==",["get","t"],"town"],paint:{"fill-color":["get","c"],"fill-opacity":["case",["get","on"],.42,.16]}});
 m.addLayer({id:"area-line",type:"line",source:"areas",paint:{"line-color":["get","c"],"line-width":["case",["==",["get","t"],"zone"],1.6,2.2],"line-opacity":["case",["==",["get","t"],"zone"],.7,.95]}});
 m.addLayer({id:"names",type:"symbol",source:"places","source-layer":"place",minzoom:8.2,filter:["in",["get","class"],["literal",["city","town","village","hamlet"]]],
  layout:{"text-field":["coalesce",["get","name:en"],["get","name"]],"text-font":["Noto Sans Bold"],"text-size":["interpolate",["linear"],["zoom"],8,10.5,12,14],"text-padding":14,"symbol-sort-key":["get","rank"]},paint:{"text-color":"#fff","text-halo-color":"rgba(8,26,32,.75)","text-halo-width":1.3}});
 m.addLayer({id:"readers",type:"circle",source:"readers",paint:{"circle-radius":["interpolate",["linear"],["zoom"],8,2.6,12,5.5],"circle-color":"#fff","circle-stroke-color":"#17323b","circle-stroke-width":1.4,"circle-opacity":.92}});
 m.addLayer({id:"cams-glow",type:"circle",source:"cams",paint:{"circle-radius":["interpolate",["linear"],["zoom"],8,6,12,13],"circle-color":"#ff5a36","circle-opacity":.25,"circle-blur":.5}});
 m.addLayer({id:"cams",type:"circle",source:"cams",paint:{"circle-radius":["interpolate",["linear"],["zoom"],8,3,12,6.5],"circle-color":"#ff5a36","circle-stroke-color":"#fff","circle-stroke-width":1.5}});
 const hand=id=>{m.on("mouseenter",id,()=>{m.getCanvas().style.cursor="pointer"});m.on("mouseleave",id,()=>{m.getCanvas().style.cursor=""})};["cams","readers","area-fill"].forEach(hand);
 m.on("click",e=>{const r=5,box=[[e.point.x-r,e.point.y-r],[e.point.x+r,e.point.y+r]],hit=ids=>m.queryRenderedFeatures(box,{layers:ids})[0];let f;
  if(W.on.cams&&(f=hit(["cams"])))return openCam(f.properties.id);
  if(W.on.readers&&(f=hit(["readers"])))return toast("Plate reader camera. Its spot is public, its video is not.");
  if(W.on.areas&&(f=hit(["area-fill"])))pickTowns([townByName(f.properties.n)],{listen:true})})}
function applyLayers(){if(!W.ok)return;const vis=(id,v)=>{if(W.map.getLayer(id))W.map.setLayoutProperty(id,"visibility",v?"visible":"none")};
 vis("names",W.explore);vis("cams",W.on.cams);vis("cams-glow",W.on.cams);vis("readers",W.on.readers);vis("area-fill",W.on.areas);vis("area-line",W.on.areas);showFrame(W.fi);
 document.body.classList.toggle("areas",W.on.areas);$$("[data-layer]").forEach(b=>{const on=W.on[b.dataset.layer];b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)})}
function drawCams(){if(W.ok)W.map.getSource("cams").setData(fc(RC.list.filter(c=>W.explore||miles(S.lat,S.lon,c.lat,c.lon)<9).map(c=>pt(c.lon,c.lat,{id:c.id}))))}
let zoneMk=[];
function drawAreas(){if(!W.ok)return;const f=[],T=Radio.towns,sel=S.towns.map(t=>t.n.toLowerCase());zoneMk.forEach(z=>z.remove());zoneMk=[];
 for(const g in Radio.zoneOf){const m=Object.keys(T).filter(k=>T[k][2].includes(g));let s=90,n=-90,w=180,e=-180;m.forEach(k=>{s=Math.min(s,T[k][0]);n=Math.max(n,T[k][0]);w=Math.min(w,T[k][1]);e=Math.max(e,T[k][1])});
  const la=(s+n)/2,lo=(w+e)/2,km=Math.max(...m.map(k=>miles(la,lo,T[k][0],T[k][1])*1.609))+3.3,z=Radio.zoneOf[g];f.push({type:"Feature",geometry:{type:"Polygon",coordinates:[ring(la,lo,km)]},properties:{t:"zone",c:z.c,on:false}});
  const b=el("button","zone");b.type="button";b.style.setProperty("--c",z.c);b.append(el("i"),document.createTextNode(z.n));b.title="Hear only this area";b.onclick=ev=>{ev.stopPropagation();pickTowns(m.map(townByName),{listen:true})};
  const top=ring(la,lo,km)[g==="shamp"?44:12];zoneMk.push(new maplibregl.Marker({element:b,anchor:"center"}).setLngLat(top).addTo(W.map))}
 for(const k in T)f.push({type:"Feature",geometry:{type:"Polygon",coordinates:[ring(T[k][0],T[k][1],2.1)]},properties:{t:"town",n:k,c:Radio.zoneOf[T[k][2][0]].c,on:sel.includes(k)}});
 W.map.getSource("areas").setData(fc(f))}
let pins=[];
function drawTown(){if(!W.ok)return;pins.forEach(p=>p.remove());pins=S.towns.slice(0,20).map((t,i)=>{const e=el("div","pin"+(i?" small":""));e.append(el("i"),el("b"));return new maplibregl.Marker({element:e}).setLngLat([t.lon,t.lat]).addTo(W.map)})}

/* real station temperatures on the map */
async function loadTemps(){const ST=["KFRG","KISP","KHWV","KFOK","KJPX","KMTP","KJFK"];const got=await Promise.all(ST.map(async id=>{try{const j=await J(`https://api.weather.gov/stations/${id}/observations?limit=6`,300000);const o=(j.features||[]).find(f=>f.properties.temperature&&f.properties.temperature.value!=null&&Date.now()-new Date(f.properties.timestamp)<3*36e5);return o?{id,t:Math.round(cToF(o.properties.temperature.value)),c:o.geometry.coordinates,at:new Date(o.properties.timestamp)}:null}catch(e){return null}}));
 W.temps.forEach(x=>x.remove());W.temps=got.filter(Boolean).map(o=>{const e=el("div","tmp",o.t+"\u00B0");e.title="Airport weather station "+o.id+", "+hm12(o.at);return new maplibregl.Marker({element:e,anchor:"bottom",offset:[0,-8]}).setLngLat(o.c).addTo(W.map)})}

function tmpFit(){if(W.explore){$$(".tmp.off").forEach(e=>e.classList.remove("off"));return}const B=$$(".first h1,.first .now,.first .head,.first .lead,.first .alerts,.search,[data-towns],.hero h1,.hero .now,.hero .head,.hero .lead,.hero .alerts,.hero .side").map(e=>e.getBoundingClientRect()).filter(r=>r.width);$$(".tmp").forEach(e=>{const r=e.getBoundingClientRect();e.classList.toggle("off",B.some(b=>r.left<b.right+6&&r.right>b.left-6&&r.top<b.bottom+4&&r.bottom>b.top-4))})}
setInterval(()=>{if(W.ok&&!document.hidden)tmpFit()},400);

/* NOAA radar loop: about an hour, straight from the National Weather Service map server */
const RADAR="https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&request=";
async function loadRadar(){try{const r=await fetch(RADAR+"GetCapabilities&version=1.3.0");if(!r.ok)throw 0;const m=(await r.text()).match(/<Dimension[^>]*time[^>]*>([^<]*)</i);if(!m)throw 0;
  const all=m[1].split(",").map(s=>s.trim()).filter(s=>!isNaN(new Date(s))),last=+new Date(all[all.length-1]),pick=[];
  for(let k=9;k>=0;k--){const want=last-k*6*60000;let b=all[0];all.forEach(t=>{if(Math.abs(new Date(t)-want)<Math.abs(new Date(b)-want))b=t});if(!pick.includes(b))pick.push(b)}
  const old=W.frames.length;W.frames=pick;for(let i=0;i<old;i++){if(W.map.getLayer("rad"+i))W.map.removeLayer("rad"+i);if(W.map.getSource("rad"+i))W.map.removeSource("rad"+i)}
  pick.forEach((t,i)=>{W.map.addSource("rad"+i,{type:"raster",tileSize:512,maxzoom:10,bounds:[-76,39.4,-70,42.6],tiles:[RADAR+"GetMap&version=1.1.1&layers=conus_bref_qcd&styles=&format=image/png&transparent=true&srs=EPSG:3857&width=512&height=512&time="+encodeURIComponent(t)+"&bbox={bbox-epsg-3857}"]});
   W.map.addLayer({id:"rad"+i,type:"raster",source:"rad"+i,paint:{"raster-opacity":0,"raster-fade-duration":0,"raster-opacity-transition":{duration:0}}},"area-fill")});
  W.fi=pick.length-1;showFrame(W.fi);$$(".scrub").forEach(s=>{s.max=pick.length-1;s.value=W.fi});radarClear(pick[pick.length-1]);play(W.playing)}
 catch(e){W.frames=[];$$("[data-radar]").forEach(n=>{n.textContent="NOAA radar is not answering. Trying again shortly."});setTimeout(()=>{if(W.ok)loadRadar()},60000)}}
function showFrame(i){W.fi=i;W.frames.forEach((t,j)=>{if(W.map.getLayer("rad"+j))W.map.setPaintProperty("rad"+j,"raster-opacity",W.on.radar&&j===i?.8:0)});if(W.frames[i]){$$(".scrub").forEach(s=>{s.value=i});$$("[data-rt]").forEach(n=>{n.textContent=hm12(new Date(W.frames[i]))})}}
function play(on){W.playing=on;clearTimeout(W.timer);$$(".pp").forEach(b=>{b.classList.toggle("paused",!on);b.setAttribute("aria-label",on?"Pause the radar":"Play the radar")});if(!on)return;const step=()=>{if(!W.playing)return;const n=W.frames.length;if(n&&!document.hidden)showFrame((W.fi+1)%n);W.timer=setTimeout(step,W.fi===n-1?2200:480)};W.timer=setTimeout(step,1800)}
/* says plainly when there is nothing to see: counts the radar echoes over Long Island in the newest frame */
async function radarClear(t){try{const b=await bmp(RADAR+"GetMap&version=1.1.1&layers=conus_bref_qcd&styles=&format=image/png&transparent=true&srs=EPSG:4326&width=220&height=80&time="+encodeURIComponent(t)+"&bbox=-73.9,40.5,-71.8,41.25"),c=mkCanvas(220),g=c.getContext("2d");g.drawImage(b,0,0);const d=g.getImageData(0,0,220,80).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>60)n++;const p=n/17600;
  const s=p<.004?"Radar is clear over Long Island":p<.08?"A few echoes near Long Island":p<.4?"Rain or snow on part of the Island":"Rain or snow across Long Island";$$("[data-radar]").forEach(x=>{x.textContent=s})}catch(e){}}

/* full-screen live map */
function explore(on){W.explore=on;document.body.classList.toggle("explore",on);if(!W.map)return;const m=W.map;applyLayers();drawCams();["scrollZoom","dragPan","touchZoomRotate","doubleClickZoom"].forEach(h=>{if(on)m[h].enable();else if(h==="scrollZoom"||h==="doubleClickZoom"||touch)m[h].disable()});
 if(on){W.back=scrollY;m.easeTo({center:[S.lon,S.lat],zoom:10.4,pitch:40,bearing:-12,padding:{left:0,right:0,top:60,bottom:120},duration:calm?0:1400})}else{scrollTo({top:W.back||0,behavior:"instant"});fly(1200)}}

/* the page drives the camera: each section has its own view of the real island */
let shots=()=>[];function setShots(f){shots=f}
function shotNow(){const secs=$$("[data-shot]"),L=shots();if(!secs.length||!L.length)return null;const mid=scrollY+innerHeight*.45,tops=secs.map(s=>s.getBoundingClientRect().top+scrollY);let i=0;while(i<secs.length-1&&mid>=tops[i+1])i++;
 const a=L[Math.min(i,L.length-1)],b=L[Math.min(i+1,L.length-1)];if(i>=secs.length-1)return a;const start=Math.max(tops[i],tops[i+1]-innerHeight*.75),k=ss(start,tops[i+1],mid),mix=(p,q)=>p+(q-p)*k,pd=s=>mix(a.padding[s],b.padding[s]);
 return{center:[mix(a.center[0],b.center[0]),mix(a.center[1],b.center[1])],zoom:mix(a.zoom,b.zoom),pitch:mix(a.pitch,b.pitch),bearing:mix(a.bearing,b.bearing),padding:{left:pd("left"),right:pd("right"),top:pd("top"),bottom:pd("bottom")}}}
function fly(ms){if(!W.map||W.explore)return;const s=shotNow();if(!s)return;if(ms&&!calm)W.map.easeTo(Object.assign({duration:ms,essential:true},s));else W.map.jumpTo(s);W.sway=0;W.flyAt=Date.now()+(ms||0)}
const past=()=>document.body.classList.toggle("past",scrollY>innerHeight*.28);addEventListener("scroll",past,{passive:true});let ticking=false;addEventListener("scroll",()=>{if(ticking||W.explore)return;ticking=true;requestAnimationFrame(()=>{ticking=false;fly(0)})},{passive:true});addEventListener("resize",()=>fly(0),{passive:true});
function sway(){if(calm)return;let last=0;const f=t=>{requestAnimationFrame(f);if(t-last<33||!W.ok||W.explore||document.hidden||scrollY>innerHeight*.3||Date.now()<(W.flyAt||0)+300||Date.now()-W.userAt<9000)return;const dt=last?Math.min(t-last,100):0;last=t;W.sway=(W.sway||0)+dt;const s=shotNow();if(s){const a=W.sway/1000;W.map.jumpTo(Object.assign(s,{bearing:s.bearing+Math.sin(a/14)*7,zoom:s.zoom+Math.sin(a/19)*.1}))}};requestAnimationFrame(f)}
