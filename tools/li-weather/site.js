/* ---------- website only: the menu bar slips away on the way down and pops back on the way up ---------- */
(()=>{const bar=$("#bar"),sheet=$("#sheet"),menu=$(".menu");let last=0;
 addEventListener("scroll",()=>{const y=scrollY;bar.classList.toggle("hide",y>last&&y>160&&sheet.hidden);last=y},{passive:true});
 menu.onclick=()=>{sheet.hidden=!sheet.hidden;menu.setAttribute("aria-expanded",!sheet.hidden)};
 addEventListener("keydown",e=>{if(e.key==="Escape"&&!sheet.hidden){sheet.hidden=true;menu.setAttribute("aria-expanded",false)}});
 go()})();
