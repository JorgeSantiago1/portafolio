import '@fontsource-variable/league-spartan';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/700.css';
import './estilo.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { opciones, senal, oscilo, pid } from './experimentos.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (id) => document.getElementById(id);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

let escena = null, frecuencia = 10, tono = '#ede6d6';

opciones($('frecuencias'), [8, 10, 12, 15].map((f) => ({ nombre: f + ' Hz', f })), 1, ({ f }) => {
  frecuencia = f; escena?.frecuencia(f); senal(f);
});

opciones($('condiciones'), [
  { nombre: 'Solo el cerebro', exito: '13 %', choques: '2.37', texto: 'La orden cerebral sola es incierta y no ve obstáculos.' },
  { nombre: 'Con flujo óptico', exito: '47 %', choques: '0.82', texto: 'Un método clásico de visión. Con poco contraste rindió mejor que FlyVis.' },
  { nombre: 'Con FlyVis', exito: '35 %', choques: '1.17', texto: 'Choca 51 % menos que el cerebro solo, pero no supera al método clásico.' },
], 2, (o) => { $('exito').textContent = o.exito; $('choques').textContent = o.choques; $('lectura').textContent = o.texto; });

opciones($('molar'), [
  { nombre: '1 mM', c: '#f0e2b6' }, { nombre: '3 mM', c: '#dca05c' }, { nombre: '5 mM', c: '#c9784a' },
], 0, (o) => { tono = o.c; if (actual === 'plata') escena?.color(tono, '#ffb238'); });

var actual;
function activar(seccion) {
  actual = seccion.dataset.forma;
  escena?.cambiar(actual);
  pintar(seccion);
  escena?.lado(seccion.dataset.lado === 'izq' ? -1 : 1);
  escena?.encuadre(seccion.id === 'inicio' ? 1 : seccion.classList.contains('portada') ? 1.25 : 0.95);
  document.querySelectorAll('nav a').forEach((a) =>
    a.hash === '#' + (seccion.dataset.capitulo || seccion.id) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
document.querySelectorAll('section').forEach((s) =>
  ScrollTrigger.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: (t) => t.isActive && activar(s), onUpdate: (t) => t.isActive && escena?.avanzar(t.progress - 0.5) }));

// los títulos gigantes se deslizan y crecen con el scroll
if (!quieto) document.querySelectorAll('.portada').forEach((s) => {
  const t = s.querySelector('h1, h2');
  gsap.fromTo(t, { xPercent: s.id === 'inicio' ? 0 : -12, scale: s.id === 'inicio' ? 1 : 0.85 }, { xPercent: s.id === 'inicio' ? -10 : 0, scale: 1, transformOrigin: 'left center', ease: 'none',
    scrollTrigger: { trigger: s, start: s.id === 'inicio' ? 'top top' : 'top bottom', end: s.id === 'inicio' ? 'bottom top' : 'top top', scrub: true } });
});

function pintar(seccion) {
  const css = getComputedStyle(seccion), v = (n) => css.getPropertyValue(n).trim();
  escena?.color(seccion.dataset.forma === 'plata' ? tono : v('--puntos'), v('--brillo'));
}

$('desinflar').addEventListener('input', (e) => oscilo(Number(e.target.value)));
$('explotar').addEventListener('input', (e) => escena?.explotar(Number(e.target.value)));
$('abrir').addEventListener('input', (e) => escena?.abrir(Number(e.target.value)));
['kp', 'ki', 'kd', 'orden', 'tau', 'fric'].forEach((id) => $(id).addEventListener('input', pid));

let pausado = quieto;
const boton = $('pausa');
boton.setAttribute('aria-pressed', pausado);
boton.addEventListener('click', () => {
  pausado = !pausado;
  boton.setAttribute('aria-pressed', pausado);
  escena?.pausar(pausado);
});

function redibujar() { senal(frecuencia); oscilo(Number($('desinflar').value)); pid(); }
document.fonts.ready.then(redibujar);
addEventListener('resize', redibujar);

// three.js se carga aparte: el texto aparece primero y la página sirve aunque no haya WebGL
import('./escena.js')
  .then(({ crearEscena }) => crearEscena($('escena'), quieto))
  .then((e) => {
    escena = e;
    e.frecuencia(frecuencia);
    const visible = [...document.querySelectorAll('section')].find((s) => s.getBoundingClientRect().bottom > innerHeight * 0.55);
    if (visible) activar(visible);
    ScrollTrigger.refresh();
  })
  .catch((err) => console.error('Sin escena 3D:', err));

/* montones de imágenes: un toque pasa a la siguiente */
document.querySelectorAll('.pila').forEach((p) => {
  const figs = [...p.querySelectorAll('figure')];
  if (figs.length < 2) return;
  let i = 0;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'pila-sig'; btn.setAttribute('aria-label', 'Ver la siguiente imagen'); btn.textContent = '›';
  const n = document.createElement('span');
  n.className = 'pila-n'; n.setAttribute('aria-hidden', 'true');
  p.append(btn, n);
  const pintar = () => {
    figs.forEach((f, k) => { f.dataset.p = Math.min((k - i + figs.length) % figs.length, 3); f.setAttribute('aria-hidden', k !== i); });
    n.textContent = `${i + 1} de ${figs.length}`;
  };
  p.addEventListener('click', () => { i = (i + 1) % figs.length; pintar(); });
  pintar();
});

/* el compañero de plastilina cambia de animación al tocarlo */
const bicho = document.querySelector('[data-bicho]');
if (bicho) {
  const poses = [['saludo', 'Saluda'], ['mancuerna', 'Levanta pesas'], ['celebra', 'Celebra'], ['cinta', 'Corre en cinta'], ['noche', 'Se duerme'], ['aburrido', 'Se aburre']];
  let k = 0;
  const pose = (n) => `url(${new URL(`coach/${n}.webp`, document.baseURI).href})`;
  const spr = bicho.querySelector('.spr'), et = bicho.querySelector('.etiqueta');
  spr.style.setProperty('--src', pose(poses[0][0]));
  bicho.addEventListener('click', () => { k = (k + 1) % poses.length; spr.style.setProperty('--src', pose(poses[k][0])); et.textContent = poses[k][1]; });
}
