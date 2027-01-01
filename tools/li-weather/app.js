setShots(()=>{const H=innerHeight,P=b=>({left:0,right:0,top:120,bottom:b||0});
 return[{center:[S.lon,S.lat],zoom:innerWidth>700?9.9:9.25,pitch:46,bearing:-24,padding:P(H*.42)},{center:[S.lon,S.lat],zoom:12,pitch:60,bearing:18,padding:P(0)},{center:[-72.75,40.85],zoom:9,pitch:44,bearing:-12,padding:P(0)},{center:[-71.95,41.05],zoom:10.9,pitch:58,bearing:-64,padding:P(0)}]});
go();
const _ex=explore;explore=function(on){_ex(on);$("#tR").classList.toggle("on",on);$("#tW").classList.toggle("on",!on)};$("#tW").onclick=()=>{if(W.explore)explore(false);else scrollTo({top:0,behavior:calm?"auto":"smooth"})};
