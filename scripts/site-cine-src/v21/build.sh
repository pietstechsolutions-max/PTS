set -e
OUT=$1
cd /home/claude/work
SKIN15=$(cat /tmp/skin21.txt) V14=1 python3 scripts/build.py > /tmp/v21/b1.log 2>&1
python3 scripts/mkshell15.py > /tmp/v21/b2.log 2>&1
python3 scripts/tools21.py /home/claude/work/site > /tmp/v21/b2t.log 2>&1
python3 scripts/release15.py > /tmp/v21/b3.log 2>&1
cd /home/claude/pts-cine && npm run build > /tmp/v21/b4.log 2>&1 && git checkout -- public/assets/assistant.js
cd /home/claude/work
SKIN15=$(cat /tmp/skin21.txt) INLINE_D="loc_all,loc_li,loc_nassau,loc_suffolk,loc_nyc,loc_hv,loc_cap,blog_desk,par_counter,links_dash,fleet_lot,nf_cable,plan_table,fin_desk,fleet_fuel,cov_model,tablet,apt,ap,ap2,ph_conf,door,mb_pizza,bullet,smscene,mb_box,lperm,turret,tv,por_phone,swtablet,camwifi,sup_call,p2p,plate,ptz2,por_laptop,swlaptop,ds_tablet,plan_noc" python3 scripts/pub17.py $OUT > /tmp/v21/b5.log 2>&1
python3 scripts/pub21extra.py $OUT > /tmp/v21/b6.log 2>&1
echo BUILD-OK
node /home/claude/work/scripts/dash21.mjs "$1"
