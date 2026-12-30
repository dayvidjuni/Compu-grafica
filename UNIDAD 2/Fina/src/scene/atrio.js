// Integrante 1 — Arquitectura: cubierta toroidal, columnas, pisos, barandas, jardineras y puente.
import * as THREE from 'three';
import {
  MEDIDAS, NIVELES, OCULO, std, rnd, instancias, viga, lienzo, sinRayos, punto, radioEn, radioFachada,
  alturaCubierta, sBajoCubierta, alturaValle, enCorredor, suelo,
} from '../comun.js';

const TAU = Math.PI * 2;
const ALTO_TREN = [MEDIDAS.via.y - 1.2, MEDIDAS.via.y + 5]; // franja de alturas que ocupa el tren y su viga

// Reparte M filas a lo largo del perfil para que los paneles tengan tamaño parecido.
function filasPerfil(M, radioMedio = 80) {
  const K = 2000, L = [0];
  for (let k = 1; k <= K; k++) {
    const s0 = (k - 1) / K, s1 = k / K;
    L.push(L[k - 1] + Math.hypot((s1 - s0) * radioMedio, alturaCubierta(s1) - alturaCubierta(s0)));
  }
  const filas = []; let k = 0;
  for (let j = 0; j <= M; j++) {
    const meta = (L[K] * j) / M;
    while (k < K - 1 && L[k + 1] < meta) k++;
    filas.push((k + (meta - L[k]) / (L[k + 1] - L[k])) / K);
  }
  filas[M] = 1;
  return filas;
}

// ---------------------------------------------------------------------------
// Cubierta: malla triangulada (diagrid) entre el óculo y la fachada.
// N x M se eligió para acercarse al edificio real: 9.216 paneles (real: 9.304),
// 13.952 barras (real: unos 14.000 elementos) y 4.736 nodos (real: unos 5.000).
// ---------------------------------------------------------------------------
export function cubierta() {
  const g = new THREE.Group(), N = 128, M = 36, filas = filasPerfil(M);
  const V = [], pos = [], idx = [], barras = [];
  for (let j = 0; j <= M; j++) {
    const s = filas[j], y = alturaCubierta(s), fila = [];
    for (let i = 0; i < N; i++) {
      const p = punto(s, ((i + (j % 2) * 0.5) / N) * TAU, y);  // filas alternas desplazadas medio módulo
      fila.push(p.toArray()); pos.push(p.x, p.y, p.z);
    }
    V.push(fila);
  }
  const id = (j, i) => j * N + (i % N);
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
    barras.push(viga(V[j][i], V[j][(i + 1) % N], 0.09));            // anillos
    if (j === M) continue;
    if (j % 2 === 0) {                                               // fila par -> impar
      idx.push(id(j, i), id(j + 1, i), id(j, i + 1), id(j, i + 1), id(j + 1, i), id(j + 1, i + 1));
      barras.push(viga(V[j][i], V[j + 1][i], 0.09), viga(V[j][(i + 1) % N], V[j + 1][i], 0.09));
    } else {                                                         // fila impar -> par
      idx.push(id(j, i), id(j + 1, i), id(j + 1, i + 1), id(j, i), id(j + 1, i + 1), id(j, i + 1));
      barras.push(viga(V[j][i], V[j + 1][i], 0.09), viga(V[j][i], V[j + 1][(i + 1) % N], 0.09));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();

  // Vidrio claro sin refracción (más barato que transmission).
  const vidrio = new THREE.MeshPhysicalMaterial({
    color: 0xcfe9f2, transparent: true, opacity: 0.12, roughness: 0.04, metalness: 0,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.0,
  });
  const acero = std(0xdfe5e8, { metalness: 0.55, roughness: 0.32 });
  const malla = new THREE.Mesh(geo, vidrio); malla.renderOrder = 2;
  const barrasMesh = instancias(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true), acero, barras, false);
  barrasMesh.castShadow = true;      // la retícula proyecta su sombra sobre el jardín
  g.add(malla, barrasMesh);

  // Óculo: anillo de acero y embudo por donde entra el agua.
  const oc = new THREE.Mesh(new THREE.TorusGeometry(OCULO.radio + 0.2, 0.55, 12, 96), acero);
  oc.rotation.x = Math.PI / 2; oc.position.y = OCULO.altura; oc.castShadow = true;
  const embudo = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(OCULO.radio + 0.4, OCULO.altura + 0.4), new THREE.Vector2(OCULO.radio - 0.2, OCULO.altura - 0.3),
    new THREE.Vector2(OCULO.radio - 0.5, OCULO.altura - 1.4)], 96), std(0xbfc8cc, { metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide }));
  g.add(oc, embudo);

  // Viga de borde que recorre la fachada a nivel del suelo.
  const borde = [];
  for (let i = 0; i < 256; i++) { const a = (i / 256) * TAU, r = radioFachada(a); borde.push(new THREE.Vector3(r * Math.cos(a), 0.3, r * Math.sin(a))); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borde, true), 256, 0.35, 6, true), std(0x8d989c, { metalness: 0.5 })));

  // 14 columnas "árbol" alrededor del jardín: un fuste que se abre en cuatro brazos hacia la cubierta.
  const fustes = [], brazos = [];
  for (let k = 0; k < 14; k++) {
    const s = 0.585; let a = (k / 14) * TAU + 0.12;
    for (let intento = 0; intento < 6 && enCorredor(...xz(punto(s, a)), 9); intento++) a += 0.06;
    const P = punto(s, a), base = suelo(P.x, P.z), yRama = alturaCubierta(s) - 7;
    fustes.push(viga([P.x, base, P.z], [P.x, yRama, P.z], 0.55));
    for (const [ds, da] of [[-0.05, -0.05], [-0.05, 0.05], [0.05, -0.04], [0.05, 0.04]]) {
      const Q = punto(s + ds, a + da, alturaCubierta(s + ds) - 0.2);
      brazos.push(viga([P.x, yRama, P.z], Q.toArray(), 0.22));
    }
  }
  const blanco = std(0xf2f4f3, { metalness: 0.3, roughness: 0.4 });
  g.add(instancias(new THREE.CylinderGeometry(1, 1, 1, 14), blanco, fustes), instancias(new THREE.CylinderGeometry(1, 1, 1, 8), blanco, brazos));

  g.userData.ficha = {
    nombre: 'Cubierta de vidrio y acero',
    texto: 'Malla triangulada con forma de toro asimétrico. Desciende hacia un óculo desplazado para dejar pasar el Skytrain.',
    datos: [['Planta (OSM)', '206 × 153 m'], ['Paneles', '9.216 (real: 9.304)'], ['Barras', '13.952 (real: ~14.000)'], ['Altura', `${MEDIDAS.alturaMax} m; óculo a ${OCULO.altura} m`]],
  };
  g.userData.resaltar = on => { acero.emissive.setHex(on ? 0x0b7d6c : 0); };
  return g;
}
const xz = v => [v.x, v.z];

// ---------------------------------------------------------------------------
// Banda horizontal con espesor (losa de un piso) entre dos radios. Las celdas que no
// pasan el filtro se omiten: así se abre el hueco por donde cruza el tren.
// ---------------------------------------------------------------------------
function banda(rIn, rOut, y, grosor, filtro = () => true, nA = 512) {
  const pos = [], P = (r, a, yy) => [r * Math.cos(a), yy, r * Math.sin(a)];
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const vale = i => { const a = ((i + 0.5) / nA) * TAU, rm = (rIn(a) + rOut(a)) / 2; return filtro(rm * Math.cos(a), rm * Math.sin(a), a); };
  for (let i = 0; i < nA; i++) {
    if (!vale(i)) continue;
    const a0 = (i / nA) * TAU, a1 = ((i + 1) / nA) * TAU, y0 = y - grosor;
    const i0 = rIn(a0), i1 = rIn(a1), o0 = rOut(a0), o1 = rOut(a1);
    quad(P(i0, a0, y), P(i1, a1, y), P(o1, a1, y), P(o0, a0, y));           // cara superior
    quad(P(i0, a0, y0), P(o0, a0, y0), P(o1, a1, y0), P(i1, a1, y0));       // cara inferior
    quad(P(i0, a0, y0), P(i1, a1, y0), P(i1, a1, y), P(i0, a0, y));         // canto interior
    quad(P(o0, a0, y0), P(o0, a0, y), P(o1, a1, y), P(o1, a1, y0));         // canto exterior
    if (!vale((i + nA - 1) % nA)) quad(P(i0, a0, y0), P(i0, a0, y), P(o0, a0, y), P(o0, a0, y0));
    if (!vale((i + 1) % nA)) quad(P(i1, a1, y0), P(o1, a1, y0), P(o1, a1, y), P(i1, a1, y));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  return geo;
}
// Cinta vertical (barandas, pasamanos) siguiendo un radio variable.
function cinta(rFn, y0, y1, filtro, nA = 512) {
  const pos = [];
  for (let i = 0; i < nA; i++) {
    const a0 = (i / nA) * TAU, a1 = ((i + 1) / nA) * TAU;
    if (!filtro((a0 + a1) / 2)) continue;
    const r0 = rFn(a0), r1 = rFn(a1), A = [r0 * Math.cos(a0), r0 * Math.sin(a0)], B = [r1 * Math.cos(a1), r1 * Math.sin(a1)];
    pos.push(A[0], y0, A[1], B[0], y0, B[1], B[0], y1, B[1], A[0], y0, A[1], B[0], y1, B[1], A[0], y1, A[1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Pisos, barandas, jardineras y puente Canopy.
// ---------------------------------------------------------------------------
export function arquitectura() {
  const g = new THREE.Group(), sIn = MEDIDAS.bordeValle;
  const piedra = std(0xe8e3d8, { roughness: 0.85, side: THREE.DoubleSide });
  const metal = std(0xc9d1d4, { metalness: 0.7, roughness: 0.3 });

  // Nivel 1: piso de piedra con el contorno real y el hueco del embudo de la cascada.
  const forma = new THREE.Shape();
  for (let i = 0; i < 256; i++) { const a = (i / 256) * TAU, r = radioFachada(a); forma[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), -r * Math.sin(a)); }
  forma.holes.push(new THREE.Path().absarc(0, 0, MEDIDAS.estanque, 0, TAU, true));
  const baldosa = lienzo(256, 256, (x, w) => {
    x.fillStyle = '#c2bcb0'; x.fillRect(0, 0, w, w);   // granito claro: no tan blanco para que se vea el reflejo
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${rnd(255, 160) | 0},${rnd(240, 150) | 0},${rnd(220, 140) | 0},.08)`; x.fillRect(rnd(w), rnd(w), rnd(30, 4), rnd(30, 4)); }
    x.strokeStyle = '#958f83'; x.lineWidth = 3; x.strokeRect(0, 0, w, w);
  });
  baldosa.wrapS = baldosa.wrapT = THREE.RepeatWrapping; baldosa.repeat.set(1 / 3, 1 / 3);  // baldosas de 3 m
  const piso = new THREE.Mesh(new THREE.ShapeGeometry(forma, 4), std(0xffffff, { map: baldosa, roughness: 0.38 }));
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; g.add(piso);

  // Losas de L2 a L5: desde el borde del jardín hasta donde la cubierta deja 4,5 m de altura libre.
  const losas = [];
  for (let k = 1; k < NIVELES.length; k++) {
    const y = NIVELES[k], sOut = sBajoCubierta(y + 4.5);
    const cortaTren = y > ALTO_TREN[0] && y - 0.6 < ALTO_TREN[1];
    const geo = banda(a => radioEn(sIn, a), a => radioEn(sOut, a) - 1.5, y, 0.6, (x, z) => !(cortaTren && enCorredor(x, z)));
    const m = new THREE.Mesh(geo, piedra); m.castShadow = m.receiveShadow = true; g.add(m);
    losas.push({ y, sOut, cortaTren });
  }

  // Barandas de vidrio donde hay desnivel hacia el jardín, y pasamanos de acero.
  const vidrioB = new THREE.MeshPhysicalMaterial({ color: 0xcfeaf0, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  for (const { y, cortaTren } of losas) {
    const hay = a => { const p = punto(sIn, a); return alturaValle(sIn - 0.01, a) < y - 1 && !(cortaTren && enCorredor(p.x, p.z)); };
    const r = a => radioEn(sIn, a) + 0.15;
    g.add(sinRayos(new THREE.Mesh(cinta(r, y, y + 1.1, hay), vidrioB)));
    g.add(new THREE.Mesh(cinta(r, y + 1.08, y + 1.18, hay), metal));
  }

  // Las vidrieras, letreros e interiores de las tiendas están en tiendas.js.

  // Jardineras curvas en la plaza del Nivel 1 (ExtrudeGeometry: espesor a un arco cerrado).
  for (const { r1, r2, a0, a1 } of JARDINERAS) {
    const sh = new THREE.Shape();
    for (let t = 0; t <= 24; t++) { const a = a0 + ((a1 - a0) * t) / 24; sh[t ? 'lineTo' : 'moveTo'](r2 * Math.cos(a), -r2 * Math.sin(a)); }
    for (let t = 24; t >= 0; t--) { const a = a0 + ((a1 - a0) * t) / 24; sh.lineTo(r1 * Math.cos(a), -r1 * Math.sin(a)); }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 4 }), std(0xcac3b4, { roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true; g.add(m);
    const tierra = new THREE.Mesh(new THREE.RingGeometry(r1 + 0.15, r2 - 0.15, 24, 1, -a1, a1 - a0), std(0x3b2e22, { roughness: 1 }));
    tierra.rotation.x = -Math.PI / 2; tierra.position.y = 1.0; g.add(tierra);
  }

  // Puente Canopy: 50 m de largo a unos 23-24 m de altura, con piso de vidrio en el centro.
  const A = punto(sIn, -0.43, NIVELES[4]), B = punto(sIn, 0.43, NIVELES[4]);
  const puente = new THREE.Group(), largo = A.distanceTo(B) + 2;
  puente.position.copy(A).add(B).multiplyScalar(0.5); puente.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x);
  const tablero = std(0xdfe3e2, { metalness: 0.4, roughness: 0.4 });
  for (const sgn of [-1, 1]) {
    const tramo = new THREE.Mesh(new THREE.BoxGeometry(largo / 2 - 6, 0.5, 3.6), tablero);
    tramo.position.set(sgn * (largo / 4 + 3), -0.25, 0); tramo.castShadow = true; puente.add(tramo);
    const lado = new THREE.Mesh(new THREE.BoxGeometry(largo, 1.15, 0.05), vidrioB); lado.position.set(0, 0.58, sgn * 1.8); puente.add(sinRayos(lado));
    const pasa = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.08, 0.12), metal); pasa.position.set(0, 1.18, sgn * 1.8); puente.add(pasa);
    const cordon = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.7, 0.3), metal); cordon.position.set(0, -0.6, sgn * 1.7); cordon.castShadow = true; puente.add(cordon);
  }
  const centro = new THREE.Mesh(new THREE.BoxGeometry(12, 0.12, 3.4), new THREE.MeshPhysicalMaterial({ color: 0xbfe3ea, transparent: true, opacity: 0.35, roughness: 0.05 }));
  centro.position.y = -0.06; puente.add(centro); g.add(puente);

  return { grupo: g };
}

// Jardineras de la plaza (sur), en radios y ángulos. También las usa jardin.js para plantar encima.
export const JARDINERAS = [[22, 50], [64, 84], [96, 116], [130, 158]].map(([a0, a1]) => ({
  r1: 15.5, r2: 18.5, a0: THREE.MathUtils.degToRad(a0), a1: THREE.MathUtils.degToRad(a1),
}));
