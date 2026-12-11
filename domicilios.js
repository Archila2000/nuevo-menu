/* Café del Cedro · domicilios: código compartido por domicilios.html (clientes) y cafe.html (café y domiciliarios).
 *
 * Modos de funcionamiento (Cedro.estado.modo):
 *   'nube'     → Firebase configurado en firebase-config.js: pedidos en tiempo real en todos los dispositivos.
 *   'local'    → sin Firebase, abierto en el computador (archivo o localhost): modo de prueba en este navegador.
 *   'whatsapp' → sin Firebase y publicado en internet: el pedido se envía al WhatsApp del café.
 */
(function () {
'use strict';

/* ── Utilidades ───────────────────────────────────── */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cop = n => '$' + Math.round(+n || 0).toLocaleString('es-CO');
const LS = {
  get(k, d) { try { const v = localStorage.getItem('cdc_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cdc_' + k, JSON.stringify(v)); } catch (e) { /* sin espacio o bloqueado */ } }
};
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idAleatorio = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const hora = t => new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
const esHoy = t => new Date(t).toDateString() === new Date().toDateString();

let toastT;
function toast(t) {
  const e = $('#toast'); if (!e) return;
  e.textContent = t; e.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3500);
}
function abrir(html) {
  $('#sheet').innerHTML = html; $('#modal').hidden = false;
  const i = $('#sheet input, #sheet select'); if (i) i.focus();
}
function cerrar() { $('#modal').hidden = true; $('#sheet').innerHTML = ''; }
document.addEventListener('click', e => {
  if (e.target.id === 'modal' || e.target.closest('[data-cerrar]')) cerrar();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal') && !$('#modal').hidden) cerrar(); });

/* ── Celulares colombianos ────────────────────────── */
// Devuelve los 10 dígitos de un celular (3xx xxx xxxx) o '' si no es válido.
function celular(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2);
  return /^3\d{9}$/.test(d) ? d : '';
}
const waLink = (tel, texto) => {
  const d = celular(tel) ? '57' + celular(tel) : String(tel || '').replace(/\D/g, '');
  return 'https://wa.me/' + d + (texto ? '?text=' + encodeURIComponent(texto) : '');
};

/* ── Direcciones de Charalá ───────────────────────── */
// Zonas fuera del casco urbano: ahí no hay nomenclatura y basta el punto de referencia.
const zonaRural = nombre => /alrededor|vereda|rural|finca|km|afuera/i.test(String(nombre || ''));
const VIAS = [
  [/^(calle|cll?|clle)$/, 'Calle', 'calle'], [/^(carrera|cra|kra|kr|cr|carr)$/, 'Carrera', 'carrera'],
  [/^(diagonal|dg|diag)$/, 'Diagonal', 'calle'], [/^(transversal|tv|tr|trans|transv)$/, 'Transversal', 'carrera'],
  [/^(avenida|av|avda)$/, 'Avenida', '']
];
// Revisa que la dirección siga la nomenclatura (Calle 24 # 10-15) y que las calles y carreras
// existan en Charalá (números dentro de cfg.calleMax / cfg.carreraMax).
// Devuelve { dir: 'Calle 24 # 10-15 …' } si sirve, o { error: 'mensaje' }.
function direccion(t, cfg = DEF) {
  const s = String(t || '').trim().replace(/\s+/g, ' ');
  const m = s.match(/^([a-záéíóú]+)\.?\s*(\d{1,3})\s*([a-z])?\s*(bis)?\s*(?:#|no\.?|n[°º]|n[uú]mero)?\s*(\d{1,3})\s*([a-z])?\s*(bis)?\s*(?:-|–|\s)\s*(\d{1,3})\b\s*(.*)$/i);
  const ejemplo = 'Escríbela así: Calle 24 # 10-15 (o Carrera 9 # 23-40).';
  if (!m) return { error: 'No reconocemos esa dirección. ' + ejemplo };
  const via = VIAS.find(([re]) => re.test(m[1].toLowerCase()));
  if (!via) return { error: `«${m[1]}» no es un tipo de vía. ` + ejemplo };
  const [, nombre, eje] = via, n1 = +m[2], n2 = +m[5], n3 = +m[8];
  const max = { calle: +cfg.calleMax || DEF.calleMax, carrera: +cfg.carreraMax || DEF.carreraMax };
  const otro = eje === 'calle' ? 'carrera' : 'calle';
  if (!n1 || !n2) return { error: 'Revisa los números de la dirección. ' + ejemplo };
  if (eje && n1 > max[eje]) return { error: `En Charalá no hay ${nombre.toLowerCase()} ${n1}. Revisa la dirección.` };
  if (eje && n2 > max[otro]) return { error: `En Charalá no hay ${otro} ${n2}. Revisa el número después del #.` };
  const L = (x, b) => (x ? x.toUpperCase() : '') + (b ? ' Bis' : '');
  return { dir: `${nombre} ${n1}${L(m[3], m[4])} # ${n2}${L(m[6], m[7])}-${n3}${m[9] ? ' ' + m[9] : ''}` };
}

/* ── Carta base (la misma de index.html) ──────────── */
// Se usa mientras la base de datos no tenga productos. Desde el panel del café se puede subir y luego editar.
const P = (cat, grupo, nombre, precio, img, desc, imgPos) =>
  ({ cat, grupo, nombre, precio, img, desc, imgPos: imgPos || '', activo: true });
const CARTA_BASE = [
  // Un producto por sabor de pizza (grupo 'Pizzas'). La tienda deja combinar dos mitades con el botón «Mitad y mitad».
  ...['Carne chorizo', 'Pollo chorizo', 'Carne tocineta', 'Pollo tocineta', 'Hawaiana', 'Vegetariana'].map(sabor =>
    P('Cocina', 'Pizzas', 'Pizza ' + sabor, 35000, 'pizza02.jpg',
      `Pizza artesanal de masa madre, sabor ${sabor.toLowerCase()}. ¿Quieres combinarla? Pulsa «Mitad y mitad».`)),
  P('Cocina', 'Platos', 'Hamburguesa De la Casa 150g', 30000, 'hamburguesa.jpg', 'Pan de masa madre, 150 g de carne de res y cerdo, cebolla grillada, queso doble crema, tocineta y salsa de la casa. Con papas francesas.'),
  P('Cocina', 'Platos', 'Lasagna Del Cedro 460g', 35000, 'lasana2-carta.jpg', 'Nuestra lasagna de la casa en porción grande de 460 g.'),
  P('Cocina', 'Platos', 'Lasagna Del Cedro 250g', 20000, 'lasana2-carta.jpg', 'Nuestra lasagna de la casa en porción personal de 250 g.'),
  P('Cocina', 'Platos', 'Burrito De Pollo En Salsa Agridulce', 18000, 'burro03-carta.jpg', 'Relleno de pollo en salsa agridulce y queso. Con pan tostado.'),
  P('Cocina', 'Dulces y antojos', 'Galletas del Cedro', 8000, 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=600&h=450&fit=crop&q=80', 'Galletas artesanales con cacao, mantequilla y trozos de chocolate amargo.'),
  P('Cocina', 'Dulces y antojos', 'Ponqué Envinado', 10000, '', 'Ponqué húmedo con vino, ideal para acompañar tu café.'),
  P('Cocina', 'Dulces y antojos', 'Ponqué de Chocolate', 9000, '', 'Porción de ponqué de chocolate.'),
  P('Cocina', 'Dulces y antojos', 'Minichips en paquete', 3000, '', 'Paquete de minichips para picar.'),
  // Los cafés y las bebidas calientes no se venden a domicilio (siguen en la carta del local, index.html).
  P('Bebidas', 'Jugos y refrescos', 'Jugo de Frutas en Agua', 8000, 'jugosDeFrutas-carta.jpg', 'Preparado al momento con fruta, en agua. Sabor: fresa o guanábana (escríbelo en las notas).'),
  P('Bebidas', 'Jugos y refrescos', 'Jugo de Frutas en Leche', 10000, 'jugosDeFrutas-carta.jpg', 'Preparado al momento con fruta, en leche. Sabor: fresa o guanábana (escríbelo en las notas).'),
  P('Bebidas', 'Jugos y refrescos', 'Limonada Fría', 7000, 'limon1-carta.jpg', 'Limonada preparada al momento.'),
  P('Bebidas', 'Jugos y refrescos', 'Agua en Botella', 3000, 'agua.jpeg', 'Agua embotellada, pura y fresca.'),
  P('Bebidas', 'Jugos y refrescos', 'Soda', 5000, 'soda.jpeg', 'Bebida carbonatada, bien fría.'),
  P('Bebidas', 'Jugos y refrescos', 'Coca-Cola', 5000, 'coca-cola-carta.jpg', 'Gaseosa bien fría.'),
  P('Bebidas', 'Jugos y refrescos', 'Ginger', 5000, 'ginger-carta.jpg', 'Bebida carbonatada de jengibre, bien fría.'),
  P('Bebidas', 'Cervezas', 'Cerveza Club Colombia Dorada', 7000, 'club-dorada-carta.jpg', 'Cerveza colombiana tipo dorada. Solo para mayores de edad.'),
  P('Bebidas', 'Cervezas', 'Cerveza Club Colombia Trigo', 8000, 'club-trigo-carta.jpg', 'Cerveza colombiana de trigo. Solo para mayores de edad.'),
  P('Café tostado', '', 'Café tostado libra', 40000, 'cafe01-carta.jpg', 'Variedad Castillo cultivada a 1.640 msnm. Tostión media, acidez media brillante y cuerpo sedoso. Dinos en las notas si lo quieres molido o en pepa.'),
  P('Café tostado', '', 'Café tostado media libra', 22000, 'cafe01-carta.jpg', 'Variedad Castillo cultivada a 1.640 msnm. Tostión media, acidez media brillante y cuerpo sedoso. Dinos en las notas si lo quieres molido o en pepa.'),
  P('Vinos', '', 'Gato Negro 187ml', 30000, 'gato-negro-187-carta.jpg', 'Vino tinto Cabernet Sauvignon, botella personal de 187 ml. Solo para mayores de edad.'),
  P('Vinos', '', 'Gato Negro 375ml', 50000, 'gato-negro-375-carta.jpg', 'Vino tinto Cabernet Sauvignon, media botella de 375 ml. Solo para mayores de edad.')
].map((p, i) => ({ ...p, id: slug(p.nombre), orden: i }));

/* ── Ajustes por defecto ──────────────────────────── */
// Zonas y precios de domicilio son de ejemplo: cámbialos en el panel del café → Ajustes.
const DEF = {
  whatsapp: '3166482127',
  minimo: 15000,
  zonas: [
    { n: 'Casco urbano', v: 3000 },
    { n: 'Alrededores (hasta 3 km)', v: 6000 },
    { n: 'Veredas cercanas', v: 10000 }
  ],
  calleMax: 40,          // calle (y diagonal) más alta que existe en Charalá
  carreraMax: 20,        // carrera (y transversal) más alta que existe en Charalá
  abre: '14:00',
  cierra: '21:30',
  cerrado: [2],          // 0 = domingo … 6 = sábado; 2 = martes
  forzar: false          // true = recibir pedidos fuera de horario (para pruebas)
};

/* ── Horario ──────────────────────────────────────── */
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const minutos = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
function horaTxt(s) {
  const t = minutos(s), h = Math.floor(t / 60), m = t % 60;
  return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' a. m.' : ' p. m.');
}
function abierto(cfg, d = new Date()) {
  if (cfg.forzar) return true;
  const t = d.getHours() * 60 + d.getMinutes();
  return !(cfg.cerrado || []).includes(d.getDay()) && t >= minutos(cfg.abre) && t < minutos(cfg.cierra);
}
function proximaApertura(cfg, d = new Date()) {
  const ahora = d.getHours() * 60 + d.getMinutes();
  for (let i = 0; i < 8; i++) {
    const dia = (d.getDay() + i) % 7;
    if ((cfg.cerrado || []).includes(dia)) continue;
    if (i === 0 && ahora >= minutos(cfg.abre)) continue;
    const cuando = i === 0 ? 'hoy' : i === 1 ? 'mañana' : 'el ' + DIAS[dia];
    return `Abrimos ${cuando} a las ${horaTxt(cfg.abre)}`;
  }
  return 'Por ahora no estamos recibiendo pedidos';
}
function horarioTxt(cfg) {
  const c = (cfg.cerrado || []).slice().sort();
  if (c.length >= 7) return 'Cerrado por ahora';
  const cerr = c.length ? ' · ' + c.map(i => DIAS[i]).join(', ') + ' cerrado' : '';
  return `Todos los días de ${horaTxt(cfg.abre)} a ${horaTxt(cfg.cierra)}${cerr}`;
}

/* ── Pedidos: textos y estados ────────────────────── */
const FLUJO = [['recibido', 'Recibido'], ['preparando', 'Preparando'], ['listo', 'Listo para salir'], ['en_camino', 'En camino'], ['entregado', 'Entregado']];
const NOMBRE = Object.fromEntries([...FLUJO, ['cancelado', 'Cancelado']]);
const resumen = o => (o.items || []).map(l => l.cant + ' × ' + l.nombre).join(', ');
function textoPedido(o) {
  return [
    `*Nuevo pedido a domicilio #${o.codigo}*`,
    ...(o.items || []).map(l => `• ${l.cant} × ${l.nombre} (${cop(l.precio * l.cant)})`),
    `Productos: ${cop(o.subtotal)}`,
    `Domicilio (${o.cliente.zona}): ${cop(o.domicilio)}`,
    `*Total: ${cop(o.total)}*`,
    `Pago: ${o.pago}${o.paga ? ' · paga con ' + cop(o.paga) : ''}`,
    '',
    `${o.cliente.nombre} · ${o.cliente.tel}`,
    `${o.cliente.dir}${o.cliente.ref ? ' (' + o.cliente.ref + ')' : ''}`,
    o.notas ? `Notas: ${o.notas}` : ''
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim();
}

/* ── Datos ────────────────────────────────────────── */
const estado = {
  modo: 'cargando',        // 'cargando' | 'nube' | 'local' | 'whatsapp'
  productos: [],
  cartaEnNube: true,       // false si la base de datos aún no tiene productos (se muestra la carta base)
  pedidos: [],
  pedidosCargados: false,
  cfg: { ...DEF },
  usuario: null,           // cuenta del café (solo en cafe.html con Firebase)
  error: ''
};
let db = null, rol = 'cliente', alCambiar = () => {};
const cambio = () => { try { alCambiar(); } catch (e) { console.error(e); } };
const ordenados = () => [...estado.productos].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999));

function guardarLocal() {
  if (estado.modo !== 'local') return;
  LS.set('productos', estado.productos); LS.set('pedidos', estado.pedidos); LS.set('cfg', estado.cfg);
  cambio();
}
function iniciarSinNube(modo) {
  estado.modo = modo;
  if (modo === 'local') {
    estado.productos = LS.get('productos', null) || CARTA_BASE.map(p => ({ ...p }));
    estado.pedidos = LS.get('pedidos', []);
    estado.cfg = { ...DEF, ...LS.get('cfg', {}) };
  } else {
    estado.productos = CARTA_BASE.map(p => ({ ...p }));
    estado.cfg = { ...DEF };
  }
  estado.pedidosCargados = true;
  cambio();
}
// Borra todo lo guardado en este navegador (modo de prueba) y recarga esta pestaña y las demás.
function borrarDatosPrueba() {
  Object.keys(localStorage).filter(k => k.startsWith('cdc_')).forEach(k => localStorage.removeItem(k));
  localStorage.setItem('cdc_reinicio', String(Date.now()));   // avisa a las otras pestañas
  localStorage.removeItem('cdc_reinicio');
  location.reload();
}
// Otra pestaña (por ejemplo cafe.html) cambió los datos de prueba.
addEventListener('storage', e => {
  if (estado.modo !== 'local' || !e.key || !e.key.startsWith('cdc_')) return;
  if (e.key === 'cdc_reinicio') { if (e.newValue) location.reload(); return; }
  estado.productos = LS.get('productos', estado.productos);
  estado.pedidos = LS.get('pedidos', estado.pedidos);
  estado.cfg = { ...DEF, ...LS.get('cfg', {}) };
  cambio();
});

// Si cambias la versión, cámbiala también en los <link rel="preload"> de domicilios.html.
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
// Si una librería no llega en 15 s se da por fallida (y la tienda pasa a pedidos por WhatsApp).
const cargarScript = src => new Promise((ok, mal) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s);
  setTimeout(() => mal(new Error('Tiempo agotado cargando ' + src)), 15000);
});
function errorNube(e) {
  console.error(e);
  estado.error = e && e.code === 'permission-denied'
    ? 'Esta cuenta no tiene permiso. Revisa la lista de correos del café en firestore.rules.'
    : 'Se perdió la conexión con la base de datos; los datos pueden estar desactualizados.';
  cambio();
}

async function conectar(r, fn) {
  rol = r; alCambiar = fn;
  const conf = window.FIREBASE_CONFIG;
  const h = location.hostname;
  const enComputador = location.protocol === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '';
  if (!conf || !conf.apiKey) return iniciarSinNube(enComputador ? 'local' : 'whatsapp');
  // Cliente: mostrar enseguida la carta de la última visita (o la carta base) mientras carga Firebase.
  // Los pedidos siguen bloqueados hasta que la base de datos esté conectada (modo 'cargando').
  if (rol === 'cliente') {
    estado.productos = LS.get('cache_productos', null) || CARTA_BASE.map(p => ({ ...p }));
    estado.cfg = { ...DEF, ...LS.get('cache_cfg', {}) };
    cambio();
  }
  try {
    await cargarScript(SDK + 'firebase-app-compat.js');
    await Promise.all([
      cargarScript(SDK + 'firebase-firestore-compat.js'),
      rol === 'cafe' ? cargarScript(SDK + 'firebase-auth-compat.js') : null
    ]);
    firebase.initializeApp(conf);
    db = firebase.firestore();
  } catch (e) {
    console.error(e);
    estado.error = 'No se pudo conectar con la base de datos. Los pedidos se enviarán por WhatsApp.';
    return iniciarSinNube('whatsapp');
  }
  estado.modo = 'nube';
  db.collection('productos').onSnapshot(s => {
    estado.cartaEnNube = !s.empty;
    estado.productos = s.empty ? CARTA_BASE.map(p => ({ ...p })) : s.docs.map(d => ({ ...d.data(), id: d.id }));
    if (rol === 'cliente') LS.set('cache_productos', estado.productos);
    cambio();
  }, errorNube);
  db.doc('config/tienda').onSnapshot(s => {
    estado.cfg = { ...DEF, ...(s.exists ? s.data() : {}) };
    if (rol === 'cliente') LS.set('cache_cfg', s.exists ? s.data() : {});
    cambio();
  }, errorNube);
  if (rol === 'cliente') {
    misPedidos().forEach(seguir);
    estado.pedidosCargados = true;
  } else {
    firebase.auth().onAuthStateChanged(u => {
      estado.usuario = u; estado.error = '';
      if (u) escucharPedidos(); else { if (quitarPedidos) quitarPedidos(); quitarPedidos = null; estado.pedidos = []; estado.pedidosCargados = false; }
      cambio();
    });
  }
  cambio();
}

// Café: todos los pedidos de los últimos 3 días.
let quitarPedidos = null;
function escucharPedidos() {
  if (quitarPedidos) return;
  const desde = Date.now() - 3 * 864e5;
  quitarPedidos = db.collection('pedidos').where('creado', '>=', desde).orderBy('creado', 'desc').onSnapshot(s => {
    estado.pedidos = s.docs.map(d => ({ ...d.data(), id: d.id }));
    estado.pedidosCargados = true; estado.error = '';
    cambio();
  }, errorNube);
}
// Cliente: solo sus propios pedidos, uno por uno (las reglas no le dejan listar los demás).
const seguidos = {};
function seguir(id) {
  if (!db || seguidos[id]) return;
  seguidos[id] = db.doc('pedidos/' + id).onSnapshot(s => {
    if (!s.exists) return;
    const o = { ...s.data(), id: s.id }, i = estado.pedidos.findIndex(x => x.id === id);
    if (i < 0) estado.pedidos.push(o); else estado.pedidos[i] = o;
    estado.pedidos.sort((a, b) => b.creado - a.creado);
    cambio();
  }, e => console.error(e));
}
const misPedidos = () => LS.get('mis', []);

function reemplazar(lista, item) {
  const i = lista.findIndex(x => x.id === item.id);
  if (i < 0) lista.push(item); else lista[i] = item;
}
const store = {
  async producto(p) {
    if (db) return db.doc('productos/' + p.id).set(p);
    reemplazar(estado.productos, p); guardarLocal();
  },
  async borrarProducto(id) {
    if (db) return db.doc('productos/' + id).delete();
    estado.productos = estado.productos.filter(x => x.id !== id); guardarLocal();
  },
  async pedido(o) {
    if (db) { await db.doc('pedidos/' + o.id).set(o); return seguir(o.id); }
    estado.pedidos.unshift(o); guardarLocal();
  },
  async actualizar(id, patch) {
    if (db) return db.doc('pedidos/' + id).update(patch);
    estado.pedidos = estado.pedidos.map(o => o.id === id ? { ...o, ...patch } : o); guardarLocal();
  },
  async config(c) {
    if (db) return db.doc('config/tienda').set(c);
    estado.cfg = c; guardarLocal();
  },
  async subirCarta() {
    const b = db.batch();
    CARTA_BASE.forEach(p => b.set(db.doc('productos/' + p.id), p));
    return b.commit();
  },
  async entrar(correo, clave) { return firebase.auth().signInWithEmailAndPassword(correo, clave); },
  async salir() { return firebase.auth().signOut(); }
};

// Revisa que los precios de un pedido coincidan con la carta actual (por si alguien los alteró).
function revisarPedido(o) {
  const malos = [];
  for (const l of o.items || []) {
    const p = estado.productos.find(x => x.id === l.id);
    // Pizza mitad y mitad: se cobra la mitad más costosa.
    const m = l.mitad && estado.productos.find(x => x.id === l.mitad);
    const precio = p && (m ? Math.max(+p.precio, +m.precio) : +p.precio);
    if (p && precio !== +l.precio) malos.push(`${l.nombre}: pedido a ${cop(l.precio)}, la carta dice ${cop(precio)}`);
  }
  const suma = (o.items || []).reduce((s, l) => s + l.precio * l.cant, 0);
  if (suma !== o.subtotal || o.subtotal + o.domicilio !== o.total) malos.push('Las sumas del pedido no cuadran');
  if (!estado.cfg.zonas.some(z => z.v === o.domicilio)) malos.push(`Domicilio de ${cop(o.domicilio)} no corresponde a ninguna zona`);
  return malos;
}

window.Cedro = {
  $, esc, cop, LS, slug, idAleatorio, hora, esHoy, toast, abrir, cerrar, celular, waLink, direccion, zonaRural,
  CARTA_BASE, DEF, DIAS, minutos, horaTxt, abierto, proximaApertura, horarioTxt,
  FLUJO, NOMBRE, resumen, textoPedido, estado, ordenados, conectar, store, misPedidos, revisarPedido, borrarDatosPrueba
};
})();
