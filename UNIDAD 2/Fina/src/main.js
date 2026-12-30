// Integración: cada módulo devuelve un grupo y, si hace falta, una función de actualización.
// Todos comparten el mismo origen (centro del estanque), la escala (1 u = 1 m) y el reloj de Singapur.
import * as THREE from 'three';
import './ui/estilos.css';
import { cubierta, arquitectura } from './scene/atrio.js';
import { tiendas } from './scene/tiendas.js';
import { canopy } from './scene/canopy.js';
import { jardin } from './environment/jardin.js';
import { agua } from './effects/agua.js';
import { tren } from './objects/tren.js';
import { aeropuerto } from './objects/aeropuerto.js';
import { iluminacion } from './effects/iluminacion.js';
import { posicionSol, horaLocal, conHora } from './effects/sol.js';
import { haces } from './effects/haces.js';
import { reflejo, reflejar, CAPA_REFLEJO } from './effects/reflejo.js';
import { postproceso } from './effects/postproceso.js';
import { crearSonido } from './effects/sonido.js';
import { camara } from './controls/camara.js';
import { seleccion } from './controls/seleccion.js';
import { minimapa } from './ui/minimapa.js';
import { directorio } from './ui/directorio.js';

// Renderizador
// Sin antialias en el canvas: todo pasa por el compositor (postproceso.js) y FXAA suaviza los bordes.
// El MSAA del canvas era lo más caro en una Intel UHD. Pantallas con escala 150 % se limitan a 1,25.
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const RATIO_ALTO = Math.min(devicePixelRatio, 1.25);
renderer.setPixelRatio(RATIO_ALTO);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;   // las sombras solo se recalculan cuando el sol se mueve
renderer.shadowMap.needsUpdate = true;
document.body.prepend(renderer.domElement);

// Escena
const scene = new THREE.Scene();
const techo = cubierta(), arq = arquitectura(), cascada = agua(), skytrain = tren();
const locales = tiendas(), parque = canopy(), changi = aeropuerto(), luzOculo = haces();
const atrio = new THREE.Group(); atrio.name = 'Atrio';        // cubierta, pisos, terrazas, tiendas y Canopy Park
atrio.add(techo, arq.grupo, jardin(), locales.grupo, parque.grupo);
scene.add(atrio, cascada.grupo, skytrain.tren, skytrain.via, changi.grupo, luzOculo.grupo);
const luces = iluminacion(scene, renderer);
const vista = camara(renderer.domElement);
const espejo = reflejo(renderer, vista.cam); scene.add(espejo.malla);
// Lo que se refleja en el piso pulido (capa 1). Las luces también, para que el reflejo quede iluminado igual.
[cascada.grupo, techo, skytrain.tren, skytrain.via, luces.cielo].forEach(reflejar);
scene.traverse(o => { if (o.isLight) o.layers.enable(CAPA_REFLEJO); });
const post = postproceso(renderer, scene, vista.cam);
const ficha = document.querySelector('#ficha');
const elegir = seleccion(renderer.domElement, vista.cam, scene, ficha, () => vista.modo !== 'tren');
const mapa = minimapa(document.querySelector('#mapa canvas'));
const sonido = crearSonido();

// Estado de la experiencia. ms es el instante simulado (UTC): arranca en la hora real de Singapur.
const estado = {
  pausa: false, show: false, espectaculo: 0, tiempo: 0, vista: 1, n: 0,
  ms: Date.now(), objetivo: null, velocidad: 1, brillo: true, calidad: 'alta', dentro: null, interior: 0,
};
// ?hora=20.5 en la dirección fija la hora inicial (útil para presentar de día o de noche).
const pedida = parseFloat(new URLSearchParams(location.search).get('hora'));
if (pedida >= 0 && pedida < 24) estado.ms = conHora(Date.now(), pedida);
const $ = s => document.querySelector(s);
const dir = directorio($('#directorio'), locales, l => {
  const f = locales.frente(l);
  salirTienda(false); vista.bajar(); $('#aviso').hidden = true; vista.volar(f.pos.toArray(), f.obj.toArray(), 'interior');
  estado.vista = 0; locales.resaltar(l); elegir.mostrar(locales.ficha(l), locales.vidrieras); interfaz();
});

// Entrar y salir de una tienda (el botón "Entrar" aparece en la ficha de las tiendas abiertas).
locales.alEntrar(l => {
  elegir.cerrar(); dir.cerrar();
  const interior = locales.abrirInterior(l);
  estado.dentro = l; estado.vista = 0;
  vista.entrarTienda(interior);
  $('#aviso b').textContent = l.nombre; $('#aviso').hidden = false; $('#aviso span').textContent = 'Dentro de';
  interfaz();
});
function salirTienda(volver = true) {
  if (!estado.dentro) return;
  const l = estado.dentro; estado.dentro = null;
  locales.cerrarInterior(); $('#aviso').hidden = true;
  if (volver) vista.salirTienda(locales.frente(l));
}

// Reloj: N alterna entre las 13:00 y las 20:45; el cambio se anima (el sol recorre el cielo en unos segundos).
const solar = () => posicionSol(estado.ms);
function irAHora(horas) {
  const hoy = conHora(estado.ms, horas), opciones = [hoy - 86400000, hoy, hoy + 86400000];
  estado.objetivo = opciones.reduce((a, b) => (Math.abs(b - estado.ms) < Math.abs(a - estado.ms) ? b : a));
}
function interfaz() {
  document.querySelectorAll('[data-vista]').forEach(b => b.classList.toggle('activo', b.dataset.vista == estado.vista));
  $('#b-noche').innerHTML = `<kbd>N</kbd> ${estado.n > 0.5 ? 'Día' : 'Noche'}`;
  $('#b-pausa').innerHTML = `<kbd>Espacio</kbd> ${estado.pausa ? 'Reanudar' : 'Pausar'}`;
  $('#b-calidad').innerHTML = `<kbd>Q</kbd> Calidad ${estado.calidad}`;
  $('#b-luces').classList.toggle('activo', estado.show);
  $('#b-brillo').classList.toggle('activo', estado.brillo);
  $('#b-tren').classList.toggle('activo', vista.modo === 'tren');
  $('#b-dir').classList.toggle('activo', !$('#directorio').hidden);
  $('#b-rapido').classList.toggle('activo', estado.velocidad > 1);
}
function calidad(nivel) {
  estado.calidad = nivel;
  renderer.setPixelRatio(nivel === 'alta' ? RATIO_ALTO : 1);
  renderer.setSize(innerWidth, innerHeight); post.ajustar(); espejo.ajustar();
  estado.brillo = nivel === 'alta';
}
function tecla(k) {
  if ('12345'.includes(k) && k.length === 1) { salirTienda(false); estado.vista = +k; vista.ir(k); $('#aviso').hidden = true; }
  if (k === 't') {
    salirTienda(false);
    if (vista.modo === 'tren') { vista.ir(1); estado.vista = 1; $('#aviso').hidden = true; }
    else { elegir.cerrar(); vista.subir(skytrain.tren); estado.vista = 0; $('#aviso span').textContent = 'Viajando en el'; $('#aviso b').textContent = 'Skytrain'; $('#aviso').hidden = false; }
  }
  if (k === 'r') { salirTienda(false); estado.vista = 1; vista.ir(1); elegir.cerrar(); dir.cerrar(); $('#aviso').hidden = true; }
  if (k === 'n') { irAHora(estado.n > 0.5 ? 13 : 20.75); if (estado.n > 0.5) estado.show = false; }
  if (k === 'h') estado.objetivo = Date.now();
  if (k === 'l') { estado.show = !estado.show; if (estado.show && estado.n < 0.5) irAHora(20.75); }   // el espectáculo es nocturno
  if (k === 'b') estado.brillo = !estado.brillo;
  if (k === 'q') calidad(estado.calidad === 'alta' ? 'baja' : 'alta');
  if (k === 'm') $('#b-sonido').classList.toggle('activo', sonido.alternar());
  if (k === 'd') dir.alternar();
  if (k === ' ') estado.pausa = !estado.pausa;
  if (k === 'escape') {
    if (estado.dentro) salirTienda();
    else if (vista.modo === 'tren') tecla('t');
    else { elegir.cerrar(); dir.cerrar(); }
  }
  interfaz();
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.matches?.('input')) return;
  const k = e.key === 'Esc' ? 'escape' : e.key.toLowerCase();
  if (k === ' ') e.preventDefault();
  tecla(k);
});
document.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { tecla(b.dataset.k); b.blur(); }));
$('#b-rapido').addEventListener('click', e => { estado.velocidad = estado.velocidad > 1 ? 1 : 600; e.currentTarget.blur(); interfaz(); });
const deslizador = $('#deslizador');
deslizador.addEventListener('input', () => { estado.objetivo = null; estado.ms = conHora(estado.ms, deslizador.value / 60); });
addEventListener('resize', () => { vista.redimensionar(); renderer.setSize(innerWidth, innerHeight); post.ajustar(); espejo.ajustar(); });

// Bucle de animación
const reloj = new THREE.Timer(); reloj.connect(document);
let cuadros = 0, acumulado = 0, nPrev = -1;
const fps = $('#fps'), centro = new THREE.Vector3(0, 10, 0), hora = $('#hora');
renderer.setAnimationLoop(ms => {
  reloj.update(ms);
  const dt = Math.min(reloj.getDelta(), 0.05);              // evita saltos tras cambiar de pestaña
  if (estado.objetivo !== null) {                            // cambio de hora animado (N, L, H)
    estado.ms += (estado.objetivo - estado.ms) * (1 - Math.exp(-2.2 * dt));
    if (Math.abs(estado.objetivo - estado.ms) < 20000) { estado.ms = estado.objetivo; estado.objetivo = null; }
  } else if (!estado.pausa) estado.ms += dt * 1000 * estado.velocidad;
  if (!estado.pausa) { estado.tiempo += dt; skytrain.tren.userData.tick(dt); parque.tick(dt); locales.tick(dt); }

  const sol = solar(), local = horaLocal(estado.ms);
  estado.interior = THREE.MathUtils.clamp(estado.interior + (estado.dentro ? dt : -dt) * 2, 0, 1);
  estado.espectaculo = THREE.MathUtils.clamp(estado.espectaculo + (estado.show ? dt : -dt), 0, 1);
  const n = luces.actualizar(sol, estado.espectaculo, estado.tiempo, estado.interior);
  estado.n = n;
  cascada.actualizar(estado.pausa ? 0 : dt, n, estado.espectaculo, estado.tiempo);
  changi.tick(estado.pausa ? 0 : dt, n, estado.tiempo);
  locales.actualizar(local.horas, local.dia, n);
  luzOculo.actualizar(estado.pausa ? 0 : dt, sol, estado.tiempo);
  vista.tick(dt);

  // Niebla: densa adentro (aire húmedo del jardín) y liviana afuera, para ver el aeropuerto.
  const meta = vista.tipo === 'aeropuerto' ? 0.00022 : vista.tipo === 'exterior' ? 0.0006 : 0.0016;
  scene.fog.density += (meta - scene.fog.density) * (1 - Math.exp(-2 * dt));
  const p = vista.cam.position;
  espejo.actualizar(estado.calidad === 'alta' && !estado.dentro && vista.tipo === 'interior' && Math.hypot(p.x, p.z) < 110 && p.y < 45, n);
  sonido.actualizar(p.distanceTo(centro), estado.pausa);

  post.render(n, estado.brillo);
  medir(dt);
  mapa(vista.cam, vista.controles.target, skytrain.tren.position.x);
  if (document.activeElement !== deslizador) deslizador.value = Math.floor(local.horas * 60);
  hora.textContent = `Singapur · ${local.fecha} · ${local.hhmm} · sol ${sol.elevacion.toFixed(0)}°`;
  if ((nPrev < 0.5) !== (n < 0.5)) { nPrev = n; interfaz(); }
  cuadros++; acumulado += dt;
  if (acumulado >= 0.5) { fps.textContent = `${Math.round(cuadros / acumulado)} FPS`; cuadros = 0; acumulado = 0; }
});

// Calidad automática: entre los 3 y 8 s del recorrido se mide el promedio de FPS; si en calidad alta
// no llega a 28, se pasa una sola vez a calidad baja (Q vuelve a alta cuando se quiera).
let medicion = { t: 0, cuadros: 0, lista: false };
function medir(dt) {
  if (medicion.lista || !$('#intro').hidden) return;
  medicion.t += dt; if (medicion.t < 3) return;
  medicion.cuadros++;
  if (medicion.t < 8) return;
  medicion.lista = true;
  const promedio = medicion.cuadros / (medicion.t - 3);
  if (estado.calidad === 'alta' && promedio < 28) { calidad('baja'); interfaz(); console.info(`Calidad automática: ${promedio.toFixed(0)} FPS → baja`); }
}

// Compila los shaders de día y de noche antes de mostrar la escena: así no hay tirones
// al comenzar ni al pasar a la noche por primera vez.
const boton = $('#start');
async function precompilar() {
  luces.encender(true); await renderer.compileAsync(scene, vista.cam);
  luces.encender(false); await renderer.compileAsync(scene, vista.cam);
}
precompilar().catch(() => { }).finally(() => {
  boton.disabled = false; boton.textContent = 'Comenzar recorrido';
  boton.onclick = () => { $('#intro').hidden = true; };
});
$('#resumen-tiendas').textContent = `${locales.cuenta.reales}`;
interfaz();
if (import.meta.env.DEV) window.jewel = { estado, vista, locales, tecla, renderer, scene, skytrain };   // solo para depurar
