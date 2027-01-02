/* ---------- the stage: the real island, drawn once from NASA's clear-day satellite picture, with the live layers on top.
   No map engine and nothing that redraws while you look: the picture is built before it is shown, then it stays still. ---------- */
const MERC=20037508.342789244,mx=lon=>lon*MERC/180,my=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*MERC/Math.PI;
const GIBS="https://gibs.earthdata.nasa.gov/wmts/epsg3857/best",CLEAR_DAY="2026-09-08";
const BOX={w:-74.62,e:-71.28,s:39.86,n:41.52},ISLE={w:-74.04,e:-71.86,lon:-72.93,lat:40.87};
/* the ocean side of the island, west to east: the words start just below it */
const SHORE=[[-74.3,40.47],[-74.0,40.56],[-73.75,40.58],[-73.5,40.59],[-73.25,40.62],[-73.0,40.65],[-72.75,40.76],[-72.5,40.83],[-72.25,40.9],[-72.05,40.98],[-71.9,41.03]];
const ST={on:{radar:true,cams:true,areas:false,readers:false},frames:[],fi:0,playing:true,ready:false,temps:[],near:[],k:1,tilt:24,P:1600,ox:0,oy:0,ax:0,ay:0};
const mkCanvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h||w;return c};
async function bmp(u){const r=await fetch(u);if(!r.ok)throw new Error("picture "+r.status);return createImageBitmap(await r.blob())}
/* a place on the flat picture, in screen pixels of the picture */
const px=(lon,lat)=>[(mx(lon)-mx(BOX.w))*ST.k,(my(BOX.n)-my(lat))*ST.k];
/* where that place lands on the screen once the picture is tilted (the same sum the browser does) */
function scr(lon,lat){const p=px(lon,lat),dx=p[0]-ST.ox,dy=p[1]-ST.oy,t=ST.tilt*Math.PI/180,s=ST.P/(ST.P-dy*Math.sin(t));return[ST.ax+dx*s,ST.ay+dy*Math.cos(t)*s]}
const lonAt=x=>ISLE.lon+(x-ST.ax)/(ST.k*MERC/180);

function layoutStage(){const st=$("#stage");if(!st)return;const W=st.clientWidth,H=st.clientHeight;if(!W||!H)return;const ph=W<700,mid=W<1180;
 const f=+st.dataset.f||(ph?.95:mid?.86:.63),ax=(+st.dataset.ax||(mid?.5:.405))*W,ay=(+st.dataset.ay||(ph?.17:mid?.2:.19))*H;
 ST.tilt=ph?14:24;ST.k=W*f/(mx(ISLE.e)-mx(ISLE.w));const o=px(ISLE.lon,ISLE.lat),B=px(BOX.e,BOX.s),pl=$("#plane");ST.ox=o[0];ST.oy=o[1];ST.ax=ax;ST.ay=ay;ST.W=W;ST.H=H;
 pl.style.left=ax-o[0]+"px";pl.style.top=ay-o[1]+"px";pl.style.width=B[0]+"px";pl.style.height=B[1]+"px";pl.style.transformOrigin=o[0]+"px "+o[1]+"px";pl.style.setProperty("--tilt",ST.tilt+"deg");
 pl.parentNode.style.perspective=ST.P+"px";pl.parentNode.style.perspectiveOrigin=ax+"px "+ay+"px";
 placeLand();placeMarks();drawDots();if(typeof onStage==="function")onStage(W,H)}

function placeLand(){const T=ST.T;if(!T)return;const a=px(T.lonOf(T.x0),T.latOf(T.y0)),b=px(T.lonOf(T.x1+1),T.latOf(T.y1+1));["#land","#shoal"].forEach(s=>{const c=$(s);if(c){c.style.left=a[0]+"px";c.style.top=a[1]+"px";c.style.width=b[0]-a[0]+"px";c.style.height=b[1]-a[1]+"px"}})}

/* NASA's picture shows deep water as black. Black becomes see-through, so the sea below shows; the land is lifted a little, like a clear noon. */
function loadLand(){const cv=$("#land");if(!cv)return;const dpr=Math.min(2,devicePixelRatio||1),need=ST.k*MERC*2/256*dpr,z=Math.max(8,Math.min(11,Math.ceil(Math.log2(need)+.15))),n=2**z;
 const X=lon=>Math.floor((lon+180)/360*n),Y=lat=>{const r=lat*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n)},lonOf=x=>x/n*360-180,latOf=y=>180/Math.PI*Math.atan(Math.sinh(Math.PI*(1-2*y/n)));
 const T=ST.T={z,x0:X(BOX.w),x1:X(BOX.e),y0:Y(BOX.n),y1:Y(BOX.s),lonOf,latOf};cv.width=(T.x1-T.x0+1)*256;cv.height=(T.y1-T.y0+1)*256;
 const G=cv.getContext("2d"),sc=mkCanvas(256),g=sc.getContext("2d",{willReadFrequently:true}),lut=new Uint8ClampedArray(256);for(let i=0;i<256;i++)lut[i]=255*Math.pow(i/255,.78)*1.04;
 let left=0,got=0;const done=()=>{if(--left<=0)finishLand(got)};
 for(let x=T.x0;x<=T.x1;x++)for(let y=T.y0;y<=T.y1;y++){const w=lonOf(x),top=latOf(y);if((w>-73.87&&top<40.5)||(w>-71.86&&top<41)||w>-71.46)continue;left++;
  const im=new Image();im.crossOrigin="anonymous";im.decoding="async";
  im.onload=()=>{try{g.clearRect(0,0,256,256);g.drawImage(im,0,0,256,256);const d=g.getImageData(0,0,256,256),a=d.data;
    for(let i=0;i<a.length;i+=4){const r=a[i],v=a[i+1],b=a[i+2],L=r*.3+v*.59+b*.11;if(L<=9){a[i+3]=0;continue}const R=lut[r],V=lut[v],Bl=lut[b],m=(R+V+Bl)/3;a[i]=m+(R-m)*1.16;a[i+1]=m+(V-m)*1.16;a[i+2]=m+(Bl-m)*1.16;a[i+3]=L>=30?255:(L-9)*12.1}
    g.putImageData(d,0,0);G.drawImage(sc,(x-T.x0)*256,(y-T.y0)*256);got++}catch(e){}done()};
  im.onerror=done;im.src=`${GIBS}/HLS_S30_Nadir_BRDF_Adjusted_Reflectance/default/${CLEAR_DAY}/GoogleMapsCompatible_Level12/${z}/${y}/${x}.jpg`}
 placeLand();setTimeout(()=>finishLand(got),10000)}
function finishLand(got){if(ST.ready)return;ST.ready=true;const st=$("#stage"),L=$("#land"),s=$("#shoal");
 if(got&&s){const w=Math.round(L.width/12),h=Math.round(L.height/12);s.width=w;s.height=h;const c=s.getContext("2d");c.globalAlpha=.17;for(let i=0;i<10;i++){const a=i/10*Math.PI*2;c.drawImage(L,Math.cos(a)*2.4,Math.sin(a)*2.4,w,h)}c.globalAlpha=1;c.globalCompositeOperation="source-in";c.fillStyle="#a8f3e2";c.fillRect(0,0,w,h)}
 st.classList.add("ready",got?"hasland":"noland");applyLayers();loadRadar();loadTemps()}

/* ---------- live marks: temperatures, your towns, the nearest cameras, the scanner areas ---------- */
function mark(cls,lon,lat,tag){const e=el(tag||"div","mk "+cls);e.dataset.lon=lon;e.dataset.lat=lat;return e}
function drawMarks(){const box=$("#marks");if(!box)return;const out=[];
 if(ST.on.areas&&CLIENT.radio)Object.keys(Radio.towns).forEach(n=>{const t=Radio.towns[n],zid=t[2][0],z=Radio.zoneOf[zid],nm=TITLE(n),e=mark("zone",t[1],t[0],"button");e.type="button";e.style.setProperty("--c",ZC[zid]||"#fff");e.title=nm+": "+(z?z.n:"scanner");e.setAttribute("aria-label","Hear "+nm+" on the scanner");e.onclick=()=>pickTowns([townByName(nm)||{n:nm,lat:t[0],lon:t[1]}],{listen:true});out.push(e)});
 ST.temps.forEach(o=>{const e=mark("flag up",o.c[0],o.c[1]);e.append(el("b",null,o.t+"\u00B0"));e.title="Airport weather station "+o.id+", measured "+hm12(o.at);out.push(e)});
 const put=ST.temps.map(o=>px(o.c[0],o.c[1])).concat((S.towns||[]).slice(0,6).map(o=>px(o.lon,o.lat))),base=put.length;if(ST.on.cams&&ST.W>=700)ST.near.forEach(x=>{const q=px(x.c.lon,x.c.lat);if(put.length-base>=5||put.some(o=>Math.hypot(o[0]-q[0],o[1]-q[1])<40))return;put.push(q);const e=mark("camdot up",x.c.lon,x.c.lat,"button");e.type="button";e.innerHTML=CAMI;e.setAttribute("aria-label","Watch live: "+x.c.n);e.title=x.c.n;e.onclick=()=>openCam(x.c.id);out.push(e)});
 (S.towns||[]).slice(0,6).forEach((t,i)=>{const e=mark("pin up"+(i?"":" main"),t.lon,t.lat);e.append(el("span",null,t.n));out.push(e)});
 box.replaceChildren(...out);placeMarks()}
function placeMarks(){const r=3.1*1609.34/Math.cos(40.9*Math.PI/180)*ST.k,bar=document.querySelector(".bar,.abar"),st=$("#stage"),lim=bar&&st?bar.getBoundingClientRect().bottom-st.getBoundingClientRect().top+46:0;
 $$("#marks .mk").forEach(e=>{const lon=+e.dataset.lon,lat=+e.dataset.lat,p=px(lon,lat);e.style.left=p[0]+"px";e.style.top=p[1]+"px";if(e.classList.contains("zone"))e.style.width=e.style.height=2*r+"px";else if(e.classList.contains("up")){const sp=scr(lon,lat),y=sp[1],low=y<lim;e.hidden=sp[0]<26||sp[0]>ST.W-26;e.classList.toggle("low",low);if(low&&y<lim-40)e.style.top=p[1]+(lim-40-y)/.85+"px"}})}
/* every state road camera on the island as a small dot, and the plate reader spots, on one flat sheet */
function drawDots(){const c=$("#dots"),pl=$("#plane");if(!c||!pl)return;const pw=parseFloat(pl.style.width)||0,phh=parseFloat(pl.style.height)||0;if(!pw)return;const q=Math.min(2,devicePixelRatio||1,3000/pw);c.width=Math.round(pw*q);c.height=Math.round(phh*q);const g=c.getContext("2d");g.scale(q,q);
 if(ST.on.readers&&typeof READERS!=="undefined"){g.fillStyle="rgba(255,255,255,.96)";g.strokeStyle="rgba(6,40,58,.85)";g.lineWidth=1;READERS.forEach(r=>{const p=px(r[1],r[0]);g.beginPath();g.moveTo(p[0],p[1]-3.6);g.lineTo(p[0]+3.6,p[1]);g.lineTo(p[0],p[1]+3.6);g.lineTo(p[0]-3.6,p[1]);g.closePath();g.fill();g.stroke()})}
 if(ST.on.cams&&RC.list.length){g.fillStyle="rgba(255,216,74,.95)";g.strokeStyle="rgba(6,40,58,.6)";g.lineWidth=.8;const rr=Math.max(.85,Math.min(1.8,ST.k*520)),cell=rr*3.4,seen=new Set();g.lineWidth=rr>1.3?.8:.5;RC.list.forEach(k=>{const p=px(k.lon,k.lat),key=Math.round(p[0]/cell)+"_"+Math.round(p[1]/cell);if(seen.has(key))return;seen.add(key);g.beginPath();g.arc(p[0],p[1],rr,0,7);g.fill();g.stroke()})}}
function applyLayers(){const st=$("#stage");if(!st)return;Object.keys(ST.on).forEach(k=>{st.classList.toggle("l-"+k,!!ST.on[k])});$$("[data-layer]").forEach(b=>{b.setAttribute("aria-pressed",!!ST.on[b.dataset.layer])});drawDots();drawMarks()}

/* ---------- live temperatures at the island's airports ---------- */
async function loadTemps(){const IDS=["KFRG","KISP","KHWV","KFOK","KJPX","KMTP","KJFK"];const got=await Promise.all(IDS.map(async id=>{try{const j=await J(`https://api.weather.gov/stations/${id}/observations?limit=6`,300000);const o=(j.features||[]).find(f=>f.properties.temperature&&f.properties.temperature.value!=null&&Date.now()-new Date(f.properties.timestamp)<3*36e5);return o?{id,t:Math.round(cToF(o.properties.temperature.value)),c:o.geometry.coordinates,at:new Date(o.properties.timestamp)}:null}catch(e){return null}}));
 ST.temps=got.filter(Boolean);drawMarks()}

/* ---------- NOAA radar loop: about an hour, one picture per step, laid exactly over the island ---------- */
const RADAR="https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&request=";
async function loadRadar(){const box=$("#radar");if(!box)return;try{const r=await fetch(RADAR+"GetCapabilities&version=1.3.0");if(!r.ok)throw 0;const m=(await r.text()).match(/<Dimension[^>]*time[^>]*>([^<]*)</i);if(!m)throw 0;
  const all=m[1].split(",").map(s=>s.trim()).filter(s=>!isNaN(new Date(s))),last=+new Date(all[all.length-1]),pick=[];
  for(let k=9;k>=0;k--){const want=last-k*6*60000;let b=all[0];all.forEach(t=>{if(Math.abs(new Date(t)-want)<Math.abs(new Date(b)-want))b=t});if(!pick.includes(b))pick.push(b)}
  if(pick.join()===ST.frames.join())return;ST.frames=pick;const w=Math.min(1280,Math.max(640,Math.round(parseFloat($("#plane").style.width)||900))),h=Math.round(w*(my(BOX.n)-my(BOX.s))/(mx(BOX.e)-mx(BOX.w))),bb=[mx(BOX.w),my(BOX.s),mx(BOX.e),my(BOX.n)].map(v=>v.toFixed(0)).join(",");
  box.replaceChildren(...pick.map(t=>{const im=new Image();im.alt="";im.decoding="async";im.src=RADAR+"GetMap&version=1.1.1&layers=conus_bref_qcd&styles=&format=image/png&transparent=true&srs=EPSG:3857&width="+w+"&height="+h+"&time="+encodeURIComponent(t)+"&bbox="+bb;return im}));
  showFrame(pick.length-1);radarClear(pick[pick.length-1]);play(ST.playing)}
 catch(e){ST.frames=[];$$("[data-radar]").forEach(n=>{n.textContent="NOAA radar is not answering. Trying again shortly."});setTimeout(loadRadar,60000)}}
function showFrame(i){ST.fi=i;$$("#radar img").forEach((im,j)=>{im.classList.toggle("on",j===i)});if(ST.frames[i])$$("[data-rt]").forEach(n=>{n.textContent="Radar "+hm12(new Date(ST.frames[i]))})}
function play(on){ST.playing=on;clearTimeout(ST.timer);$$(".pp").forEach(b=>{b.classList.toggle("paused",!on);b.setAttribute("aria-label",on?"Pause the radar":"Play the radar")});if(!on)return;const step=()=>{if(!ST.playing)return;const n=ST.frames.length;if(n>1&&!document.hidden&&ST.on.radar)showFrame((ST.fi+1)%n);ST.timer=setTimeout(step,ST.fi===n-1?2400:520)};ST.timer=setTimeout(step,2000)}
/* says plainly when there is nothing to see: counts the radar echoes over Long Island in the newest picture */
async function radarClear(t){try{const b=await bmp(RADAR+"GetMap&version=1.1.1&layers=conus_bref_qcd&styles=&format=image/png&transparent=true&srs=EPSG:4326&width=220&height=80&time="+encodeURIComponent(t)+"&bbox=-73.9,40.5,-71.8,41.25"),c=mkCanvas(220,80),g=c.getContext("2d");g.drawImage(b,0,0);const d=g.getImageData(0,0,220,80).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>60)n++;const p=n/17600;
  const s=p<.004?"clear over Long Island":p<.08?"a few echoes near Long Island":p<.4?"rain or snow on part of the Island":"rain or snow across Long Island";$$("[data-radar]").forEach(x=>{x.textContent=s})}catch(e){$$("[data-radar]").forEach(x=>{x.textContent="live loop"})}}
