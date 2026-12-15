import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import * as formas from './formas.js';
import { componentes } from './tensiometro.js';

// Actividad en el polo occipital (parte posterior, z positivo en three.js)
const OCCIPITAL = /* glsl */`
  float occipital(vec3 p){ return exp(-dot(p - vec3(0.0,-0.02,0.95), p - vec3(0.0,-0.02,0.95)) * 5.0); }`;

export async function crearEscena(canvas, quieto) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 1.5, alpha: true, powerPreference: 'high-performance' });
  let calidad = Math.min(devicePixelRatio, 1.25);
  renderer.setPixelRatio(calidad);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camara.position.z = 5.6;

  const bin = await (await fetch(import.meta.env.BASE_URL + 'cortex.bin')).arrayBuffer();
  const [nV, nI] = new Uint32Array(bin, 0, 2);
  const pos = new Float32Array(bin, 8, nV * 3);
  const sulc = new Float32Array(bin, 8 + nV * 12, nV);
  const idx = new Uint16Array(bin, 8 + nV * 16, nI);

  const comun = { uT: { value: 0 }, uFase: { value: 0 }, uFuerza: { value: 1 } };

  const geoMalla = new THREE.BufferGeometry();
  geoMalla.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geoMalla.setAttribute('sulc', new THREE.BufferAttribute(sulc, 1));
  geoMalla.setIndex(new THREE.BufferAttribute(idx, 1));
  geoMalla.computeVertexNormals();
  const matMalla = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { ...comun, uAlfa: { value: 1 } },
    vertexShader: `attribute float sulc; varying float vS; varying vec3 vN, vP;
      void main(){ vS = sulc; vP = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `${OCCIPITAL}
      uniform float uAlfa, uFase, uFuerza; varying float vS; varying vec3 vN, vP;
      void main(){
        vec3 n = normalize(vN);
        float luz = 0.28 + 0.72 * max(dot(n, normalize(vec3(-0.5,0.7,0.6))), 0.0);
        float surco = smoothstep(-0.7, 1.1, vS);
        vec3 col = mix(vec3(0.80,0.79,0.82), vec3(0.20,0.23,0.36), surco) * (luz + 0.08);
        
        float a = occipital(vP) * uFuerza * (0.55 + 0.45 * sin(uFase - length(vP.xy) * 5.0));
        col = mix(col, mix(vec3(0.85,0.25,0.35), vec3(1.0,0.76,0.25), a), clamp(a * 1.3, 0.0, 0.95));
        gl_FragColor = vec4(col, uAlfa);
      }`,
  });
  const malla = new THREE.Mesh(geoMalla, matMalla);

  const cargador = new STLLoader();
  const [base, tapa] = await Promise.all(['td1_base.stl', 'td1_tapa.stl'].map((u) => cargador.loadAsync(import.meta.env.BASE_URL + u)));
  const td1 = formas.carcasa(nV, base, tapa);
  const nubes = {
    cerebro: new Float32Array(pos), ojo: formas.ojo(nV), carcasa: td1.pos, adn: formas.adn(nV),
    tornillo: formas.tornillo(nV), plata: formas.plata(nV), pesa: formas.pesa(nV),
  };

  const geo = new THREE.BufferGeometry();
  const attr = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr(new Float32Array(pos), 3)); // origen
  geo.setAttribute('destino', attr(new Float32Array(pos), 3));
  geo.setAttribute('tapa', attr(td1.esTapa, 1));
  geo.setAttribute('orden', attr(Float32Array.from({ length: nV }, (_, i) => (i * 0.618034) % 1), 1));
  const matPuntos = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...comun, uMezcla: { value: 1 }, uAlfa: { value: 0 }, uAbrir: { value: 0 }, uEsCarcasa: { value: 0 },
      uColor: { value: new THREE.Color('#ede6d6') }, uAcento: { value: new THREE.Color('#ffb238') }, uTam: { value: 1 } },
    vertexShader: `attribute vec3 destino; attribute float orden, tapa;
      uniform float uMezcla, uAbrir, uEsCarcasa, uTam, uT; varying float vO;
      void main(){
        float m = smoothstep(0.0, 1.0, clamp(uMezcla * 1.5 - orden * 0.5, 0.0, 1.0));
        vec3 p = mix(position, destino, m);
        p += sin(m * 3.14159) * 0.35 * vec3(sin(orden*91.0), cos(orden*57.0), sin(orden*33.0));
        p.y += tapa * uEsCarcasa * uAbrir * 0.55 * m;
        p += 0.006 * vec3(sin(uT + orden*40.0), cos(uT*1.3 + orden*70.0), 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vO = orden;
        gl_PointSize = uTam * (13.0 + 9.0 * fract(orden * 7.0)) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor, uAcento; uniform float uAlfa; varying float vO;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        vec3 c = mix(uColor, uAcento, step(0.80, vO));
        gl_FragColor = vec4(c, uAlfa * smoothstep(0.5, 0.3, d) * 0.95);
      }`,
  });
  const puntos = new THREE.Points(geo, matPuntos);
  puntos.frustumCulled = false;
  const grupo = new THREE.Group();
  grupo.add(malla, puntos);
  escena.add(grupo);

  // carcasa sólida: aparece cuando los puntos terminan de formarla
  const solidas = td1.piezas.map((g, i) => {
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: i ? '#ede6d6' : '#6f87a6', roughness: 0.65, transparent: true, opacity: 0 }));
    grupo.add(m);
    return m;
  });
  // componentes internos: aparecen con la carcasa y se separan con la vista explosiva
  const interior = componentes(THREE, td1.escala, td1.c);
  grupo.add(interior.raiz);
  const sol = new THREE.DirectionalLight('#ffffff', 2.2);
  sol.position.set(-2, 3, 4);
  escena.add(sol, new THREE.HemisphereLight('#cfe0ff', '#1b2c46', 1.1));

  let explo = 0, exploMeta = 0, escalaMeta = 1.1, avance = 0, ladoMeta = 1, lado = 1, ancho = 1, alto = 1, esMovil = false;
  let forma = 'cerebro', giro = -0.85, inclinacion = 0.12, arrastre = null, pausado = quieto, frecuencia = 10;
  const origen = geo.attributes.position, destino = geo.attributes.destino;

  function cambiar(nueva) {
    if (nueva === forma) return;
    // el origen pasa a ser lo que se ve ahora
    const m = matPuntos.uniforms.uMezcla.value;
    for (let i = 0; i < origen.array.length; i++) origen.array[i] += (destino.array[i] - origen.array[i]) * m;
    destino.array.set(nubes[nueva]);
    origen.needsUpdate = destino.needsUpdate = true;
    matPuntos.uniforms.uMezcla.value = pausado ? 1 : 0;
    matPuntos.uniforms.uEsCarcasa.value = nueva === 'carcasa' ? 1 : 0;
    forma = nueva;
    giro = nueva === 'cerebro' ? -0.85 : nueva === 'carcasa' ? 0.6 : 0;
    inclinacion = nueva === 'carcasa' ? 0.55 : 0.12;
  }

  canvas.parentElement.addEventListener('pointerdown', (e) => {
    if (e.target.closest('input, button, a, figure, p, h1, h2, label, canvas.grafico')) return;
    arrastre = [e.clientX, e.clientY];
  });
  addEventListener('pointerup', () => (arrastre = null));
  addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    giro += (e.clientX - arrastre[0]) * 0.008;
    inclinacion = THREE.MathUtils.clamp(inclinacion + (e.clientY - arrastre[1]) * 0.005, -1, 1.2);
    arrastre = [e.clientX, e.clientY];
  });

  function ponerOffset() {
    camara.setViewOffset(ancho, alto, esMovil ? 0 : -ancho * 0.22 * lado, esMovil ? alto * 0.2 : 0, ancho, alto);
    camara.updateProjectionMatrix();
  }

  function ajustar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    const movil = w <= 860;
    // desplaza el centro de la imagen: a la derecha en escritorio, arriba en móvil
    ancho = w; alto = h; esMovil = movil;
    camara.position.z = movil ? Math.max(6.5, 4.2 / camara.aspect) : Math.max(5.6, 8.4 / camara.aspect);
    ponerOffset();
    matPuntos.uniforms.uTam.value = renderer.getPixelRatio() * h / 800;
  }
  addEventListener('resize', ajustar);
  ajustar();

  const reloj = new THREE.Timer();
  let balanceo = 0;
  // ahorro: 30 cuadros por segundo, nada si las fotos tapan el 3D, y quieto solo se dibuja si algo cambió
  const tapan = [...document.querySelectorAll('.galeria, footer')];
  let ultimo = 0, sucio = 3, lentos = 0;
  const marcar = () => (sucio = 3);
  ['scroll', 'resize', 'input', 'click', 'pointermove'].forEach((ev) => addEventListener(ev, marcar, { passive: true }));
  renderer.setAnimationLoop((ahora) => {
    const paso = ahora - ultimo;
    if (paso < 31) return;
    ultimo = ahora;
    if (tapan.some((t) => { const r = t.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; })) return;
    if (pausado && sucio <= 0) return;
    sucio--;
    // si el equipo no llega ni a 18 cuadros por segundo de forma sostenida, baja la resolución
    lentos = !pausado && paso > 55 && paso < 500 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 45 && calidad > 0.7) { calidad = 0.7; renderer.setPixelRatio(calidad); ajustar(); lentos = 0; }
    reloj.update();
    const dt = Math.min(reloj.getDelta(), 0.25), u = matPuntos.uniforms;
    if (!pausado) {
      comun.uT.value += dt;
      // mostrada 8 veces más lenta: nunca supera 2 destellos por segundo
      comun.uFase.value += dt * Math.PI * 2 * (frecuencia / 8);
      balanceo += dt;
      u.uMezcla.value = Math.min(1, u.uMezcla.value + dt / 1.6);
    } else u.uMezcla.value = 1;
    const k = pausado ? 1 : 1 - Math.exp(-dt * 4);
    grupo.rotation.y += (giro + avance * 1.6 + Math.sin(balanceo * 0.35) * 0.25 - grupo.rotation.y) * k;
    explo += (exploMeta - explo) * k;
    grupo.scale.setScalar(grupo.scale.x + (escalaMeta * (1 - 0.36 * explo) - grupo.scale.x) * k);
    if (Math.abs(ladoMeta - lado) > 0.002) { lado += (ladoMeta - lado) * k; ponerOffset(); }
    grupo.rotation.x += (inclinacion - (forma === 'carcasa' ? 0.22 * explo : 0) - grupo.rotation.x) * k;
    const solido = forma === 'cerebro' && u.uMezcla.value > 0.85 ? 1 : 0;
    matMalla.uniforms.uAlfa.value += (solido - matMalla.uniforms.uAlfa.value) * k;
    const armada = forma === 'carcasa' && u.uMezcla.value > 0.85 ? 1 : 0;
    for (const m of solidas) {
      m.material.opacity += (armada - m.material.opacity) * k;
      m.visible = m.material.opacity > 0.01;
      m.material.depthWrite = m.material.opacity > 0.9;
    }
    solidas[1].position.y = u.uAbrir.value * 0.55 + explo * 1.9;
    for (const p of interior.piezas) p.position.z = explo * p.userData.dz;
    for (const m of interior.materiales) { m.opacity += (armada - m.opacity) * k; m.depthWrite = m.opacity > 0.9; }
    interior.raiz.visible = interior.materiales[0].opacity > 0.01;
    u.uAlfa.value = 1 - Math.max(matMalla.uniforms.uAlfa.value, solidas[0].material.opacity);
    malla.visible = matMalla.uniforms.uAlfa.value > 0.01;
    matMalla.depthWrite = matMalla.uniforms.uAlfa.value > 0.9;
    renderer.render(escena, camara);
  });

  return {
    cambiar,
    frecuencia: (f) => (frecuencia = f),
    pausar: (p) => (pausado = p),
    explotar: (v) => (exploMeta = v),
    abrir: (v) => (matPuntos.uniforms.uAbrir.value = v),
    color: (c, a) => { matPuntos.uniforms.uColor.value.set(c); matPuntos.uniforms.uAcento.value.set(a); },
    encuadre: (s) => (escalaMeta = s),
    lado: (s) => (ladoMeta = s),
    avanzar: (p) => (avance = pausado ? 0 : p),
  };
}
