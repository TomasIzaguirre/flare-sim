// ══════════════════════════════════════════════════════════════
// FLARE SIM PRO — UI INTERACTIONS
// ══════════════════════════════════════════════════════════════

const DIRS = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSO","SO","OSO","O","ONO","NO","NNO"];

// ── TABS ──────────────────────────────────────────────────────
function showTab(name) {
  ['params','cases','analysis'].forEach(t => {
    const c = document.getElementById('tab-'+t);
    if (c) c.style.display = t===name ? 'flex' : 'none';
  });
  document.querySelectorAll('.ptab').forEach((b,i) => {
    b.classList.toggle('active', ['params','cases','analysis'][i]===name);
  });
  if (name==='analysis') { updateCompliance(); drawWindRose(); }
  if (name==='cases')    renderCompare();
}

// ── BIND SLIDERS ──────────────────────────────────────────────
function bind(rid, vid, key, fmt) {
  const el = document.getElementById(rid);
  const vl = document.getElementById(vid);
  el.addEventListener('input', () => {
    P[key] = parseFloat(el.value);
    vl.innerText = fmt(P[key]);
    if (key==='stackH'||key==='tipD') particles=[];
    if (['mw','lhv','F'].includes(key)) {
      P.gasType='custom';
      document.getElementById('s-gas').value='custom';
    }
    activeCaseIdx=-1;
    syncURL();
  });
}
bind('r-mw', 'v-mw',  'mw',      v=>v.toFixed(1)+' g/mol');
bind('r-lhv','v-lhv', 'lhv',     v=>v+' kWh/t');
bind('r-f',  'v-f',   'F',       v=>v.toFixed(2));
bind('r-h',  'v-h',   'stackH',  v=>v+' m');
bind('r-d',  'v-d',   'tipD',    v=>v.toFixed(2)+' m');
bind('r-fl', 'v-fl',  'flow',    v=>v+' t/h');
bind('r-hum','v-hum', 'humidity',v=>v+' %');

document.getElementById('r-T').addEventListener('input', e => {
  P.T = parseFloat(e.target.value);
  document.getElementById('v-T').innerText = P.T + ' K';
  activeCaseIdx=-1; syncURL();
});
document.getElementById('r-Z').addEventListener('input', e => {
  P.Z = parseFloat(e.target.value);
  document.getElementById('v-Z').innerText = P.Z.toFixed(2);
  activeCaseIdx=-1; syncURL();
});

function onModelChange() {
  P.flameModel = document.getElementById('s-model').value;
  document.getElementById('model-hint-ch').style.display  = P.flameModel==='chamberlain' ? 'block':'none';
  document.getElementById('model-hint-api').style.display = P.flameModel==='api521'       ? 'block':'none';
  activeCaseIdx=-1; syncURL();
}

bind('r-ws', 'v-ws',  'windSpd', v=>v.toFixed(1)+' m/s');

document.getElementById('r-wd').addEventListener('input', e => {
  P.windDir = parseInt(e.target.value);
  const idx = Math.round(P.windDir/22.5)%16;
  document.getElementById('v-wd').innerText = P.windDir+'° ('+DIRS[idx]+')';
  activeCaseIdx=-1; syncURL();
});

function onGasChange() {
  const t = document.getElementById('s-gas').value;
  P.gasType = t;
  if (t!=='custom') {
    const g=GAS[t];
    P.mw=g.mw; P.lhv=g.lhv; P.F=g.F; P.gamma=g.gamma;
    document.getElementById('r-mw').value=g.mw;  document.getElementById('v-mw').innerText=g.mw.toFixed(1)+' g/mol';
    document.getElementById('r-lhv').value=g.lhv; document.getElementById('v-lhv').innerText=g.lhv+' kWh/t';
    document.getElementById('r-f').value=g.F;     document.getElementById('v-f').innerText=g.F.toFixed(2);
    particles=[];
  }
  activeCaseIdx=-1; syncURL();
}

// ── URL SYNC ──────────────────────────────────────────────────
function syncURL() {
  const q = new URLSearchParams({
    h:P.stackH, d:P.tipD, fl:P.flow, lhv:P.lhv, f:P.F,
    mw:P.mw, hum:P.humidity, ws:P.windSpd, wd:P.windDir, gas:P.gasType,
    T:P.T, Z:P.Z.toFixed(2), model:P.flameModel
  });
  history.replaceState(null,'','?'+q.toString());
}

function loadFromURL() {
  const q = new URLSearchParams(location.search);
  if (!q.has('h')) return;
  const set = (key,id,vid,fmt,val) => {
    P[key]=val; document.getElementById(id).value=val;
    document.getElementById(vid).innerText=fmt(val);
  };
  set('stackH','r-h','v-h',   v=>v+' m',            parseFloat(q.get('h')||60));
  set('tipD',  'r-d','v-d',   v=>v.toFixed(2)+' m', parseFloat(q.get('d')||0.8));
  set('flow',  'r-fl','v-fl', v=>v+' t/h',          parseFloat(q.get('fl')||40));
  set('lhv',   'r-lhv','v-lhv',v=>v+' kWh/t',      parseFloat(q.get('lhv')||13500));
  set('F',     'r-f','v-f',   v=>v.toFixed(2),      parseFloat(q.get('f')||0.20));
  set('mw',    'r-mw','v-mw', v=>v.toFixed(1)+' g/mol',parseFloat(q.get('mw')||18));
  set('humidity','r-hum','v-hum',v=>v+' %',         parseFloat(q.get('hum')||70));
  set('windSpd','r-ws','v-ws',v=>v.toFixed(1)+' m/s',parseFloat(q.get('ws')||5));
  set('windDir','r-wd','v-wd',v=>{const i=Math.round(v/22.5)%16;return v+'° ('+DIRS[i]+')'}, parseFloat(q.get('wd')||0));
  P.gasType = q.get('gas')||'ng';
  document.getElementById('s-gas').value=P.gasType;
  if(P.gasType!=='custom'){
    const g=GAS[P.gasType];
    P.gamma=g.gamma||1.3;
  }
  if(q.has('T')){
    P.T=parseFloat(q.get('T'));
    document.getElementById('r-T').value=P.T;
    document.getElementById('v-T').innerText=P.T+' K';
  }
  if(q.has('Z')){
    P.Z=parseFloat(q.get('Z'));
    document.getElementById('r-Z').value=P.Z;
    document.getElementById('v-Z').innerText=P.Z.toFixed(2);
  }
  if(q.has('model')){
    P.flameModel=q.get('model');
    document.getElementById('s-model').value=P.flameModel;
    onModelChange();
  }
  particles=[];
}

// ── MONITOR ────────────────────────────────────────────────────
function updateMonitor() {
  const r=phys.maxRad;
  const mEl=document.getElementById('m-rad');
  mEl.innerText=r.toFixed(2); mEl.style.color=lvlColor(r);
  const sEl=document.getElementById('m-status');
  sEl.innerText=lvlLabel(r); sEl.style.color=lvlColor(r);
  const thetaDeg = (phys.flameTheta * 180 / Math.PI).toFixed(1);
  document.getElementById('m-lf').innerText=phys.flameLenM>0
    ? `${phys.flameLenM.toFixed(1)} m · θ=${thetaDeg}°`
    : '—';

  const m=phys.tipMach, dot=document.getElementById('tip-dot'), txt=document.getElementById('tip-txt');
  if(phys.tipVel<=0){dot.style.background='var(--dim)';txt.style.color='var(--dim)';txt.innerText='—';}
  else if(m<0.2){dot.style.background='#ff3b30';txt.style.color='#ff3b30';txt.innerText=`${phys.tipVel.toFixed(0)} m/s · M${m.toFixed(3)} ⚠️ FLASHBACK`;}
  else if(m>1.0){dot.style.background='#ff0000';txt.style.color='#ff0000';txt.innerText=`${phys.tipVel.toFixed(0)} m/s · M${m.toFixed(3)} 🚫 CHOKED`;}
  else if(m>0.5){dot.style.background='#ff9500';txt.style.color='#ff9500';txt.innerText=`${phys.tipVel.toFixed(0)} m/s · M${m.toFixed(3)} ⚠️ APAGADO`;}
  else{dot.style.background='#30d158';txt.style.color='#30d158';txt.innerText=`${phys.tipVel.toFixed(0)} m/s · M${m.toFixed(3)} ✅`;}

  LVLS.forEach(lv=>{
    const rEx=exclusionRadiusGeo(lv.k,phys.qRad,P.F,phys.fcH||P.stackH);
    document.getElementById(lv.id).innerText=rEx>0?rEx.toFixed(0)+' m':'—';
  });

  // Radar scale update (was in calcPhysics)
  if (phys.qRad > 0) {
    const r19    = exclusionRadiusGeo(1.9, phys.qRad, P.F, phys.fcH||P.stackH);
    const r_show = Math.max(r19, 100);
    radarScaleTarget = (110 * 0.80) / r_show;
    radarScale += (radarScaleTarget - radarScale) * 0.04;
  }

  // Modelo warning
  const warnEl = document.getElementById('model-warn');
  if (warnEl) {
    const ratio = P.windSpd / Math.max(phys.tipVel, 0.1);
    let warnMsg = '';
    if (P.flameModel==='chamberlain' && ratio > 1.0) {
      warnMsg = '⚠️ Uw/Uj > 1.0: llama fuertemente dominada por viento. Considerar API 521 Annex C.';
    } else if (P.flameModel==='api521' && phys.tipMach > 0.5) {
      warnMsg = '⚠️ Mach > 0.5: régimen sónico. Chamberlain puede ser más apropiado.';
    } else if (P.T > 288 || P.Z < 1.0) {
      warnMsg = `ℹ️ Gas real activo: T=${P.T}K, Z=${P.Z.toFixed(2)}. Densidad ${((1-P.Z*(288/P.T))*100).toFixed(0)}% diferente al gas ideal.`;
    }
    warnEl.innerText = warnMsg;
    warnEl.style.display = warnMsg ? 'block' : 'none';
  }
}

// ── SEMÁFORO DE CUMPLIMIENTO ───────────────────────────────────
function updateCompliance() {
  const r=phys.maxRad;
  const levels=[{id:'cb-19',k:1.9},{id:'cb-27',k:2.7},{id:'cb-475',k:4.75},{id:'cb-63',k:6.3},{id:'cb-945',k:9.45}];
  levels.forEach(lv=>{
    const el=document.getElementById(lv.id);
    if(r<=lv.k){el.innerText='✅ CUMPLE';el.className='comp-badge badge-ok';}
    else{el.innerText='❌ NO CUMPLE';el.className='comp-badge badge-err';}
  });
  const tip=document.getElementById('cb-tip');
  const m=phys.tipMach;
  if(m>=0.2&&m<=0.5){tip.innerText='✅ OK';tip.className='comp-badge badge-ok';}
  else if(m<0.2){tip.innerText='⚠️ FLASHBACK';tip.className='comp-badge badge-warn';}
  else if(m>1.0){tip.innerText='🚫 CHOKED';tip.className='comp-badge badge-err';}
  else{tip.innerText='⚠️ APAGADO';tip.className='comp-badge badge-warn';}
}

// ── RECEPTORES ─────────────────────────────────────────────────
function addReceptor(){
  const name=document.getElementById('ri-name').value.trim()||`Rec. ${receptors.length+1}`;
  const x=parseFloat(document.getElementById('ri-x').value)||80;
  const z=parseFloat(document.getElementById('ri-z').value)||0;
  receptors.push({name,x,z});
  document.getElementById('ri-name').value='';
  renderReceptorList();
}
function clearReceptors(){receptors=[];renderReceptorList();}
function renderReceptorList(){
  const el=document.getElementById('rec-list'); el.innerHTML='';
  receptors.forEach((r,i)=>{
    const res=phys.recResults[i];
    const rad=res?res.rad.toFixed(2):'—';
    const col=res?lvlColor(res.rad):'var(--dim)';
    const d=document.createElement('div');
    d.className='rec-item';
    d.innerHTML=`<span class="rec-name" title="${r.name}">${r.name}</span>
      <span class="rec-coord">${r.x>0?'+':''}${r.x}m,${r.z>0?'+':''}${r.z}m</span>
      <span class="rec-rad" style="color:${col}">${rad} kW/m²</span>
      <button class="rec-del" onclick="receptors.splice(${i},1);renderReceptorList()">✕</button>`;
    el.appendChild(d);
  });
}

// ── CASOS ──────────────────────────────────────────────────────
function saveCase(){
  const label=`Caso ${savedCases.length+1}`;
  savedCases.push({label, P:JSON.parse(JSON.stringify(P)), receptors:JSON.parse(JSON.stringify(receptors)), maxRad:phys.maxRad});
  activeCaseIdx=savedCases.length-1;
  renderCaseList(); renderCompare();
}
function loadCase(i){
  const c=savedCases[i]; if(!c)return;
  activeCaseIdx=i;
  P=JSON.parse(JSON.stringify(c.P));
  receptors=JSON.parse(JSON.stringify(c.receptors));
  const syncs=[['r-h','v-h',v=>v+' m'],['r-d','v-d',v=>v.toFixed(2)+' m'],
    ['r-fl','v-fl',v=>v+' t/h'],['r-lhv','v-lhv',v=>v+' kWh/t'],
    ['r-f','v-f',v=>v.toFixed(2)],['r-mw','v-mw',v=>v.toFixed(1)+' g/mol'],
    ['r-hum','v-hum',v=>v+' %'],['r-ws','v-ws',v=>v.toFixed(1)+' m/s']];
  const keys=['stackH','tipD','flow','lhv','F','mw','humidity','windSpd'];
  syncs.forEach(([rid,vid,fmt],i)=>{
    document.getElementById(rid).value=P[keys[i]];
    document.getElementById(vid).innerText=fmt(P[keys[i]]);
  });
  const idx=Math.round(P.windDir/22.5)%16;
  document.getElementById('r-wd').value=P.windDir;
  document.getElementById('v-wd').innerText=P.windDir+'° ('+DIRS[idx]+')';
  document.getElementById('s-gas').value=P.gasType;
  if(P.T){ document.getElementById('r-T').value=P.T; document.getElementById('v-T').innerText=P.T+' K'; }
  if(P.Z){ document.getElementById('r-Z').value=P.Z; document.getElementById('v-Z').innerText=P.Z.toFixed(2); }
  if(P.flameModel){ document.getElementById('s-model').value=P.flameModel; onModelChange(); }
  particles=[];
  renderCaseList(); renderCompare(); renderReceptorList();
  syncURL();
}
function clearCases(){savedCases=[];activeCaseIdx=-1;renderCaseList();renderCompare();}
function renderCaseList(){
  const el=document.getElementById('case-list'); el.innerHTML='';
  if(savedCases.length===0){el.innerHTML='<div class="no-cases">Sin casos guardados todavía.</div>';return;}
  savedCases.forEach((c,i)=>{
    const d=document.createElement('div');
    d.className='case-item'+(i===activeCaseIdx?' active':'');
    d.onclick=()=>loadCase(i);
    d.innerHTML=`<div class="case-dot"></div>
      <span class="case-name">${c.label}</span>
      <span class="case-rad">${c.maxRad.toFixed(2)} kW/m²</span>
      <button class="case-del" onclick="event.stopPropagation();savedCases.splice(${i},1);if(activeCaseIdx===${i})activeCaseIdx=-1;renderCaseList();renderCompare()">✕</button>`;
    el.appendChild(d);
  });
}
function renderCompare(){
  const el=document.getElementById('compare-wrap'); el.innerHTML='';
  if(savedCases.length<2){el.innerHTML='<div class="no-cases">Guardá al menos 2 casos para comparar.</div>';return;}
  const tbl=document.createElement('table');
  tbl.id='compare-table';
  tbl.innerHTML=`<tr><th>Caso</th><th>H (m)</th><th>Ø (m)</th><th>Q (t/h)</th><th>Rad. máx</th><th>r₁.₉ (m)</th></tr>`;
  savedCases.forEach(c=>{
    const Q=c.P.flow*c.P.lhv*c.P.F;
    const r19=exclusionRadiusGeo(1.9,Q,c.P.F,c.P.stackH*1.1);
    const col=lvlColor(c.maxRad);
    const tr=document.createElement('tr');
    tr.innerHTML=`<td class="td-name">${c.label}</td><td>${c.P.stackH}</td><td>${c.P.tipD}</td>
      <td>${c.P.flow}</td>
      <td style="color:${col};font-weight:700">${c.maxRad.toFixed(2)}</td>
      <td>${r19.toFixed(0)}</td>`;
    tbl.appendChild(tr);
  });
  el.appendChild(tbl);
}

// ── EXPORT / IMPORT JSON ──────────────────────────────────────
function exportJSON(){
  const data={version:'v23',params:P,receptors,savedCases};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download=`flare_sim_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}
function importJSON(){ document.getElementById('json-import').click(); }
function handleImport(e){
  const file=e.target.files[0]; if(!file)return;
  const r=new FileReader();
  r.onload=ev=>{
    try{
      const d=JSON.parse(ev.target.result);
      if(d.params){P=d.params;receptors=d.receptors||[];savedCases=d.savedCases||[];}
      const tmp={P,receptors};
      savedCases.push(tmp);
      loadCase(savedCases.length-1);
      savedCases.pop();
      activeCaseIdx=-1;
      if(d.savedCases)savedCases=d.savedCases;
      renderCaseList(); renderCompare();
      alert('✅ Caso importado correctamente.');
    }catch(err){alert('❌ Error al leer el archivo JSON.');}
  };
  r.readAsText(file);
  e.target.value='';
}

// ── TEMA ───────────────────────────────────────────────────────
function toggleTheme(){
  lightTheme=!lightTheme;
  document.body.classList.toggle('light',lightTheme);
  document.getElementById('theme-btn').innerText=lightTheme?'🌙 Modo Oscuro':'☀ Modo Claro';
}

// ── MODALS ─────────────────────────────────────────────────────
function openInverse(){
  document.getElementById('inv-modal').style.display='block';
  document.getElementById('overlay').style.display='block';
  invCalcH=null;
  document.getElementById('inv-apply').style.display='none';
  document.getElementById('inv-result-val').innerText='—';
  document.getElementById('inv-result-sub').innerText='Altura mínima de stack recomendada';
}
function openSensitivity(){
  document.getElementById('sens-modal').style.display='block';
  document.getElementById('overlay').style.display='block';
  runSensitivity();
}
function closeModals(){
  ['inv-modal','sens-modal','overlay'].forEach(id=>document.getElementById(id).style.display='none');
}

// ── DISEÑO INVERSO ─────────────────────────────────────────────
let invCalcH = null;
function calcInverse(){
  const qLim = parseFloat(document.getElementById('inv-qlim').value)||1.9;
  const dist  = parseFloat(document.getElementById('inv-dist').value)||100;
  const Q_kW  = P.flow*P.lhv*P.F;

  if(Q_kW<=0){document.getElementById('inv-result-val').innerText='Error';return;}

  let lo=1, hi=500;
  for(let i=0;i<100;i++){
    const m=(lo+hi)/2;
    const D3=Math.pow(dist*dist+m*m,1.5);
    const q=P.F*Q_kW*m/(4*Math.PI*D3);
    if(q>qLim) hi=m; else lo=m;
  }
  invCalcH = Math.ceil((lo+hi)/2)+1;

  document.getElementById('inv-result-val').innerText=invCalcH+' m';
  document.getElementById('inv-result-sub').innerText=
    `Para q ≤ ${qLim} kW/m² a ${dist} m de distancia horizontal`;
  document.getElementById('inv-apply').style.display='block';
}
function applyInverse(){
  if(!invCalcH)return;
  P.stackH=invCalcH;
  document.getElementById('r-h').value=invCalcH;
  document.getElementById('v-h').innerText=invCalcH+' m';
  particles=[]; activeCaseIdx=-1; syncURL();
  closeModals();
}

// ── ANÁLISIS DE SENSIBILIDAD ──────────────────────────────────
function runSensitivity(){
  const param = document.getElementById('sens-param').value;
  const base  = P[param];
  const c     = document.getElementById('c-sens');
  const cx    = c.getContext('2d');
  const W=c.width, H=c.height, pad=45;

  const N=40;
  const vals=[], rads=[];
  for(let i=0;i<=N;i++){
    const t  = i/N;
    const v  = base*(0.70+t*0.60);
    vals.push(v);
    const Pt={...P,[param]:v};
    const Q=Pt.flow*Pt.lhv*Pt.F;

    let modelRes;
    if (P.flameModel === 'api521') {
      modelRes = api521AnnexC(Pt.flow, Pt.tipD, Pt.mw, Pt.windSpd, Pt.T, Pt.Z, Pt.lhv, Pt.gamma);
    } else {
      modelRes = chamberlainFlame(Pt.flow, Pt.tipD, Pt.mw, Pt.windSpd, Pt.lhv, Pt.T, Pt.Z, Pt.gamma);
    }

    const fc2=flameCenterChamberlain(Pt.stackH, modelRes.Lf, modelRes.theta, Pt.windDir);
    let maxR=0;
    for(let x=-600;x<=600;x+=8){
      for(let z=-600;z<=600;z+=8){
        const q=radAtPoint(x,z,fc2.fcX_m,fc2.fcH_m,fc2.fcZ_m,Q,Pt.F,Pt.humidity);
        if(q>maxR)maxR=q;
      }
    }
    rads.push(maxR);
  }

  const maxR2=Math.max(...rads,0.01), minV=vals[0], maxV=vals[N];

  cx.clearRect(0,0,W,H);
  cx.fillStyle='#080f1a'; cx.fillRect(0,0,W,H);

  cx.strokeStyle='rgba(255,255,255,.07)'; cx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const y=pad+(H-2*pad)*i/4;
    cx.beginPath();cx.moveTo(pad,y);cx.lineTo(W-pad,y);cx.stroke();
    const rv=maxR2*(1-i/4);
    cx.fillStyle='rgba(255,255,255,.35)';cx.font='9px Share Tech Mono,monospace';cx.textAlign='right';
    cx.fillText(rv.toFixed(2),pad-4,y+3);
  }

  const apiLvls=[{k:9.45,c:'#8b0000'},{k:6.3,c:'#f00'},{k:4.75,c:'#f60'},{k:2.7,c:'#fc0'},{k:1.9,c:'#0c4'}];
  apiLvls.forEach(lv=>{
    if(lv.k>maxR2)return;
    const y=pad+(H-2*pad)*(1-lv.k/maxR2);
    cx.strokeStyle=lv.c+'99'; cx.lineWidth=1; cx.setLineDash([4,3]);
    cx.beginPath();cx.moveTo(pad,y);cx.lineTo(W-pad,y);cx.stroke();
    cx.setLineDash([]);
    cx.fillStyle=lv.c;cx.font='8px Share Tech Mono,monospace';cx.textAlign='left';
    cx.fillText(lv.k+' kW/m²',W-pad-45,y-2);
  });

  cx.strokeStyle='#00e5ff'; cx.lineWidth=2.5; cx.setLineDash([]);
  cx.beginPath();
  vals.forEach((v,i)=>{
    const x=pad+(W-2*pad)*i/N;
    const y=pad+(H-2*pad)*(1-rads[i]/maxR2);
    i===0?cx.moveTo(x,y):cx.lineTo(x,y);
  });
  cx.stroke();

  const curX=pad+(W-2*pad)*0.5;
  const curY=pad+(H-2*pad)*(1-rads[N/2]/maxR2);
  cx.fillStyle='#fff'; cx.beginPath(); cx.arc(curX,curY,5,0,Math.PI*2); cx.fill();

  cx.fillStyle='rgba(255,255,255,.4)';cx.font='9px Share Tech Mono,monospace';cx.textAlign='center';
  [0,0.25,0.5,0.75,1].forEach(t=>{
    const vt=(minV+t*(maxV-minV));
    const x=pad+(W-2*pad)*t;
    cx.fillText(vt.toFixed(param==='tipD'?2:0),x,H-pad+14);
  });
  cx.fillStyle='#00e5ff';cx.font='10px Share Tech Mono,monospace';cx.textAlign='center';
  cx.fillText(param,W/2,H-6);
  cx.save();cx.translate(12,H/2);cx.rotate(-Math.PI/2);
  cx.fillText('Rad. máx (kW/m²)',0,0);cx.restore();
}
