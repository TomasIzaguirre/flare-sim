// ══════════════════════════════════════════════════════════════
// FLARE SIM PRO — RENDER ENGINE
// ══════════════════════════════════════════════════════════════

const canvas = document.getElementById('main-canvas');
const ctx    = canvas.getContext('2d');
canvas.width  = window.innerWidth;
canvas.height = window.innerHeight;

let camAngle = 0.3, camZoom = 1.0, isDrag = false, lastX = 0;
let groundY, torchY, centerX, PPM = 4;
let lightTheme = false;
let particles = [], stars = [];
let radarScale = 0.18, radarScaleTarget = 0.18;

// ── PROYECCIÓN ───────────────────────────────────────────────
function proj(x,z){
  const rx=x*Math.cos(camAngle)-z*Math.sin(camAngle);
  const rz=x*Math.sin(camAngle)+z*Math.cos(camAngle);
  const p=600*camZoom, s=p/(p-rz); if(s<=0)return null;
  return{x:centerX+rx*s,y:groundY+100*s,s};
}

// ── COLORES POR NIVEL API 521 ─────────────────────────────────
const LVLS=[{k:9.45,id:'d-945'},{k:6.30,id:'d-63'},{k:4.75,id:'d-475'},{k:2.70,id:'d-27'},{k:1.90,id:'d-19'}];

function lvlColor(r){
  if(r>9.45)return'#8b0000';if(r>6.30)return'#ff0000';
  if(r>4.75)return'#ff6600';if(r>2.70)return'#ffcc00';
  if(r>1.90)return'#00cc44';return'#30d158';
}
function lvlLabel(r){
  if(r>9.45)return'⛔ DAÑO ESTRUCTURAL';if(r>6.30)return'🚨 ESCAPE NECESARIO';
  if(r>4.75)return'⚠️ LÍMITE PERSONAL';if(r>2.70)return'⚡ EXP. LIMITADA';
  if(r>1.90)return'✅ EXP. CONTINUA OK';return'✅ SEGURO';
}

// ── ESCENA 3D ─────────────────────────────────────────────────
function drawScene(){
  const sky=ctx.createLinearGradient(0,0,0,canvas.height);
  sky.addColorStop(0,'#020308');sky.addColorStop(.55,'#080f1a');sky.addColorStop(1,'#141008');
  ctx.fillStyle=sky;ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='white';
  stars.forEach(s=>{ctx.globalAlpha=s.alpha;ctx.beginPath();ctx.arc(s.x,s.y,s.size,0,Math.PI*2);ctx.fill();});
  ctx.globalAlpha=1;

  // Glow en suelo centrado en el centroide
  if(phys.maxRad>0.3&&phys.fcH>0){
    const fx=phys.fcX_m*PPM, fz=phys.fcZ_m*PPM;
    const rx=fx*Math.cos(camAngle)-fz*Math.sin(camAngle),rz2=fx*Math.sin(camAngle)+fz*Math.cos(camAngle);
    const p2=600*camZoom,s2=p2/(p2-rz2);
    if(s2>0){
      const gx=centerX+rx*s2,gr=(40+phys.maxRad*80)*s2*camZoom;
      const g=ctx.createRadialGradient(gx,groundY,5*s2,gx,groundY,gr);
      g.addColorStop(0,`rgba(255,100,0,${Math.min(.5,phys.maxRad*.08)})`);
      g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g;ctx.save();ctx.translate(gx,groundY);ctx.scale(1,.25);
      ctx.beginPath();ctx.arc(0,0,gr,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  const gnd=ctx.createLinearGradient(0,groundY,0,canvas.height);
  gnd.addColorStop(0,'#120d06');gnd.addColorStop(1,'#040200');
  ctx.fillStyle=gnd;ctx.fillRect(0,groundY,canvas.width,canvas.height-groundY);
  ctx.strokeStyle='rgba(255,255,255,.055)';ctx.lineWidth=1;ctx.beginPath();
  const sz=2000,st=200;
  for(let x=-sz;x<=sz;x+=st){const p1=proj(x,-sz),p2=proj(x,sz);if(p1&&p2){ctx.moveTo(p1.x,p1.y);ctx.lineTo(p2.x,p2.y);}}
  for(let z=-sz;z<=sz;z+=st){const p1=proj(-sz,z),p2=proj(sz,z);if(p1&&p2){ctx.moveTo(p1.x,p1.y);ctx.lineTo(p2.x,p2.y);}}
  ctx.stroke();
  // Receptores
  receptors.forEach((r,i)=>{
    const px=proj(r.x*PPM,r.z*PPM);if(!px)return;
    const res=phys.recResults[i], col=res?lvlColor(res.rad):'var(--dim)';
    ctx.beginPath();ctx.arc(px.x,px.y,8*camZoom,0,Math.PI*2);
    ctx.fillStyle=col+'33';ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=2*camZoom;ctx.stroke();
    ctx.fillStyle=col;ctx.font=`bold ${11*camZoom}px 'Share Tech Mono',monospace`;ctx.textAlign='center';
    ctx.fillText(r.name,px.x,px.y-13*camZoom);
    if(res)ctx.fillText(res.rad.toFixed(2)+' kW/m²',px.x,px.y+19*camZoom);
  });
  // Stack
  const sH=P.stackH*PPM*camZoom,cty=groundY-sH,w=Math.max(12,P.tipD*16)*camZoom,bw=w*3;
  ctx.fillStyle='#1a1a1a';ctx.fillRect(centerX-bw*.6,groundY-6*camZoom,bw*1.2,6*camZoom);
  ctx.strokeStyle='#303030';ctx.lineWidth=1.8*camZoom;ctx.beginPath();
  ctx.moveTo(centerX-bw/2,groundY-6*camZoom);ctx.lineTo(centerX-w/2,cty+15*camZoom);
  ctx.moveTo(centerX+bw/2,groundY-6*camZoom);ctx.lineTo(centerX+w/2,cty+15*camZoom);
  const steps=10,dy2=(groundY-cty-6*camZoom)/steps;
  for(let i=0;i<steps;i++){
    const y1=groundY-6*camZoom-dy2*i,y2=groundY-6*camZoom-dy2*(i+1);
    const w1=bw/2-(bw/2-w/2)*(i/steps),w2=bw/2-(bw/2-w/2)*((i+1)/steps);
    ctx.moveTo(centerX-w1,y1);ctx.lineTo(centerX+w2,y2);
    ctx.moveTo(centerX+w1,y1);ctx.lineTo(centerX-w2,y2);
    ctx.moveTo(centerX-w1,y1);ctx.lineTo(centerX+w1,y1);
  }
  ctx.stroke();
  const gp=ctx.createLinearGradient(centerX-w/2,0,centerX+w/2,0);
  gp.addColorStop(0,'#0e0e0e');gp.addColorStop(.3,'#3a3a3a');gp.addColorStop(.5,'#555');gp.addColorStop(.7,'#2a2a2a');gp.addColorStop(1,'#080808');
  ctx.fillStyle=gp;ctx.fillRect(centerX-w/2,cty,w,groundY-cty-6*camZoom);
  if(P.stackH>45){
    const bandH=(groundY-cty)/7;
    ctx.fillStyle='rgba(200,40,20,.25)';
    ctx.fillRect(centerX-w/2,cty+bandH*1.5,w,bandH*.6);
    ctx.fillRect(centerX-w/2,cty+bandH*4,w,bandH*.6);
  }
  ctx.fillStyle='#252525';ctx.fillRect(centerX-(w+7*camZoom)/2,cty,w+7*camZoom,16*camZoom);
  ctx.fillStyle='#333';ctx.fillRect(centerX-(w+3*camZoom)/2,cty-3*camZoom,w+3*camZoom,5*camZoom);
  ctx.fillStyle=`rgba(255,70,10,${.25+Math.random()*.3})`;ctx.fillRect(centerX-(w+5*camZoom)/2,cty-1*camZoom,w+5*camZoom,4*camZoom);
  
  // Flame body
  if(phys.flameLenM>0){
    const theta=phys.flameTheta, rd=(P.windDir-90)*Math.PI/180;
    const LhPx=phys.flameLenM*Math.sin(theta)*PPM*camZoom;
    const LvPx=phys.flameLenM*Math.cos(theta)*PPM*camZoom;
    const ex=centerX+Math.cos(rd)*LhPx, ey=cty-LvPx;
    const maxW=P.tipD*11*camZoom;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let i=1;i<=14;i++){
      const t=i/14;
      const px=centerX+(ex-centerX)*t, py=cty+(ey-cty)*t;
      const we=Math.sin(t*Math.PI);
      const rw=maxW*we*(.6+t*.4), rh=rw*1.9;
      let rc,gc,bc,al;
      if(t<.15){rc=180;gc=210;bc=255;al=.35*we;}
      else if(t<.4){rc=255;gc=200;bc=30;al=.5*we;}
      else if(t<.7){rc=255;gc=85;bc=0;al=.55*we;}
      else{rc=200;gc=30;bc=0;al=.4*we;}
      ctx.fillStyle=`rgba(${rc},${gc},${bc},${al.toFixed(2)})`;
      ctx.beginPath();ctx.ellipse(px,py,rw,rh,0,0,Math.PI*2);ctx.fill();
    }
    for(let i=1;i<=8;i++){
      const t=i/8, px=centerX+(ex-centerX)*t, py=cty+(ey-cty)*t;
      const cw=maxW*.15*Math.sin(t*Math.PI);
      ctx.fillStyle=`rgba(255,230,200,${(.12*Math.sin(t*Math.PI)).toFixed(2)})`;
      ctx.beginPath();ctx.arc(px,py,cw,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
}

// ── RADAR ──────────────────────────────────────────────────────
function drawRadar(){
  const sz=220,r=sz/2,rx=canvas.width-r-24,ry=canvas.height-r-24;
  const ms = radarScale;
  ctx.save();ctx.translate(rx,ry);
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
  ctx.fillStyle='rgba(0,8,15,.95)';ctx.strokeStyle='rgba(0,229,255,.4)';ctx.lineWidth=1.5;
  ctx.fill();ctx.stroke();
  ctx.rotate(-camAngle);
  // Anillos dinámicos
  {
    const maxM   = (r * 0.95) / ms;
    const rawStep= maxM / 3;
    const niceSteps = [25,50,100,200,250,500,1000,2000,5000];
    const step = niceSteps.find(s => s >= rawStep) || niceSteps[niceSteps.length-1];
    for (let d = step; d <= maxM*1.1; d += step) {
      const rp = d * ms;
      if (rp >= r) break;
      ctx.beginPath(); ctx.arc(0,0,rp,0,Math.PI*2);
      ctx.strokeStyle='rgba(255,255,255,.1)'; ctx.lineWidth=.8; ctx.stroke();
      ctx.save(); ctx.translate(0,-rp+10); ctx.rotate(camAngle);
      ctx.fillStyle='rgba(255,255,255,.35)'; ctx.font='8px Share Tech Mono,monospace'; ctx.textAlign='center';
      ctx.fillText(d+'m',0,0); ctx.restore();
    }
  }
  ctx.strokeStyle='rgba(255,255,255,.14)';ctx.lineWidth=.8;ctx.beginPath();
  ctx.moveTo(0,-r);ctx.lineTo(0,r);ctx.moveTo(-r,0);ctx.lineTo(r,0);ctx.stroke();
  ctx.fillStyle='rgba(0,229,255,.7)';ctx.font='bold 9px Share Tech Mono,monospace';ctx.textAlign='center';
  const lbl=(t,x,y)=>{ctx.save();ctx.translate(x,y);ctx.rotate(camAngle);ctx.fillText(t,0,0);ctx.restore();};
  lbl('N',0,-r+12);lbl('S',0,r-4);lbl('E',r-8,4);lbl('O',-r+8,4);
  const fcX2=phys.fcX_m*ms,fcZ2=phys.fcZ_m*ms,Q=phys.qRad;
  const niv=[{k:1.9,f:'rgba(0,204,68,.12)',s:'#00cc44'},{k:2.7,f:'rgba(255,204,0,.12)',s:'#ffcc00'},
    {k:4.75,f:'rgba(255,102,0,.18)',s:'#ff6600'},{k:6.3,f:'rgba(255,0,0,.2)',s:'#ff0000'},
    {k:9.45,f:'rgba(139,0,0,.35)',s:'#8b0000'}];
  [...niv].reverse().forEach(n=>{
    if(phys.maxRad<n.k)return;
    const rPx=exclusionRadiusGeo(n.k,Q,P.F,phys.fcH)*ms;
    if(rPx>0&&rPx<r*1.05){ctx.beginPath();ctx.arc(fcX2,fcZ2,rPx,0,Math.PI*2);ctx.fillStyle=n.f;ctx.fill();ctx.strokeStyle=n.s;ctx.lineWidth=1.2;ctx.stroke();}
  });
  receptors.forEach((rec,i)=>{
    const rX=rec.x*ms,rZ=rec.z*ms;
    const res=phys.recResults[i],col=res?lvlColor(res.rad):'#4a6070';
    ctx.strokeStyle=col;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(rX-5,rZ);ctx.lineTo(rX+5,rZ);ctx.moveTo(rX,rZ-5);ctx.lineTo(rX,rZ+5);ctx.stroke();
    ctx.beginPath();ctx.arc(rX,rZ,3,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();
  });
  // Trail animado del centroide
  if (centroidTrail.length > 1) {
    centroidTrail.forEach((pt, i) => {
      const alpha = (1 - pt.age / TRAIL_MAX) * 0.75;
      if (alpha <= 0) return;
      const px = pt.x_m * ms, pz = pt.z_m * ms;
      const size = (1 - pt.age / TRAIL_MAX) * 5;
      ctx.beginPath(); ctx.arc(px, pz, Math.max(1, size), 0, Math.PI*2);
      ctx.fillStyle = `rgba(0,229,255,${alpha.toFixed(2)})`;
      ctx.fill();
    });
    ctx.strokeStyle = 'rgba(0,229,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2,3]);
    ctx.beginPath();
    centroidTrail.forEach((pt,i) => {
      const px = pt.x_m*ms, pz = pt.z_m*ms;
      i===0 ? ctx.moveTo(px,pz) : ctx.lineTo(px,pz);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Cruz del centroide actual
  if(phys.maxRad>0.1){
    ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.5;ctx.beginPath();
    ctx.moveTo(fcX2-5,fcZ2-5);ctx.lineTo(fcX2+5,fcZ2+5);
    ctx.moveTo(fcX2+5,fcZ2-5);ctx.lineTo(fcX2-5,fcZ2+5);ctx.stroke();
    const pulse = (Date.now() % 1200) / 1200;
    const pr = 8 + pulse * 10;
    ctx.beginPath(); ctx.arc(fcX2, fcZ2, pr, 0, Math.PI*2);
    ctx.strokeStyle = `rgba(0,229,255,${(1-pulse)*0.5})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle='#00e5ff';ctx.fillRect(-3,-3,6,6);
  // Escala
  ctx.save(); ctx.rotate(camAngle);
  const scaleM = Math.round(30/ms);
  ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(-r+10, r-14); ctx.lineTo(-r+40, r-14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r+10,r-10); ctx.lineTo(-r+10,r-18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r+40,r-10); ctx.lineTo(-r+40,r-18); ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.5)'; ctx.font='7px Share Tech Mono,monospace'; ctx.textAlign='center';
  ctx.fillText(scaleM+'m', -r+25, r-5);
  ctx.restore();
  ctx.restore();
}

// ── ROSA DE VIENTOS ────────────────────────────────────────────
function drawWindRose(){
  const c=document.getElementById('c-windrose'), cx=c.getContext('2d');
  const W=c.width, H=c.height, cX=W/2, cY=H/2, r=W/2-20;
  cx.clearRect(0,0,W,H);
  cx.fillStyle='#080f1a';cx.fillRect(0,0,W,H);
  cx.strokeStyle='rgba(255,255,255,.06)';cx.lineWidth=1;
  [0.33,0.66,1].forEach(f=>{cx.beginPath();cx.arc(cX,cY,r*f,0,Math.PI*2);cx.stroke();});
  cx.strokeStyle='rgba(255,255,255,.1)';
  [0,45,90,135].forEach(a=>{
    const rd=a*Math.PI/180;
    cx.beginPath();cx.moveTo(cX+Math.cos(rd)*r,cY+Math.sin(rd)*r);
    cx.lineTo(cX-Math.cos(rd)*r,cY-Math.sin(rd)*r);cx.stroke();
  });

  const Q=P.flow*P.lhv*P.F, sc=r/300;
  // Obtener geometría de llama del modelo activo
  let modelRes;
  if (P.flameModel === 'api521') {
    modelRes = api521AnnexC(P.flow, P.tipD, P.mw, P.windSpd, P.T, P.Z, P.lhv, P.gamma);
  } else {
    modelRes = chamberlainFlame(P.flow, P.tipD, P.mw, P.windSpd, P.lhv, P.T, P.Z, P.gamma);
  }

  const LEVELS_ROSE=[
    {k:1.9,f:'rgba(0,200,60,.12)',s:'#00cc44'},
    {k:4.75,f:'rgba(255,102,0,.15)',s:'#ff6600'},
    {k:9.45,f:'rgba(139,0,0,.25)',s:'#8b0000'},
  ];

  LEVELS_ROSE.forEach(lv=>{
    let pts=[];
    for(let i=0;i<360;i+=5){
      const rad=i*Math.PI/180;
      const rEx=exclusionRadiusGeo(lv.k,Q,P.F,P.stackH);
      const fc2=flameCenterChamberlain(P.stackH, modelRes.Lf, modelRes.theta, i);
      const offsetX=fc2.fcX_m*sc, offsetZ=fc2.fcZ_m*sc;
      pts.push({x:cX+offsetX+Math.cos(rad)*rEx*sc, y:cY+offsetZ+Math.sin(rad)*rEx*sc});
    }
    cx.beginPath();pts.forEach((p,i)=>i===0?cx.moveTo(p.x,p.y):cx.lineTo(p.x,p.y));
    cx.closePath();cx.fillStyle=lv.f;cx.fill();
    cx.strokeStyle=lv.s;cx.lineWidth=1.5;cx.stroke();
  });

  cx.fillStyle='#00e5ff';cx.fillRect(cX-3,cY-3,6,6);
  cx.fillStyle='rgba(0,229,255,.6)';cx.font='8px Share Tech Mono,monospace';cx.textAlign='center';
  cx.fillText('N',cX,16);cx.fillText('S',cX,H-5);
  cx.fillText('E',W-5,cY+4);cx.fillText('O',8,cY+4);
}

// ── VELETA ─────────────────────────────────────────────────────
function drawWindVane(){
  const sz=50,x=canvas.width-58,y=58;
  ctx.save();ctx.translate(x,y);
  ctx.strokeStyle='rgba(255,255,255,.15)';ctx.beginPath();ctx.arc(0,0,sz/2,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.22)';ctx.font='8px Share Tech Mono,monospace';ctx.textAlign='center';
  ctx.fillText('W',0,-sz/2+9);
  ctx.rotate((P.windDir*Math.PI/180)-camAngle);
  ctx.beginPath();ctx.moveTo(0,-sz/2+4);ctx.lineTo(8,4);ctx.lineTo(4,4);
  ctx.lineTo(4,sz/3);ctx.lineTo(-4,sz/3);ctx.lineTo(-4,4);ctx.lineTo(-8,4);ctx.closePath();
  ctx.fillStyle='rgba(0,229,255,.8)';ctx.fill();ctx.restore();
}

// ── PARTÍCULAS ─────────────────────────────────────────────────
class Particle {
  constructor(){
    const theta=phys.flameTheta||0, rd=(P.windDir-90)*(Math.PI/180);
    const sp=P.tipD*2.5*PPM;
    this.x=(Math.random()-.5)*sp; this.y=0; this.z=(Math.random()-.5)*sp;
    const vF=Math.min(P.flow/(P.tipD**2+.1),60);
    const baseV=1.5+Math.random()*1.2+vF*.04;
    this.vx=Math.cos(rd)*Math.sin(theta)*baseV+(Math.random()-.5)*.4;
    this.vy=-Math.cos(theta)*baseV-(Math.random()*.5);
    this.vz=Math.sin(rd)*Math.sin(theta)*baseV+(Math.random()-.5)*.4;
    this.life=1.0; this.size=Math.random()*10+5+P.flow*.02;
    this.decay=.004+Math.random()*.01;
  }
  update(){
    const rd=(P.windDir-90)*(Math.PI/180);
    const windInfluence=(1-this.life)*.03;
    this.vx+=Math.cos(rd)*P.windSpd*windInfluence;
    this.vz+=Math.sin(rd)*P.windSpd*windInfluence;
    this.vy*=.98;
    this.x+=this.vx; this.y+=this.vy; this.z+=this.vz;
    this.life-=this.decay; this.size+=.08;
  }
  draw(){
    const cA=Math.cos(camAngle),sA=Math.sin(camAngle);
    const rx=this.x*cA-this.z*sA, rz=this.x*sA+this.z*cA;
    const p=600*camZoom, sc=p/(p-rz); if(sc<=0)return;
    const tY2=groundY-(P.stackH*PPM)*camZoom;
    const sx=centerX+rx*sc, sy=tY2+this.y*sc*camZoom;
    const ss=Math.max(0,this.size*sc*camZoom);
    ctx.beginPath();ctx.arc(sx,sy,ss,0,Math.PI*2);
    const a=this.life;
    if(this.life>.7)ctx.fillStyle=`rgba(${180+Math.random()*75},${200+Math.random()*55},255,${a*.7})`;
    else if(this.life>.4)ctx.fillStyle=`rgba(255,${180+Math.random()*75},${Math.random()*40},${a})`;
    else if(this.life>.15)ctx.fillStyle=`rgba(255,${Math.max(0,60+Math.random()*60)},0,${a})`;
    else ctx.fillStyle=`rgba(${100+Math.random()*60},${Math.max(0,10+Math.random()*20)},0,${a*.5})`;
    ctx.fill();
  }
}

// ── LOOP DE ANIMACIÓN ──────────────────────────────────────────
function animate(){
  calcPhysics(); updateMonitor();
  drawScene(); drawWindVane();
  ctx.globalCompositeOperation='source-over'; drawRadar();
  ctx.globalCompositeOperation='lighter';
  const sp=Math.max(1,Math.floor(P.flow/6));
  for(let i=0;i<sp;i++) particles.push(new Particle());
  particles.sort((a,b)=>a.z-b.z);
  for(let i=particles.length-1;i>=0;i--){particles[i].update();particles[i].draw();if(particles[i].life<=0)particles.splice(i,1);}
  ctx.globalCompositeOperation='source-over';
  renderReceptorList();
  requestAnimationFrame(animate);
}

// ── CÁMARA ─────────────────────────────────────────────────────
canvas.addEventListener('mousedown',e=>{isDrag=true;lastX=e.clientX;});
window.addEventListener('mousemove',e=>{if(isDrag){camAngle+=(e.clientX-lastX)*.005;lastX=e.clientX;}});
window.addEventListener('mouseup',()=>isDrag=false);
canvas.addEventListener('wheel',e=>{e.preventDefault();camZoom=Math.min(2.5,Math.max(.4,camZoom-e.deltaY*.001));},{passive:false});
canvas.addEventListener('touchstart',e=>{if(e.touches.length===1){lastX=e.touches[0].clientX;isDrag=true;}});
canvas.addEventListener('touchmove',e=>{if(isDrag&&e.touches.length===1){camAngle+=(e.touches[0].clientX-lastX)*.005;lastX=e.touches[0].clientX;}});
canvas.addEventListener('touchend',()=>isDrag=false);

// Monitor arrastrable
let isPD=false,sX2,sY2,iL2,iT2;
const mon=document.getElementById('monitor');
mon.addEventListener('mousedown',e=>{e.stopPropagation();isPD=true;sX2=e.clientX;sY2=e.clientY;const rc=mon.getBoundingClientRect();iL2=rc.left;iT2=rc.top;});
window.addEventListener('mousemove',e=>{if(isPD){mon.style.right='auto';mon.style.left=(iL2+(e.clientX-sX2))+'px';mon.style.top=(iT2+(e.clientY-sY2))+'px';}});
window.addEventListener('mouseup',()=>isPD=false);
window.addEventListener('resize',()=>{
  canvas.width=window.innerWidth;canvas.height=window.innerHeight;
  groundY=canvas.height-50;centerX=canvas.width/2+144;
  stars=[];for(let i=0;i<120;i++)stars.push({x:Math.random()*canvas.width,y:Math.random()*canvas.height*.55,size:Math.random()*1.8,alpha:Math.random()*.8+.2});
});
