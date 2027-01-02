/* ---------- app only: the tab bar. Weather and Radar are live in this first piece; the others come next. ---------- */
(()=>{const ph=$("#phone"),st=$("#stage"),sc=$(".ascroll");
 $$("[data-tab]").forEach(b=>{b.onclick=()=>{const radar=b.dataset.tab==="radar";$$("[data-tab]").forEach(x=>{x.classList.toggle("on",x===b);if(x===b)x.setAttribute("aria-current","page");else x.removeAttribute("aria-current")});
   ph.classList.toggle("radar",radar);if(radar){st.dataset.ay=.3;st.dataset.f=1.5;ST.on.radar=true;play(true)}else{delete st.dataset.ay;delete st.dataset.f}sc.scrollTo({top:0,behavior:"smooth"});layoutStage();applyLayers()}});
 go()})();
