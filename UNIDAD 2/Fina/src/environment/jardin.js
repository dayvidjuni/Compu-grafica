// Integrante 2 — Jardín: terrazas escalonadas del Forest Valley y vegetación instanciada.
import * as THREE from 'three';
import { MEDIDAS, CANOPY, std, rnd, instancias, viga, radioEn, alturaValle, alturaCubierta, enCorredor, enSector } from '../comun.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { JARDINERAS } from '../scene/atrio.js';

const TAU = Math.PI * 2;
const NA = 400, NS = 60, S0 = 0.08, S1 = MEDIDAS.bordeValle;   // rejilla polar de las terrazas
const sDe = j => S0 + ((j + 0.5) / NS) * (S1 - S0);
const aDe = i => ((i + 0.5) / NA) * TAU;
const srgb = (h, s, l) => new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace);

// Alturas de cada celda (fuera de la rejilla vale 0).
const H = [];
for (let i = 0; i < NA; i++) { H.push([]); for (let j = 0; j < NS; j++) H[i].push(alturaValle(sDe(j), aDe(i))); }
const h = (i, j) => (j < 0 || j >= NS ? 0 : H[(i + NA) % NA][j]);
// Tipo de celda: 'borde' (seto al frente del escalón), 'paseo' (sendero detrás del seto) o 'jardin'.
const tipo = (i, j) => (h(i, j - 1) < h(i, j) ? 'borde' : h(i, j - 2) < h(i, j) ? 'paseo' : 'jardin');
// Debajo de la red elástica del Canopy Park no hay árboles (con 3° de margen por las copas).
const { sector: [d0, d1], s: [sR0, sR1] } = CANOPY.redSaltar;
const bajoRed = (s, a) => s > sR0 - 0.03 && s < sR1 + 0.03 && enSector(a, [d0 - 3, d1 + 3]);

function terrazas() {
  const top = [], cTop = [], muro = [], cMuro = [];
  const P = (j, i, y) => { const s = S0 + (j / NS) * (S1 - S0), a = (i / NA) * TAU, r = radioEn(s, a); return [r * Math.cos(a), y, r * Math.sin(a), a]; };
  const quad = (pos, col, c, ...v) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(v[k][0], v[k][1], v[k][2]); col.push(c.r, c.g, c.b); } };
  const colores = { borde: srgb(0.29, 0.42, 0.2), paseo: srgb(0.1, 0.16, 0.7), jardin: srgb(0.2, 0.3, 0.2) };
  for (let i = 0; i < NA; i++) for (let j = 0; j < NS; j++) {
    const y = h(i, j);
    if (y > 0) {
      const c = colores[tipo(i, j)].clone().offsetHSL(0, 0, rnd(0.03, -0.03));
      quad(top, cTop, c, P(j, i, y), P(j, i + 1, y), P(j + 1, i + 1, y), P(j + 1, i, y));
    }
    // Muros entre celdas vecinas con distinta altura (piedra con manchas de jardín vertical).
    const muroEntre = (y2, A, B) => {
      if (y2 === y) return;
      const [lo, hi] = y < y2 ? [y, y2] : [y2, y];
      const a = (A[3] + B[3]) / 2, ruido = Math.sin(a * 9 + j * 0.9) + 0.6 * Math.sin(a * 23 + j * 2.1);
      const c = ruido > 0.9 ? srgb(0.1, 0.1, 0.55 + 0.04 * ruido) : srgb(0.27 + 0.03 * ruido, 0.38, 0.2 + 0.035 * ruido);
      quad(muro, cMuro, c, [A[0], lo, A[2]], [B[0], lo, B[2]], [B[0], hi, B[2]], [A[0], hi, A[2]]);
    };
    muroEntre(h(i + 1, j), P(j, i + 1, 0), P(j + 1, i + 1, 0));
    muroEntre(h(i, j + 1), P(j + 1, i, 0), P(j + 1, i + 1, 0));
    if (j === 0) muroEntre(0, P(0, i, 0), P(0, i + 1, 0));
  }
  const malla = (pos, col, mat) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; return m;
  };
  const opciones = { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide };
  const m = malla(muro, cMuro, std(0xffffff, opciones)); m.castShadow = true;
  return [malla(top, cTop, std(0xffffff, opciones)), m];
}

// Copa: icosaedro con los vértices desplazados de forma determinista (aspecto orgánico).
// mergeVertices une los vértices repetidos para que las normales queden suaves.
function copa(detalle) {
  const ico = new THREE.IcosahedronGeometry(1, detalle); ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
  const g = mergeVertices(ico), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.28 * (Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 0.5 + 0.5);
    p.setXYZ(i, x * k, y * k * 0.85, z * k);
  }
  g.computeVertexNormals(); return g;
}
// Hoja de palmera: plano subdividido y curvado en arco.
function fronda() {
  const f = new THREE.PlaneGeometry(0.9, 3.2, 4, 8); f.rotateX(Math.PI / 2); f.translate(0, 0, 1.6);
  const p = f.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), u = z / 3.2;
    p.setX(i, p.getX(i) * Math.sin(Math.PI * Math.min(0.95, u + 0.05)));
    p.setY(i, z * 0.55 - z * z * 0.24 - Math.abs(p.getX(i)) * 0.4);
  }
  f.computeVertexNormals(); return f;
}

export function jardin() {
  const g = new THREE.Group(), troncos = [], copas = [], frondas = [], arbustos = [];
  g.add(...terrazas());

  // Plantación: el número se puede bajar si los FPS caen (la ficha real habla de más de 2.000 árboles).
  const ARBOLES = 1300, ARBUSTOS = 3000;
  const plantarArbol = (x, y, z, palmera, altoMax = 11) => {
    if (palmera) {
      const alto = rnd(Math.min(12, altoMax + 1), 5), top = [x + rnd(0.6, -0.6), y + alto, z + rnd(0.6, -0.6)];
      troncos.push(viga([x, y, z], top, rnd(0.22, 0.16)));
      const giro = rnd(TAU), esc = rnd(1.7, 1.2);
      for (let k = 0; k < 9; k++) frondas.push({ p: top, s: [esc, esc, esc * rnd(1.2, 0.85)], r: [0, giro + k * 0.7 + rnd(0.2), 0] });
    } else {
      const alto = rnd(altoMax, 4), top = [x + rnd(0.8, -0.8), y + alto, z + rnd(0.8, -0.8)];
      troncos.push(viga([x, y, z], top, rnd(0.3, 0.16) * (0.5 + alto / 16)));
      const tono = rnd(0.33, 0.22), esc = 0.55 + alto / 14;
      for (let k = 0; k < 4; k++) {               // un bulto arriba y tres alrededor, un poco más abajo
        const s = rnd(1.8, 1.0) * esc, ang = k * 2.1 + rnd(0.6), d = k ? rnd(1.6, 0.9) * esc : 0;
        copas.push({ p: [top[0] + d * Math.cos(ang), top[1] + (k ? rnd(0.2, -1) : 0.6) * esc, top[2] + d * Math.sin(ang)], s: [s, s * 0.8, s], r: [0, rnd(TAU), 0],
          c: srgb(tono + rnd(0.025, -0.025), rnd(0.5, 0.32), rnd(0.33, 0.17)) });
      }
    }
  };
  const plantarArbusto = (x, y, z, flor = rnd() < 0.05, tam = 1) => {
    const s = rnd(1.6, 0.7) * tam;
    arbustos.push({ p: [x, y + s * 0.35, z], s: [s * rnd(1.5, 1), s * rnd(0.9, 0.6), s * rnd(1.5, 1)], r: [0, rnd(TAU), 0],
      c: flor ? srgb([0.97, 0.05, 0.12, 0.02][rnd(4) | 0], 0.5, 0.55) : srgb(rnd(0.34, 0.2), rnd(0.5, 0.3), rnd(0.34, 0.18)) });
  };

  let arboles = 0, matas = 0;
  for (let n = 0; n < 60000 && (arboles < ARBOLES || matas < ARBUSTOS); n++) {
    const i = rnd(NA) | 0, j = rnd(NS) | 0, y = h(i, j);
    if (y <= 0) continue;
    const s = S0 + ((j + rnd()) / NS) * (S1 - S0), a = ((i + rnd()) / NA) * TAU, r = radioEn(s, a), x = r * Math.cos(a), z = r * Math.sin(a);
    const t = tipo(i, j), libre = alturaCubierta(s) - y - 3.5;    // altura disponible bajo el vidrio
    if (t === 'paseo') continue;
    if (t === 'jardin' && arboles < ARBOLES && libre > 5 && !enCorredor(x, z, 8) && !bajoRed(s, a)) { plantarArbol(x, y, z, rnd() < 0.22, Math.min(11, libre)); arboles++; }
    else if (matas < ARBUSTOS) { plantarArbusto(x, y, z, t === 'borde' && rnd() < 0.12); matas++; }
  }
  // Jardineras de la plaza: un par de árboles y arbustos en cada una.
  for (const { r1, r2, a0, a1 } of JARDINERAS) {
    const centro = Math.abs((a0 + a1) / 2 - Math.PI / 2) < 0.5;     // las del centro solo llevan arbustos (no tapan la cascada)
    if (!centro) for (let k = 0; k < 2; k++) { const a = a0 + ((a1 - a0) * (k + 0.5)) / 2, r = (r1 + r2) / 2; plantarArbol(r * Math.cos(a), 1, r * Math.sin(a), k === 1, 6); }
    for (let k = 0; k < 16; k++) { const a = rnd(a1, a0), r = rnd(r2 - 0.5, r1 + 0.5); plantarArbusto(r * Math.cos(a), 1, r * Math.sin(a), rnd() < 0.1, 0.6); }
  }

  const hoja = std(0xffffff, { roughness: 0.85 });
  const arbustosMesh = instancias(copa(0), hoja, arbustos); arbustosMesh.castShadow = false;
  g.add(
    instancias(new THREE.CylinderGeometry(0.6, 1, 1, 6), std(0x5d4a36, { roughness: 0.95 }), troncos),
    instancias(copa(1), hoja, copas),
    arbustosMesh,
    instancias(fronda(), std(0x4f8a32, { side: THREE.DoubleSide, roughness: 0.8 }), frondas),
  );
  return g;
}
