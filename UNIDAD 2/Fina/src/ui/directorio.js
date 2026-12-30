// Directorio de tiendas: lista con buscador y filtro por nivel. Al elegir una tienda la cámara va a su vidriera.
import { CATEGORIAS } from '../scene/tiendas.js';

export function directorio(panel, locales, alElegir) {
  const lista = panel.querySelector('ul'), buscar = panel.querySelector('input'), resumen = panel.querySelector('small');
  let nivel = 0;
  const ordenadas = locales.lista.slice().sort((a, b) => a.nivel - b.nivel || a.nombre.localeCompare(b.nombre, 'es'));
  function pintar() {
    const q = buscar.value.trim().toLowerCase();
    const visibles = ordenadas.filter(l => (!nivel || l.nivel === nivel) &&
      (!q || l.nombre.toLowerCase().includes(q) || CATEGORIAS[l.categoria].nombre.toLowerCase().includes(q)));
    lista.replaceChildren(...visibles.map(l => {
      const li = document.createElement('li'), b = document.createElement('button');
      const abierta = locales.abierta(l);
      b.innerHTML = `<i class="${abierta ? 'si' : 'no'}"></i><b></b><span></span>`;
      b.querySelector('b').textContent = l.nombre;
      b.querySelector('span').textContent = `L${l.nivel} · ${l.cerrado ? 'cerrado' : CATEGORIAS[l.categoria].nombre}${l.real ? ' · OSM' : ''}`;
      b.title = abierta ? 'Abierta ahora' : 'Cerrada ahora';
      b.onclick = () => { b.blur(); alElegir(l); };
      li.append(b); return li;
    }));
    const { total, reales, cerradas } = locales.cuenta;
    resumen.textContent = `${visibles.length} de ${total} locales · ${reales} con nombre real (OpenStreetMap) · ${total - reales - cerradas} propias · ${cerradas} cerradas`;
  }
  buscar.addEventListener('input', pintar);
  panel.querySelectorAll('[data-nivel]').forEach(b => b.addEventListener('click', () => {
    nivel = +b.dataset.nivel;
    panel.querySelectorAll('[data-nivel]').forEach(o => o.classList.toggle('activo', o === b));
    pintar(); b.blur();
  }));
  return {
    alternar() { panel.hidden = !panel.hidden; if (!panel.hidden) pintar(); },
    cerrar() { panel.hidden = true; },
  };
}
