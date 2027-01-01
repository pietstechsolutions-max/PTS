"""The FAKE scanner server and fake map data that the self-tests put in the page (no real network).
Shared by test_mock.py, test_phone.py (Chrome) and test_webkit.py (Safari's engine family)."""
MOCK = r"""
(() => {
  const CFG_DEFAULT={systems:[
    {id:1,label:"Suffolk County P25",talkgroups:[
      {id:103,label:"RPD",name:"Riverhead Police",group:"East End PD",tag:"Law Dispatch"},
      {id:105,label:"RPD C2C",name:"Riverhead PD Car-Car",group:"East End PD",tag:"Law Tac"},
      {id:10301,label:"RFD1",name:"Riverhead 1",group:"Fire East",tag:"Fire Dispatch"},
      {id:10303,label:"RFD2",name:"Riverhead 2",group:"Fire East",tag:"EMS Dispatch"},
      {id:111,label:"SPD",name:"Southold Police",group:"East End PD",tag:"Law Dispatch"},
      {id:10351,label:"SFD1",name:"Southold Fire 1",group:"Fire East",tag:"Fire Dispatch"},
      {id:3711,label:"7PCT",name:"7th Precinct",group:"SCPD",tag:"Law Dispatch"},
      {id:10401,label:"SHFD1",name:"Southampton 1",group:"Fire East",tag:"Fire Dispatch"},
      {id:3511,label:"SCPD 5th Pct",name:"5th Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:3611,label:"SCPD 6th Pct",name:"6th Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:3211,label:"SCPD 2nd Pct",name:"2nd Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:3411,label:"SCPD 4th Pct",name:"4th Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:85,label:"FRES Dispatch",name:"Fire/Rescue/Emergency Services - Dispatch",group:"County Fire",tag:"Fire Dispatch"},
      {id:67,label:"Northport PD",name:"Police",group:"Northport",tag:"Law Dispatch"},
      {id:19,label:"Babylon Bus",name:"Babylon Area Buses",group:"County Transit",tag:"Transportation"},
      {id:999,label:"<img src=x onerror=window.__xss=1>",name:"<b>Bus</b> Ops",group:"Transit",tag:"Transportation"}]},
    {id:5,label:"Division 5",talkgroups:[{id:483450,label:"Patchogue Ambulance",name:"Patchogue Ambulance",group:"Patchogue",tag:"EMS-Talk"},{id:3945,label:"5th Division Scan",name:"5th Division Scan",group:"Suffolk",tag:"Multi-Dispatch"},{id:2529,label:"N Patchogue FD",name:"North Patchogue FD",group:"Suffolk",tag:"Fire Dispatch"}]},
    {id:2,label:"Division 2",talkgroups:[{id:470975,label:"Commack FD Page",name:"Commack FD Page",group:"Commack",tag:"Fire Dispatch"},{id:2020,label:"2nd Div Scan",name:"2nd Div",group:"Miscellaneous",tag:"Multi-Dispatch"}]},
    {id:7,label:"Southampton",talkgroups:[{id:2523,label:"SHPD",name:"SH Town PD",group:"PD",tag:"Law Dispatch"},{id:2524,label:"967",name:"PD 967",group:"PD",tag:"Law"},{id:2525,label:"EMS",name:"SH EMS",group:"EMS",tag:"EMS Dispatch"},{id:2527,label:"WHA",name:"Westhampton Amb",group:"EMS",tag:"EMS"}]},
    {id:51,label:"Brookhaven 51",talkgroups:[{id:2522,label:"RPFD",name:"Rocky Point Fire",group:"Fire",tag:"Fire Dispatch"}]}]};
  const CFG_OTHER={systems:[{id:5,label:"Somewhere County",talkgroups:[{id:1,label:"FD",name:"Springfield Fire Dispatch",group:"Fire",tag:"Fire Dispatch"},{id:2,label:"PD",name:"Springfield Police",group:"Law",tag:"Law Dispatch"}]}]};
  window.__sent=[];window.__urls=[];
  class FakeWS{constructor(u){this.url=u;this.readyState=0;window.__urls.push(u);window.__lastws=this;
     const bad=/^ws:\/\/insecure-only/.test(u)?false:/^wss:\/\/insecure-only/.test(u);
     setTimeout(()=>{ if(bad||/unreachable/.test(u)){this.readyState=3;this.onclose&&this.onclose({code:1006});return}
        this.readyState=1;this.onopen&&this.onopen({})},30)}
   send(d){window.__sent.push(d);const x=JSON.parse(d);
     if(x[0]==="CFG")setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["CFG",/suffolkscanner/.test(this.url)?CFG_DEFAULT:CFG_OTHER])}),20);
     if(x[0]==="VER"&&!window.__nover)setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["VER",{version:"6.6.3"}])}),10);
     if(x[0]==="LFM"){this.map=x[1];}
     if(x[0]==="LCL"){const o=x[1],mk=(id,sys,tg,ago)=>({id,dateTime:new Date(Date.now()-ago*60000).toISOString(),system:sys,talkgroup:tg});
       const res=o.offset?[]:[mk(9001,1,103,1),mk(9002,1,999,2),mk(9003,7,2523,3),mk(9004,1,3711,4),mk(9005,1,10301,5),mk(9006,51,2522,1500),mk(9007,1,3511,7),mk(9008,1,103,9),mk(9009,7,2525,11),mk(9010,1,105,12),mk(9011,1,3711,13),mk(9012,1,103,14),mk(9013,1,3711,15),mk(9014,1,3711,16)];
       setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["LCL",{count:14,dateStart:"2026-07-10T00:00:00Z",dateStop:new Date().toISOString(),options:o,results:res}])}),15)}
     if(x[0]==="CAL"&&typeof x[1]==="number"){const id=x[1];window.__calreq=(window.__calreq||0)+1;setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["CAL",{id,system:Math.floor(id/100000),talkgroup:id%100000,dateTime:new Date().toISOString(),audioType:"audio/wav",audio:{type:"Buffer",data:Array.from(atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=")).map(c=>c.charCodeAt(0))}},"p"])}),15)}}
   close(){this.readyState=3;const f=this.onclose;setTimeout(()=>f&&f({code:1000}),0)}
   fire(sys,tg){this.onmessage&&this.onmessage({data:JSON.stringify(["CAL",{id:Math.random(),system:sys,talkgroup:tg,dateTime:new Date().toISOString(),audioType:"audio/wav",audio:{type:"Buffer",data:Array.from(atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=")).map(c=>c.charCodeAt(0))}}])})}}
  window.WebSocket=FakeWS;
  const of=window.fetch;
  window.fetch=(u0,o)=>{const u=typeof u0==="string"?u0:String((u0&&u0.url)||u0);if(!/arcgisonline|tile\.openstreetmap/.test(u))window.__fetches=(window.__fetches||[]).concat(u.slice(0,80));
    if(u.includes("nominatim.openstreetmap.org/reverse")&&window.__nonom)return Promise.resolve(new Response("blocked",{status:429}));   // the town lookup is down: the page must ask the Census instead
    if(u.includes("nominatim.openstreetmap.org/reverse"))return Promise.resolve(new Response(JSON.stringify({address:{road:"Main <i>Road</i>",hamlet:"Riverhead",town:"Town of Riverhead",county:"Suffolk County"}}),{status:200}));
    if(u.includes("nominatim"))return Promise.resolve(new Response(JSON.stringify(/zzzz/.test(u)?[]:/bellport/i.test(u)?[{lat:"40.7570",lon:"-72.9393",address:{village:"Bellport",town:"Town of Brookhaven",county:"Suffolk County"}}]:[{lat:"41.0648",lon:"-72.4262"}]),{status:200}));
    if(u.includes("carsprogram"))return Promise.resolve(new Response(JSON.stringify({type:"FeatureCollection",features:[
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.66,40.92]},properties:{id:1,name:"NY25 at <b>Test</b> Rd",public:true,route:"NY 25",cameraOwner:"NYSDOT",views:[{type:"WMP",url:"https://example.invalid/a/playlist.m3u8",videoPreviewUrl:"https://example.invalid/a.png",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.70,40.93]},properties:{id:2,name:"Still cam",public:true,cameraOwner:"NYSDOT",views:[{type:"STILL_IMAGE",url:"https://example.invalid/b.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-73.97,40.78]},properties:{id:3,name:"Far away",public:true,cameraOwner:"NYC DOT",views:[{type:"STILL_IMAGE",url:"https://example.invalid/c.jpg",broken:false}]}},
      /* eight cameras a hostile feed might send: every one must be dropped (this website's own address, plain http, a name and password in the address, a place off the globe, not an address at all, and three computers on the visitor's own network) */
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.61,40.91]},properties:{id:901,name:"Own site",public:true,views:[{type:"STILL_IMAGE",url:"https://www.pietstechsolutions.com/api/hub?do=1",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.62,40.91]},properties:{id:902,name:"Plain http",public:true,views:[{type:"STILL_IMAGE",url:"http://example.invalid/p.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.63,40.91]},properties:{id:903,name:"Password",public:true,views:[{type:"STILL_IMAGE",url:"https://user:pw@example.invalid/q.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[999,999]},properties:{id:904,name:"Off the globe",public:true,views:[{type:"STILL_IMAGE",url:"https://example.invalid/r.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.64,40.91]},properties:{id:905,name:"Not an address",public:true,views:[{type:"STILL_IMAGE",url:"javascript:alert(1)",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.65,40.91]},properties:{id:906,name:"Home router",public:true,views:[{type:"STILL_IMAGE",url:"https://192.168.1.1/reboot.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.66,40.91]},properties:{id:907,name:"This computer",public:true,views:[{type:"STILL_IMAGE",url:"https://localhost:8443/x.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.67,40.91]},properties:{id:908,name:"Number in disguise",public:true,views:[{type:"STILL_IMAGE",url:"https://2130706433/x.jpg",broken:false}]}},null,7,{geometry:null}].concat(Array.from({length:window.__manycams||12},(_,i)=>({type:"Feature",geometry:{type:"Point",coordinates:[-72.95+(i%12)*0.03-Math.floor(i/12)*0.0005,40.80+(i%12)*0.004+Math.floor(i/12)*0.0003]},properties:{id:11+i,name:"Extra cam "+(i+1),public:true,route:"NY 27",cameraOwner:"NYSDOT",views:[{type:"STILL_IMAGE",url:"https://example.invalid/x"+i+".jpg",broken:false}]}})))}),{status:200}));   // 12 more so the camera wall has several rows (window.__manycams = a bigger number for a full wall)
    if(u.includes("overpass"))return Promise.resolve(new Response(JSON.stringify({elements:[{type:"node",id:1,lat:41.07,lon:-72.43,tags:{manufacturer:"Flock Safety",direction:"90"}},{type:"node",id:7,lat:41.072,lon:-72.432,tags:{manufacturer:"Flock Safety",direction:"0-999999999"}},{type:"node",id:8,lat:41.073,lon:-72.433,tags:{direction:"1e9;-5;400;10;20;30;40;50;60;70;80"}},{type:"node",id:2,lat:41.071,lon:-72.431,tags:{"surveillance:brand":"<img onerror=window.__xss=1 src=x>"}}]}),{status:200}));
    return of(u0,o)};
})();
"""
