// Gráficos 2D y la matemática detrás de cada control.
const $ = (id) => document.getElementById(id);
let AMBAR, HUESO, TENUE, LINEA; // salen del tema de cada sección

function lienzo(canvas) {
  const css = getComputedStyle(canvas), v = (n) => css.getPropertyValue(n).trim();
  AMBAR = v('--trazo'); HUESO = v('--tinta'); TENUE = v('--tinta'); LINEA = v('--tinta') + '55';
  const r = Math.min(devicePixelRatio, 2), w = canvas.clientWidth, h = Number(canvas.getAttribute('height'));
  canvas.dataset.alto ||= h;
  const alto = Number(canvas.dataset.alto);
  canvas.style.height = alto + 'px';
  canvas.width = w * r; canvas.height = alto * r;
  const c = canvas.getContext('2d');
  c.scale(r, r);
  c.font = '12px "Overpass Mono"';
  return [c, w, alto];
}
function trazo(c, puntos, color, grosor = 2, guiones = []) {
  c.beginPath(); c.setLineDash(guiones); c.strokeStyle = color; c.lineWidth = grosor;
  puntos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke(); c.setLineDash([]);
}

export function opciones(cont, lista, inicial, alElegir) {
  lista.forEach((o, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = o.nombre;
    b.addEventListener('click', () => {
      cont.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      alElegir(o);
    });
    b.setAttribute('aria-pressed', i === inicial);
    cont.append(b);
  });
  alElegir(lista[inicial]);
}

// señal occipital simulada: un segundo de fundamental más segundo armónico
export function senal(f) {
  const [c, w, h] = lienzo($('senal'));
  const pts = [];
  for (let x = 0; x <= w; x++) {
    const t = x / w;
    const y = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t + 1) + 0.18 * Math.sin(2 * Math.PI * 47 * t) * Math.sin(17 * t);
    pts.push([x, h / 2 - y * h * 0.29]);
  }
  trazo(c, pts, AMBAR);
  $('notaSenal').textContent = `Un segundo de señal simulada a ${f} Hz. En el cerebro se ve 8 veces más lenta para no deslumbrar. Arrástralo para girarlo.`;
}

// método oscilométrico: la amplitud es máxima en la presión media
const PAM = 93.3, SYS = 120, DIA = 80;
const envolvente = (p) => Math.exp(Math.log(p > PAM ? 0.55 : 0.85) * ((p - PAM) / ((p > PAM ? SYS : DIA) - PAM)) ** 2);
export function oscilo(presion) {
  const [c, w, h] = lienzo($('oscilo'));
  const X = (p) => ((180 - p) / 140) * w;
  const onda = [], env = [];
  let fase = 0;
  for (let p = 180; p >= presion; p -= 0.25) {
    fase += (0.25 / 3) * (75 / 60) * 2 * Math.PI; // 3 mmHg por segundo, 75 latidos por minuto
    onda.push([X(p), h * 0.55 - envolvente(p) * Math.max(-0.35, Math.sin(fase) + 0.3 * Math.sin(2 * fase)) * h * 0.3]);
    env.push([X(p), h * 0.55 - envolvente(p) * h * 0.38]);
  }
  trazo(c, [[0, h * 0.55], [w, h * 0.55]], LINEA, 1);
  trazo(c, onda, TENUE, 1.3);
  trazo(c, env, AMBAR, 2.5);
  c.fillStyle = TENUE;
  for (const [p, n] of [[SYS, 'sistólica'], [PAM, 'media'], [DIA, 'diastólica']]) {
    if (presion > p) continue;
    trazo(c, [[X(p), 16], [X(p), h - 18]], HUESO, 1, [3, 4]);
    c.textAlign = 'center';
    c.fillText(n, X(p), p === PAM ? h - 4 : 11);
  }
  $('lecturaPresion').textContent = presion > SYS ? `Brazalete a ${presion} mmHg. La arteria casi no pasa sangre.`
    : presion > DIA ? `Brazalete a ${presion} mmHg. Cada latido hace vibrar el brazalete.`
    : `Lectura completa: ${SYS} sobre ${DIA}. Se leen donde la curva cae a 0.55 y 0.85 de su máximo.`;
}

// lazo cerrado PID sobre K/[s(s+a)] seguido de (orden - 2) etapas con retardo tau; derivada sobre la medida, Euler semi implícito
export function simularPid(kp, ki, kd, orden = 2, tau = 0.008, a = 550, T = 4, dt = 1e-4) {
  const K = 7.9577, m = Math.max(0, orden - 2);
  let y = 0, v = m ? 0 : K * kd, I = 0; // con orden 2 el salto de la derivada aporta una velocidad inicial K·kd
  const z = new Float64Array(m), serie = [];
  const n = Math.round(T / dt);
  for (let i = 0; i <= n; i++) {
    if (i % 100 === 0) serie.push([i * dt, y]);
    const e = 1 - y;
    I += e * dt;
    let u = kp * e + ki * I - kd * v;
    for (let k = 0; k < m; k++) { z[k] += ((u - z[k]) / tau) * dt; u = z[k]; }
    v += (K * u - a * v) * dt;
    y += v * dt;
    if (!isFinite(y) || Math.abs(y) > 40) { serie.inestable = true; break; }
  }
  return serie;
}
export function pid() {
  const [kp, ki, kd, orden, tau, fric] = ["kp", "ki", "kd", "orden", "tau", "fric"].map((id) => { $("v" + id).textContent = $(id).value; return Number($(id).value); });
  const s = simularPid(kp, ki, kd, orden, tau / 1000, fric);
  $("formulaPid").innerHTML = "<i>G</i>(<i>s</i>) = 7.9577 / [<i>s</i> (<i>s</i> + " + fric + ")]" + (orden > 2 ? " · 1 / (" + (tau / 1000) + "<i>s</i> + 1)<sup>" + (orden - 2) + "</sup>" : "");
  const [c, w, h] = lienzo($("escalon"));
  const max = Math.min(3, Math.max(1.3, ...s.map((p) => p[1])));
  const X = (t) => (t / 4) * w, Y = (y) => h - 18 - (Math.min(y, max * 1.05) / max) * (h - 30);
  trazo(c, [[0, Y(0)], [w, Y(0)]], LINEA, 1);
  trazo(c, [[0, Y(1)], [w, Y(1)]], HUESO, 1, [4, 4]);
  trazo(c, s.map(([t, y]) => [X(t), Y(y)]), AMBAR, 2.5);
  c.fillStyle = TENUE; c.textAlign = "left"; c.fillText("0 s", 0, h - 3); c.textAlign = "right"; c.fillText("4 s", w, h - 3); c.fillText("objetivo 5 mm", w, Y(1) - 6);
  if (s.inestable) { $("lecturaPid").textContent = "Inestable: la plataforma se aleja del objetivo. Baja las ganancias o el orden."; return; }
  const sobre = Math.max(0, Math.max(...s.map((p) => p[1])) - 1) * 100;
  const fuera = s.findLastIndex((p) => Math.abs(p[1] - 1) > 0.02);
  const ts = fuera === s.length - 1 ? "no se estabiliza en 4 s" : "se estabiliza en " + s[fuera + 1][0].toFixed(1) + " s";
  $("lecturaPid").textContent = "Orden " + orden + ". Se pasa " + sobre.toFixed(1) + " % y " + ts + ".";
}
