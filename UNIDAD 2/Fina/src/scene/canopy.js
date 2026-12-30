// Integrante 2 — Canopy Park (Nivel 5): laberinto de setos con mirador, laberinto de espejos,
// Foggy Bowls con niebla, Discovery Slides, Petal Garden, topiarios y las dos redes (para caminar y para saltar).
// Las posiciones salen de CANOPY (comun.js). Las medidas son las del modelo; el parque real es más grande.
import * as THREE from 'three';
import { NIVELES, CANOPY, std, azar, instancias, lienzo, sinRayos, punto, radioEn, alturaValle, MEDIDAS } from '../comun.js';

const TAU = Math.PI * 2, Y5 = NIVELES[4], rad = THREE.MathUtils.degToRad;
const medio = ([d0, d1]) => rad((d0 + d1) / 2);

// Marco local sobre la losa del Nivel 5: X a lo largo de la galería, Z hacia la cascada, origen a radio r y ángulo a.
function marco(a, r) {
  const g = new THREE.Group(), t = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), n = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a));
  g.position.set(r * Math.cos(a), Y5, r * Math.sin(a));
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, new THREE.Vector3(0, 1, 0), n));
  return g;
}
const ficha = (g, nombre, texto, datos) => { g.userData.ficha = { nombre, texto, datos }; return g; };

// Textura de red (rombos) con transparencia.
function texturaRed(color = '#f4f1e8') {
  const t = lienzo(128, 128, (x, w) => {
    x.clearRect(0, 0, w, w); x.strokeStyle = color; x.lineWidth = 5;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(w, w); x.moveTo(w, 0); x.lineTo(0, w); x.stroke();
    x.lineWidth = 3; x.strokeRect(0, 0, w, w);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function canopy() {
  const g = new THREE.Group(); g.name = 'Canopy Park';
  const R = azar(515), animar = [];
  const seto = std(0x2f6b2c, { roughness: 1 }), blanco = std(0xf2f3f1, { metalness: 0.3, roughness: 0.4 });
  const acero = std(0xc9d1d4, { metalness: 0.7, roughness: 0.3 }), madera = std(0x9a7650, { roughness: 0.8 });
  const caja = new THREE.BoxGeometry(1, 1, 1);

  // --- Laberinto de setos: algoritmo de "backtracking" sobre una cuadrícula, con mirador al centro ---
  {
    const a = medio(CANOPY.laberinto), m = marco(a, 70);
    const CX = 14, CZ = 6, L = 1.5, W = CX * L, D = CZ * L;
    const visit = Array.from({ length: CX }, () => Array(CZ).fill(false));
    const muroV = Array.from({ length: CX + 1 }, () => Array(CZ).fill(true));   // muros entre columnas
    const muroH = Array.from({ length: CX }, () => Array(CZ + 1).fill(true));   // muros entre filas
    const pila = [[0, 0]]; visit[0][0] = true;
    while (pila.length) {
      const [i, j] = pila.at(-1);
      const vecinos = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => [i + di, j + dj, di, dj]).filter(([p, q]) => p >= 0 && q >= 0 && p < CX && q < CZ && !visit[p][q]);
      if (!vecinos.length) { pila.pop(); continue; }
      const [p, q, di, dj] = vecinos[R(vecinos.length) | 0];
      if (di) muroV[Math.max(i, p)][j] = false; else muroH[i][Math.max(j, q)] = false;
      visit[p][q] = true; pila.push([p, q]);
    }
    muroV[0][0] = false; muroV[CX][CZ - 1] = false;                              // entrada y salida
    for (const i of [6, 7]) for (const j of [2, 3]) { muroH[i][3] = false; muroV[7][j] = false; } // plaza del mirador
    const lista = [], X = i => -W / 2 + i * L, Z = j => -D / 2 + j * L;
    for (let i = 0; i <= CX; i++) for (let j = 0; j < CZ; j++) if (muroV[i][j]) lista.push({ p: [X(i), 0.9, Z(j) + L / 2], s: [0.5, 1.8, L + 0.5] });
    for (let i = 0; i < CX; i++) for (let j = 0; j <= CZ; j++) if (muroH[i][j]) lista.push({ p: [X(i) + L / 2, 0.9, Z(j)], s: [L + 0.5, 1.8, 0.5] });
    const setos = instancias(caja, seto, lista); m.add(setos);
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, D + 1), std(0xb9ad8f, { roughness: 1 }));
    piso.rotation.x = -Math.PI / 2; piso.position.y = 0.02; piso.receiveShadow = true; m.add(piso);
    // Mirador: cuatro postes, plataforma a 2,4 m y baranda.
    const torre = new THREE.Group();
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = new THREE.Mesh(caja, madera); p.scale.set(0.2, 3.5, 0.2); p.position.set(sx * 1.1, 1.75, sz * 1.1); torre.add(p); }
    const plat = new THREE.Mesh(caja, madera); plat.scale.set(2.6, 0.15, 2.6); plat.position.y = 2.4; torre.add(plat);
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(caja, acero); b.scale.set(2.6, 0.06, 0.06); b.position.set(0, 3.4, 0); b.rotation.y = (k * Math.PI) / 2; b.translateZ(1.27); torre.add(b); }
    torre.traverse(o => { o.castShadow = true; });
    m.add(torre);
    g.add(ficha(m, 'Hedge Maze', 'Laberinto de setos del Canopy Park, con un mirador en el centro para ver el recorrido desde arriba.',
      [['Ubicación', 'Nivel 5, ángulo real de OSM (-23°)'], ['Cuadrícula (modelo)', `${CX} × ${CZ} celdas de ${L} m`], ['Setos (modelo)', '1,8 m de alto'], ['Generación', 'algoritmo de backtracking']]));
  }

  // --- Laberinto de espejos: pabellón con fachada de paneles reflectantes ---
  {
    const a = medio(CANOPY.espejos), m = marco(a, 67);
    const espejo = std(0xffffff, { metalness: 1, roughness: 0.04, envMapIntensity: 1.2 });
    const paneles = [];
    for (let k = 0; k < 9; k++) for (const lado of [-1, 1]) paneles.push({ p: [-4 + k, 1.8, lado * 3.9], s: [0.96, 3.4, 0.08], r: [0, (k % 2 ? 0.06 : -0.06), 0] });
    for (let k = 0; k < 7; k++) for (const lado of [-1, 1]) paneles.push({ p: [lado * 4.5, 1.8, -3 + k], s: [0.08, 3.4, 0.96], r: [0, (k % 2 ? 0.06 : -0.06), 0] });
    m.add(instancias(caja, espejo, paneles));
    const techo = new THREE.Mesh(caja, blanco); techo.scale.set(9.4, 0.3, 8.2); techo.position.y = 3.65; techo.castShadow = true; m.add(techo);
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.6), new THREE.MeshBasicMaterial({ map: lienzo(512, 80, (x) => { x.fillStyle = '#123'; x.fillRect(0, 0, 512, 80); x.fillStyle = '#e9fbff'; x.font = '600 44px Georgia, serif'; x.textAlign = 'center'; x.fillText('Mirror Maze', 256, 56); }) }));
    letrero.position.set(0, 4.15, 4.0); m.add(letrero);
    g.add(ficha(m, 'Mirror Maze', 'Laberinto de espejos. Aquí los paneles reflejan el entorno con el mapa de ambiente (sin trazado de rayos).',
      [['Pabellón (modelo)', '9 × 8 m, 3,8 m de alto'], ['Material', 'metalness 1, roughness 0,04']]));
  }

  // --- Foggy Bowls: cuatro cuencos con niebla que sube a intervalos ---
  {
    const a = medio(CANOPY.bruma), m = marco(a, 61);
    const perfil = r => [new THREE.Vector2(0.01, 0.06), new THREE.Vector2(r * 0.6, 0.12), new THREE.Vector2(r * 0.9, 0.45), new THREE.Vector2(r, 0.95), new THREE.Vector2(r + 0.3, 1.0), new THREE.Vector2(r + 0.45, 0)];
    const cuenco = std(0xe9e6df, { roughness: 0.8, side: THREE.DoubleSide });
    const bowls = [[-5, 0.5, 2.0], [-1.2, -0.8, 1.6], [2.6, 0.7, 2.4], [6.2, -0.5, 1.8]];
    const nube = [], N = 260;
    for (const [x, z, r] of bowls) {
      const b = new THREE.Mesh(new THREE.LatheGeometry(perfil(r), 40), cuenco); b.position.set(x, 0, z); b.receiveShadow = true; m.add(b);
      for (let k = 0; k < N / bowls.length; k++) nube.push({ x, z, r: R(r * 0.85), a: R(TAU), y: R(1.2), v: R(0.5, 0.15) });
    }
    const pos = new Float32Array(nube.length * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const tex = lienzo(64, 64, (x) => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#ffffff00'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); });
    const matNube = new THREE.PointsMaterial({ map: tex, size: 2.2, transparent: true, opacity: 0.25, depthWrite: false, color: 0xeef8ff });
    const puntos = sinRayos(new THREE.Points(geo, matNube)); puntos.frustumCulled = false; m.add(puntos);
    let reloj = 0;
    animar.push(dt => {
      reloj += dt;
      const ciclo = reloj % 20, fuerza = ciclo < 8 ? Math.sin((ciclo / 8) * Math.PI) : 0;   // cada 20 s sube la niebla durante 8 s
      matNube.opacity = 0.05 + 0.35 * fuerza;
      nube.forEach((o, i) => {
        o.y += o.v * dt * (0.3 + fuerza); o.a += dt * 0.2;
        if (o.y > 1.6 + 1.4 * fuerza) o.y = 0.15;
        pos[i * 3] = o.x + o.r * Math.cos(o.a); pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z + o.r * Math.sin(o.a);
      });
      geo.attributes.position.needsUpdate = true;
    });
    g.add(ficha(m, 'Foggy Bowls', 'Cuatro cuencos donde la niebla sube cada cierto tiempo y cubre a los visitantes.',
      [['Cuencos (modelo)', 'Ø 3,2 a 4,8 m'], ['Niebla', `${nube.length} partículas, ciclo de 20 s`]]));
  }

  // --- Discovery Slides: plataforma con escalera de caracol y cuatro toboganes ---
  {
    const a = medio(CANOPY.toboganes), m = marco(a, 60);
    const alto = 5;
    const fuste = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, alto, 24), blanco); fuste.position.y = alto / 2; fuste.castShadow = true; m.add(fuste);
    const plataforma = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.0, 0.35, 32), blanco); plataforma.position.y = alto; plataforma.castShadow = true; m.add(plataforma);
    const baranda = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 1.1, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xd8f2f5, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    baranda.position.y = alto + 0.7; m.add(sinRayos(baranda));
    const escalones = [];
    for (let k = 0; k < 28; k++) { const ang = k * 0.32, y = (k / 28) * alto; escalones.push({ p: [2.6 * Math.cos(ang), y + 0.1, 2.6 * Math.sin(ang)], s: [1.1, 0.12, 0.45], r: [0, -ang, 0] }); }
    m.add(instancias(caja, madera, escalones));
    const colores = [0x2fb3a0, 0xf2f3f1, 0x5fc7e8, 0xf0b84a];
    [[0.6, 0], [2.0, 1], [3.6, 0], [5.2, 1]].forEach(([ang, espiral], k) => {
      const P = [];
      for (let t = 0; t <= 1.0001; t += 0.1) {
        const giro = espiral ? ang + t * 2.4 : ang, rr = 3.2 + (espiral ? 1.2 : 6.5) * t;
        P.push(new THREE.Vector3(rr * Math.cos(giro), alto - 0.1 - (alto - 0.45) * t * (2 - t) ** 0.3, rr * Math.sin(giro)));
      }
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 48, 0.55, 12, false),
        new THREE.MeshPhysicalMaterial({ color: colores[k], roughness: 0.25, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
      tubo.castShadow = true; m.add(tubo);
    });
    g.add(ficha(m, 'Discovery Slides', 'Escultura con una plataforma y cuatro toboganes, dos rectos y dos en espiral (TubeGeometry sobre curvas Catmull-Rom).',
      [['Plataforma (modelo)', `${alto} m`], ['Toboganes', '4']]));
  }

  // --- Petal Garden y topiarios ---
  {
    const a = medio(CANOPY.petalos), m = marco(a, 68);
    const flores = [], tallos = [];
    for (let k = 0; k < 900; k++) {
      const anillo = k % 3, ang = R(TAU), rr = 1.5 + anillo * 1.6 + R(1.2);
      const x = rr * Math.cos(ang) * 1.6, z = rr * Math.sin(ang) * 0.85;
      flores.push({ p: [x, 0.55 + R(0.25), z], s: [0.16, 0.12, 0.16], c: new THREE.Color().setHSL([0.95, 0.02, 0.12, 0.8, 0.55][anillo + (k % 2) * 2] ?? 0.95, 0.75, 0.6, THREE.SRGBColorSpace) });
      if (k % 3 === 0) tallos.push({ p: [x, 0.3, z], s: [0.35, 0.6, 0.35], c: new THREE.Color().setHSL(0.3, 0.45, 0.25, THREE.SRGBColorSpace) });
    }
    const esf = new THREE.IcosahedronGeometry(1, 1);
    m.add(instancias(esf, std(0xffffff, { roughness: 0.6 }), flores, false), instancias(esf, std(0xffffff, { roughness: 0.9 }), tallos, false));
    // Flor de vidrio al centro: pétalos (esferas alargadas) alrededor de un tallo.
    const vidrioFlor = new THREE.MeshPhysicalMaterial({ color: 0xf6c1d9, roughness: 0.1, transparent: true, opacity: 0.75 });
    for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(esf, vidrioFlor); p.scale.set(0.45, 0.12, 1.1); p.position.set(Math.cos((k * TAU) / 6) * 0.9, 2.2, Math.sin((k * TAU) / 6) * 0.9); p.rotation.y = -(k * TAU) / 6 + Math.PI / 2; p.rotation.x = 0.4; m.add(p); }
    const tallo = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.2, 8), seto); tallo.position.y = 1.1; m.add(tallo);
    g.add(ficha(m, 'Petal Garden', 'Jardín de flores de temporada. En OpenStreetMap está en el Nivel 5, a -141° de la cascada.', [['Flores (modelo)', '900 instancias']]));

    const t = medio(CANOPY.topiarios), mt = marco(t, 68), hoja = std(0x3b7a35, { roughness: 1 });
    const figuras = [
      [[0, 0.7, 0, 0.8], [0, 1.6, 0.5, 0.5], [-0.2, 2.2, 0.55, 0.15], [0.2, 2.2, 0.55, 0.15]],       // conejo
      [[0, 0.6, 0, 0.9], [0.9, 1.1, 0, 0.45], [-0.8, 0.9, 0, 0.3]],                                    // ave
      [[0, 0.4, 0, 1.0], [1.1, 0.45, 0, 0.35]],                                                        // tortuga
    ];
    figuras.forEach((partes, k) => {
      const lista = partes.map(([x, y, z, r]) => ({ p: [x - 4 + k * 4, y, z], s: [r, r * (k === 2 && y < 0.5 ? 0.5 : 1), r] }));
      mt.add(instancias(esf, hoja, lista));
    });
    g.add(ficha(mt, 'Topiary Walk', 'Figuras de animales hechas con arbustos podados.', [['Figuras (modelo)', 'conejo, ave y tortuga']]));
  }

  // --- Red para caminar: a 24 m sobre la plaza, entre dos bordes del Nivel 5 ---
  {
    const A = punto(MEDIDAS.bordeValle, rad(120), Y5), B = punto(MEDIDAS.bordeValle, rad(175), Y5);
    const largo = A.distanceTo(B), m = new THREE.Group();
    m.position.copy(A).add(B).multiplyScalar(0.5); m.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x);
    const red = texturaRed(), segs = 40;
    const piso = new THREE.PlaneGeometry(largo, 2.6, segs, 1); piso.rotateX(-Math.PI / 2);
    const p = piso.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / largo + 0.5; p.setY(i, -1.2 * Math.sin(Math.PI * u)); }   // comba de 1,2 m
    const mapa = red.clone(); mapa.repeat.set(largo / 0.5, 2.6 / 0.5);
    const matRed = new THREE.MeshBasicMaterial({ map: mapa, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    m.add(new THREE.Mesh(piso, matRed));
    for (const lado of [-1, 1]) {                                             // paredes laterales de red y cable superior
      const pared = new THREE.PlaneGeometry(largo, 1.3, segs, 1), q = pared.attributes.position;
      for (let i = 0; i < q.count; i++) { const u = q.getX(i) / largo + 0.5; q.setY(i, q.getY(i) + 0.65 - 1.2 * Math.sin(Math.PI * u)); }
      const mapaP = red.clone(); mapaP.repeat.set(largo / 0.5, 1.3 / 0.5);
      const w = new THREE.Mesh(pared, new THREE.MeshBasicMaterial({ map: mapaP, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })); w.position.z = lado * 1.3; m.add(w);
      const P = []; for (let k = 0; k <= 20; k++) { const u = k / 20; P.push(new THREE.Vector3((u - 0.5) * largo, 1.3 - 1.2 * Math.sin(Math.PI * u), lado * 1.3)); }
      m.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, 0.05, 6), acero));
    }
    for (const sx of [-1, 1]) for (const lado of [-1, 1]) { const poste = new THREE.Mesh(caja, acero); poste.scale.set(0.2, 2.6, 0.2); poste.position.set(sx * largo / 2, 0.7, lado * 1.3); m.add(poste); }
    g.add(ficha(m, 'Sky Nets: red para caminar', 'Red suspendida sobre la plaza. Se pisa la malla con el vacío debajo.',
      [['Largo (modelo)', `${largo.toFixed(0)} m`], ['Altura sobre el Nivel 1', `${Y5} m`]]));
  }

  // --- Red elástica sobre las terrazas del norte: la malla se deforma como si saltara gente ---
  {
    const { sector: [d0, d1], s: [s0, s1] } = CANOPY.redSaltar;
    const NA = 48, NS = 14, sA = s0 + 0.06, sB = s1 - 0.04, topes = Y5 + 0.6;
    const pos = new Float32Array((NA + 1) * (NS + 1) * 3), uv = [], idx = [], base = [];
    const rMedio = radioEn((sA + sB) / 2, rad((d0 + d1) / 2)), largoArco = rad(d1 - d0) * rMedio, anchoRed = radioEn(sB, rad((d0 + d1) / 2)) - radioEn(sA, rad((d0 + d1) / 2));
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NS; j++) {
      const a = rad(d0 + ((d1 - d0) * i) / NA), s = sA + ((sB - sA) * j) / NS, r = radioEn(s, a);
      const u = i / NA, v = j / NS, comba = 1.8 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      base.push([r * Math.cos(a), topes - comba, r * Math.sin(a), Math.sin(Math.PI * u) * Math.sin(Math.PI * v)]);
      uv.push((u * largoArco) / 0.6, (v * anchoRed) / 0.6);          // rombos de 60 cm
    }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NS; j++) { const k = i * (NS + 1) + j; idx.push(k, k + 1, k + NS + 1, k + 1, k + NS + 2, k + NS + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const red = texturaRed('#e9f7f2');
    const malla = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: red, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    malla.frustumCulled = false;
    // Borde: tubo de acero alrededor del sector y cuatro columnas hasta las terrazas.
    const borde = [];
    for (let i = 0; i <= NA; i++) borde.push(punto(sA, rad(d0 + ((d1 - d0) * i) / NA), topes));
    for (let i = NA; i >= 0; i--) borde.push(punto(sB, rad(d0 + ((d1 - d0) * i) / NA), topes));
    const aro = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borde, true), 200, 0.15, 6, true), acero); aro.castShadow = true;
    const m = new THREE.Group(); m.add(malla, aro);
    for (const [s, d] of [[sA, d0], [sA, d1], [sA, (d0 + d1) / 2], [sB - 0.02, (d0 + d1) / 2]]) {
      const P = punto(s, rad(d)), y0 = alturaValle(s, rad(d));
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, topes - y0, 10), acero); c.position.set(P.x, (topes + y0) / 2, P.z); c.castShadow = true; m.add(c);
    }
    // Saltos: tres "visitantes" invisibles hunden la malla en puntos que se mueven despacio.
    const saltos = [0, 1, 2].map(k => ({ u: 0.3 + k * 0.2, v: 0.5, fase: k * 2.1 }));
    let t = 0;
    animar.push(dt => {
      t += dt;
      for (const sj of saltos) { sj.u = 0.5 + 0.35 * Math.sin(t * 0.11 + sj.fase); sj.v = 0.5 + 0.3 * Math.cos(t * 0.17 + sj.fase); }
      base.forEach(([x, y, z, w], k) => {
        const i = Math.floor(k / (NS + 1)), j = k % (NS + 1), u = i / NA, v = j / NS;
        let h = 0;
        for (const sj of saltos) { const d2 = ((u - sj.u) * 3) ** 2 + ((v - sj.v) * 1.4) ** 2; h += Math.exp(-d2 * 18) * (0.5 + 0.5 * Math.sin(t * 4.5 + sj.fase)); }
        pos[k * 3] = x; pos[k * 3 + 1] = y - 0.6 * h * w; pos[k * 3 + 2] = z;
      });
      geo.attributes.position.needsUpdate = true;
    });
    g.add(ficha(m, 'Sky Nets: red para saltar', 'Red elástica suspendida sobre el Forest Valley. Los vértices se mueven cada cuadro para simular los saltos.',
      [['Malla', `${(NA + 1) * (NS + 1)} vértices animados`], ['Debajo', 'terrazas sin árboles (solo arbustos)']]));
  }

  return { grupo: g, tick: dt => animar.forEach(f => f(dt)) };
}
