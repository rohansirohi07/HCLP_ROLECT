const $=s=>document.querySelector(s);
const R={Temperature_C:[150,220,.1,'Temperature','°C'],Pressure_bar:[2,8,.01,'Pressure','bar'],Speed_rpm:[100,400,1,'Stirring speed','rpm'],Time_min:[30,120,.1,'Time','min']};
const COL={Poor:'#ff5c7a',Acceptable:'#ffb347',Good:'#2de2c8'};
const V={Temperature_C:185,Pressure_bar:4,Speed_rpm:250,Time_min:75},D={...V};
const P=[['Viscosity_mPa_s','Viscosity','mPa·s',157,1302,700,900,0],['Density_g_cm3','Density','g/cm³',.954,.993,.967,.983,4],['Purity_pct','Purity','%',95,100,99.2,100,2]];
const post=(u,b)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
const tween=(el,to,dec=0,ms=900)=>{const f=parseFloat(el.dataset.v||0),t0=performance.now();el.dataset.v=to;(function s(t){const k=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-k,3);el.textContent=(f+(to-f)*e).toFixed(dec);if(k<1)requestAnimationFrame(s)})(t0)};

// hero title: letters drop in one by one
$('#title').innerHTML=[...'Product Quality Lab'].map((c,i)=>c==' '?' ':`<span style="animation-delay:${.15+i*.06}s">${c}</span>`).join('');

// sliders
Object.entries(R).forEach(([k,[lo,hi,st,name,u]])=>{
  const d=document.createElement('div');d.className='sl';
  d.innerHTML=`<label>${name}<b><i id="v_${k}">${V[k]}</i> ${u}</b></label><input type="range" id="s_${k}" min="${lo}" max="${hi}" step="${st}" value="${V[k]}">`;
  $('#sliders').append(d);
  $('#s_'+k).oninput=e=>setV(k,+e.target.value,true);setV(k,V[k]);
});
function setV(k,v,go){V[k]=v;const s=$('#s_'+k),[lo,hi,st]=R[k];s.value=v;s.style.setProperty('--p',(v-lo)/(hi-lo)*100+'%');
  $('#v_'+k).textContent=v.toFixed(st<.1?2:st<1?1:0);if(go)run()}

// property rows
$('#props').innerHTML=P.map((p,i)=>{const[,n,u,lo,hi,a,b]=p;
  return`<div class="ph"><span>${n}</span><b><i id="pv${i}">0</i> ${u}</b></div><div class="track"><u style="left:${(a-lo)/(hi-lo)*100}%;width:${(b-a)/(hi-lo)*100}%"></u><s id="pm${i}" style="left:0"></s></div>`}).join('');

const Z=[[400,1150],[.955,.993],[97,101]],des=(x,a,b,c,d)=>Math.max(0,Math.min(1,x<b?(x-a)/(b-a):x>c?(d-x)/(d-c):1));
let IMP=null,LASTTXT='',tm,last='';
function run(){clearTimeout(tm);tm=setTimeout(async()=>{show(await post('/api/predict',V))},110)}
function show(r){
  report(r);tween($('#score'),r.score,1);
  const g=$('#garc'),c=COL[r.class];g.style.strokeDashoffset=465*(1-r.score/100);g.style.stroke=c;g.style.color=c;
  const pl=$('#pill');pl.textContent=r.class;pl.style.background=c;
  if(last!=r.class){pl.classList.add('pop');setTimeout(()=>pl.classList.remove('pop'),450);last=r.class}
  P.forEach((p,i)=>{tween($('#pv'+i),r[p[0]],p[7]);$('#pm'+i).style.left=Math.max(0,Math.min(1,(r[p[0]]-p[3])/(p[4]-p[3])))*100+'%'});
}
// detailed report under the predicted batch
function report(r){
  const L=[],dd=[];
  L.push(['Result',`Predicted quality score ${r.score.toFixed(1)}, class ${r.class}. (Poor up to 60, Acceptable 60 to 88, Good above 88.)`]);
  L.push(['Settings',`Temperature ${V.Temperature_C.toFixed(1)} °C, pressure ${V.Pressure_bar.toFixed(2)} bar, speed ${V.Speed_rpm.toFixed(0)} rpm, time ${V.Time_min.toFixed(1)} min.`]);
  P.forEach((p,i)=>{const v=r[p[0]],a=p[5],b=p[6],d=des(v,Z[i][0],a,b,Z[i][1]);dd.push(d);
    L.push([p[1],`${v.toFixed(p[7])} ${p[2]}. `+(v<a||v>b?`This is ${v<a?'below':'above'} the ideal range ${a} to ${b}, so its desirability drops to ${Math.round(d*100)}%.`:`Inside the ideal range ${a} to ${b}, so there is no penalty.`)])});
  const w=dd.indexOf(Math.min(...dd));
  if(dd[w]>=.999)L.push(['Why this score','All three properties are in their ideal range, so the score is at its maximum.']);
  else{const o=IMP&&IMP[P[w][0]],t=o?Object.entries(o).sort((x,y)=>y[1]-x[1]).slice(0,2).map(e=>R[e[0]][3].toLowerCase()+' ('+e[1]+'%)').join(' and '):'',n=P[w][1].toLowerCase();
    L.push(['Why this score',`The score is the geometric mean of the three desirabilities, so the weakest property pulls it down the most. Here that is ${n}.`+(t?` In the model, ${n} depends mostly on ${t}, so change those settings first.`:'')])}
  L.push(['Next step','Press Find best settings to see the settings that maximise the predicted score.']);
  $('#rb').innerHTML=L.map(l=>`<p><b>${l[0]}:</b> ${l[1]}</p>`).join('');
  $('#report').classList.add('show');LASTTXT='PRODUCT QUALITY REPORT\n\n'+L.map(l=>l[0]+': '+l[1]).join('\n');
}
$('#dl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([LASTTXT],{type:'text/plain'}));a.download='quality-report.txt';a.click()};
run();

// optimizer
$('#opt').onclick=async e=>{
  const b=e.target;b.classList.add('busy');b.textContent='Searching…';
  const o=await post('/api/optimize',{});b.classList.remove('busy');b.textContent='Find best settings';
  const from={...V},t0=performance.now();
  (function s(t){const k=Math.min(1,(t-t0)/1800),e=1-Math.pow(1-k,3);
    Object.keys(V).forEach(n=>setV(n,from[n]+(o.settings[n]-from[n])*e));
    if(k<1)requestAnimationFrame(s);else run()})(t0);
  drawSens(o);const ob=o.observed;$('#optnote').textContent=`Best batch in the dataset: score ${ob.Quality_Score} at ${ob.Temperature_C} °C, ${ob.Pressure_bar} bar, ${ob.Speed_rpm} rpm, ${ob.Time_min} min.`;
};
function drawSens(o){
  const box=$('#sensitivity');box.classList.remove('hidden','go');box.classList.add('in');
  $('#sens').innerHTML=Object.keys(R).map(k=>{const c=o.curves[k],[lo,hi]=o.bounds[k];
    const pts=c.x.map((x,i)=>`${i?'L':'M'}${(x-lo)/(hi-lo)*300},${110-c.y[i]*1.1}`).join('');
    const bx=(o.settings[k]-lo)/(hi-lo)*300;
    return`<div class="panel"><h3>${R[k][3]} (best ${o.settings[k]} ${R[k][4]})</h3><svg viewBox="0 0 300 120"><line x1="0" x2="300" y1="110" y2="110" stroke="#ffffff22"/><line x1="${bx}" x2="${bx}" y1="0" y2="110" stroke="#ffb347" stroke-dasharray="4 4"/><path class="ln" pathLength="1" d="${pts}"/></svg></div>`}).join('');
  box.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>box.classList.add('go'),60);
}

// reactor tank: color = temperature, waves + stirrer = rpm, bubbles = pressure, level = time
const tk=$('#tank'),x=tk.getContext('2d'),W=tk.width,H=tk.height,bub=[];let ph=0,rot=0;
function tank(){
  Object.keys(V).forEach(k=>D[k]+=(V[k]-D[k])*.06);
  const hue=190-(D.Temperature_C-150)/70*160,lvl=.38+.5*(D.Time_min-30)/90,top=40+(H-80)*(1-lvl);
  ph+=.02+D.Speed_rpm/9000;rot+=D.Speed_rpm/1400;
  x.clearRect(0,0,W,H);
  x.save();x.beginPath();x.roundRect(50,30,W-100,H-60,[18,18,70,70]);x.clip();
  const amp=3+D.Speed_rpm/22,gr=x.createLinearGradient(0,top,0,H);
  gr.addColorStop(0,`hsla(${hue},90%,62%,.95)`);gr.addColorStop(1,`hsla(${hue+30},90%,38%,.95)`);
  [0,1].forEach(l=>{x.beginPath();x.moveTo(50,H);
    for(let i=50;i<=W-50;i+=5)x.lineTo(i,top+Math.sin(i/28+ph*(l?-1.3:1))*amp*(l?.6:1));
    x.lineTo(W-50,H);x.fillStyle=l?`hsla(${hue},90%,70%,.4)`:gr;x.fill()});
  const n=D.Pressure_bar/8*.5;if(Math.random()<n)bub.push({x:70+Math.random()*(W-140),y:H-40,r:2+Math.random()*6,v:.6+Math.random()*1.6});
  for(let i=bub.length-1;i>=0;i--){const b=bub[i];b.y-=b.v;b.x+=Math.sin(b.y/15)*.6;
    if(b.y<top){bub.splice(i,1);continue}
    x.beginPath();x.arc(b.x,b.y,b.r,0,7);x.strokeStyle='#ffffffaa';x.lineWidth=1.5;x.stroke()}
  x.translate(W/2,top-20);x.fillStyle='#e9ecff';x.fillRect(-3,-top+30,6,top+(H-top)*.55);
  x.translate(0,(H-top)*.55);x.rotate(rot);x.fillStyle='#fff';x.fillRect(-46,-5,92,10);x.restore();
  x.beginPath();x.roundRect(50,30,W-100,H-60,[18,18,70,70]);x.strokeStyle='#ffffff55';x.lineWidth=3;x.stroke();
  x.fillStyle='#e9ecff';x.font='700 14px Manrope';x.textAlign='center';x.fillText(Math.round(D.Temperature_C)+' °C',W/2,20);
  requestAnimationFrame(tank);
}
tank();

// background bubbles
const bg=$('#bg'),b=bg.getContext('2d');let dots=[];
const rs=()=>{bg.width=innerWidth;bg.height=innerHeight};rs();onresize=rs;
for(let i=0;i<70;i++)dots.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*3,v:.15+Math.random()*.5,h:Math.random()<.5?170:260});
(function f(){b.clearRect(0,0,bg.width,bg.height);dots.forEach(d=>{d.y-=d.v;d.x+=Math.sin(d.y/60)*.3;if(d.y<-10){d.y=bg.height+10;d.x=Math.random()*bg.width}
  b.beginPath();b.arc(d.x,d.y,d.r,0,7);b.fillStyle=`hsla(${d.h},90%,70%,.35)`;b.fill()});requestAnimationFrame(f)})();

// insights
fetch('/api/insights').then(r=>r.json()).then(d=>{IMP=d.importance;
  const m=d.metrics,S=[[m.accuracy,'Class accuracy','%',1],[m.f1,'Macro F1','%',1],[m.Viscosity_mPa_s,'Viscosity R²','%',1],[m.Density_g_cm3,'Density R²','%',1],[m.Purity_pct,'Purity R²','%',1],[m.score_r2,'Score R²','%',1]];
  $('#stats').innerHTML=S.map(s=>`<div class="st"><b><i data-to="${s[0]}">0</i>%</b><span>${s[1]}</span></div>`).join('');
  let off=0;$('#donut').innerHTML=d.share.map((s,i)=>{const e=`<circle class="arc" cx="80" cy="80" r="50" pathLength="100" stroke="${COL[d.classes[i]]}" style="--s:${s-1};stroke-dashoffset:${-off}"/>`;off+=s;return e}).join('');
  $('#legend').innerHTML=d.classes.map((c,i)=>`<div><i style="background:${COL[c]}"></i>${c} ${d.share[i]}%</div>`).join('');
  $('#imp').innerHTML=Object.entries(d.importance).map(([p,o])=>{const mx=Math.max(...Object.values(o));return`<div class="imp"><h4>${p.split('_')[0]} (${d.best[p]})</h4>`+Object.entries(o).map(([k,v])=>`<div class="bar"><span>${R[k][3]}<em>${v}%</em></span><div><b style="--w:${v/mx*100}%"></b></div></div>`).join('')+'</div>'}).join('');
  const T=(h,rows)=>`<table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map((r,i)=>`<tr style="--i:${i}">${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`,f=(v,n=4)=>(+v).toPrecision(n);
  $('#t1').innerHTML=T(['Property','Model','Test R²','Test MSE','Test MAE'],d.comp.map(r=>[r.property.split('_')[0],r.model,f(r.r2),f(r.mse),f(r.mae)]));
  $('#t2').innerHTML=T(['Approach','Accuracy','Macro F1'],d.approaches.map(r=>[r.name,(r.acc*100).toFixed(1)+'%',(r.f1*100).toFixed(1)+'%']));
  $('#t3').innerHTML=T(['Target','MSE','RMSE','MAE','R²'],d.reg.map(r=>[r.target.split('_')[0],f(r.mse),f(r.rmse),f(r.mae),f(r.r2)]));
  $('#des').innerHTML='<div class="dg">'+P.map((p,i)=>{const[z0,z1]=Z[i],X=v=>(v-z0)/(z1-z0)*100;
    return`<div><small>${p[1]}</small><svg viewBox="0 0 100 50"><rect x="${X(p[5])}" width="${X(p[6])-X(p[5])}" height="45" fill="#2de2c833"/><path class="ln" pathLength="1" d="M0,45 L${X(p[5])},5 L${X(p[6])},5 L100,45"/></svg></div>`}).join('')+'</div><small>Teal band = ideal range (full marks). Outside it the score falls to zero at the edges.</small>';
  const eh=d.errhist,mh=Math.max(...eh.counts),w5=Math.round((eh.counts[5]+eh.counts[6])/eh.n*100);
  $('#hist').innerHTML='<div class="hist">'+eh.counts.map((c,i)=>`<i style="--h:${c/mh*100}%;--i:${i}" title="${c} batches"></i>`).join('')+`</div><div class="hax"><span>−30</span><span>0</span><span>+30</span></div><small>Predicted minus actual score. ${w5}% of test batches are within ±5 points.</small>`;
  $('#appr').innerHTML=d.approaches.map(r=>`<div class="bar"><span>${r.name}<em>${(r.acc*100).toFixed(1)}%</em></span><div><b style="--w:${r.acc*100}%"></b></div></div>`).join('')+'<small>Test accuracy of the predicted class.</small>';
  $('#r2b').innerHTML=d.reg.map(r=>`<div class="bar"><span>${r.target.split('_')[0]}<em>${(r.r2*100).toFixed(1)}%</em></span><div><b style="--w:${r.r2*100}%"></b></div></div>`).join('')+'<small>100% would be perfect. The final score is lower than its parts because the errors of three properties add up.</small>';
  const mxc=Math.max(...d.cm.flat());let h='<span></span>'+d.classes.map(c=>`<span>${c}</span>`).join('');
  d.cm.forEach((row,i)=>{h+=`<span>${d.classes[i]}</span>`+row.map((v,j)=>`<div class="cell" style="--i:${i*3+j};background:${i==j?`rgba(45,226,200,${.2+v/mxc*.6})`:`rgba(255,92,122,${v/mxc*.7})`}">${v}</div>`).join('')});
  $('#cm').innerHTML=h;
  const L=d.corr.labels,n=L.length;$('#heat').style.gridTemplateColumns=`90px repeat(${n},1fr)`;
  $('#heat').innerHTML='<span></span>'+L.map(l=>`<span class="hl">${l.split('_')[0]}</span>`).join('')+d.corr.matrix.map((row,i)=>`<span class="hl">${L[i].split('_')[0]}</span>`+row.map((v,j)=>`<div class="hc" style="--i:${i+j};background:hsl(${v>0?170:350} 80% 55%/${Math.abs(v)*.9+.05})">${v.toFixed(1)}</div>`).join('')).join('');
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting||e.target.classList.contains('in'))return;
    e.target.classList.add('in');e.target.querySelectorAll('[data-to]').forEach(i=>tween(i,+i.dataset.to,1,1800));
    if(e.target.id=='sc')scatter(d.scatter)}),{threshold:.25});
  document.querySelectorAll('.rv').forEach(el=>io.observe(el));
});
function scatter(pts){
  const c=$('#scatter'),g=c.getContext('2d'),w=c.width,h=c.height,p=36;let i=0;
  g.strokeStyle='#ffffff22';g.fillStyle='#9aa3d6';g.font='11px Manrope';
  [0,25,50,75,100].forEach(t=>{const y=h-p-t/100*(h-2*p),xx=p+t/100*(w-2*p);g.beginPath();g.moveTo(p,y);g.lineTo(w-p,y);g.stroke();g.fillText(t,6,y+4);g.fillText(t,xx-6,h-12)});
  g.setLineDash([6,6]);g.strokeStyle='#ffb347';g.beginPath();g.moveTo(p,h-p);g.lineTo(w-p,p);g.stroke();g.setLineDash([]);
  (function s(){for(let k=0;k<6&&i<pts.length;k++,i++){const[a,q,cl]=pts[i];g.beginPath();g.arc(p+a/100*(w-2*p),h-p-q/100*(h-2*p),4,0,7);g.fillStyle=COL[cl]+'cc';g.fill()}
    if(i<pts.length)requestAnimationFrame(s)})();
}

$('#vbtn').onclick=()=>{const s=$('#insights'),hid=s.classList.toggle('hidden');$('#vbtn').textContent=hid?'Open visualizations ▾':'Hide visualizations ▴';if(!hid){s.classList.add('open');s.scrollIntoView({behavior:'smooth'})}};
