// ══════════════════════════════════════════════════════════════
// FLARE SIM PRO — PHYSICS ENGINE (API 521)
// ══════════════════════════════════════════════════════════════

// ── GAS PRESETS ────────────────────────────────────────────────
const GAS = {
  ng:      {label:'Gas Natural',          mw:18.0, lhv:13500, F:0.20, gamma:1.31},
  h2:      {label:'Hidrógeno (H₂)',       mw:2.0,  lhv:33300, F:0.10, gamma:1.41},
  propane: {label:'Propano (C₃H₈)',       mw:44.0, lhv:12870, F:0.30, gamma:1.13},
  refinery:{label:'Gas de Refinería',     mw:25.0, lhv:11000, F:0.35, gamma:1.20},
  h2s:     {label:'Gas Ácido (H₂S rico)', mw:34.0, lhv:3700,  F:0.25, gamma:1.30},
  custom:  {label:'Personalizado',        mw:18.0, lhv:12900, F:0.20, gamma:1.30},
};

// ── ESTADO ─────────────────────────────────────────────────────
let P = {
  stackH:60, tipD:0.80, flow:40, lhv:13500, F:0.20,
  mw:18.0, humidity:70, windSpd:5.0, windDir:0, gasType:'ng',
  T:288, Z:1.0, gamma:1.31,
  flameModel:'chamberlain',
};

let receptors    = [];
let savedCases   = [];
let activeCaseIdx= -1;

// ── FÍSICA CALCULADA ──────────────────────────────────────────
let phys = {
  fcX:0,fcY:0,fcZ:0, fcH:0,
  fcX_m:0, fcZ_m:0,
  qRad:0, maxRad:0, mxX:0, mxZ:0,
  tau:1, flameLenM:0, flameTheta:0,
  tipVel:0, tipMach:0, rhoGas:0, vSonic:0,
  recResults:[],
  modelData: null,
};

// Historial de posiciones del centroide para el trail del radar
const TRAIL_MAX = 60;
let centroidTrail = [];

// ── PROPIEDADES DEL GAS ───────────────────────────────────────
function gasProps(mw, T_K, Z_fac, gamma) {
  const R = 8314;
  const T = T_K  || P.T  || 288.15;
  const Z = Z_fac|| P.Z  || 1.0;
  const g = gamma|| P.gamma|| 1.3;
  const rho    = mw / (Z * (R / 101325) * T);
  const vSonic = Math.sqrt(g * Z * R * T / mw);
  return { rho, vSonic };
}

function tipVel(flow_th, diam, mw, gamma) {
  const {rho,vSonic} = gasProps(mw, P.T, P.Z, gamma||P.gamma);
  const vel = (flow_th*1000/3600) / (rho * Math.PI*(diam/2)**2);
  return {vel, mach:vel/vSonic, rho, vSonic};
}

// ── TRANSMISIVIDAD (Wayne 1976) ────────────────────────────────
function transmisividad(D, hr) {
  if (D<1) return 1.0;
  const pH2O = (hr/100)*1706.5;
  const dH   = pH2O/(461.5*288.15);
  return Math.min(1,Math.max(0.5, 0.79*Math.pow(D*dH,-0.056)));
}

// ── MODELO CHAMBERLAIN (1987) ──────────────────────────────────
/**
 * Chamberlain, G.A. (1987). "Developments in design methods for
 * predicting thermal radiation from flares."
 * Chem. Eng. Res. Des., 65(4), 299-309.
 */
function chamberlainFlame(flow_th, tipD, mw, windSpd, lhv_kWht, T, Z, gamma) {
  const W      = flow_th * 1000 / 3600;
  const _T = T || P.T || 288.15;
  const _Z = Z || P.Z || 1.0;
  const _g = gamma || P.gamma || 1.3;
  const {rho, vSonic} = gasProps(mw, _T, _Z, _g);
  const u_j    = W / (rho * Math.PI * (tipD/2)**2);
  const lhv_Jkg= lhv_kWht * 3600;

  const s = Math.max(1.5, Math.sqrt(lhv_Jkg / 3.0e6));

  const rho_air = 1.225;
  const u_s = u_j * Math.sqrt(rho / (rho_air * s * s));

  const Lf0 = tipD * 15.4 * Math.pow(Math.max(u_j/u_s, 0.01), 0.544);

  const Lr = windSpd / Math.max(u_j, 0.1);

  let Lf;
  if (Lr < 1) {
    Lf = Lf0 * (1 - 0.4 * Math.pow(Lr, 0.6));
  } else {
    Lf = Lf0 * 0.6 * Math.pow(Lr, -0.2);
  }

  let theta = 0;
  if (windSpd > 0.1) {
    const us_uw = u_s / Math.max(windSpd, 0.01);
    theta = Math.atan(1 / (1 + Math.pow(us_uw, 1.5)));
    theta = Math.min(theta, 80 * Math.PI / 180);
  }

  return { Lf, theta, u_j, rho, vSonic };
}

// ── MODELO API 521 ANNEX C ─────────────────────────────────────
/**
 * API Standard 521, Annex C — Método Completo
 * Calcula longitud y geometría de llama usando la Tabla C.1
 */
function api521AnnexC(flow_th, tipD, mw, windSpd, T, Z, lhv_kWht, gamma) {
  const R = 8314;
  const _T = T || P.T || 288.15;
  const _Z = Z || P.Z || 1.0;
  const _g = gamma || P.gamma || 1.3;

  // Propiedades del gas real
  const rho    = mw / (_Z * (R/101325) * _T);
  const vSonic = Math.sqrt(_g * _Z * R * _T / mw);

  // Velocidad de salida del tip
  const W    = flow_th * 1000 / 3600;
  const area = Math.PI * (tipD/2)**2;
  const u_j  = W / (rho * area);
  const mach = u_j / vSonic;

  // Caudal volumétrico real
  const q_vap = W / rho;

  // Longitud de llama — API 521 Eq C.2: L = 0.00325 * Q_kW^0.478
  const Q_kW_total = flow_th * (lhv_kWht || P.lhv);
  const Lf = 0.00325 * Math.pow(Math.max(1, Q_kW_total), 0.478);

  // Parámetro de distorsión Uw/Uj
  const ratio = windSpd / Math.max(u_j, 0.01);

  // Tabla C.1 — Digitalizada de API 521 Figure C.1
  // [Uw/Uj, Σ(Δy/L), Σ(Δx/L)]
  const tbl = [
    [0.000, 1.000, 0.000],
    [0.010, 0.985, 0.100],
    [0.020, 0.965, 0.180],
    [0.030, 0.940, 0.245],
    [0.040, 0.910, 0.305],
    [0.050, 0.880, 0.360],
    [0.060, 0.845, 0.415],
    [0.080, 0.790, 0.490],
    [0.100, 0.730, 0.555],
    [0.150, 0.620, 0.660],
    [0.200, 0.530, 0.735],
    [0.300, 0.410, 0.830],
    [0.400, 0.335, 0.885],
    [0.500, 0.280, 0.920],
    [0.700, 0.210, 0.955],
    [1.000, 0.155, 0.975],
    [1.500, 0.115, 0.990],
    [2.000, 0.090, 0.995],
  ];

  // Interpolación lineal
  let sumDyL, sumDxL;
  if (ratio <= tbl[0][0]) {
    sumDyL = tbl[0][1]; sumDxL = tbl[0][2];
  } else if (ratio >= tbl[tbl.length-1][0]) {
    sumDyL = tbl[tbl.length-1][1]; sumDxL = tbl[tbl.length-1][2];
  } else {
    for (let i = 0; i < tbl.length-1; i++) {
      if (ratio >= tbl[i][0] && ratio <= tbl[i+1][0]) {
        const t = (ratio - tbl[i][0]) / (tbl[i+1][0] - tbl[i][0]);
        sumDyL = tbl[i][1] + t*(tbl[i+1][1]-tbl[i][1]);
        sumDxL = tbl[i][2] + t*(tbl[i+1][2]-tbl[i][2]);
        break;
      }
    }
  }

  const sumDy = sumDyL * Lf;
  const sumDx = sumDxL * Lf;

  // Ángulo equivalente de la llama
  const theta = Math.atan2(sumDx, sumDy);

  return { Lf, theta, sumDy, sumDx, u_j, rho, vSonic, q_vap, ratio, sumDyL, sumDxL, mach };
}

// ── SELECTOR DE MODELO DE LLAMA ────────────────────────────────
function flameLenAPI(Q_kW) {
  if (P.flameModel === 'api521') {
    return api521AnnexC(P.flow, P.tipD, P.mw, P.windSpd, P.T, P.Z, P.lhv, P.gamma).Lf;
  }
  return chamberlainFlame(P.flow, P.tipD, P.mw, P.windSpd, P.lhv, P.T, P.Z, P.gamma).Lf;
}

// ── GEOMETRÍA DE LLAMA ─────────────────────────────────────────
function flameCenterChamberlain(stackH, Lf, theta, windDir_deg) {
  const rad = (windDir_deg - 90) * (Math.PI / 180);
  const Lh  = Lf * Math.sin(theta);
  const Lv  = Lf * Math.cos(theta);
  return {
    fcX_m: Math.cos(rad) * Lh * 0.5,
    fcH_m: stackH + Lv * 0.5,
    fcZ_m: Math.sin(rad) * Lh * 0.5,
  };
}

function flameAngle(windSpd, jetVel) {
  return phys.flameTheta || 0;
}

function flameCenterMudan(stackH, Lf, theta, windDir_deg, _windSpd, _jetVel) {
  return flameCenterChamberlain(stackH, Lf, theta, windDir_deg);
}

// ── RADIACIÓN EN UN PUNTO ─────────────────────────────────────
function radAtPoint(x,z, fcX,fcH,fcZ, Q,F,hr) {
  const dx=x-fcX, dz=z-fcZ, dy=fcH;
  const D2=dx*dx+dz*dz+dy*dy;
  if (D2<0.25) return 0;
  const D=Math.sqrt(D2);
  return transmisividad(D,hr)*F*Q*(dy/D)/(4*Math.PI*D2);
}

function exclusionRadiusGeo(q_lv, Q, F, H) {
  if (Q<=0||q_lv<=0) return 0;
  let lo=0, hi=5000;
  for (let i=0;i<80;i++) {
    const m=(lo+hi)/2;
    const D3=Math.pow(m*m+H*H,1.5);
    if (F*Q*H/(4*Math.PI*D3)>q_lv) lo=m; else hi=m;
  }
  return (lo+hi)/2;
}

// ── LOOP PRINCIPAL DE FÍSICA ───────────────────────────────────
function calcPhysics() {
  const Q_kW = P.flow * P.lhv * P.F;

  let modelResult;
  if (P.flameModel === 'api521') {
    modelResult = api521AnnexC(P.flow, P.tipD, P.mw, P.windSpd, P.T, P.Z, P.lhv, P.gamma);
  } else {
    modelResult = chamberlainFlame(P.flow, P.tipD, P.mw, P.windSpd, P.lhv, P.T, P.Z, P.gamma);
  }
  const Lf = modelResult.Lf;
  const {rho, vSonic} = gasProps(P.mw, P.T, P.Z, P.gamma);
  const tv = {
    vel:    modelResult.u_j,
    mach:   modelResult.u_j / vSonic,
    rho:    modelResult.rho,
    vSonic: vSonic,
  };
  const fc = flameCenterChamberlain(P.stackH, Lf, modelResult.theta, P.windDir);

  phys.modelData = modelResult;
  phys.qRad     = Q_kW;
  phys.flameLenM= Lf;
  phys.tipVel   = tv.vel;
  phys.tipMach  = tv.mach;
  phys.rhoGas   = tv.rho;
  phys.vSonic   = tv.vSonic;

  const lastPt = centroidTrail[centroidTrail.length-1];
  const moved  = !lastPt || Math.abs(fc.fcX_m-lastPt.x_m)>0.5 || Math.abs(fc.fcZ_m-lastPt.z_m)>0.5;
  if (moved) {
    centroidTrail.push({x_m: fc.fcX_m, z_m: fc.fcZ_m, age: 0});
    if (centroidTrail.length > TRAIL_MAX) centroidTrail.shift();
  }
  centroidTrail.forEach(p => p.age = Math.min(p.age + 1, TRAIL_MAX));

  // Buscar máximo en suelo
  let maxQ=0, mxX=0, mxZ=0;
  const step=6, range=1000;
  for (let x=-range;x<=range;x+=step) {
    for (let z=-range;z<=range;z+=step) {
      const q=radAtPoint(x,z,fc.fcX_m,fc.fcH_m,fc.fcZ_m,Q_kW,P.F,P.humidity);
      if(q>maxQ){maxQ=q;mxX=x;mxZ=z;}
    }
  }
  phys.maxRad=maxQ; phys.mxX=mxX; phys.mxZ=mxZ;
  phys.tau=transmisividad(Math.sqrt(mxX*mxX+fc.fcH_m**2+mxZ*mxZ),P.humidity);
  phys.fcX_m = fc.fcX_m;
  phys.fcZ_m = fc.fcZ_m;
  phys.fcH   = fc.fcH_m;
  phys.flameTheta = modelResult.theta;

  // Receptores
  phys.recResults=receptors.map(r=>({
    ...r,
    rad:radAtPoint(r.x,r.z,fc.fcX_m,fc.fcH_m,fc.fcZ_m,Q_kW,P.F,P.humidity)
  }));
}
