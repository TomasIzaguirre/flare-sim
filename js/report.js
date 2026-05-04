// ══════════════════════════════════════════════════════════════
// FLARE SIM PRO — REPORT PDF
// ══════════════════════════════════════════════════════════════

function drawRptScene(){
  const c=document.getElementById('c-scene'),cx=c.getContext('2d'),W=c.width,H=c.height;
  cx.clearRect(0,0,W,H);cx.fillStyle='white';cx.fillRect(0,0,W,H);
  const gY=H-40,cX=100;
  cx.strokeStyle='#555';cx.lineWidth=2;cx.beginPath();cx.moveTo(20,gY);cx.lineTo(220,gY);cx.stroke();
  for(let i=20;i<220;i+=7){cx.strokeStyle='#aaa';cx.lineWidth=.8;cx.beginPath();cx.moveTo(i,gY);cx.lineTo(i-3,gY+4);cx.stroke();}
  const hPx=Math.min(175,P.stackH*2.4),tY=gY-hPx;
  cx.strokeStyle='#444';cx.lineWidth=2;cx.beginPath();
  cx.moveTo(cX-22,gY);cx.lineTo(cX-8,tY);cx.moveTo(cX+22,gY);cx.lineTo(cX+8,tY);cx.stroke();
  cx.fillStyle='#bbb';cx.fillRect(cX-8,tY,16,hPx);cx.fillStyle='#888';cx.fillRect(cX-10,tY-8,20,8);
  const ax=cX+38;
  cx.strokeStyle='#cc0000';cx.fillStyle='#cc0000';cx.lineWidth=1.5;
  cx.beginPath();cx.moveTo(ax,gY);cx.lineTo(ax,tY);cx.stroke();
  cx.beginPath();cx.moveTo(ax-4,gY-8);cx.lineTo(ax,gY);cx.lineTo(ax+4,gY-8);cx.fill();
  cx.beginPath();cx.moveTo(ax-4,tY+6);cx.lineTo(ax,tY);cx.lineTo(ax+4,tY+6);cx.fill();
  cx.font='11px Barlow Condensed,Arial';cx.textAlign='center';
  cx.fillText(`H = ${P.stackH} m`,ax+26,gY-hPx/2);
  // Llama con inclinación
  const theta=phys.flameTheta;
  const flH=Math.min(80,phys.flameLenM*1.8);
  const wx=(P.windDir>90&&P.windDir<270)?-1:1;
  const endX=cX+Math.sin(theta)*flH*wx,endY=tY-Math.cos(theta)*flH;
  cx.strokeStyle='#ff8800';cx.lineWidth=3;cx.beginPath();
  cx.moveTo(cX,tY);cx.quadraticCurveTo(cX+8*wx,tY-flH*.5,endX,endY);cx.stroke();
  cx.fillStyle='#ff4400';cx.font='10px Arial';cx.textAlign='left';
  cx.fillText(`Lf≈${phys.flameLenM.toFixed(1)}m · θ=${(theta*180/Math.PI).toFixed(0)}°`,endX+4,endY);
  const tX=300,tY2=110;
  cx.strokeStyle='#444';cx.lineWidth=2;cx.beginPath();cx.arc(tX,tY2,36,0,Math.PI*2);cx.stroke();
  cx.lineWidth=1;cx.beginPath();cx.arc(tX,tY2,28,0,Math.PI*2);cx.stroke();
  cx.fillStyle='#333';cx.font='bold 11px Arial';cx.textAlign='center';
  cx.fillText(`Ø=${P.tipD}m`,tX,tY2+55);cx.fillText('TIP (planta)',tX,tY2-50);
}

function drawRptRadar(){
  const c=document.getElementById('c-radar'),cx=c.getContext('2d'),W=c.width,H=c.height;
  cx.clearRect(0,0,W,H);cx.fillStyle='white';cx.fillRect(0,0,W,H);
  const cX=W/2,cY=H/2;
  const Q=phys.qRad;
  const r19pdf  = exclusionRadiusGeo(1.9,Q,P.F,P.stackH);
  const scPDF   = Math.min((H/2-30)*0.80 / Math.max(r19pdf,80), 0.8);
  // Anillos dinámicos
  {const maxM=(H/2-30)*0.95/scPDF;const rawStep=maxM/4;
  const ns=[25,50,100,200,250,500,1000,2000];const step=ns.find(s=>s>=rawStep)||ns[ns.length-1];
  for(let d=step;d<=maxM;d+=step){const rr=d*scPDF;if(rr>H/2-20)break;cx.beginPath();cx.arc(cX,cY,rr,0,Math.PI*2);cx.strokeStyle='#ddd';cx.lineWidth=1;cx.stroke();cx.fillStyle='#888';cx.font='10px Arial';cx.textAlign='center';cx.fillText(d+'m',cX,cY-rr-3);}
  }
  cx.strokeStyle='#aaa';cx.beginPath();cx.moveTo(cX,10);cx.lineTo(cX,H-10);cx.moveTo(10,cY);cx.lineTo(W-10,cY);cx.stroke();
  cx.fillStyle='#222';cx.font='bold 12px Arial';cx.fillText('N',cX,16);cx.fillText('S',cX,H-4);cx.fillText('E',W-8,cY+5);cx.fillText('O',10,cY+5);
  const fcX3=cX+phys.fcX_m*scPDF,fcZ3=cY+phys.fcZ_m*scPDF;
  const niv=[{k:1.9,f:'rgba(0,200,60,.12)',s:'#00aa33'},{k:2.7,f:'rgba(255,200,0,.12)',s:'#cc9900'},
    {k:4.75,f:'rgba(255,100,0,.18)',s:'#cc5500'},{k:6.3,f:'rgba(255,0,0,.18)',s:'#cc0000'},{k:9.45,f:'rgba(100,0,0,.3)',s:'#660000'}];
  [...niv].reverse().forEach(n=>{
    if(phys.maxRad<n.k)return;
    const rPx=exclusionRadiusGeo(n.k,Q,P.F,P.stackH)*scPDF;
    if(rPx>0){cx.beginPath();cx.arc(fcX3,fcZ3,rPx,0,Math.PI*2);cx.fillStyle=n.f;cx.fill();cx.strokeStyle=n.s;cx.lineWidth=1.5;cx.stroke();}
  });
  receptors.forEach((r,i)=>{
    const rX=cX+r.x*scPDF,rZ=cY+r.z*scPDF,res=phys.recResults[i],col=res?lvlColor(res.rad):'#888';
    cx.strokeStyle=col;cx.lineWidth=2;cx.beginPath();cx.moveTo(rX-6,rZ);cx.lineTo(rX+6,rZ);cx.moveTo(rX,rZ-6);cx.lineTo(rX,rZ+6);cx.stroke();
    cx.fillStyle=col;cx.font='bold 9px Arial';cx.textAlign='center';cx.fillText(r.name,rX,rZ-9);
  });
  if(phys.maxRad>0.1){cx.strokeStyle='#000';cx.lineWidth=2;cx.beginPath();cx.moveTo(fcX3-6,fcZ3-6);cx.lineTo(fcX3+6,fcZ3+6);cx.moveTo(fcX3+6,fcZ3-6);cx.lineTo(fcX3-6,fcZ3+6);cx.stroke();}
  cx.fillStyle='#0055cc';cx.fillRect(cX-4,cY-4,8,8);
}

async function generateReport(){
  const d=new Date();
  document.getElementById('rp-date').innerText=d.toLocaleString('es-AR');
  const Q=phys.qRad,idx=Math.round(P.windDir/22.5)%16;
  document.getElementById('rp-gas').innerText=GAS[P.gasType]?.label||'Personalizado';
  document.getElementById('rp-mw').innerText=P.mw.toFixed(1)+' g/mol';
  document.getElementById('rp-lhv').innerText=P.lhv+' kWh/t';
  document.getElementById('rp-f').innerText=P.F.toFixed(2);
  document.getElementById('rp-h').innerText=P.stackH+' m';
  document.getElementById('rp-d').innerText=P.tipD+' m';
  document.getElementById('rp-fl').innerText=P.flow+' t/h';
  document.getElementById('rp-hum').innerText=P.humidity+' %';
  const rpT = document.getElementById('rp-T');
  if(rpT) rpT.innerText = P.T+' K';
  const rpZ = document.getElementById('rp-Z');
  if(rpZ) rpZ.innerText = P.Z.toFixed(2);
  const rpModel = document.getElementById('rp-model');
  if(rpModel) rpModel.innerText = P.flameModel==='api521' ? 'API 521 Annex C' : 'Chamberlain (1987)';
  // Datos del modelo (si API 521 Annex C)
  const rpAnnexC = document.getElementById('rp-annexc');
  if(rpAnnexC && P.flameModel==='api521' && phys.modelData) {
    const md = phys.modelData;
    rpAnnexC.style.display='block';
    const rpAnnexCContent = document.getElementById('rp-annexc-content');
    if(rpAnnexCContent) rpAnnexCContent.innerHTML =
      `Uw/Uj=${md.ratio?.toFixed(4)||'—'} &nbsp;|&nbsp; ΣΔy/L=${md.sumDyL?.toFixed(3)||'—'} &nbsp;|&nbsp; ΣΔx/L=${md.sumDxL?.toFixed(3)||'—'}<br>` +
      `ΣΔy=${md.sumDy?.toFixed(1)||'—'} m &nbsp;|&nbsp; ΣΔx=${md.sumDx?.toFixed(1)||'—'} m &nbsp;|&nbsp; q_vap=${md.q_vap?.toFixed(2)||'—'} m³/s`;
  } else if(rpAnnexC) rpAnnexC.style.display='none';
  document.getElementById('rp-wind').innerText=`${P.windSpd} m/s — ${P.windDir}° (${DIRS[idx]})`;
  document.getElementById('rp-qrad').innerText=Q.toFixed(0)+' kW';
  document.getElementById('rp-tau').innerText=phys.tau.toFixed(3);
  document.getElementById('rp-lf').innerText=phys.flameLenM.toFixed(1)+' m';
  const rhoEl = document.getElementById('rp-rho');
  if(rhoEl) rhoEl.innerText=phys.rhoGas.toFixed(3)+' kg/m³ (' + P.T + ' K)';
  document.getElementById('rp-vs').innerText=phys.vSonic.toFixed(0)+' m/s (γ='+P.gamma.toFixed(2)+')';
  document.getElementById('rp-tv').innerText=`${phys.tipVel.toFixed(0)} m/s (M${phys.tipMach.toFixed(3)})`;
  const m=phys.tipMach;
  let ts='✅ OK (0.2–0.5 Mach)',tw='',tok='';
  if(m<0.2){ts='⚠️ FLASHBACK (< 0.2 Mach)';tw='Velocidad en tip inferior al 20% sónico. Riesgo de retorno de llama. Acción: aumentar caudal o reducir Ø tip.';}
  else if(m>1.0){ts='🚫 CHOKED (> 1.0 Mach)';tw='Flujo supersónico. No válido para flares estándar. Acción: reducir caudal o aumentar Ø tip.';}
  else if(m>0.5){ts='⚠️ APAGADO (> 0.5 Mach)';tw='Velocidad en tip superior al 50% sónico. Riesgo de apagado. Acción: reducir caudal o aumentar Ø tip.';}
  else tok='Velocidad en tip dentro del rango seguro (0.2–0.5 Mach) según API 521.';
  document.getElementById('rp-ts').innerText=ts;
  const wEl=document.getElementById('rp-tipwarn'); wEl.innerText=tw; wEl.style.display=tw?'block':'none';
  const oEl=document.getElementById('rp-tipok');  oEl.innerText=tok; oEl.style.display=tok?'block':'none';
  const radEl=document.getElementById('rp-rad');
  radEl.innerText=phys.maxRad.toFixed(2)+' kW/m²'; radEl.style.color=phys.maxRad>4.75?'#cc0000':(phys.maxRad>1.9?'#cc6600':'#006600');
  document.getElementById('rp-loc').innerText=`${Math.abs(phys.mxZ).toFixed(0)}m ${phys.mxZ<=0?'N':'S'}, ${Math.abs(phys.mxX).toFixed(0)}m ${phys.mxX>=0?'E':'O'}`;
  [['rp-r945',9.45],['rp-r63',6.3],['rp-r475',4.75],['rp-r27',2.7],['rp-r19',1.9]].forEach(([id,k])=>{
    const r=exclusionRadiusGeo(k,Q,P.F,phys.fcH||P.stackH);
    document.getElementById(id).innerText=r>0?r.toFixed(0)+' m':'No aplica';
  });
  // Receptores
  const recSec=document.getElementById('rp-rec-sec'),recTbl=document.getElementById('rp-rec-tbl');
  if(receptors.length>0){
    recSec.style.display='block';
    document.getElementById('rp-fig-title').innerText='4. Visualización';
    while(recTbl.rows.length>1)recTbl.deleteRow(1);
    receptors.forEach((r,i)=>{
      const res=phys.recResults[i],rad=res?res.rad.toFixed(2):'—',col=res?lvlColor(res.rad):'#888',lbl=res?lvlLabel(res.rad):'—';
      const row=recTbl.insertRow();
      row.innerHTML=`<td>${r.name}</td><td>(${r.x>0?'+':''}${r.x}m E, ${r.z>0?'+':''}${r.z}m S)</td><td style="font-weight:700;color:${col}">${rad} kW/m²</td><td style="color:${col}">${lbl}</td>`;
    });
  } else {recSec.style.display='none';document.getElementById('rp-fig-title').innerText='3. Visualización';}
  drawRptScene(); drawRptRadar();
  document.getElementById('rp-img-scene').src=document.getElementById('c-scene').toDataURL('image/png');
  document.getElementById('rp-img-radar').src=document.getElementById('c-radar').toDataURL('image/png');
  await new Promise(r=>setTimeout(r,200));
  const el=document.getElementById('print-wrap');
  el.style.opacity='1';
  const rendered=await html2canvas(el,{scale:2,useCORS:true,logging:false});
  el.style.opacity='0';
  const{jsPDF}=window.jspdf;
  const doc=new jsPDF('p','mm','a4');
  const pw=doc.internal.pageSize.getWidth();
  doc.addImage(rendered.toDataURL('image/jpeg',.95),'JPEG',0,0,pw,(rendered.height*pw)/rendered.width);
  doc.save(`Informe_Flare_API521_${d.toISOString().slice(0,10)}.pdf`);
}
