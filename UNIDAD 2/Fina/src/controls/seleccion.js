// Integrante 3 — Selección con Raycaster: clic en la cascada, el tren, la cubierta, una tienda o una atracción
// para ver su ficha. Se prueba contra toda la escena para respetar lo que tapa.
import * as THREE from 'three';

export function seleccion(canvas, cam, escena, panel, activa = () => true) {
  const ray = new THREE.Raycaster(), m = new THREE.Vector2();
  ray.far = 2000;
  let sel = null, x0 = 0, y0 = 0;

  const cerrar = () => { sel?.userData.resaltar?.(false); sel = null; panel.hidden = true; };
  // ficha: { nombre, texto, datos: [[clave, valor]], acciones: [[texto del botón, función]] }
  function mostrar({ nombre, texto, datos = [], acciones = [] }, objeto = null) {
    if (objeto !== sel) { sel?.userData.resaltar?.(false); sel = objeto; }
    panel.querySelector('h2').textContent = nombre;
    panel.querySelector('p').textContent = texto;
    panel.querySelector('dl').replaceChildren(...datos.flatMap(([k, v]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; return [dt, dd];
    }));
    panel.querySelector('.acciones').replaceChildren(...acciones.map(([t, f]) => {
      const b = document.createElement('button'); b.textContent = t; b.onclick = () => { b.blur(); f(); }; return b;
    }));
    panel.hidden = false;
  }

  canvas.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
  canvas.addEventListener('pointerup', e => {
    if (e.button !== 0 || Math.hypot(e.clientX - x0, e.clientY - y0) > 6 || !activa()) return;  // fue un arrastre
    const r = canvas.getBoundingClientRect();
    m.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(m, cam);
    const impacto = ray.intersectObject(escena, true).find(h => h.object.visible);
    let o = impacto?.object;
    while (o && !o.userData.ficha && !o.userData.seleccionar) o = o.parent;   // sube hasta el objeto que tiene ficha
    cerrar();
    if (!o) return;
    // Los objetos con varias partes elegibles (las tiendas) arman la ficha según el punto tocado.
    const ficha = o.userData.seleccionar ? o.userData.seleccionar(impacto) : o.userData.ficha;
    sel = o; if (!o.userData.seleccionar) o.userData.resaltar?.(true);
    mostrar(ficha, o);
  });
  return { cerrar, mostrar };
}
