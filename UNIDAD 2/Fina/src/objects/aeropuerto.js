// Integrante 3 — Aeropuerto de Changi alrededor de Jewel, con el plano real de OpenStreetMap:
// suelo dibujado con plataformas y calles de rodaje, pistas con sus marcas, terminales y torre de control
// extruidas de sus contornos, aviones en los puestos de estacionamiento reales y aviones que despegan,
// aterrizan y ruedan. De noche se encienden las luces de pista, de rodaje y de plataforma.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AREA, PISTAS, RODAJES, PLATAFORMAS, PUESTOS, TERMINALES, HANGARES, TORRE } from '../datos/aeropuerto_changi.js';
import { NORTE } from '../datos/plano_jewel.js';
import { azar, lienzo, sinRayos } from '../comun.js';

const TAU = Math.PI * 2, rad = THREE.MathUtils.degToRad;
const pares = lista => { const P = []; for (let i = 0; i < lista.length; i += 2) P.push([lista[i], lista[i + 1]]); return P; };
// Dirección en la escena para un rumbo en grados (0 = norte, 90 = este).
const ESTE = [-NORTE[1], NORTE[0]];
const rumbo = g => [Math.sin(rad(g)) * ESTE[0] + Math.cos(rad(g)) * NORTE[0], Math.sin(rad(g)) * ESTE[1] + Math.cos(rad(g)) * NORTE[1]];

// Orden de dibujo: el suelo no escribe profundidad y se dibuja primero. Así no hay parpadeo
// ("z-fighting") entre el suelo, las pistas y sus marcas aunque estén en el mismo plano.
const ORDEN = { suelo: -10, area: -9, pista: -8, marcas: -7 };
const plano = (w, d, mat, orden, x, z) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); m.renderOrder = orden; return sinRayos(m);
};
const sinProfundidad = o => Object.assign(o, { depthWrite: false });

// ---------------------------------------------------------------------------
// Suelo: un lienzo de 2048 x 4096 px dibujado en metros (1,2 m por píxel aprox.).
// ---------------------------------------------------------------------------
function suelo() {
  const [X0, X1, Z0, Z1] = AREA, W = X1 - X0, D = Z1 - Z0, R = azar(11);
  const tex = lienzo(2048, 4096, (c, w, h) => {
    c.fillStyle = '#6f8858'; c.fillRect(0, 0, w, h);
    c.setTransform(w / W, 0, 0, h / D, (-X0 * w) / W, (-Z0 * h) / D);        // a partir de aquí se dibuja en metros
    for (let i = 0; i < 2500; i++) { c.fillStyle = `hsla(${R(100, 75) | 0},30%,${R(42, 30) | 0}%,.25)`; c.beginPath(); c.ellipse(R(X1, X0), R(Z1, Z0), R(60, 10), R(40, 8), R(3), 0, TAU); c.fill(); }
    // Explanada pavimentada alrededor de Jewel (OSM no trae las calles del lado tierra: es una aproximación).
    c.fillStyle = '#86847d'; c.beginPath(); c.ellipse(0, 0, 165, 150, 0, 0, TAU); c.fill();
    const camino = P => { c.beginPath(); P.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](x, z)); };
    c.fillStyle = '#a3a19a'; for (const p of PLATAFORMAS) { camino(pares(p)); c.closePath(); c.fill(); }
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#5a5d60'; c.lineWidth = 23; for (const r of RODAJES) { camino(pares(r)); c.stroke(); }
    c.strokeStyle = '#e2bd3a'; c.lineWidth = 1.4; for (const r of RODAJES) { camino(pares(r)); c.stroke(); }
    c.lineWidth = 1.2; for (const [x, z, dx, dz, largo] of PUESTOS) { c.beginPath(); c.moveTo(x, z); c.lineTo(x + dx * largo, z + dz * largo); c.stroke(); }
    c.fillStyle = '#43474a'; for (const p of PISTAS) {                       // base oscura bajo cada pista
      const [ax, az] = p.a, [bx, bz] = p.b, L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L * 40, nz = (bx - ax) / L * 40;
      c.beginPath(); c.moveTo(ax + nx, az + nz); c.lineTo(bx + nx, bz + nz); c.lineTo(bx - nx, bz - nz); c.lineTo(ax - nx, az - nz); c.fill();
    }
  });
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CircleGeometry(16000, 64), sinProfundidad(new THREE.MeshLambertMaterial({ color: 0x6a8152 })));
  base.rotation.x = -Math.PI / 2; base.renderOrder = ORDEN.suelo; g.add(sinRayos(base));
  const area = plano(W, D, sinProfundidad(new THREE.MeshLambertMaterial({ map: tex })), ORDEN.area, (X0 + X1) / 2, (Z0 + Z1) / 2);
  area.receiveShadow = true; g.add(area);
  return g;
}

// ---------------------------------------------------------------------------
// Pistas: tramo central con textura repetida (eje discontinuo y bordes) y, en cada cabecera,
// 500 m con las marcas de umbral ("piano"), el número de pista y las zonas de toma de contacto.
// ---------------------------------------------------------------------------
const PX_M = 256 / 60;                                       // píxeles por metro a lo ancho de la pista
const texturaTramo = lienzo(256, 256, (c, w, h) => {         // 60 m de ancho x 50 m de largo
  c.fillStyle = '#3c3f42'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 6); }
  c.fillStyle = '#e8e8e2'; c.fillRect(w / 2 - 0.45 * PX_M, 0, 0.9 * PX_M, h * 0.6);           // eje: 30 m pintados de cada 50
  c.fillRect(1.5 * PX_M, 0, 0.9 * PX_M, h); c.fillRect(w - 2.4 * PX_M, 0, 0.9 * PX_M, h);     // bordes
});
texturaTramo.wrapT = THREE.RepeatWrapping;
function texturaCabecera(numero) {
  const M = 500, PY = 1280 / M;                              // 500 m de largo en 1280 px
  return lienzo(256, 1280, (c, w, h) => {
    c.fillStyle = '#3a3d40'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2d2f31'; c.fillRect(8, 300 * PY, w - 16, 500 * PY);                       // huellas de goma
    c.fillStyle = '#e8e8e2';
    c.fillRect(1.5 * PX_M, 0, 0.9 * PX_M, h); c.fillRect(w - 2.4 * PX_M, 0, 0.9 * PX_M, h);
    for (let k = 0; k < 16; k++) { const x = 3 + k * 3.45 + (k >= 8 ? 2.2 : 0); c.fillRect(x * PX_M, 6 * PY, 1.8 * PX_M, 30 * PY); }   // umbral
    c.save(); c.translate(w / 2, 66 * PY); c.scale(PX_M, PY); c.rotate(Math.PI);                 // número: se lee al aproximarse
    c.font = '700 9px "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(numero.slice(0, 2), 0, 0);
    if (numero[2]) c.fillText(numero[2], 0, 13);                                                // la letra L/C/R va más cerca del umbral
    c.restore();
    for (const [z, n] of [[150, 3], [300, 2], [550, 2]]) if (z < M) for (const lado of [-1, 1]) for (let k = 0; k < n; k++) c.fillRect((30 + lado * (6 + k * 3)) * PX_M - (lado < 0 ? 1.8 * PX_M : 0), z * PY, 1.8 * PX_M, 22 * PY);
    for (const lado of [-1, 1]) c.fillRect((30 + lado * 8) * PX_M - (lado < 0 ? 10 * PX_M : 0), 400 * PY, 10 * PX_M, 50 * PY);   // punto de visada
    for (let z = 470; z < M; z += 50) c.fillRect(w / 2 - 0.45 * PX_M, z * PY, 0.9 * PX_M, 30 * PY);
  });
}
function pistas(luces) {
  const g = new THREE.Group();
  for (const p of PISTAS) {
    const A = new THREE.Vector2(...p.a), B = new THREE.Vector2(...p.b), L = A.distanceTo(B), u = B.clone().sub(A).normalize();
    const giro = Math.atan2(u.x, u.y);                                   // el eje local de la pista apunta de A a B
    const tramo = texturaTramo.clone(); tramo.repeat.set(1, L / 50);
    const m = plano(60, L, sinProfundidad(new THREE.MeshLambertMaterial({ map: tramo })), ORDEN.pista, (A.x + B.x) / 2, (A.y + B.y) / 2);
    m.rotation.set(-Math.PI / 2, 0, giro + Math.PI); g.add(m);
    const [n1, n2] = p.ref.split('/');
    const r1 = rumbo(+n1.slice(0, 2) * 10);                              // rumbo del primer número (02 = 020°)
    for (const [P, dentro] of [[A, u], [B, u.clone().negate()]]) {
      const numero = dentro.x * r1[0] + dentro.y * r1[1] > 0 ? n1 : n2;  // en esta cabecera se despega hacia "dentro"
      const c = P.clone().addScaledVector(dentro, 250);
      const cab = plano(60, 500, sinProfundidad(new THREE.MeshLambertMaterial({ map: texturaCabecera(numero) })), ORDEN.marcas, c.x, c.y);
      cab.rotation.set(-Math.PI / 2, 0, Math.atan2(dentro.x, dentro.y)); g.add(cab);        // la parte de arriba del lienzo queda en el extremo
    }
    // Luces de borde cada 60 m (blancas) y barras de umbral (verdes al entrar, rojas al final).
    const n = new THREE.Vector2(-u.y, u.x);
    for (let d = 0; d <= L; d += 60) for (const s of [-31, 31]) luces.push(A.x + u.x * d + n.x * s, A.y + u.y * d + n.y * s, 0xf4f1e0);
    for (let s = -30; s <= 30; s += 4) { luces.push(A.x + n.x * s, A.y + n.y * s, 0x46ff7a); luces.push(B.x + n.x * s, B.y + n.y * s, 0xff3b3b); }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Terminales, hangares y torre de control: contornos de OSM extruidos a su altura.
// ---------------------------------------------------------------------------
function texturaFachada(noche) {
  const t = lienzo(256, 256, (c, w, h) => {                 // 16 m x 15 m de fachada
    c.fillStyle = noche ? '#000000' : '#d9dcdc'; c.fillRect(0, 0, w, h);
    for (const [y0, y1] of [[20, 120], [150, 235]]) {
      for (let x = 0; x < w; x += 32) {
        const luz = noche ? `hsl(${38 + Math.random() * 10},70%,${Math.random() < 0.6 ? 45 + Math.random() * 20 : 6}%)` : '#5d7d8c';
        c.fillStyle = luz; c.fillRect(x + 2, y0, 28, y1 - y0);
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 16, 1 / 15);
  return t;
}
// Techo metálico: paneles de 4 m con juntas, franjas de claraboyas y equipos de aire acondicionado.
// La tapa de ExtrudeGeometry usa como UV las coordenadas de la forma (metros), así que repeat = 1/64.
function texturaTecho() {
  const t = lienzo(256, 256, (c, w, h) => {                 // 64 m x 64 m de techo
    c.fillStyle = '#8f989d'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.10)'; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 2, h);
    c.fillStyle = '#6d8a99'; for (let y = 40; y < h; y += 96) c.fillRect(0, y, w, 10);   // claraboyas
    for (let i = 0; i < 6; i++) { c.fillStyle = '#b4b9bb'; c.fillRect(Math.random() * 220, Math.random() * 220, 18, 12); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 64, 1 / 64);
  return t;
}
function edificios(brillos) {
  const g = new THREE.Group();
  const fachada = new THREE.MeshLambertMaterial({ map: texturaFachada(false), emissive: 0xffffff, emissiveMap: texturaFachada(true), emissiveIntensity: 0 });
  const techo = new THREE.MeshLambertMaterial({ map: texturaTecho() });
  brillos.push([fachada, 0, 0.5]);
  const extruir = (contorno, alto, mats) => {
    const P = pares(contorno), forma = new THREE.Shape();
    P.forEach(([x, z], i) => forma[i ? 'lineTo' : 'moveTo'](x, -z));
    const geo = new THREE.ExtrudeGeometry(forma, { depth: alto, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mats); m.castShadow = m.receiveShadow = true; return m;
  };
  for (const t of TERMINALES) {
    const m = extruir(t.contorno, t.alto, [techo, fachada]);
    m.userData.ficha = { nombre: `Changi — ${t.nombre}`, texto: 'Contorno real de OpenStreetMap extruido a la altura indicada en OSM.', datos: [['Altura (OSM)', `${t.alto} m`], ['Vértices', `${t.contorno.length / 2}`]] };
    g.add(m);
  }
  const chapa = new THREE.MeshLambertMaterial({ color: 0xa9b3b8 });
  for (const h of HANGARES) g.add(extruir(h, 22, [chapa, chapa]));

  // Torre de control (78 m según OSM): fuste de hormigón, cabina de vidrio y antena.
  const perfil = [[9, 0], [9, 7], [4.4, 7.5], [3.7, 56], [6.5, 60], [10.5, 64.5], [11, 66], [10.8, 66.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const torre = new THREE.Group(); torre.position.set(TORRE.centro[0], 0, TORRE.centro[1]);
  const fuste = new THREE.Mesh(new THREE.LatheGeometry(perfil, 32), new THREE.MeshLambertMaterial({ color: 0xe6e4de })); fuste.castShadow = true;
  const vidrio = new THREE.MeshLambertMaterial({ color: 0x2c4b57, emissive: 0x9fdcff, emissiveIntensity: 0 });
  brillos.push([vidrio, 0, 0.7]);
  const cabina = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.2, 6, 32), vidrio); cabina.position.y = 69.2;
  const cubierta = new THREE.Mesh(new THREE.CylinderGeometry(6, 11.2, 2.6, 32), new THREE.MeshLambertMaterial({ color: 0xd2d4d4 })); cubierta.position.y = 73.5;
  const antena = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, TORRE.alto - 74.8, 8), new THREE.MeshLambertMaterial({ color: 0xb03030 })); antena.position.y = (74.8 + TORRE.alto) / 2;
  torre.add(fuste, cabina, cubierta, antena);
  torre.userData.ficha = { nombre: 'Torre de control de Changi', texto: 'Ubicada en OpenStreetMap a unos 110 m al sur de la cascada. Se ve desde el interior de Jewel.', datos: [['Altura (OSM)', `${TORRE.alto} m`]] };
  g.add(torre);
  return g;
}

// ---------------------------------------------------------------------------
// Avión genérico de pasillo único o de fuselaje ancho (sin librea de ninguna aerolínea).
// Nariz hacia +Z, ruedas en y = 0. Devuelve el cuerpo (colores por vértice) y el timón (color por avión).
// ---------------------------------------------------------------------------
function geometriaAvion({ L, env, d }) {
  const pintar = (geo, hex) => {
    geo = geo.index ? geo.toNonIndexed() : geo; geo.deleteAttribute('uv');
    const c = new THREE.Color(hex), arr = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return geo;
  };
  const r = d / 2, eje = r + 1.4;
  // Perfil de cola a nariz (y creciente) para que las normales de LatheGeometry apunten hacia afuera.
  const perfil = [[1, 0.12], [0.95, 0.42], [0.84, 0.8], [0.7, 1], [0.15, 1], [0.1, 0.98], [0.045, 0.8], [0.015, 0.45], [0, 0.02]]
    .map(([t, k]) => new THREE.Vector2(k * r, L / 2 - t * L));
  const fuselaje = new THREE.LatheGeometry(perfil, 16); fuselaje.rotateX(Math.PI / 2); fuselaje.translate(0, eje, 0);
  const p = fuselaje.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < -0.2 * L) p.setY(i, p.getY(i) + ((-z - 0.2 * L) / (0.3 * L)) * r * 0.7); }   // la cola sube
  fuselaje.computeVertexNormals();
  const ala = (semi, raiz, punta, flecha, yAla, zAla, grosor) => {
    const geos = [];
    for (const s of [1, -1]) {
      const sh = new THREE.Shape(), xr = s * r * 0.6, xt = s * semi, zt = zAla - Math.tan(rad(flecha)) * (semi - r);
      sh.moveTo(xr, zAla); sh.lineTo(xt, zt); sh.lineTo(xt, zt - punta); sh.lineTo(xr, zAla - raiz); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: grosor, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, yAla + grosor / 2, 0);
      geos.push(g);
    }
    return geos;
  };
  const alas = ala(env / 2, 0.2 * L, 0.055 * L, 27, eje - r * 0.55, 0.06 * L, 0.45);
  const estab = ala(env * 0.18, 0.11 * L, 0.04 * L, 32, eje + r * 0.35, -0.36 * L, 0.25);
  const motores = [];
  for (const s of [1, -1]) {
    const x = s * (r + 0.33 * (env / 2 - r)), zM = 0.06 * L - Math.tan(rad(27)) * (Math.abs(x) - r) + 0.4 * d;
    const m = new THREE.CylinderGeometry(0.42 * d, 0.36 * d, 0.95 * d * 1.6, 16, 1); m.rotateX(Math.PI / 2); m.translate(x, eje - r * 0.55 - 0.5 * d, zM);
    motores.push(m);
  }
  const cuerpo = mergeGeometries([pintar(fuselaje, 0xf3f5f6), ...alas.map(a => pintar(a, 0xc3c9cd)), ...estab.map(a => pintar(a, 0xc3c9cd)), ...motores.map(m => pintar(m, 0x9aa2a8))]);
  const timon = new THREE.Shape(), alto = 0.17 * L, cuerda = 0.17 * L, zT = -0.33 * L;
  timon.moveTo(zT, 0); timon.lineTo(zT - Math.tan(rad(38)) * alto, alto); timon.lineTo(zT - Math.tan(rad(38)) * alto - cuerda * 0.45, alto); timon.lineTo(zT - cuerda, 0); timon.closePath();
  const deriva = new THREE.ExtrudeGeometry(timon, { depth: 0.4, bevelEnabled: false }); deriva.rotateY(-Math.PI / 2); deriva.translate(0.2, eje + r * 0.6, 0);
  deriva.deleteAttribute('uv');
  return { cuerpo, deriva };
}
const TIPOS = { estrecho: { L: 38, env: 36, d: 4 }, ancho: { L: 66, env: 62, d: 6 } };
const COLAS = [0x0b3d91, 0xc8102e, 0x00704a, 0xf2a900, 0x6a1b9a, 0x00897b, 0x1e88e5, 0xef6c00, 0x263238, 0xad1457, 0x2e7d32, 0x5d4037];

// ---------------------------------------------------------------------------
// Vuelos: un aterrizaje y un despegue en pistas reales, y dos aviones rodando por calles reales.
// ---------------------------------------------------------------------------
function cabecera(ref, numero) {                       // punto de umbral y dirección de despegue para el número dado
  const p = PISTAS.find(q => q.ref === ref), A = new THREE.Vector2(...p.a), B = new THREE.Vector2(...p.b), u = B.clone().sub(A).normalize();
  const r = rumbo(+numero.slice(0, 2) * 10), haciaB = u.x * r[0] + u.y * r[1] > 0;
  return { P: haciaB ? A : B, u: haciaB ? u : u.negate(), largo: A.distanceTo(B) };
}
function vuelo(geo, tipo) {
  const g = new THREE.Group(), cuerpo = new THREE.Mesh(geo.cuerpo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  const cola = new THREE.Mesh(geo.deriva, new THREE.MeshLambertMaterial({ color: COLAS[(Math.random() * COLAS.length) | 0] }));
  g.add(cuerpo, cola); g.rotation.order = 'YXZ'; g.userData.tipo = tipo;
  g.userData.ficha = { nombre: 'Avión en movimiento', texto: 'Modelo genérico armado con LatheGeometry (fuselaje) y ExtrudeGeometry (alas y timón). Sigue la línea de una pista o calle de rodaje real.', datos: [['Largo', `${TIPOS[tipo].L} m`], ['Envergadura', `${TIPOS[tipo].env} m`]] };
  return g;
}
// Coloca el avión en la pista: posición a lo largo del eje, altura, cabeceo (grados) y escala (aparecer o desaparecer).
function poner(av, { P, u }, d, y, cabeceo, escala = 1, desvio = 0) {
  av.position.set(P.x + u.x * d - u.y * desvio, y, P.y + u.y * d + u.x * desvio);
  av.rotation.set(rad(-cabeceo), Math.atan2(u.x, u.y), 0); av.scale.setScalar(Math.max(escala, 0.001)); av.visible = escala > 0.001;
}
function aterrizaje(av, pista) {
  const V0 = 72, TD = 380, DESDE = 7000, T_APROX = (DESDE + TD) / V0;
  let t = 0;
  return dt => {
    t += dt;
    if (t < T_APROX) {
      const d = -DESDE + V0 * t, resta = TD - d, y = resta > 260 ? resta * Math.tan(rad(3)) : 13.6 * (resta / 260) ** 2;
      poner(av, pista, d, y, 3); return;
    }
    const tr = t - T_APROX, A = 2.1, tFrena = (V0 - 14) / A;
    const d = TD + (tr < tFrena ? V0 * tr - (A * tr * tr) / 2 : (V0 * tFrena - (A * tFrena * tFrena) / 2) + 14 * (tr - tFrena));
    const escala = 1 - THREE.MathUtils.clamp((tr - tFrena - 25) / 3, 0, 1);     // tras 25 s rodando sale de escena
    poner(av, pista, d, 0, tr < 2 ? 3 * (1 - tr / 2) : 0, escala);
    if (tr > tFrena + 40) t = 0;
  };
}
function despegue(av, pista) {
  const A = 2.0, VR = 80, tRod = VR / A, dRod = (A * tRod * tRod) / 2;
  let t = 0;
  return dt => {
    t += dt;
    if (t < 8) { poner(av, pista, 60, 0, 0, Math.min(1, t / 2)); return; }      // aparece y espera en la cabecera
    const tt = t - 8;
    if (tt < tRod) { poner(av, pista, 60 + (A * tt * tt) / 2, 0, 0); return; }
    const tv = tt - tRod, v = Math.min(95, VR + 0.6 * tv), d = 60 + dRod + ((VR + v) / 2) * tv;
    const subida = Math.min(1, tv / 4), y = Math.max(0, ((VR + v) / 2) * Math.max(0, tv - 2) * Math.tan(rad(7)));
    poner(av, pista, d, y, 9 * subida, 1 - THREE.MathUtils.clamp((tv - 55) / 3, 0, 1));
    if (tv > 70) t = 0;
  };
}
function rodaje(av, camino) {
  const L = [0]; for (let i = 1; i < camino.length; i++) L.push(L[i - 1] + Math.hypot(camino[i][0] - camino[i - 1][0], camino[i][1] - camino[i - 1][1]));
  const total = L.at(-1), V = 9;
  let d = Math.random() * total, yaw = null;
  return dt => {
    d += V * dt; if (d > total + 30) d = 0;
    const dd = Math.min(d, total); let k = 1; while (k < L.length - 1 && L[k] < dd) k++;
    const [ax, az] = camino[k - 1], [bx, bz] = camino[k], f = (dd - L[k - 1]) / Math.max(1e-6, L[k] - L[k - 1]);
    const objetivo = Math.atan2(bx - ax, bz - az);
    yaw = yaw === null ? objetivo : yaw + Math.atan2(Math.sin(objetivo - yaw), Math.cos(objetivo - yaw)) * Math.min(1, dt * 1.2);
    av.position.set(ax + (bx - ax) * f, 0, az + (bz - az) * f); av.rotation.set(0, yaw, 0);
    const escala = Math.min(1, d / 30, (total + 30 - d) / 30); av.scale.setScalar(Math.max(0.001, escala)); av.visible = escala > 0.01;
  };
}

export function aeropuerto() {
  const g = new THREE.Group(); g.name = 'Aeropuerto de Changi';
  const brillos = [], luces = [];
  g.add(suelo(), pistas(luces), edificios(brillos));

  // Aviones estacionados: uno por puesto ocupado; el tamaño depende de la separación entre puestos.
  const R = azar(4242), geos = { estrecho: geometriaAvion(TIPOS.estrecho), ancho: geometriaAvion(TIPOS.ancho) };
  const lista = { estrecho: [], ancho: [] }, d = new THREE.Object3D();
  for (const [x, z, dx, dz] of PUESTOS) {
    if (R() > 0.72) continue;                                             // ~72 % de los puestos ocupados
    let cerca = Infinity;
    for (const [x2, z2] of PUESTOS) { const s = Math.hypot(x2 - x, z2 - z); if (s > 1) cerca = Math.min(cerca, s); }
    const tipo = cerca > 62 ? 'ancho' : 'estrecho', T = TIPOS[tipo];
    d.position.set(x + dx * (T.L / 2 + 3), 0, z + dz * (T.L / 2 + 3)); d.rotation.set(0, Math.atan2(-dx, -dz), 0); d.updateMatrix();
    lista[tipo].push({ m: d.matrix.clone(), c: new THREE.Color(COLAS[(R() * COLAS.length) | 0]) });
  }
  const cuerpoMat = new THREE.MeshLambertMaterial({ vertexColors: true }), colaMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (const tipo of ['estrecho', 'ancho']) {
    const n = lista[tipo].length, cuerpo = new THREE.InstancedMesh(geos[tipo].cuerpo, cuerpoMat, n), cola = new THREE.InstancedMesh(geos[tipo].deriva, colaMat, n);
    lista[tipo].forEach(({ m, c }, i) => { cuerpo.setMatrixAt(i, m); cola.setMatrixAt(i, m); cola.setColorAt(i, c); });
    cuerpo.computeBoundingSphere(); cola.computeBoundingSphere();
    cuerpo.userData.ficha = { nombre: 'Aviones en sus puestos', texto: 'Cada avión ocupa un puesto de estacionamiento real de OpenStreetMap, alineado con su línea de entrada.', datos: [['Puestos en OSM', `${PUESTOS.length}`], ['Ocupados', `${lista.estrecho.length + lista.ancho.length}`], ['Fuselaje ancho', `${lista.ancho.length}`]] };
    g.add(cuerpo, cola);
  }

  // Vuelos animados.
  const vuelos = [], tareas = [];
  const llegada = vuelo(geos.ancho, 'ancho'), salida = vuelo(geos.estrecho, 'estrecho');
  tareas.push(aterrizaje(llegada, cabecera('02L/20R', '20R')), despegue(salida, cabecera('02C/20C', '20C')));
  vuelos.push(llegada, salida);
  const caminos = RODAJES.map(pares).map(P => ({ P, largo: P.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0), medio: P[P.length >> 1] }))
    .filter(c => Math.hypot(...c.medio) < 1600).sort((a, b) => b.largo - a.largo).slice(0, 2);
  for (const c of caminos) { const av = vuelo(geos.estrecho, 'estrecho'); tareas.push(rodaje(av, c.P)); vuelos.push(av); }
  g.add(...vuelos);

  // Luces de rodaje cada 45 m: verdes en el eje y, una de cada tres, azul de borde (como en una calle de
  // rodaje real). Colores tenues para que el brillo no convierta miles de puntos en una mancha verde.
  let k = 0;
  for (const r of RODAJES) {
    const P = pares(r);
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 45) luces.push(ax + ((bx - ax) * s) / L, az + ((bz - az) * s) / L, k++ % 3 ? 0x2bb062 : 0x3d63d8);
    }
  }
  const postes = [];
  for (const p of PLATAFORMAS) { const P = pares(p); for (let i = 0; i < P.length; i += 4) postes.push(P[i]); }
  const pos = [], col = [], c = new THREE.Color();
  for (let i = 0; i < luces.length; i += 3) { pos.push(luces[i], 0.5, luces[i + 1]); c.setHex(luces[i + 2]); col.push(c.r, c.g, c.b); }
  for (const [x, z] of postes) { pos.push(x, 25, z); c.setHex(0xffb347); col.push(c.r, c.g, c.b); }
  const geoLuces = new THREE.BufferGeometry();
  geoLuces.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geoLuces.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const matLuces = new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const puntos = sinRayos(new THREE.Points(geoLuces, matLuces));
  // Luces de navegación de los aviones en movimiento: roja (izquierda), verde (derecha) y destello blanco en la cola.
  const nav = new Float32Array(vuelos.length * 3 * 3), navCol = [];
  for (let i = 0; i < vuelos.length; i++) navCol.push(1, 0.15, 0.1, 0.2, 1, 0.3, 1, 1, 1);
  const geoNav = new THREE.BufferGeometry(); geoNav.setAttribute('position', new THREE.BufferAttribute(nav, 3)); geoNav.setAttribute('color', new THREE.Float32BufferAttribute(navCol, 3));
  const matNav = matLuces.clone(); matNav.size = 4;
  const puntosNav = sinRayos(new THREE.Points(geoNav, matNav)); puntosNav.frustumCulled = false;
  g.add(puntos, puntosNav);
  const v = new THREE.Vector3();

  return {
    grupo: g, vuelos,
    tick(dt, n, t) {
      for (const f of tareas) f(dt);
      for (const [m, dia, noche] of brillos) m.emissiveIntensity = THREE.MathUtils.lerp(dia, noche, n);
      matLuces.opacity = THREE.MathUtils.smoothstep(n, 0.2, 0.7);
      matNav.opacity = matLuces.opacity * (0.6 + 0.4 * Math.sin(t * 6));
      vuelos.forEach((av, i) => {
        const T = TIPOS[av.userData.tipo];
        av.updateMatrixWorld();
        for (const [k, x, z] of [[0, -T.env / 2, -0.1 * T.L], [1, T.env / 2, -0.1 * T.L], [2, 0, -0.5 * T.L]]) {
          v.set(x, 0.225 * T.d + 1.4, z).applyMatrix4(av.matrixWorld); if (!av.visible) v.set(0, -1000, 0);
          nav.set([v.x, v.y, v.z], (i * 3 + k) * 3);
        }
      });
      geoNav.attributes.position.needsUpdate = true;
    },
  };
}
