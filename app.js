'use strict';
/* =====================================================================
   Andrómeda Dance School · Recepción
   Caja diaria · Cuotas (tramos por fecha) · Inscripciones · Academy
   Clases abiertas y box (asistencia) · Talleres · Competencias · Almacén
   Reportes. Los datos se guardan en este navegador (localStorage).
   ===================================================================== */

/* ---------- Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtMoney = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const money = n => fmtMoney.format(Math.round(+n || 0));
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => isoDate(new Date());
const thisMonth = () => todayISO().slice(0, 7);
const addDays = (s, n) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
const fmtDate = s => s ? s.split('-').reverse().join('/') : '—';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const fmtMonth = m => { const [y, mo] = m.split('-'); return `${MESES[+mo - 1]} ${y}`; };
const fmtMonthShort = m => { const [y, mo] = m.split('-'); return `${MESES[+mo - 1].slice(0, 3)} ${y.slice(2)}`; };
const addMonth = (m, n) => { let [y, mo] = m.split('-').map(Number); mo += n; while (mo > 12) { mo -= 12; y++; } while (mo < 1) { mo += 12; y--; } return `${y}-${pad(mo)}`; };
const monthsBetween = (a, b) => { const r = []; for (let m = a; m <= b && r.length < 240; m = addMonth(m, 1)) r.push(m); return r; };
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const sum = (arr, f) => arr.reduce((t, x) => t + (+f(x) || 0), 0);
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const pctTxt = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(+(+n).toFixed(2))}%`;
const diaSemana = f => new Date(f + 'T00:00').getDay();
const lunesDe = f => addDays(f, -((diaSemana(f) + 6) % 7));
function edad(f) {
  if (!f) return '';
  const n = new Date(f + 'T00:00'), h = new Date();
  let e = h.getFullYear() - n.getFullYear();
  if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) e--;
  return e;
}

const CATS = { elite: 'Elite', competencia: 'Competencia', recreativo: 'Recreativo', academy: 'Academy' };
const CAT_ORDER = { elite: 0, competencia: 1, recreativo: 2, academy: 3 };
const TIPOS_H = { ca: 'Clase abierta', box: 'Box de entrenamiento' };
const AREAS = { cuota: 'Cuotas', inscripcion: 'Inscripciones', academy: 'Academy', clase: 'Clases sueltas', taller: 'Talleres y workshops', competencia: 'Competencias', almacen: 'Almacén', muestra: 'Muestras', egreso: 'Egreso / retiro' };
const AREA_COL = { cuota: '#84166c', inscripcion: '#b0458f', academy: '#5b2fb0', clase: '#e0832a', taller: '#f0a85a', competencia: '#2a7de0', almacen: '#2f9e5b', muestra: '#8a8fa8', egreso: '#c0392b' };
const MEDIO_COL = { 'Efectivo': '#2f9e5b', 'Mercado Pago': '#009ee3', 'Transferencia': '#84166c' };
const M_BASIC = ['Efectivo', 'Mercado Pago'];
const M_ALL = ['Efectivo', 'Transferencia', 'Mercado Pago'];
const DENOM = [20000, 10000, 2000, 1000, 500, 200, 100, 50];

/* ---------- Datos ---------- */
const APP_VERSION = '2026.12.01';
const KEY = 'andromeda-admin-v1';
const RECEP_KEY = 'andromeda-recep';
const defTramos = () => [{ hasta: 5, pct: -10 }, { hasta: 10, pct: -5 }, { hasta: 15, pct: 0 }];
const academySeed = () => [
  { id: uid(), nombre: 'Full', categoria: 'academy', cuota: 0, precioGrupo: 0, precioGrupoCA: 0, inscripcion: 0, cupo: 0, horario: '', profesor: '', precios: [] },
  { id: uid(), nombre: 'Middle', categoria: 'academy', cuota: 0, precioGrupo: 0, precioGrupoCA: 0, inscripcion: 0, cupo: 0, horario: '', profesor: '', precios: [] },
];
const planesSGSeed = () => [1, 2, 3].map(n => ({ id: uid(), nombre: `${n} clase${n > 1 ? 's' : ''} por semana`, veces: n, precio: 0 }));
function emptyDb(conPrecios = true) {
  const d = {
    version: 6,
    config: {
      inicioControl: thisMonth(), ultimoBackup: '', recepcionistas: [], proxRecibo: 1,
      tramos: defTramos(), recargo: 20,
      combos: { ca: 0, box: 0, boxca: 0 }, claseSuelta: 0, inscSinGrupo: 0, minClase: 5, maxClase: 30,
    },
    grupos: [
      { id: uid(), nombre: 'Elite 1', categoria: 'elite', cuota: 0, inscripcion: 0, cupo: 12, horario: '', profesor: '', precios: [] },
      { id: uid(), nombre: 'Competencia 1', categoria: 'competencia', cuota: 0, inscripcion: 0, cupo: 15, horario: '', profesor: '', precios: [] },
      { id: uid(), nombre: 'Recreativo 1', categoria: 'recreativo', cuota: 0, inscripcion: 0, cupo: 20, horario: '', profesor: '', precios: [] },
      ...academySeed(),
    ],
    planesSG: planesSGSeed(), especializaciones: [], alumnos: [], pagos: [], movs: [], cajas: [], planes: [], cambios: [],
    horarios: [], asist: [], talleres: [], tallerIns: [], competencias: [], compPart: [], productos: [], muestras: [], entradas: [],
    ciclos: [], tarifas: [],
  };
  if (conPrecios) { migrarPrecios(d); migrarCategorias(d); }
  return d;
}
/** Precio "viejo" de un grupo (cuota base + cambios por mes). Sólo se usa para migrar a tarifas. */
function cuotaDeOld(g, m) {
  const ps = g.precios || [];
  let v = +g.cuota || 0, best = '';
  for (const p of ps) if (!p.soloMes && p.mes <= m && p.mes >= best) { v = +p.monto || 0; best = p.mes; }
  return v;
}
function cicloAnioEn(ciclos, fecha) {
  const m = String(fecha || '').slice(0, 7), cs = [...ciclos].sort((a, b) => a.anio - b.anio);
  let r = cs[0]; for (const c of cs) if (c.desde <= m) r = c;
  return r ? r.anio : +String(fecha).slice(0, 4);
}
/** Crea ciclos lectivos y tarifas a partir de los precios que ya existían (sin perder nada). */
function migrarPrecios(d) {
  if (!Array.isArray(d.ciclos) || !d.ciclos.length) {
    const hoyM = todayISO().slice(0, 7), y = +hoyM.slice(0, 4), anio = hoyM >= `${y}-02` ? y : y - 1;
    const insc = {}; for (const g of d.grupos) insc[g.id] = +g.inscripcion || 0; insc.sg = +d.config.inscSinGrupo || 0;
    d.ciclos = [{ anio, desde: `${anio}-02`, inscAbierta: true, insc }, { anio: anio + 1, desde: `${anio + 1}-02`, inscAbierta: true, insc: { ...insc } }];
  }
  if (!Array.isArray(d.tarifas) || !d.tarifas.length) {
    const T = [...(d.config.tramos || defTramos())].sort((a, b) => a.hasta - b.hasta);
    const p1 = +T[0]?.pct || 0, p2 = +T[1]?.pct || 0;
    const tri = n => [Math.round(n * (1 + p1 / 100)), Math.round(n * (1 + p2 / 100)), Math.round(n)];
    const meses = new Set(); d.grupos.forEach(g => (g.precios || []).forEach(p => { if (!p.soloMes && p.mes) meses.add(p.mes); }));
    const C = d.config.combos || {};
    d.tarifas = ['2000-01', ...[...meses].sort()].map((desde, i) => {
      const v = {}, x = { ca: +C.ca || 0, box: +C.box || 0, boxca: +C.boxca || 0 };
      for (const g of d.grupos) {
        v[g.id] = tri(cuotaDeOld(g, desde));
        if (g.categoria === 'academy') { x['acg:' + g.id] = +g.precioGrupo || cuotaDeOld(g, desde); x['acgca:' + g.id] = +g.precioGrupoCA || 0; }
      }
      for (const e of d.especializaciones || []) x['esp:' + e.id] = +e.precio || 0;
      for (const p of d.planesSG || []) v['sg:' + p.id] = tri(+p.precio || 0);
      return { id: uid(), desde, nombre: i ? '' : 'Valores vigentes', v, x };
    });
  }
}
/** La cuota de los grupos se define por categoría (Elite / Competencia / Recreativo), no por grupo. */
function migrarCategorias(d) {
  for (const t of d.tarifas || []) for (const k of ['elite', 'competencia', 'recreativo']) {
    if (Array.isArray(t.v['cat:' + k])) continue;
    const vals = d.grupos.filter(g => g.categoria === k).map(g => t.v[g.id]).filter(Array.isArray);
    t.v['cat:' + k] = (vals.sort((a, b) => (+b[2] || 0) - (+a[2] || 0))[0] || [0, 0, 0]).map(n => +n || 0);
  }
}
function normalize(d) {
  const ver = +d.version || 0;
  if (ver < 6) { try { localStorage.setItem(`andromeda-copia-antes-v${ver < 5 ? 5 : 6}-${todayISO()}`, JSON.stringify(d)); } catch (e) { /* sin espacio */ } }
  const s = emptyDb(false);
  for (const k of Object.keys(s)) if (d[k] == null) d[k] = s[k];
  d.config = { ...s.config, ...d.config };
  d.config.combos = { ...s.config.combos, ...d.config.combos };
  if (!Array.isArray(d.config.tramos) || !d.config.tramos.length) d.config.tramos = defTramos();
  delete d.config.venc;
  d.grupos.forEach(g => { g.precios = g.precios || []; g.inscripcion = +g.inscripcion || 0; if (g.categoria === 'academy') { g.precioGrupo = +g.precioGrupo || 0; g.precioGrupoCA = +g.precioGrupoCA || 0; } });
  // Las categorías de Academy de ejemplo sólo se agregan a datos de versiones viejas que no tenían Academy.
  // Si el usuario borró todas a propósito, NO se vuelven a crear.
  if (ver < 4 && !d.grupos.some(g => g.categoria === 'academy')) d.grupos.push(...academySeed());
  migrarPrecios(d);
  if (!Array.isArray(d.config.tramos) || d.config.tramos.length !== 3) d.config.tramos = defTramos();
  const cicloHoy = cicloAnioEn(d.ciclos, todayISO());
  const esAc = id => d.grupos.find(g => g.id === id)?.categoria === 'academy';
  d.alumnos.forEach(a => {
    a.grupoIds = a.grupoIds || [];
    if (a.acad == null) a.acad = a.grupoIds.find(esAc) || '';
    a.grupoIds = a.grupoIds.filter(id => !esAc(id));
    a.especIds = a.especIds || []; a.ca = !!a.ca; a.box = !!a.box; a.planSG = a.planSG || '';
    a.descuento = +a.descuento || 0; a.descMotivo = a.descMotivo || '';
    if (!a.insc && !a.inscs) { const m = a.matricula || {}; a.insc = { total: +m.monto || 0, pagos: 1, previo: m.pagada ? (+m.monto || 0) : 0 }; }
    delete a.matricula;
    // inscripción: de "una sola" a "una por ciclo lectivo" (la existente pasa al ciclo en curso)
    if (!a.inscs) { a.inscs = {}; if (a.insc) a.inscs[cicloHoy] = { total: +a.insc.total || 0, pagos: +a.insc.pagos || 1, previo: +a.insc.previo || 0, previoFecha: a.insc.previoFecha || '' }; }
    delete a.insc;
  });
  d.movs.forEach(m => (m.items || []).forEach(it => { if (it.tipo === 'inscripcion' && !it.ciclo) it.ciclo = cicloAnioEn(d.ciclos, m.dia); }));
  // cuotas: de "por grupo" a "una cuota mensual por alumno"
  if (d.pagos.some(p => p.grupoId)) {
    const map = new Map();
    for (const p of d.pagos) {
      const k = p.alumnoId + '|' + p.periodo, q = map.get(k);
      if (q) { q.monto += +p.monto || 0; q.base = (+q.base || 0) + (+p.base || +p.monto || 0); }
      else { const n = { ...p, monto: +p.monto || 0, base: +p.base || +p.monto || 0 }; delete n.grupoId; map.set(k, n); }
    }
    d.pagos = [...map.values()];
  }
  d.pagos.forEach(p => { if (p.historico == null) p.historico = !p.movId; });
  d.entradas.forEach(e => { if (e.rendidoPrevio == null) { e.rendidoPrevio = +e.rendido || 0; delete e.rendido; } });
  migrarCategorias(d);
  d.version = 6;
  return d;
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.grupos)) return normalize(d); } catch (e) { /* datos dañados */ }
  return emptyDb();
}
let db = load();
let recep = localStorage.getItem(RECEP_KEY) || '';
let _ix = null;
/* Deshacer: antes de cada guardado se conserva una copia del estado anterior con el nombre de la acción. */
let ultimoEstado = null, accionActual = null;
const marcarAccion = t => { accionActual = t; };
function save(opts = {}) {
  _ix = null;
  const json = JSON.stringify(db);
  if (!opts.sinDeshacer && ultimoEstado !== null && json !== ultimoEstado) {
    undoStack.push({ ts: new Date().toISOString(), label: accionActual || 'Cambio de datos', recep, estado: ultimoEstado });
    while (undoStack.length > 15) undoStack.shift();
    persistirDeshacer();
  }
  ultimoEstado = json; accionActual = null;
  try { localStorage.setItem(KEY, json); }
  catch (e) { toast('No se pudo guardar: ' + e.message, 'err'); }
}

/* ---------- Consultas ---------- */
const grupo = id => db.grupos.find(g => g.id === id);
const alumno = id => db.alumnos.find(a => a.id === id);
const especialidad = id => db.especializaciones.find(e => e.id === id);
const planSG = id => db.planesSG.find(p => p.id === id);
const plan = id => db.planes.find(p => p.id === id);
const taller = id => db.talleres.find(t => t.id === id);
const horario = id => db.horarios.find(h => h.id === id);
const competencia = id => db.competencias.find(c => c.id === id);
const muestra = id => db.muestras.find(m => m.id === id);
const movById = id => db.movs.find(m => m.id === id);
const activo = a => !a.fechaBaja;
const nombreAl = a => a ? `${a.apellido}, ${a.nombre}` : '—';
const nombreCompleto = a => a ? `${a.nombre} ${a.apellido}` : '';
const byName = (a, b) => nombreAl(a).localeCompare(nombreAl(b), 'es');
const gruposOrdenados = (div, incl = false) => db.grupos.filter(g => (incl || !g.inactivo) && (!div || (div === 'academy') === (g.categoria === 'academy'))).sort((a, b) => CAT_ORDER[a.categoria] - CAT_ORDER[b.categoria] || a.nombre.localeCompare(b.nombre, 'es'));
const schoolGroups = a => a.grupoIds.map(grupo).filter(g => g && g.categoria !== 'academy');
const acadDe = a => a.acad ? grupo(a.acad) : null;
const esMiembro = (a, gid) => a.grupoIds.includes(gid) || a.acad === gid;
const integrantes = gid => db.alumnos.filter(a => activo(a) && esMiembro(a, gid)).sort(byName);
const sinGrupo = a => !schoolGroups(a).length && !a.acad;
const enMes = (a, mes) => (a.fechaInscripcion || '0000').slice(0, 7) <= mes && (!a.fechaBaja || a.fechaBaja.slice(0, 7) > mes);
const pagoDe = (aid, mes) => db.pagos.find(p => p.alumnoId === aid && p.periodo === mes);
const buscarAlumno = txt => { const q = norm(txt); return db.alumnos.find(a => norm(nombreCompleto(a)) === q || norm(`${a.apellido} ${a.nombre}`) === q || norm(nombreAl(a)) === q); };
function etiquetasAlumno(a) {
  const t = schoolGroups(a).map(g => `<span class="tag">${esc(g.nombre)}</span>`);
  const ac = acadDe(a); if (ac) t.push(`<span class="tag tag-ac">Academy ${esc(ac.nombre)}</span>`);
  if (a.ca && !sinGrupo(a)) t.push('<span class="tag tag-or">+ Clases abiertas</span>');
  if (a.box && !sinGrupo(a)) t.push('<span class="tag tag-or">+ Box</span>');
  const p = planSG(a.planSG); if (p && sinGrupo(a)) t.push(`<span class="tag tag-or">${esc(p.nombre)}</span>`);
  return t.join(' ') || '<span class="muted">—</span>';
}

function ix() {
  if (_ix) return _ix;
  const insc = {}, inscPagos = {}, tallerI = {}, muestraI = {}, comp = {};
  for (const m of db.movs) {
    if (m.anulado) continue;
    for (const it of m.items || []) {
      if (it.tipo === 'inscripcion') { const k = m.alumnoId + '|' + it.ciclo; insc[k] = (insc[k] || 0) + it.monto; (inscPagos[k] = inscPagos[k] || []).push({ fecha: m.dia, monto: it.monto, medio: m.medio, movId: m.id }); }
      if (it.tipo === 'taller') tallerI[it.insId] = (tallerI[it.insId] || 0) + it.monto;
      if (it.tipo === 'muestra') muestraI[it.entradaId] = (muestraI[it.entradaId] || 0) + it.monto;
      if (it.tipo === 'comp') comp[it.partId + '|' + it.c] = (comp[it.partId + '|' + it.c] || 0) + it.monto;
    }
  }
  return (_ix = { insc, inscPagos, taller: tallerI, muestra: muestraI, comp });
}

/* ---------- Fecha de trabajo (permite cargar en días/meses anteriores) ---------- */
const hoy = () => ui.fechaOp || todayISO();
const mesTrabajo = () => hoy().slice(0, 7);

/* ---------- Precio de la cuota mensual: tarifas con 3 importes fijos ---------- */
const TRAMO_NOM = ['Cuota temprana', 'Cuota intermedia', 'Cuota normal'];
const tarifasOrd = () => [...db.tarifas].sort((a, b) => a.desde.localeCompare(b.desde));
function tarifaDe(m) { const T = tarifasOrd(); let r = T[0]; for (const t of T) if (t.desde <= m) r = t; return r; }
const tarifa = id => db.tarifas.find(t => t.id === id);
const nombreTarifa = t => t ? (t.nombre || (t.desde <= '2000-01' ? 'Valores vigentes' : `Desde ${fmtMonth(t.desde)}`)) : '—';
const vigenciaTxt = t => { const T = tarifasOrd(), i = T.indexOf(t), sig = T[i + 1]; return `${t.desde <= '2000-01' ? 'desde el inicio' : 'desde ' + fmtMonth(t.desde)}${sig ? ' hasta ' + fmtMonth(addMonth(sig.desde, -1)) : ' en adelante'}`; };
/** Los 3 importes fijos [temprana, intermedia, normal] de un concepto en el mes m. */
const tri = (m, key) => { const v = tarifaDe(m)?.v?.[key]; return Array.isArray(v) ? v.map(n => +n || 0) : [0, 0, 0]; };
/** Cuota de un grupo: los grupos de Dance School toman el valor de su categoría; las categorías de Academy tienen el suyo. */
const triGrupo = (m, g) => g.categoria === 'academy' ? tri(m, g.id) : tri(m, 'cat:' + g.categoria);
/** Adicional fijo (no cambia según el día de pago). */
const extra = (m, key) => +(tarifaDe(m)?.x?.[key]) || 0;
const extrasAcademy = (a, m = thisMonth()) => sum(a.especIds || [], id => extra(m, 'esp:' + id));
/** Qué incluye la cuota mensual de un alumno: cada línea tiene sus 3 importes [temprana, intermedia, normal]. */
function composicion(a, m) {
  const L = [], gs = schoolGroups(a), ac = acadDe(a), conGrupo = gs.length > 0, fijo = n => [n, n, n];
  for (const g of gs) L.push({ txt: `Grupo ${g.nombre}`, t: triGrupo(m, g) });
  let caIncl = false;
  if (ac) {
    if (conGrupo) {
      if (a.ca && extra(m, 'acgca:' + ac.id)) { L.push({ txt: `Academy ${ac.nombre} + clases abiertas (alumno de grupo)`, t: fijo(extra(m, 'acgca:' + ac.id)) }); caIncl = true; }
      else L.push({ txt: `Academy ${ac.nombre} (alumno de grupo)`, t: fijo(extra(m, 'acg:' + ac.id)) });
    } else L.push({ txt: `Academy ${ac.nombre}`, t: tri(m, ac.id) });
    const ex = extrasAcademy(a, m); if (ex) L.push({ txt: `Especializaciones (${a.especIds.map(especialidad).filter(Boolean).map(e => e.nombre).join(', ')})`, t: fijo(ex) });
  }
  if (conGrupo) {
    const ca = a.ca && !caIncl, bx = a.box;
    if (ca && bx) L.push({ txt: 'Box de entrenamiento + clases abiertas', t: fijo(extra(m, 'boxca')) });
    else if (bx) L.push({ txt: 'Box de entrenamiento', t: fijo(extra(m, 'box')) });
    else if (ca) L.push({ txt: 'Clases abiertas', t: fijo(extra(m, 'ca')) });
  }
  const p = planSG(a.planSG); if (!conGrupo && !ac && p) L.push({ txt: p.nombre, t: tri(m, 'sg:' + p.id) });
  L.forEach(l => { l.monto = l.t[2]; });
  const t = [0, 1, 2].map(i => sum(L, l => l.t[i]));
  return { L, t, total: t[2] };
}
const cuotaMes = (a, m) => composicion(a, m).total;
const tramosOrd = () => [...db.config.tramos].sort((x, y) => x.hasta - y.hasta);
const tramoDias = i => { const T = tramosOrd(); return `del ${i ? T[i - 1].hasta + 1 : 1} al ${T[i].hasta}`; };
const recNombre = () => `Desde el día ${tramosOrd()[2].hasta + 1}`;
function tramoOpciones() {
  return [0, 1, 2].map(i => ({ key: String(i), label: `${TRAMO_NOM[i]} (${tramoDias(i)})` })).concat({ key: 'rec', label: `${recNombre()} (cuota normal + ${db.config.recargo}% de recargo)` });
}
/** Tramo según la fecha de pago respecto del mes de la cuota. */
function tramoDe(mes, fecha = hoy()) {
  const O = tramoOpciones(), fm = fecha.slice(0, 7);
  if (fm < mes) return { ...O[0], label: `Pago adelantado · ${O[0].label}` };
  if (fm > mes) return { ...O[3], label: `Fuera de término · cuota normal + ${db.config.recargo}%` };
  const d = +fecha.slice(8, 10), T = tramosOrd();
  for (let i = 0; i < 3; i++) if (d <= T[i].hasta) return O[i];
  return O[3];
}
/** Importe a cobrar: los tres primeros tramos son fijos; desde el 16 es la cuota normal + recargo %. */
function precioTramo(comp, key, desc = 0) {
  const normal = comp.t[2], d = Math.min(100, Math.max(0, +desc || 0));
  if (key === 'rec') { const pctRec = +db.config.recargo || 0, recargo = Math.round(normal * pctRec / 100), bruto = normal + recargo; return { normal, pctRec, recargo, bruto, final: Math.round(bruto * (1 - d / 100)) }; }
  const bruto = comp.t[+key] || 0;
  return { normal, pctRec: 0, recargo: 0, bruto, final: Math.round(bruto * (1 - d / 100)) };
}
const detalleTramo = (pr, key) => key === 'rec' ? `Cuota normal ${money(pr.normal)} + recargo ${pr.pctRec}% (${money(pr.recargo)}) = ${money(pr.bruto)}` : `${TRAMO_NOM[+key]} ${money(pr.bruto)}`;
const aplicar = (base, pct, desc = 0) => Math.round(base * (1 + (+pct || 0) / 100) * (1 - (+desc || 0) / 100));
const esperado = (a, m, fecha = todayISO()) => precioTramo(composicion(a, m), tramoDe(m, fecha).key, a.descuento).final;
/** Tarifa que rige en el mes de trabajo; los formularios de grupos/Academy/combos editan esta. */
const tarifaVigente = () => tarifaDe(mesTrabajo());
function setTri(key, vals) {
  const t = tarifaVigente(); t.v[key] = vals.map(n => Math.max(0, Math.round(+n || 0)));
  for (const o of db.tarifas) if (o.desde > t.desde && !Array.isArray(o.v[key])) o.v[key] = t.v[key].slice();
}
function setExtra(key, n) {
  const t = tarifaVigente(); t.x[key] = Math.max(0, Math.round(+n || 0));
  for (const o of db.tarifas) if (o.desde > t.desde && o.x[key] == null) o.x[key] = t.x[key];
}
function setInscCiclo(key, n) {
  const c = cicloActual(); c.insc = c.insc || {}; c.insc[key] = Math.max(0, Math.round(+n || 0));
  for (const o of db.ciclos) if (o.anio > c.anio) { o.insc = o.insc || {}; if (o.insc[key] == null) o.insc[key] = c.insc[key]; }
}
/** Texto con los 4 importes posibles de una cuota. */
function preciosTramo(t, desc = 0) {
  const c = { t: Array.isArray(t) ? t : [t, t, t] };
  return tramoOpciones().map(o => `<span title="${esc(o.label)}">${o.key === 'rec' ? 'Desde el ' + (tramosOrd()[2].hasta + 1) : TRAMO_NOM[+o.key].replace('Cuota ', '')}: <strong>${money(precioTramo(c, o.key, desc).final)}</strong></span>`).join(' · ');
}

/* ---------- Ciclos lectivos e inscripción ---------- */
const ciclosOrd = () => [...db.ciclos].sort((a, b) => a.anio - b.anio);
const ciclo = anio => db.ciclos.find(c => c.anio === +anio);
const cicloDe = (f = hoy()) => { const m = f.slice(0, 7), C = ciclosOrd(); let r = C[0]; for (const c of C) if (c.desde <= m) r = c; return r; };
const cicloActual = () => cicloDe(hoy());
function precioInscCiclo(a, anio) {
  const c = ciclo(anio); if (!c) return 0;
  const gs = schoolGroups(a);
  if (gs.length) return Math.max(0, ...gs.map(g => +c.insc?.[g.id] || 0));
  if (a.acad) return +c.insc?.[a.acad] || 0;
  return +c.insc?.sg || 0;
}
/** Estado de la inscripción de un alumno en un ciclo lectivo. */
function inscInfo(a, anio = cicloActual().anio) {
  const r = (a.inscs || {})[anio] || null, modo = r ? +r.pagos || 1 : 1;
  const total = r ? +r.total || 0 : precioInscCiclo(a, anio), pagos = ix().inscPagos[a.id + '|' + anio] || [];
  const pagado = (+r?.previo || 0) + sum(pagos, p => p.monto), saldo = Math.max(0, total - pagado);
  const primera = pagos.length ? pagos.map(p => p.fecha).sort()[0] : (+r?.previo ? (r.previoFecha || a.fechaInscripcion || '') : '');
  const vence = modo === 2 && pagado > 0 && saldo > 0 && primera ? addMonth(primera.slice(0, 7), 1) : null;
  return { anio: +anio, registrada: !!r, modo, total, pagos, pagado, saldo, primera, vence };
}
const inscSaldo = (a, anio) => inscInfo(a, anio).saldo;
function inscSugerido(a, anio, modo) {
  const i = inscInfo(a, anio), m = modo || i.modo;
  if (m === 2 && i.pagado < i.total / 2 - 1) return Math.round(i.total / 2 - i.pagado);
  return i.saldo;
}
function inscEstado(a, anio) {
  const i = inscInfo(a, anio), y = i.anio; if (!i.total) return badge(`${y}: —`);
  if (i.saldo === 0) return badge(`${y} pagada`, 'ok');
  if (i.vence) return mesTrabajo() > i.vence ? badge(`${y}: 2do pago atrasado · ${money(i.saldo)}`, 'err') : badge(`${y}: 1er pago ${fmtDate(i.primera)} · 2do en ${MESES[+i.vence.slice(5) - 1]}`, 'warn');
  if (i.pagado) return badge(`${y}: pagó ${money(i.pagado)} · falta ${money(i.saldo)}`, 'warn');
  return badge(`${y}: debe ${money(i.total)}${i.modo === 2 ? ' (2 pagos)' : ''}`, 'err');
}
/** Estado de la inscripción del próximo ciclo (si ya se puede cobrar por anticipado). */
function proxCicloBadge(a) {
  const prox = ciclosOrd().find(c => c.anio > cicloActual().anio && c.inscAbierta); if (!prox || !activo(a)) return '';
  const i = inscInfo(a, prox.anio); if (!i.total) return '';
  return '<br>' + (i.saldo === 0 ? badge(`${prox.anio} pagada`, 'ok') : i.pagado ? badge(`${prox.anio}: falta ${money(i.saldo)}`, 'warn') : `<span class="small muted">${prox.anio}: sin pagar</span>`);
}
/** Ciclos de inscripción que se le pueden cobrar a un alumno en la fecha de trabajo. */
function ciclosACobrar(a) {
  const act = cicloActual().anio, out = [];
  for (const c of ciclosOrd()) {
    const i = inscInfo(a, c.anio);
    if (!i.total || !i.saldo) continue;
    if (c.anio < act && i.registrada) out.push({ c, i, tipo: 'anterior' });
    else if (c.anio === act && activo(a)) out.push({ c, i, tipo: 'actual' });
    else if (c.anio > act && c.inscAbierta && activo(a)) out.push({ c, i, tipo: 'proximo' });
  }
  return out;
}

/* ---------- Cuotas ---------- */
function cuotasDelMes(mes, tipo = '') {
  const out = [];
  for (const a of db.alumnos) {
    if (tipo === 'school' && !schoolGroups(a).length) continue;
    if (tipo === 'academy' && !a.acad) continue;
    if (tipo === 'sg' && !(sinGrupo(a) && a.planSG)) continue;
    const pago = pagoDe(a.id, mes), base = cuotaMes(a, mes);
    if (pago || (enMes(a, mes) && base > 0)) out.push({ a, pago, monto: pago ? pago.monto : esperado(a, mes) });
  }
  return out;
}
function deudaAlumno(a) {
  if (!activo(a)) return [];
  const ins = (a.fechaInscripcion || thisMonth()).slice(0, 7);
  const desde = ins > db.config.inicioControl ? ins : db.config.inicioControl;
  return monthsBetween(desde, thisMonth()).filter(m => cuotaMes(a, m) > 0 && !pagoDe(a.id, m)).map(m => ({ mes: m, monto: esperado(a, m) }));
}
function detallePago(p) {
  if (p.historico) return 'Pago anterior (cargado en “Ponerse al día”)';
  const m = movById(p.movId);
  return [fmtDate(p.fecha), p.medio, m && compTxt(m), p.tramo, p.recargo ? `recargo ${p.recargoPct}%: ${money(p.recargo)}` : '', +p.desc ? `desc. ${pctTxt(-p.desc)}` : '',p.paqueteId ? (plan(p.planId)?.nombre || 'Plan') : '', m?.recep ? `atendió ${m.recep}` : ''].filter(Boolean).map(esc).join(' · ');
}

/* ---------- Caja ---------- */
const cajaDe = dia => db.cajas.find(c => c.dia === dia);
const movsDia = dia => db.movs.filter(m => m.dia === dia);
function resumenCaja(dia) {
  const c = cajaDe(dia), ms = movsDia(dia).filter(m => !m.anulado);
  const ef = ms.filter(m => m.medio === 'Efectivo');
  const ingresosEf = sum(ef.filter(m => m.monto > 0), m => m.monto), egresos = -sum(ef.filter(m => m.monto < 0), m => m.monto);
  const inicial = c ? +c.inicial || 0 : 0;
  return { c, ms, inicial, ingresosEf, egresos, esperado: inicial + ingresosEf - egresos, mp: sum(ms.filter(m => m.medio === 'Mercado Pago'), m => m.monto), tr: sum(ms.filter(m => m.medio === 'Transferencia'), m => m.monto), total: sum(ms.filter(m => m.monto > 0), m => m.monto) };
}
const compTxt = m => m.medio === 'Efectivo' ? (m.comp?.nro ? `Comp. Nº ${m.comp.nro}` : (m.comp?.migrado ? 'Sistema anterior' : '')) : (m.comp?.ult4 ? `${m.comp.wa ? 'WhatsApp ✓ · ' : ''}···${m.comp.ult4}` : (m.comp?.migrado ? 'Sistema anterior' : ''));
function needRecep() {
  if (!db.config.recepcionistas.length) { toast('Primero cargá los nombres de recepción en Configuración', 'err'); location.hash = 'config'; return false; }
  if (!recep || !db.config.recepcionistas.includes(recep)) { toast('Elegí quién está atendiendo (arriba a la izquierda)', 'err'); $('#recepSel')?.focus(); return false; }
  return true;
}
const esRetro = () => hoy() !== todayISO();
function withCaja(fn) {
  if (!needRecep()) return;
  const d = hoy(), c = cajaDe(d), cual = esRetro() ? `del ${fmtDate(d)}` : 'de hoy';
  if (c && !c.cerrada) return fn();
  if (c && c.cerrada) { if (!confirm(`La caja ${cual} ya está cerrada. ¿Reabrirla para registrar este movimiento?\n(Después hay que volver a cerrarla.)`)) return; c.cerrada = false; c.reabierta = (c.reabierta || 0) + 1; save(); render(); return fn(); }
  abrirCajaForm(fn);
}
function abrirCajaForm(next) {
  if (!needRecep()) return;
  const d = hoy(), retro = esRetro();
  const ult = [...db.cajas].filter(c => c.cerrada && c.dia < d).sort((a, b) => b.dia.localeCompare(a.dia))[0];
  modal(retro ? `Abrir la caja del ${fmtDate(d)}` : 'Abrir la caja de hoy', `${retro ? `<div class="banner retro-b"><span>Estás cargando una caja de un día anterior (${DIAS[diaSemana(d)]} ${fmtDate(d)}). Los movimientos quedan registrados en ese día, no en la caja de hoy.</span></div>` : ''}
    <p style="margin-top:0">Efectivo con el que empezó la caja ${retro ? 'ese día' : 'hoy'}, ${fmtDate(d)}.</p>
    <div class="fgrid">${field('Efectivo inicial en caja ($)', `<input name="inicial" type="number" min="0" required value="${ult ? ult.contado : (retro ? 0 : '')}" class="big">`, 'span2')}</div>
    ${ult ? `<p class="small muted">Sugerido: lo contado al cerrar el ${fmtDate(ult.dia)}.</p>` : ''}<p class="small muted">Abre: <strong>${esc(recep)}</strong></p>`, {
    submit: 'Abrir caja', after: next,
    onSubmit: v => { db.cajas.push({ dia: d, inicial: +v('inicial') || 0, abre: recep, abreTs: new Date().toISOString(), cerrada: false, retro: retro || undefined }); toast(`Caja del ${fmtDate(d)} abierta`); }
  });
}
function registrarMov({ area, concepto, alumnoId = null, persona = '', items = [], monto, medio, comp = {}, dia = null, migracion = false }) {
  const now = new Date(), d = dia || hoy(), retro = d !== todayISO();
  const m = { id: uid(), ts: now.toISOString(), dia: d, hora: retro ? '—' : `${pad(now.getHours())}:${pad(now.getMinutes())}`, area, concepto, alumnoId, persona: persona || nombreCompleto(alumno(alumnoId)), items, monto: Math.round(monto), medio, comp, recep, anulado: null };
  if (retro) m.retro = { cargado: now.toISOString(), ...(migracion ? { migracion: true } : {}) };
  db.movs.push(m);
  marcarAccion(`${monto < 0 ? 'Egreso' : 'Cobro'} ${money(Math.abs(monto))} · ${concepto}${m.persona ? ' (' + m.persona + ')' : ''}`);
  return m;
}
function cobroModal({ titulo = 'Cobrar', area, concepto, persona = '', alumnoId = null, items, total, medios = M_BASIC, editable = false, apply, after }) {
  withCaja(() => {
    modal(titulo, `
      ${esRetro() ? `<div class="banner retro-b"><span>Carga retroactiva: se registra en la caja del <strong>${DIAS[diaSemana(hoy())]} ${fmtDate(hoy())}</strong>.</span></div>` : ''}
      <p style="margin-top:0"><strong>${esc(persona || nombreCompleto(alumno(alumnoId)) || '')}</strong> <span class="muted">· ${esc(AREAS[area])}</span></p>
      <div class="cobro-items">${items.map(i => `<div class="ci"><span>${esc(i.txt)}</span><strong>${money(i.monto)}</strong></div>`).join('')}</div>
      <div class="cobro-total"><span>Total a cobrar</span>${editable ? `<input name="total" type="number" min="1" required value="${Math.round(total)}" class="big">` : `<strong>${money(total)}</strong>`}</div>
      <div class="field"><span>Medio de pago</span><div class="seg">${medios.map((m, i) => `<label><input type="radio" name="medio" value="${m}" ${i === 0 ? 'checked' : ''}><span>${m}</span></label>`).join('')}</div></div>
      <div class="comp comp-ef"><div class="fgrid">${field('Nº del comprobante entregado', `<input name="nro" value="${db.config.proxRecibo || 1}">`)}<label class="field chk"><input type="checkbox" name="imprimir"> Imprimir comprobante</label></div></div>
      <div class="comp comp-dig"><div class="fgrid"><label class="field chk spanall"><input type="checkbox" name="wa"> Recibí el comprobante por WhatsApp</label>${field('Últimos 4 dígitos de la transacción', `<input name="ult4" maxlength="4" inputmode="numeric" placeholder="1234" autocomplete="off">`)}</div></div>
      <p class="small muted">Atiende: <strong>${esc(recep)}</strong></p>`, {
      submit: 'Confirmar cobro', after,
      onInput: f => { const ef = f.elements.medio.value === 'Efectivo'; $('.comp-ef', f).hidden = !ef; $('.comp-dig', f).hidden = ef; },
      onSubmit: (v, fd) => {
        const medio = v('medio'), comp = {};
        if (medio === 'Efectivo') { comp.nro = v('nro'); if (!comp.nro) { toast('Anotá el número del comprobante entregado', 'err'); return false; } }
        else {
          if (!fd.get('wa')) { toast('Confirmá que recibiste el comprobante por WhatsApp', 'err'); return false; }
          if (!/^\d{4}$/.test(v('ult4'))) { toast('Ingresá los últimos 4 dígitos de la transacción', 'err'); return false; }
          comp.wa = true; comp.ult4 = v('ult4');
        }
        const t = editable ? Math.round(+v('total') || 0) : Math.round(total);
        if (t <= 0) { toast('El monto tiene que ser mayor a 0', 'err'); return false; }
        if (editable && items.length === 1) items[0].monto = t;
        const mov = registrarMov({ area, concepto, alumnoId, persona, items, monto: t, medio, comp });
        if (medio === 'Efectivo' && /^\d+$/.test(comp.nro)) db.config.proxRecibo = Math.max(+db.config.proxRecibo || 1, +comp.nro + 1);
        if (apply) apply(mov, t);
        toast(`Cobrado ${money(t)} · ${medio}`);
        if (fd.get('imprimir')) setTimeout(() => imprimirRecibo(mov), 60);
      }
    });
  });
}
const PRINT_CSS = 'body{font:13px system-ui,sans-serif;padding:20px;color:#222}h2{margin:0 0 4px;color:#84166c}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #aaa;padding:6px;text-align:left}th{background:#f6e6f1}.m{color:#666;font-size:12px}';
function ventana(titulo, html) {
  const w = window.open('', '_blank', 'width=820,height=900');
  if (!w) { toast('No se pudo abrir la ventana de impresión', 'err'); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${PRINT_CSS}</style></head><body>${html}<script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
}
function imprimirRecibo(m) {
  const its = m.items && m.items.length ? m.items : [{ txt: m.concepto, monto: m.monto }];
  ventana('Comprobante', `<div style="max-width:360px;margin:auto"><h2>Andrómeda Dance School</h2><div class="m">Comprobante de pago${m.comp?.nro ? ' Nº ' + esc(m.comp.nro) : ''}<br>${fmtDate(m.dia)} ${m.hora}</div>
    <p>Recibí de: <strong>${esc(m.persona || '—')}</strong></p>
    <table>${its.map(i => `<tr><td>${esc(i.txt)}</td><td style="text-align:right">${money(i.monto)}</td></tr>`).join('')}<tr><th>Total</th><th style="text-align:right">${money(m.monto)}</th></tr></table>
    <p>Medio de pago: ${esc(m.medio)}<br>Atendió: ${esc(m.recep)}</p></div>`);
}
function imprimirLista(titulo, sub, cols, rows, vacias = 0) {
  ventana(titulo, `<h2>${esc(titulo)}</h2><div class="m">${esc(sub)}</div><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}${Array.from({ length: vacias }, () => `<tr>${cols.map(() => '<td>&nbsp;</td>').join('')}</tr>`).join('')}</tbody></table>`);
}

/* ---------- Estado de la interfaz ---------- */
const ui = {
  fechaOp: '', cajaDia: todayISO(), cajaVista: 'dia', cajaMes: thisMonth(), tarSel: null,
  cobQ: '', cobAl: null, cobInit: null, cobSel: {}, cobDesc: '0', cobTramo: 'auto', cobInsc: {}, cobInscModo: {}, cobExtra: [], cobMonto: {},
  cpMes: addMonth(thisMonth(), -1), cpG: '', cpFecha: '', cp: {},
  mes: thisMonth(), cTipo: '', cGrupo: '', cEstado: '', cQ: '',
  adG: '', adDesde: addMonth(thisMonth(), -5),
  grupoCat: '', aQ: '', aGrupo: '', aEstado: 'activos', insTipo: 'grupo', acQ: '', acCat: '',
  clTab: 'asist', asFecha: todayISO(),
  tSel: null, compSel: null, cart: [],
  mSel: null, mFiltro: '', mGrupo: '', mQ: '',
  rPreset: 'mes', rDesde: thisMonth() + '-01', rHasta: todayISO(),
};

/* ---------- Componentes ---------- */
const head = (t, sub = '', actions = '') => `<header class="vhead"><div><h1>${t}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div><div class="vhead-actions">${actions}</div></header>`;
const kpi = (l, v, s = '', cls = '') => `<div class="kpi ${cls}"><span class="kpi-l">${l}</span><strong class="kpi-v">${v}</strong>${s ? `<span class="kpi-s">${s}</span>` : ''}</div>`;
const badge = (t, c = '') => `<span class="badge ${c}">${t}</span>`;
const catBadge = k => `<span class="cat cat-${k}">${CATS[k] || k}</span>`;
const empty = t => `<div class="empty">${t}</div>`;
const field = (l, input, cls = '') => `<label class="field ${cls}"><span>${l}</span>${input}</label>`;
const opts = (list, val) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('');
const select = (name, list, val, attrs = '') => `<select name="${name}" ${attrs}>${opts(list, val)}</select>`;
const uiSelect = (key, list, ph) => `<select id="f-${key}" data-ch="ui" data-key="${key}">${opts(ph == null ? list : [['', ph], ...list], ui[key])}</select>`;
const uiSearch = (key, ph) => `<input type="search" id="f-${key}" data-in="ui" data-key="${key}" value="${esc(ui[key])}" placeholder="${ph}" autocomplete="off">`;
const grupoOpts = div => gruposOrdenados(div).map(g => [g.id, `${CATS[g.categoria]} · ${g.nombre}`]);
const monthNav = key => `<div class="monthnav"><button class="btn sm" data-act="mes" data-key="${key}" data-n="-1" title="Mes anterior">‹</button><input type="month" id="f-${key}" data-ch="ui" data-key="${key}" value="${ui[key]}"><button class="btn sm" data-act="mes" data-key="${key}" data-n="1" title="Mes siguiente">›</button></div>`;
const chipsUi = (key, list, style = '') => `<div class="chips" style="${style}">${list.map(([v, l, n]) => `<button class="chip ${ui[key] === v ? 'on' : ''}" data-act="setui" data-key="${key}" data-val="${v}">${l}${n != null ? ` <span>${n}</span>` : ''}</button>`).join('')}</div>`;
const medioBadge = m => badge(m, m === 'Efectivo' ? 'ok' : m === 'Mercado Pago' ? 'mp' : 'brand');
const descBadge = a => +a.descuento ? ` <span class="tag" title="${esc(a.descMotivo || 'Descuento fijo')}">−${a.descuento}%</span>` : '';
function barra(n, cupo) {
  const p = cupo ? Math.min(100, Math.round(n / cupo * 100)) : 0;
  const cls = cupo && n >= cupo ? 'full' : p >= 80 ? 'mid' : '';
  return `<div class="bar-wrap"><div class="bar"><div class="bar-fill ${cls}" style="width:${cupo ? p : 100}%;${cupo ? '' : 'opacity:.25'}"></div></div><span class="small">${n}/${cupo || '∞'}</span></div>`;
}
function deudaBadge(a) {
  const d = deudaAlumno(a), i = inscInfo(a), s = i.vence && thisMonth() < i.vence ? 0 : i.saldo;
  if (!d.length && !s) return badge('Al día', 'ok');
  return badge(`Debe ${money(sum(d, x => x.monto) + s)}`, 'err');
}
function pie(data) {
  const ds = data.filter(d => d.v > 0), tot = sum(ds, d => d.v);
  if (!tot) return empty('Sin datos en este período.');
  let a = -Math.PI / 2; const R = 70, c = 80;
  const paths = ds.map(d => {
    const ang = d.v / tot * 2 * Math.PI;
    if (ang > 2 * Math.PI - 1e-6) return `<circle cx="${c}" cy="${c}" r="${R}" fill="${d.c}"/>`;
    const x1 = c + R * Math.cos(a), y1 = c + R * Math.sin(a); a += ang;
    const x2 = c + R * Math.cos(a), y2 = c + R * Math.sin(a);
    return `<path d="M${c},${c} L${x1.toFixed(2)},${y1.toFixed(2)} A${R},${R} 0 ${ang > Math.PI ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${d.c}" stroke="#fff" stroke-width="1.5"><title>${esc(d.l)}: ${money(d.v)}</title></path>`;
  }).join('');
  return `<div class="pie"><svg viewBox="0 0 160 160" width="160" height="160" role="img">${paths}</svg><div class="legend">${ds.map(d => `<div><i style="background:${d.c}"></i><span>${esc(d.l)}</span><strong>${money(d.v)}</strong><span class="muted">${Math.round(d.v / tot * 100)}%</span></div>`).join('')}</div></div>`;
}
function bars(data, fmt = money) {
  const ds = data.filter(d => d.v > 0); if (!ds.length) return empty('Sin datos en este período.');
  const max = Math.max(...ds.map(d => d.v));
  return `<div class="hbars">${ds.map(d => `<div class="hbar"><span>${esc(d.l)}</span><div class="hbar-t"><div style="width:${Math.max(2, d.v / max * 100)}%;background:${d.c || 'var(--brand)'}"></div></div><strong>${fmt(d.v)}</strong></div>`).join('')}</div>`;
}
function cols(data) {
  const max = Math.max(1, ...data.map(d => d.v));
  return `<div class="vcols">${data.map(d => `<div class="vcol" title="${esc(d.l)}: ${money(d.v)}"><div class="vcol-b" style="height:${d.v / max * 100}%"></div><span>${esc(d.s)}</span></div>`).join('')}</div>`;
}

/* ---------- Modal y avisos ---------- */
function modal(title, body, o = {}) {
  const dlg = $('#dlg');
  dlg.className = o.wide ? 'wide' : '';
  dlg.innerHTML = `<form class="modal" novalidate>
    <header><h3>${esc(title)}</h3><button type="button" class="icon" data-close title="Cerrar">✕</button></header>
    <div class="modal-body">${body}</div>
    ${o.onSubmit ? `<footer><button type="button" class="btn ghost" data-close>${o.cancel || 'Cancelar'}</button><button type="submit" class="btn primary">${o.submit || 'Guardar'}</button></footer>` : ''}
  </form>`;
  const f = $('form', dlg);
  f.onsubmit = e => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const fd = new FormData(f), v = k => String(fd.get(k) ?? '').trim();
    marcarAccion(o.accion || title);
    if (o.onSubmit(v, fd, f) === false) { accionActual = null; return; }
    dlg.close(); save({ sinDeshacer: !!o.sinDeshacer }); render();
    if (o.after) o.after();
  };
  if (o.onInput) { f.addEventListener('input', e => o.onInput(f, e)); f.addEventListener('change', e => o.onInput(f, e)); o.onInput(f, null); }
  $$('[data-close]', dlg).forEach(b => b.onclick = () => dlg.close());
  if (!dlg.open) dlg.showModal();
  const first = $('input.big, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select', $('.modal-body', dlg));
  if (first && o.onSubmit) first.focus();
}
function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3000);
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function csv(name, rows) {
  const s = rows.map(r => r.map(v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n');
  download(name, '﻿' + s, 'text/csv;charset=utf-8');
}
function irCobrar(aid) { ui.cobAl = aid; ui.cobInit = null; ui.cobQ = ''; if ($('#dlg').open) $('#dlg').close(); if (location.hash === '#cobrar') render(); else location.hash = 'cobrar'; }

/* =====================================================================
   CAJA DEL DÍA
   ===================================================================== */
function vCaja() {
  const hoyR = todayISO(), dia = ui.cajaDia || hoy(), esHoy = dia === hoyR, enTrabajo = dia === hoy();
  const vista = ui.cajaVista === 'mes' && esAdmin() ? 'mes' : 'dia';
  const tabs = esAdmin() ? chipsUi('cajaVista', [['dia', 'Caja por día'], ['mes', 'Resumen del mes']]) : '';
  const avisos = `${db.cajas.filter(x => !x.cerrada && x.dia < hoyR).map(x => `<div class="banner err-b"><span>La caja del ${fmtDate(x.dia)} quedó abierta sin cerrar.</span><button class="btn sm" data-act="cerrarCaja" data-dia="${x.dia}">Cerrarla</button></div>`).join('')}
  ${!db.config.recepcionistas.length ? `<div class="banner"><span>Cargá los nombres de las personas de recepción para empezar.</span><a class="btn sm" href="#config">Ir a Configuración</a></div>` : ''}`;
  if (vista === 'mes') return head('Caja · resumen del mes', 'Ingresos y movimientos de cualquier mes, día por día', `${monthNav('cajaMes')}<button class="btn" data-act="csvMovsMes">Exportar el mes (CSV)</button>`) + tabs + avisos + vCajaMes(ui.cajaMes);
  const r = resumenCaja(dia), c = r.c;
  const ms = movsDia(dia).sort((a, b) => b.ts.localeCompare(a.ts));
  let estado;
  if (!c) estado = enTrabajo ? `<div class="caja-estado off"><div><strong>La caja ${esHoy ? 'de hoy' : 'de este día'} todavía no está abierta.</strong><br><span class="small">Se pide abrirla con el primer cobro, o abrila ahora.</span></div><button class="btn primary" data-act="abrirCaja">Abrir caja</button></div>` : `<div class="caja-estado off"><div>No hay caja registrada este día.</div><button class="btn primary" data-act="trabajarEn" data-dia="${dia}">Cargar movimientos en este día</button></div>`;
  else if (!c.cerrada) estado = `<div class="caja-estado on"><div><strong>Caja abierta</strong> por ${esc(c.abre)}${c.retro ? ' (cargada después)' : ` a las ${new Date(c.abreTs).toTimeString().slice(0, 5)}`} con ${money(c.inicial)} de efectivo inicial${c.reabierta ? ' <span class="small">(reabierta)</span>' : ''}</div><button class="btn primary" data-act="cerrarCaja" data-dia="${dia}">Cerrar caja</button></div>`;
  else estado = `<div class="caja-estado done"><div><strong>Caja cerrada</strong> por ${esc(c.cierra)} · contado ${money(c.contado)} · ${c.diferencia === 0 ? 'sin diferencia ✓' : `<span style="color:var(--err)">diferencia ${c.diferencia > 0 ? '+' : ''}${money(c.diferencia)}</span>`}${c.notas ? ` · “${esc(c.notas)}”` : ''}</div><button class="btn sm" data-act="reabrirCaja" data-dia="${dia}">Reabrir</button></div>`;
  const porArea = Object.keys(AREAS).map(k => {
    const x = r.ms.filter(m => m.area === k); if (!x.length) return '';
    const s = med => sum(x.filter(m => m.medio === med), m => m.monto);
    return `<tr><td>${AREAS[k]}</td><td class="r">${money(s('Efectivo'))}</td><td class="r">${money(s('Mercado Pago'))}</td><td class="r">${money(s('Transferencia'))}</td><td class="r"><strong>${money(sum(x, m => m.monto))}</strong></td></tr>`;
  }).join('');
  const hist = [...db.cajas].sort((a, b) => b.dia.localeCompare(a.dia)).slice(0, 31);
  return `${head(esHoy ? 'Caja del día' : `Caja del ${DIAS[diaSemana(dia)]} ${fmtDate(dia)}`, esHoy ? `${DIAS[diaSemana(hoyR)]} ${fmtDate(hoyR)}${recep ? ` · atiende ${esc(recep)}` : ''}` : (enTrabajo ? 'Estás cargando movimientos en este día' : 'Día anterior'), `<div class="monthnav"><button class="btn sm" data-act="cajaDiaNav" data-n="-1" title="Día anterior">‹</button><input type="date" id="f-cajaDia" data-ch="ui" data-key="cajaDia" value="${dia}" max="${hoyR}"><button class="btn sm" data-act="cajaDiaNav" data-n="1" title="Día siguiente">›</button></div>${esHoy ? '' : `<button class="btn" data-act="setui" data-key="cajaDia" data-val="${hoyR}">Volver a hoy</button>`}${!enTrabajo ? `<button class="btn" data-act="trabajarEn" data-dia="${dia}">Cargar movimientos en este día</button>` : ''}<button class="btn" data-act="csvMovs" data-dia="${dia}">Exportar (CSV)</button>`)}
  ${tabs}${avisos}
  ${estado}
  <div class="kpis">
    ${kpi('Efectivo · tiene que coincidir con la caja física', money(r.esperado), `Inicial ${money(r.inicial)} + cobros ${money(r.ingresosEf)} − egresos ${money(r.egresos)}`, 'acc')}
    ${kpi('Mercado Pago', money(r.mp), `${r.ms.filter(m => m.medio === 'Mercado Pago').length} cobro(s)`, 'mpk')}
    ${r.tr ? kpi('Transferencias', money(r.tr), `${r.ms.filter(m => m.medio === 'Transferencia').length} cobro(s)`) : ''}
    ${kpi('Total cobrado en el día', money(r.total), `${r.ms.filter(m => m.monto > 0).length} cobro(s) · ${ms.filter(m => m.anulado).length} anulado(s)`, 'ok')}
  </div>
  ${enTrabajo ? `<div class="qa">
    <a class="qa-b" href="#cobrar"><strong>Cuota / inscripción</strong><span>Dance School y Academy</span></a>
    <a class="qa-b" href="#clases"><strong>Clases abiertas y box</strong><span>Asistencia y clase suelta</span></a>
    <a class="qa-b" href="#talleres"><strong>Talleres y workshops</strong><span>Inscribir y cobrar</span></a>
    <a class="qa-b" href="#competencias"><strong>Competencias</strong><span>Inscripción y traslado</span></a>
    <a class="qa-b" href="#almacen"><strong>Almacén</strong><span>Registrar una venta</span></a>
    <button class="qa-b out" data-act="egreso"><strong>Egreso / retiro</strong><span>Sale efectivo de la caja</span></button>
  </div>` : ''}
  ${porArea ? `<section class="card"><div class="card-h"><h3>Resumen por sector</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sector</th><th class="r">Efectivo</th><th class="r">Mercado Pago</th><th class="r">Transferencia</th><th class="r">Total</th></tr></thead><tbody>${porArea}</tbody></table></div></section>` : ''}
  <section class="card"><div class="card-h"><h3>Movimientos ${esHoy ? 'de hoy' : 'del día'} <span class="muted small">(${ms.length})</span></h3></div>
    ${ms.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Hora</th><th>Atendió</th><th>Sector</th><th>Detalle</th><th>Medio</th><th>Comprobante</th><th class="r">Monto</th><th></th></tr></thead><tbody>
      ${ms.map(m => `<tr class="${m.anulado ? 'anul' : ''}"><td>${m.hora}${m.retro ? `<br><span class="tag tag-or" title="Cargado el ${fmtDate(m.retro.cargado.slice(0, 10))}">cargado después</span>` : ''}</td><td>${esc(m.recep)}</td><td class="small">${AREAS[m.area] || m.area}</td>
        <td><strong>${esc(m.persona || '')}</strong>${m.persona ? '<br>' : ''}<span class="small">${esc(m.concepto)}</span>${m.anulado ? `<br><span class="small" style="color:var(--err)">ANULADO · ${esc(m.anulado.motivo)} (${esc(m.anulado.recep)})</span>` : ''}${(m.ediciones || []).length ? `<br><span class="small muted" title="${esc(m.ediciones.map(e => `${fmtDate(e.ts.slice(0, 10))} ${e.recep}: ${e.motivo}`).join('\n'))}">✎ corregido ${m.ediciones.length} vez/veces</span>` : ''}</td>
        <td>${medioBadge(m.medio)}</td><td class="small">${esc(compTxt(m))}</td><td class="r"><strong>${money(m.monto)}</strong></td>
        <td class="actions">${m.monto > 0 ? `<button class="lnk" data-act="recibo" data-id="${m.id}">Comprobante</button>` : ''}${m.anulado ? '' : `<button class="lnk" data-act="movEditar" data-id="${m.id}">Corregir</button><button class="lnk del" data-act="anularMov" data-id="${m.id}">Anular</button>`}</td></tr>`).join('')}
    </tbody></table></div>` : empty('No hay movimientos en este día.')}
  </section>
  ${esAdmin() ? `<section class="card"><div class="card-h"><h3>Historial de cajas</h3></div>
    ${hist.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Día</th><th>Abrió</th><th class="r">Inicial</th><th class="r">Cobros efectivo</th><th class="r">Egresos</th><th class="r">Debía haber</th><th class="r">Contado</th><th class="r">Diferencia</th><th class="r">Mercado Pago</th><th>Cerró</th></tr></thead><tbody>
      ${hist.map(x => { const s = resumenCaja(x.dia); return `<tr><td><a href="#" data-act="setui" data-key="cajaDia" data-val="${x.dia}">${fmtDate(x.dia)}</a></td><td>${esc(x.abre)}</td><td class="r">${money(x.inicial)}</td><td class="r">${money(s.ingresosEf)}</td><td class="r">${money(s.egresos)}</td><td class="r">${money(s.esperado)}</td><td class="r">${x.cerrada ? money(x.contado) : '—'}</td><td class="r">${x.cerrada ? (x.contado - s.esperado === 0 ? badge('0', 'ok') : badge((x.contado - s.esperado > 0 ? '+' : '') + money(x.contado - s.esperado), 'err')) : badge('Abierta', 'warn')}</td><td class="r">${money(s.mp)}</td><td>${esc(x.cierra || '')}</td></tr>`; }).join('')}
    </tbody></table></div>` : empty('Todavía no se abrió ninguna caja.')}
  </section>` : ''}`;
}
/** Resumen de caja de un mes completo, día por día (los días sin caja también se pueden completar). */
function vCajaMes(mes) {
  if (!esAdmin()) return bloqueado('Caja · resumen del mes', 'El resumen de caja del mes');
  const [y, mo] = mes.split('-').map(Number), ult = new Date(y, mo, 0).getDate(), hoyR = todayISO();
  const dias = Array.from({ length: ult }, (_, i) => `${mes}-${pad(i + 1)}`).filter(d => d <= hoyR);
  const filas = dias.map(d => ({ d, r: resumenCaja(d) })).filter(x => x.r.c || x.r.ms.length || diaSemana(x.d) !== 0);
  const ms = db.movs.filter(m => m.dia.startsWith(mes) && !m.anulado), ing = ms.filter(m => m.monto > 0);
  const s = med => sum(ing.filter(m => m.medio === med), m => m.monto);
  const porArea = Object.keys(AREAS).filter(k => k !== 'egreso').map(k => ({ l: AREAS[k], v: sum(ing.filter(m => m.area === k), m => m.monto), c: AREA_COL[k] }));
  return `<div class="kpis">
    ${kpi(`Cobrado en ${fmtMonth(mes)}`, money(sum(ing, m => m.monto)), `${ing.length} cobro(s)`, 'acc')}
    ${kpi('Efectivo', money(s('Efectivo')), `Egresos: ${money(-sum(ms.filter(m => m.monto < 0), m => m.monto))}`, 'ok')}
    ${kpi('Mercado Pago', money(s('Mercado Pago')), s('Transferencia') ? `Transferencias: ${money(s('Transferencia'))}` : '', 'mpk')}
    ${kpi('Cajas del mes', `${filas.filter(x => x.r.c?.cerrada).length} cerradas`, `${filas.filter(x => x.r.c && !x.r.c.cerrada).length} abiertas · ${filas.filter(x => !x.r.c && !x.r.ms.length).length} días sin movimientos`)}
  </div>
  <section class="card"><div class="card-h"><h3>Por sector</h3></div>${bars(porArea)}</section>
  <section class="card"><div class="card-h"><h3>Día por día</h3><span class="small muted">Tocá un día para ver o completar su caja</span></div>
    ${filas.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Día</th><th>Estado</th><th class="r">Efectivo</th><th class="r">Mercado Pago</th><th class="r">Transf.</th><th class="r">Egresos</th><th class="r">Total cobrado</th><th></th></tr></thead><tbody>
      ${filas.slice().reverse().map(({ d, r }) => `<tr><td><a href="#" data-act="verDia" data-dia="${d}">${DIAS[diaSemana(d)].slice(0, 3)} ${fmtDate(d)}</a></td>
        <td>${!r.c ? (r.ms.length ? badge('Sin abrir', 'warn') : '<span class="muted small">Sin caja</span>') : r.c.cerrada ? badge('Cerrada', 'ok') : badge('Abierta', 'warn')}</td>
        <td class="r">${money(r.ingresosEf)}</td><td class="r">${money(r.mp)}</td><td class="r">${money(r.tr)}</td><td class="r">${money(r.egresos)}</td><td class="r"><strong>${money(r.total)}</strong></td>
        <td class="actions"><button class="lnk" data-act="verDia" data-dia="${d}">Ver</button><button class="lnk" data-act="trabajarEn" data-dia="${d}">Cargar en este día</button></td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="2">Total del mes</td><td class="r">${money(s('Efectivo'))}</td><td class="r">${money(s('Mercado Pago'))}</td><td class="r">${money(s('Transferencia'))}</td><td class="r">${money(-sum(ms.filter(m => m.monto < 0), m => m.monto))}</td><td class="r">${money(sum(ing, m => m.monto))}</td><td></td></tr></tfoot></table></div>` : empty('Este mes todavía no empezó.')}
  </section>`;
}
/** Corregir un movimiento ya registrado (queda el historial de la corrección). */
function movEditarForm(m) {
  if (!m || m.anulado || !needRecep()) return;
  const unico = (m.items || []).length <= 1, abs = Math.abs(m.monto), medios = m.monto < 0 ? ['Efectivo'] : M_ALL;
  modal('Corregir movimiento', `<p style="margin-top:0"><strong>${esc(m.persona || AREAS[m.area])}</strong> · ${esc(m.concepto)}</p>
    <div class="fgrid">
      ${field('Fecha (día de caja)', `<input name="dia" type="date" required value="${m.dia}" max="${todayISO()}">`)}
      ${field('Medio de pago', select('medio', medios.map(x => [x, x]), m.medio))}
      ${field(unico ? 'Monto ($)' : 'Monto (tiene varios conceptos: se corrige anulando y cobrando de nuevo)', `<input name="monto" type="number" min="1" value="${abs}" ${unico ? '' : 'disabled'}>`)}
      ${field('Nº de comprobante (efectivo)', `<input name="nro" value="${esc(m.comp?.nro || '')}">`)}
      ${field('Últimos 4 dígitos (Mercado Pago / transferencia)', `<input name="ult4" maxlength="4" value="${esc(m.comp?.ult4 || '')}">`)}
      ${field('Motivo de la corrección *', `<input name="motivo" required placeholder="Ej: se cargó con el medio equivocado">`, 'span2')}
    </div><p class="small muted">Queda registrado quién hizo la corrección y qué valores tenía antes. Corrige: <strong>${esc(recep)}</strong></p>`, {
    submit: 'Guardar corrección',
    onSubmit: (v) => {
      if (!v('motivo')) { toast('Escribí el motivo de la corrección', 'err'); return false; }
      const medio = v('medio'), nuevoDia = v('dia'), monto = unico ? Math.round(+v('monto') || 0) : abs;
      if (monto <= 0) { toast('El monto tiene que ser mayor a 0', 'err'); return false; }
      if (medio !== 'Efectivo' && v('ult4') && !/^\d{4}$/.test(v('ult4'))) { toast('Los últimos dígitos tienen que ser 4 números', 'err'); return false; }
      const destino = cajaDe(nuevoDia);
      if (nuevoDia !== m.dia && destino?.cerrada && !confirm(`La caja del ${fmtDate(nuevoDia)} está cerrada; el movimiento va a cambiar su resultado. ¿Seguir?`)) return false;
      if (cajaDe(m.dia)?.cerrada && !confirm(`La caja del ${fmtDate(m.dia)} está cerrada; la corrección cambia su resultado. ¿Seguir?`)) return false;
      const antes = { dia: m.dia, medio: m.medio, monto: m.monto, comp: { ...m.comp } };
      m.dia = nuevoDia; m.medio = medio; m.monto = m.monto < 0 ? -monto : monto;
      m.comp = medio === 'Efectivo' ? { nro: v('nro') } : { wa: true, ult4: v('ult4') };
      if (unico && m.items?.[0]) m.items[0].monto = m.monto;
      (m.ediciones = m.ediciones || []).push({ ts: new Date().toISOString(), recep, motivo: v('motivo'), antes });
      for (const p of db.pagos.filter(p => p.movId === m.id)) { p.fecha = m.dia; p.medio = m.medio; if (unico) p.monto = m.monto; }
      toast('Movimiento corregido');
    }
  });
}
const contar = f => DENOM.reduce((s, v) => s + v * (+f.elements['d' + v].value || 0), 0) + (+f.elements.dOtros.value || 0);
function cierreForm(dia) {
  if (!needRecep()) return;
  const c = cajaDe(dia); if (!c) return;
  const r = resumenCaja(dia);
  modal(`Cerrar la caja del ${fmtDate(dia)}`, `
    <div class="kpis">${kpi('Efectivo que tiene que haber', money(r.esperado), `Inicial ${money(r.inicial)} + cobros ${money(r.ingresosEf)} − egresos ${money(r.egresos)}`, 'acc')}${kpi('Mercado Pago del día', money(r.mp), 'Verificá que coincida con la cuenta', 'mpk')}${r.tr ? kpi('Transferencias', money(r.tr)) : ''}</div>
    <h4 class="sub">Contá el efectivo de la caja</h4>
    <div class="denoms">${DENOM.map(v => `<label><span>$ ${v.toLocaleString('es-AR')}</span><input type="number" min="0" name="d${v}" class="num" placeholder="0"></label>`).join('')}<label><span>Monedas / otros ($)</span><input type="number" min="0" name="dOtros" class="num" placeholder="0"></label></div>
    <div id="arqueo"></div>
    ${field('Observaciones', `<textarea name="notas" rows="2" placeholder="Opcional"></textarea>`)}
    <p class="small muted">Cierra: <strong>${esc(recep)}</strong></p>`, {
    submit: 'Cerrar caja', wide: true,
    onInput: f => {
      const t = contar(f), dif = t - r.esperado;
      $('#arqueo').innerHTML = `<div class="arq"><div><span>Contado</span><strong>${money(t)}</strong></div><div><span>Según el sistema</span><strong>${money(r.esperado)}</strong></div><div class="${dif === 0 ? 'ok' : 'err'}"><span>Diferencia</span><strong>${dif > 0 ? '+' : ''}${money(dif)}</strong></div></div>${dif === 0 ? '<p class="small" style="color:var(--ok);margin:6px 0 0">La caja cierra justa.</p>' : `<p class="small" style="color:var(--err);margin:6px 0 0">${dif > 0 ? 'Sobra' : 'Falta'} ${money(Math.abs(dif))}. Revisá los movimientos antes de cerrar.</p>`}`;
    },
    onSubmit: (v, fd, f) => {
      const t = contar(f), dif = t - r.esperado;
      if (dif !== 0 && !confirm(`Hay una diferencia de ${money(dif)}. ¿Cerrar la caja igual?`)) return false;
      Object.assign(c, { cerrada: true, cierra: recep, cierreTs: new Date().toISOString(), contado: t, diferencia: dif, esperado: r.esperado, notas: v('notas') });
      toast('Caja cerrada');
    }
  });
}
function egresoForm() {
  withCaja(() => modal('Egreso o retiro de efectivo', `<div class="fgrid">
      ${field('Motivo', `<input name="concepto" required placeholder="Ej: artículos de limpieza, retiro…">`, 'span2')}
      ${field('Monto ($)', `<input name="monto" type="number" min="1" required class="big">`)}
    </div><p class="small muted">Se descuenta del efectivo de la caja. Registra: <strong>${esc(recep)}</strong></p>`, {
    submit: 'Registrar egreso',
    onSubmit: v => {
      const n = Math.round(+v('monto') || 0); if (n <= 0) { toast('Indicá el monto', 'err'); return false; }
      registrarMov({ area: 'egreso', concepto: v('concepto'), items: [{ tipo: 'egreso', txt: v('concepto'), monto: -n }], monto: -n, medio: 'Efectivo' });
      toast('Egreso registrado');
    }
  }));
}

/* =====================================================================
   COBRAR (cuota mensual + inscripción)
   ===================================================================== */
function pendCuotas(a) {
  const cur = mesTrabajo(), ins = (a.fechaInscripcion || cur).slice(0, 7);
  let desde = ins > db.config.inicioControl ? ins : db.config.inicioControl;
  if (desde > addMonth(cur, 2)) desde = addMonth(cur, 2);
  const meses = new Set(monthsBetween(desde, addMonth(cur, 2)));
  if (ui.cobAl === a.id) (ui.cobExtra || []).forEach(m => meses.add(m));   // meses agregados a mano (ej. octubre del sistema anterior)
  return [...meses].sort().filter(m => !pagoDe(a.id, m) && cuotaMes(a, m) > 0).map(m => ({ key: 'c|' + m, m, comp: composicion(a, m) }));
}
function initCobro(a) {
  ui.cobSel = {}; ui.cobInit = a.id; ui.cobDesc = String(+a.descuento || 0); ui.cobTramo = 'auto'; ui.cobInsc = {}; ui.cobInscModo = {}; ui.cobExtra = []; ui.cobMonto = {};
  const cur = mesTrabajo();
  for (const it of pendCuotas(a)) if (it.m <= cur) ui.cobSel[it.key] = true;
  for (const { c, i, tipo } of ciclosACobrar(a)) {
    if (tipo !== 'proximo' && (!i.vence || cur >= i.vence)) ui.cobSel['i|' + c.anio] = true;
    ui.cobInscModo[c.anio] = String(i.modo);
    ui.cobInsc[c.anio] = String(inscSugerido(a, c.anio));
  }
}
function cobroCalc(a) {
  const desc = Math.min(100, Math.max(0, +ui.cobDesc || 0)), O = tramoOpciones();
  const pend = pendCuotas(a).map(it => {
    const tr = ui.cobTramo === 'auto' ? tramoDe(it.m) : O.find(o => o.key === ui.cobTramo) || tramoDe(it.m);
    const pr = precioTramo(it.comp, tr.key, desc), man = (ui.cobMonto || {})[it.key];
    const manual = man != null && man !== '' && Math.round(+man) !== pr.final;
    return { ...it, tr, pr, base: pr.normal, calculado: pr.final, manual, monto: manual ? Math.max(0, Math.round(+man)) : pr.final };
  });
  const sel = pend.filter(it => ui.cobSel[it.key]);
  const inscs = ciclosACobrar(a).map(x => {
    const modo = +(ui.cobInscModo[x.c.anio] || x.i.modo), monto = Math.min(x.i.saldo, Math.max(0, Math.round(+(ui.cobInsc[x.c.anio] ?? inscSugerido(a, x.c.anio, modo)) || 0)));
    return { ...x, modo, monto, on: !!ui.cobSel['i|' + x.c.anio] };
  });
  const inscSel = inscs.filter(x => x.on && x.monto > 0);
  return { desc, pend, sel, inscs, inscSel, total: sum(sel, it => it.monto) + sum(inscSel, x => x.monto) };
}
function vCobrar() {
  const a = alumno(ui.cobAl);
  let res = [];
  if (ui.cobQ) { const q = norm(ui.cobQ); res = db.alumnos.filter(x => activo(x) && norm(`${x.nombre} ${x.apellido} ${x.apellido} ${x.nombre} ${x.dni}`).includes(q)).sort(byName).slice(0, 8); }
  const buscador = `<section class="card"><div class="search-big">${uiSearch('cobQ', '🔍  Buscá al alumno por nombre, apellido o DNI…')}</div>
    ${ui.cobQ ? (res.length ? `<div class="results">${res.map(x => `<button class="result" data-act="cobElegir" data-id="${x.id}"><span><strong>${esc(nombreAl(x))}</strong><br><span class="small">${etiquetasAlumno(x)}</span></span>${deudaBadge(x)}</button>`).join('')}</div>` : `<p class="muted small">No se encontró a nadie. Si es nuevo, <a href="#alumnos">inscribilo acá</a>.</p>`) : ''}</section>`;
  const titulo = head('Cobrar', esRetro() ? `Cuota mensual e inscripción · <strong>fecha de pago ${fmtDate(hoy())}</strong>` : 'Cuota mensual e inscripción');
  if (!a) return titulo + buscador + (db.alumnos.length ? '' : empty('Todavía no hay alumnos. Inscribilos en “Alumnos e inscripción”.'));
  if (ui.cobInit !== a.id) initCobro(a);
  const k = cobroCalc(a), cur = mesTrabajo(), compHoy = composicion(a, cur), trHoy = tramoDe(cur);
  const rows = k.pend.map(it => `<label class="pick ${ui.cobSel[it.key] ? 'on' : ''}"><input type="checkbox" data-ch="cobItem" data-key="${it.key}" ${ui.cobSel[it.key] ? 'checked' : ''}>
      <span class="pick-main"><strong>Cuota ${fmtMonth(it.m)}</strong><span class="small muted">${it.comp.L.map(l => esc(l.txt)).join(' + ')}</span></span>
      <span class="pick-calc small"><span class="${it.tr.key === 'rec' ? 'rec' : it.tr.key !== '2' ? 'okc' : ''}">${esc(it.tr.label)}</span><br>${detalleTramo(it.pr, it.tr.key)}${k.desc ? ` · desc. −${k.desc}%` : ''}<br>Importe: <input type="number" class="num wide" min="0" value="${it.monto}" data-ch="cobMonto" data-key="${it.key}" id="f-cm-${it.m}" title="Escribí el importe exacto si pagó otro monto">${it.manual ? ` <span class="rec">a mano (calculado ${money(it.calculado)})</span>` : ''}</span>
      <strong class="pick-m">${money(it.monto)}</strong></label>`).join('');
  const agregarMes = `<div class="add-mes"><span class="small muted">¿Falta un mes? Agregá la cuota de cualquier mes:</span><input type="month" id="f-cobAddMes" max="${addMonth(cur, 12)}"><button class="btn sm" data-act="cobAddMes">Agregar mes</button></div>`;
  const inscRows = k.inscs.map(x => {
    const { c, i } = x, key = 'i|' + c.anio, on = !!ui.cobSel[key];
    const tit = `Inscripción ciclo ${c.anio}${x.tipo === 'proximo' ? ' (anticipada)' : x.tipo === 'anterior' ? ' (adeudada)' : ''}${x.modo === 2 ? (i.pagado ? ' · 2do pago (cancelación)' : ' · 1er pago de 2') : ''}`;
    const sub = i.vence ? `1er pago el ${fmtDate(i.primera)} · la cancelación corresponde en ${fmtMonth(i.vence)}${cur < i.vence ? ' (todavía no venció)' : cur > i.vence ? ' · ATRASADA' : ''}` : `Total ${money(i.total)}${i.pagado ? ` · ya pagó ${money(i.pagado)}` : ''}`;
    const modoSel = !i.pagado ? `<select data-ch="cobInscModo" data-anio="${c.anio}" class="mini-sel">${opts([['1', 'En 1 pago'], ['2', 'En 2 pagos']], String(x.modo))}</select>` : '';
    return `<label class="pick ${on ? 'on' : ''}"><input type="checkbox" data-ch="cobItem" data-key="${key}" ${on ? 'checked' : ''}>
      <span class="pick-main"><strong>${tit}</strong><span class="small muted">${sub}</span></span>
      <span class="pick-calc small">${modoSel} Monto: <input type="number" class="num" min="0" max="${i.saldo}" value="${esc(ui.cobInsc[c.anio] ?? x.monto)}" data-ch="cobInsc" data-anio="${c.anio}" id="f-cobInsc-${c.anio}"></span>
      <strong class="pick-m">${money(x.monto)}</strong></label>`;
  }).join('');
  const tabla = compHoy.total ? `<div class="tramos">${tramoOpciones().map(o => { const pr = precioTramo(compHoy, o.key, a.descuento); return `<div class="${trHoy.key === o.key ? 'hl' : ''}"><span>${o.key === 'rec' ? recNombre() : `${TRAMO_NOM[+o.key]} · ${tramoDias(+o.key)}`}</span><strong>${money(pr.final)}</strong>${o.key === 'rec' ? `<small>${money(pr.normal)} + ${pr.pctRec}% (${money(pr.recargo)})</small>` : ''}</div>`; }).join('')}</div>` : '';
  const planBtn = db.planes.length && compHoy.total ? `<button class="btn sm" data-act="planCobro" data-aid="${a.id}">Pagar con un plan de varios meses…</button>` : '';
  const hist = db.movs.filter(m => m.alumnoId === a.id).sort((x, y) => (y.dia + y.ts).localeCompare(x.dia + x.ts)).slice(0, 6);
  return `${titulo}${buscador}
  <div class="grid2 wide-left">
    <section class="card">
      <div class="card-h"><div><h3>${esc(nombreAl(a))}${descBadge(a)}</h3><p class="small" style="margin:4px 0 0">${etiquetasAlumno(a)}</p></div>
        <div><button class="lnk" data-act="ficha" data-id="${a.id}">Ver ficha</button><button class="lnk" data-act="cobLimpiar">Cambiar de alumno</button></div></div>
      ${tabla ? `<p class="small muted" style="margin:0 0 6px">Cuota de ${fmtMonth(cur)} según el día de pago (${esc(nombreTarifa(tarifaDe(cur)))}):</p>${tabla}` : ''}
      ${rows || inscRows ? `<p class="small muted">Tildá lo que paga${esRetro() ? ` (fecha de pago ${fmtDate(hoy())})` : ' hoy'}:</p><div class="picks">${inscRows}${rows}</div>` : empty('No tiene nada pendiente. Está al día.')}
      ${agregarMes}
      <div class="cob-opts">
        ${field('Precio de la cuota', `<select id="f-cobTramo" data-ch="ui" data-key="cobTramo">${opts([['auto', 'Automático según la fecha de pago'], ...tramoOpciones().map(o => [o.key, o.label])], ui.cobTramo)}</select>`)}
        ${field('Descuento extra (%)', `<input type="number" min="0" max="100" step="0.5" id="f-cobDesc" data-ch="ui" data-key="cobDesc" value="${esc(ui.cobDesc)}">`)}
        <div class="plan-btns">${planBtn}</div>
      </div>
    </section>
    <section class="card cob-total">
      <span class="muted">Total a cobrar</span>
      <strong class="big-total">${money(k.total)}</strong>
      <span class="small muted">${k.sel.length} cuota(s)${k.inscSel.length ? ` + inscripción ${k.inscSel.map(x => x.c.anio).join(', ')}` : ''}</span>
      <button class="btn primary big" data-act="cobConfirmar" ${k.total > 0 ? '' : 'disabled'}>Cobrar ${money(k.total)}</button>
      ${hist.length ? `<h4 class="sub">Últimos pagos</h4>${hist.map(m => `<div class="hist-row ${m.anulado ? 'anul' : ''}"><span>${fmtDate(m.dia)} · ${esc(m.concepto)} · ${esc(m.medio)}</span><strong>${money(m.monto)}</strong></div>`).join('')}` : ''}
    </section>
  </div>`;
}
function confirmarCobro() {
  const a = alumno(ui.cobAl); if (!a) return;
  const k = cobroCalc(a); if (k.total <= 0) return;
  // seguridad: no cobrar dos veces lo mismo
  if (k.sel.some(it => pagoDe(a.id, it.m))) { toast('Alguna cuota ya figura pagada. Revisá la selección.', 'err'); ui.cobInit = null; render(); return; }
  const items = [];
  for (const x of k.inscSel) items.push({ tipo: 'inscripcion', ciclo: x.c.anio, modo: x.modo, total: x.i.total, txt: `Inscripción ciclo ${x.c.anio}${x.modo === 2 ? (x.i.pagado ? ' · 2do pago' : ' · 1er pago') : ''}${x.monto < x.i.saldo && x.modo !== 2 ? ' (parcial)' : ''}`, monto: x.monto });
  for (const it of k.sel) items.push({ tipo: 'cuota', mes: it.m, base: it.pr.normal, tramoKey: it.tr.key, tramo: it.tr.label, importeTramo: it.pr.bruto, recargoPct: it.pr.pctRec, recargo: it.pr.recargo, desc: k.desc, manual: it.manual || undefined, txt: `Cuota ${fmtMonth(it.m)} · ${it.manual ? 'importe ingresado a mano' : it.tr.key === 'rec' ? `normal ${money(it.pr.normal)} + ${it.pr.pctRec}% recargo` : TRAMO_NOM[+it.tr.key]}`, monto: it.monto });
  const concepto = [...k.inscSel.map(x => `Inscripción ${x.c.anio}`), k.sel.length ? `Cuota ${k.sel.map(it => fmtMonthShort(it.m)).join(', ')}` : ''].filter(Boolean).join(' + ');
  const area = !schoolGroups(a).length && a.acad ? 'academy' : (k.sel.length ? 'cuota' : 'inscripcion');
  cobroModal({
    area, concepto, alumnoId: a.id, items, total: k.total, medios: M_BASIC,
    apply: mov => {
      a.inscs = a.inscs || {};
      for (const it of items.filter(x => x.tipo === 'inscripcion')) if (!a.inscs[it.ciclo]) a.inscs[it.ciclo] = { total: it.total, pagos: it.modo, previo: 0, previoFecha: '' };
      for (const it of items.filter(x => x.tipo === 'cuota')) db.pagos.push({ id: uid(), alumnoId: a.id, periodo: it.mes, monto: it.monto, base: it.base, tramoKey: it.tramoKey, tramo: it.tramo, importeTramo: it.importeTramo, recargoPct: it.recargoPct, recargo: it.recargo, desc: it.desc, manual: it.manual, movId: mov.id, historico: false, fecha: mov.dia, medio: mov.medio });
      ui.cobInit = null;
    }
  });
}
function calcPlan({ a, mes, pl, desc, recOn }) {
  const meses = []; for (let m = mes, n = 0; meses.length < pl.meses && n < 24; m = addMonth(m, 1), n++) if (cuotaMes(a, m) > 0) meses.push(m);
  const pagados = meses.filter(m => pagoDe(a.id, m)), bases = meses.map(m => cuotaMes(a, m)), subtotal = sum(bases, x => x);
  const conPlan = pl.modo === 'precio' ? +pl.valor || 0 : subtotal * (1 - (+pl.valor || 0) / 100), conDesc = conPlan * (1 - (+desc || 0) / 100), fm = mesTrabajo();
  const items = meses.map((m, i) => { const parte = subtotal ? conDesc * bases[i] / subtotal : conDesc / meses.length; const rec = recOn && fm > m ? parte * db.config.recargo / 100 : 0; return { m, base: bases[i], parte, rec, monto: Math.round(parte + rec) }; });
  return { meses, pagados, items, subtotal, conDesc, total: sum(items, x => x.monto) };
}
function planCobroForm(aid) {
  const a = alumno(aid); if (!a || !db.planes.length) return;
  const primero = pendCuotas(a)[0]?.m || mesTrabajo();
  const leer = f => ({ a, mes: f.elements.mes.value || primero, pl: plan(f.elements.planId.value), desc: Math.min(100, Math.max(0, +f.elements.desc.value || 0)), recOn: f.elements.recOn.checked });
  let res = null;
  modal('Pagar con un plan de varios meses', `<div class="fgrid">
      ${field('Plan', select('planId', db.planes.map(p => [p.id, `${p.nombre} · ${p.meses} meses${p.modo === 'precio' ? ` por ${money(p.valor)}` : ` con ${p.valor}% de descuento`}`]), db.planes[0].id), 'span2')}
      ${field('Desde el mes', `<input name="mes" type="month" value="${primero}" required>`)}
      ${field('Descuento extra (%)', `<input name="desc" type="number" min="0" max="100" step="0.5" value="${+a.descuento || 0}">`)}
      <label class="field chk spanall"><input type="checkbox" name="recOn" checked> Recargo del ${db.config.recargo}% a los meses ya vencidos</label>
    </div><div id="calc" class="calc"></div>`, {
    submit: 'Continuar al cobro', wide: true,
    onInput: f => {
      const r = calcPlan(leer(f));
      $('#calc').innerHTML = `${r.pagados.length ? `<div class="banner err-b">Ya está pago: ${r.pagados.map(fmtMonth).join(', ')}.</div>` : ''}
        <table class="tbl"><thead><tr><th>Mes</th><th class="r">Cuota normal</th><th class="r">Con plan</th><th class="r">Recargo</th><th class="r">A pagar</th></tr></thead><tbody>
        ${r.items.map(x => `<tr><td>${fmtMonth(x.m)}</td><td class="r">${money(x.base)}</td><td class="r">${money(x.parte)}</td><td class="r">${x.rec ? '+' + money(x.rec) : '—'}</td><td class="r">${money(x.monto)}</td></tr>`).join('')}
        </tbody><tfoot><tr><td>Total</td><td class="r">${money(r.subtotal)}</td><td class="r">${money(r.conDesc)}</td><td></td><td class="r total">${money(r.total)}</td></tr></tfoot></table>`;
    },
    onSubmit: (v, fd, f) => { const p = leer(f), r = calcPlan(p); if (r.pagados.length || !r.items.length) { toast('Revisá los meses del plan', 'err'); return false; } res = { p, r }; },
    after: () => {
      if (!res) return;
      const { p, r } = res, paqueteId = uid();
      const items = r.items.map(x => ({ tipo: 'cuota', mes: x.m, base: x.base, tramo: p.pl.nombre, recargo: Math.round(x.rec), recargoPct: x.rec ? db.config.recargo : 0, desc: p.desc, txt: `Cuota ${fmtMonth(x.m)} (${p.pl.nombre})`, monto: x.monto }));
      cobroModal({
        area: !schoolGroups(a).length && a.acad ? 'academy' : 'cuota', concepto: `${p.pl.nombre}: ${r.items.map(x => fmtMonthShort(x.m)).join(', ')}`, alumnoId: aid, items, total: r.total, medios: M_BASIC,
        apply: mov => { for (const it of items) db.pagos.push({ id: uid(), alumnoId: aid, periodo: it.mes, monto: it.monto, base: it.base, tramo: it.tramo, recargo: it.recargo, recargoPct: it.recargoPct, desc: it.desc, planId: p.pl.id, paqueteId, movId: mov.id, historico: false, fecha: mov.dia, medio: mov.medio }); ui.cobInit = null; }
      });
    }
  });
}


/* =====================================================================
   RESUMEN
   ===================================================================== */
function vPanel() {
  const mes = thisMonth(), cs = cuotasDelMes(mes), pagadas = cs.filter(c => c.pago), pend = cs.filter(c => !c.pago);
  const activos = db.alumnos.filter(activo);
  const atrasados = activos.map(a => ({ a, d: deudaAlumno(a).filter(x => x.mes < mes) })).filter(x => x.d.length).sort((x, y) => y.d.length - x.d.length || byName(x.a, y.a));
  const inscPend = activos.filter(a => inscInfo(a).vence);
  const dias = db.config.ultimoBackup ? (Date.now() - new Date(db.config.ultimoBackup)) / 864e5 : Infinity;
  return `${head('Resumen', `Cuotas de ${fmtMonth(mes)} · hoy ${tramoDe(mes).label}`)}
  ${db.alumnos.length && dias > 7 ? `<div class="banner"><span>${db.config.ultimoBackup ? `La última copia de seguridad es del ${fmtDate(db.config.ultimoBackup.slice(0, 10))}.` : 'Todavía no se hizo ninguna copia de seguridad.'}</span><button class="btn sm" data-act="exportJSON">Descargar copia</button></div>` : ''}
  <div class="kpis">
    ${kpi('Alumnos activos', activos.length, `Grupos ${activos.filter(a => schoolGroups(a).length).length} · Academy ${activos.filter(a => a.acad).length} · Sin grupo ${activos.filter(a => sinGrupo(a)).length}`, 'acc')}
    ${kpi('Cuotas cobradas del mes', plata(sum(pagadas, c => c.monto)), `${pagadas.length} de ${cs.length}`, 'ok')}
    ${kpi('Cuotas pendientes del mes', plata(sum(pend, c => c.monto)), `${pend.length} sin pagar`, pend.length ? 'warn' : '')}
    ${kpi('2do pago de inscripción pendiente', inscPend.length, money(sum(inscPend, a => inscInfo(a).saldo)), inscPend.length ? 'err' : '')}
  </div>
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Personas por grupo</h3><a href="#grupos" class="link">Ver grupos →</a></div>${tablaOcupacion(mes)}</section>
    <section class="card"><div class="card-h"><h3>Cuotas atrasadas</h3><a href="#aldia" class="link">Ponerse al día →</a></div>
      ${atrasados.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alumno</th><th>Adeuda</th><th class="r">Total</th><th></th></tr></thead><tbody>
        ${atrasados.slice(0, 15).map(x => `<tr><td><a href="#" data-act="ficha" data-id="${x.a.id}">${esc(nombreAl(x.a))}</a></td><td>${x.d.map(d => `<span class="tag">${fmtMonthShort(d.mes)}</span>`).join(' ')}</td><td class="r">${money(sum(x.d, d => d.monto))}</td><td class="actions"><button class="btn sm" data-act="cobIr" data-id="${x.a.id}">Cobrar</button></td></tr>`).join('')}
      </tbody></table></div>${atrasados.length > 15 ? `<p class="muted small">…y ${atrasados.length - 15} más (ver Reportes).</p>` : ''}` : empty('No hay cuotas atrasadas de meses anteriores.')}
    </section>
  </div>
  ${inscPend.length ? `<section class="card"><div class="card-h"><h3>Inscripciones en 2 pagos: falta la cancelación</h3></div><table class="tbl"><thead><tr><th>Alumno</th><th>1er pago</th><th>2do pago corresponde</th><th class="r">Saldo</th><th></th></tr></thead><tbody>
    ${inscPend.sort((x, y) => inscInfo(x).vence.localeCompare(inscInfo(y).vence)).map(a => { const i = inscInfo(a); return `<tr><td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a></td><td>${fmtDate(i.primera)}</td><td>${fmtMonth(i.vence)} ${mes > i.vence ? badge('atrasado', 'err') : mes === i.vence ? badge('este mes', 'warn') : ''}</td><td class="r">${money(i.saldo)}</td><td class="actions"><button class="btn sm" data-act="cobIr" data-id="${a.id}">Cobrar</button></td></tr>`; }).join('')}
  </tbody></table></section>` : ''}`;
}
function tablaOcupacion(mes) {
  if (!db.grupos.length) return empty('Todavía no hay grupos.');
  let rows = '', lastCat = null;
  for (const g of gruposOrdenados()) {
    const ints = integrantes(g.id), pag = ints.filter(a => pagoDe(a.id, mes)).length;
    if (g.categoria !== lastCat) { rows += `<tr><td colspan="3" style="padding-top:12px">${catBadge(g.categoria)}</td></tr>`; lastCat = g.categoria; }
    rows += `<tr><td><a href="#" data-act="grupoVer" data-id="${g.id}">${esc(g.nombre)}</a></td><td>${barra(ints.length, g.cupo)}</td><td class="r small">${pag}/${ints.length} pagaron</td></tr>`;
  }
  return `<div class="tbl-wrap"><table class="tbl"><tbody>${rows}</tbody></table></div>`;
}

/* =====================================================================
   REPORTES
   ===================================================================== */
function rango() {
  const hoy = todayISO(), mes = thisMonth();
  if (ui.rPreset === 'semana') return [lunesDe(hoy), hoy, 'Esta semana'];
  if (ui.rPreset === 'mes') return [mes + '-01', hoy, `${fmtMonth(mes)} (hasta hoy)`];
  if (ui.rPreset === 'mesAnt') { const m = addMonth(mes, -1), [y, mo] = m.split('-').map(Number); return [m + '-01', `${m}-${pad(new Date(y, mo, 0).getDate())}`, fmtMonth(m)]; }
  return [ui.rDesde, ui.rHasta, `Del ${fmtDate(ui.rDesde)} al ${fmtDate(ui.rHasta)}`];
}
function datosReporte() {
  const [d, h, nombre] = rango();
  const ms = db.movs.filter(m => !m.anulado && m.dia >= d && m.dia <= h);
  const ing = ms.filter(m => m.monto > 0), eg = ms.filter(m => m.monto < 0);
  const bajas = db.alumnos.filter(a => a.fechaBaja && a.fechaBaja >= d && a.fechaBaja <= h).sort(byName);
  const salidas = db.cambios.filter(c => c.fecha >= d && c.fecha <= h && c.quitados.length);
  const altas = db.alumnos.filter(a => a.fechaInscripcion >= d && a.fechaInscripcion <= h).sort(byName);
  const deudores = db.alumnos.filter(activo).map(a => ({ a, d: deudaAlumno(a), i: inscInfo(a) })).filter(x => x.d.length || (x.i.saldo && (!x.i.vence || thisMonth() >= x.i.vence))).sort((x, y) => byName(x.a, y.a));
  return { d, h, nombre, ms, ing, eg, bajas, salidas, altas, deudores };
}
function vReportes() {
  if (!esAdmin()) return bloqueado('Reportes', 'La recaudación de la semana, del mes y los reportes con totales');
  const R = datosReporte();
  const porMedio = ['Efectivo', 'Mercado Pago', 'Transferencia'].map(m => ({ l: m, v: sum(R.ing.filter(x => x.medio === m), x => x.monto), c: MEDIO_COL[m] }));
  const porArea = Object.keys(AREAS).filter(k => k !== 'egreso').map(k => ({ l: AREAS[k], v: sum(R.ing.filter(x => x.area === k), x => x.monto), c: AREA_COL[k] }));
  const dias = []; for (let x = R.d; x <= R.h && dias.length < 62; x = addDays(x, 1)) dias.push({ l: fmtDate(x), s: x.slice(8), v: sum(R.ing.filter(m => m.dia === x), m => m.monto) });
  const porGrupo = gruposOrdenados().map(g => ({ l: g.nombre, v: integrantes(g.id).length, c: g.categoria === 'academy' ? '#5b2fb0' : 'var(--brand)' }));
  const totDeuda = sum(R.deudores, x => sum(x.d, y => y.monto) + (x.i.vence && thisMonth() < x.i.vence ? 0 : x.i.saldo));
  return `${head('Reportes', R.nombre, `<button class="btn" data-act="csvReporte">Exportar (CSV)</button><button class="btn primary" data-act="imprimir">Imprimir / guardar PDF</button>`)}
  <div class="filters no-print">${chipsUi('rPreset', [['semana', 'Esta semana'], ['mes', 'Este mes'], ['mesAnt', 'Mes anterior'], ['custom', 'Elegir fechas']], 'margin:0')}
    ${ui.rPreset === 'custom' ? `<input type="date" id="f-rDesde" data-ch="ui" data-key="rDesde" value="${ui.rDesde}"> a <input type="date" id="f-rHasta" data-ch="ui" data-key="rHasta" value="${ui.rHasta}">` : ''}</div>
  <div class="kpis">
    ${kpi('Recaudación', money(sum(R.ing, m => m.monto)), `${R.ing.length} cobro(s)`, 'acc')}
    ${kpi('Efectivo', money(porMedio[0].v), `Egresos: ${money(-sum(R.eg, m => m.monto))}`, 'ok')}
    ${kpi('Mercado Pago', money(porMedio[1].v), porMedio[2].v ? `Transferencias: ${money(porMedio[2].v)}` : '', 'mpk')}
    ${kpi('Altas', R.altas.length, 'inscripciones nuevas')}
    ${kpi('Bajas', R.bajas.length + R.salidas.length, `${R.bajas.length} dejaron · ${R.salidas.length} cambiaron/salieron de un grupo`, R.bajas.length ? 'err' : '')}
    ${kpi('Adeudan', R.deudores.length, money(totDeuda), R.deudores.length ? 'warn' : '')}
  </div>
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Recaudación por medio de pago</h3></div>${pie(porMedio)}</section>
    <section class="card"><div class="card-h"><h3>Recaudación por sector</h3></div>${bars(porArea)}</section>
  </div>
  ${dias.length > 1 ? `<section class="card"><div class="card-h"><h3>Recaudación por día</h3></div>${cols(dias)}</section>` : ''}
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Bajas del período</h3></div>
      ${R.bajas.length || R.salidas.length ? `<table class="tbl"><thead><tr><th>Alumno</th><th>Qué dejó</th><th>Fecha</th><th>Motivo</th></tr></thead><tbody>
        ${R.bajas.map(a => `<tr><td>${esc(nombreAl(a))}</td><td>${etiquetasAlumno(a)}</td><td>${fmtDate(a.fechaBaja)}</td><td class="small">${esc(a.motivoBaja || '—')}</td></tr>`).join('')}
        ${R.salidas.map(c => `<tr><td>${esc(nombreAl(alumno(c.alumnoId)))}</td><td>${c.quitados.map(id => `<span class="tag">${esc(grupo(id)?.nombre || 'grupo eliminado')}</span>`).join(' ')}${c.agregados.length ? ` → ${c.agregados.map(id => `<span class="tag">${esc(grupo(id)?.nombre || '')}</span>`).join(' ')}` : ''}</td><td>${fmtDate(c.fecha)}</td><td class="small">${c.agregados.length ? 'Cambio de grupo' : 'Salió del grupo'}</td></tr>`).join('')}
      </tbody></table>` : empty('Nadie se dio de baja en este período.')}
    </section>
    <section class="card"><div class="card-h"><h3>Altas del período</h3></div>
      ${R.altas.length ? `<table class="tbl"><thead><tr><th>Alumno</th><th>Inscripto en</th><th>Fecha</th></tr></thead><tbody>${R.altas.map(a => `<tr><td>${esc(nombreAl(a))}</td><td>${etiquetasAlumno(a)}</td><td>${fmtDate(a.fechaInscripcion)}</td></tr>`).join('')}</tbody></table>` : empty('Sin altas en este período.')}
    </section>
  </div>
  <section class="card"><div class="card-h"><h3>Quiénes adeudan (al día de hoy)</h3></div>
    ${R.deudores.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alumno</th><th>Grupo</th><th>Cuotas adeudadas</th><th>Inscripción</th><th class="r">Total</th></tr></thead><tbody>
      ${R.deudores.map(x => { const si = x.i.vence && thisMonth() < x.i.vence ? 0 : x.i.saldo; return `<tr><td><a href="#" data-act="ficha" data-id="${x.a.id}">${esc(nombreAl(x.a))}</a></td><td>${etiquetasAlumno(x.a)}</td><td>${x.d.map(d => `<span class="tag">${fmtMonthShort(d.mes)}</span>`).join(' ') || '—'}</td><td>${si ? money(si) : '—'}</td><td class="r"><strong>${money(sum(x.d, d => d.monto) + si)}</strong></td></tr>`; }).join('')}
    </tbody><tfoot><tr><td colspan="4">Total adeudado</td><td class="r">${money(totDeuda)}</td></tr></tfoot></table></div>` : empty('Nadie adeuda. 🎉')}
  </section>
  <section class="card"><div class="card-h"><h3>Alumnos por grupo (hoy)</h3></div>${bars(porGrupo, n => `${n}`)}</section>
  <section class="card no-print"><div class="card-h"><h3>Exportar listas</h3></div>
    <div class="vhead-actions"><button class="btn" data-act="csvListas">Listas de alumnos por grupo (CSV)</button><button class="btn" data-act="csvAsistMes">Asistencia clases abiertas y box del mes (CSV)</button><button class="btn" data-act="csvAlumnos">Todos los alumnos (CSV)</button><button class="btn" data-act="csvTodosMovs">Todos los movimientos de caja (CSV)</button></div>
  </section>`;
}

/* =====================================================================
   GRUPOS (Dance School)
   ===================================================================== */
function vGrupos() {
  const mes = thisMonth(), f = ['elite', 'competencia', 'recreativo'].includes(ui.grupoCat) ? ui.grupoCat : '';
  const school = gruposOrdenados('school'), gs = school.filter(g => !f || g.categoria === f);
  return `${head('Dance School · Grupos', 'Integrantes, cupos, inscripción y cuota de cada grupo', `<button class="btn" data-act="aumento">Aplicar aumento</button><button class="btn primary" data-act="grupoNuevo" data-cat="${f || 'recreativo'}">+ Nuevo grupo</button>`)}
  <div class="kpis">${kpi('Alumnos en grupos', db.alumnos.filter(a => activo(a) && schoolGroups(a).length).length, `${school.length} grupos`, 'acc')}${['elite', 'competencia', 'recreativo'].map(k => { const gsk = school.filter(g => g.categoria === k); return kpi(`Grupos ${CATS[k].toLowerCase()}`, `${new Set(db.alumnos.filter(a => activo(a) && a.grupoIds.some(id => gsk.some(g => g.id === id))).map(a => a.id)).size} alumno(s)`, `${gsk.length} grupo(s)`); }).join('')}</div>
  ${chipsUi('grupoCat', [['', 'Todos', school.length], ...['elite', 'competencia', 'recreativo'].map(k => [k, CATS[k], school.filter(g => g.categoria === k).length])])}
  ${gs.length ? `<div class="cards">${gs.map(g => cardGrupo(g, mes)).join('')}</div>` : empty('No hay grupos en esta categoría.')}
  ${inactivosHtml('school')}`;
}
function cardGrupo(g, mes) {
  const ints = integrantes(g.id), pag = ints.filter(a => pagoDe(a.id, mes)).length, t = triGrupo(mes, g), base = t[2];
  return `<article class="gcard cat-${g.categoria}">
    <div class="gcard-top">${catBadge(g.categoria)}<div><button class="lnk" data-act="grupoEditar" data-id="${g.id}">Editar</button><button class="lnk del" data-act="grupoBorrar" data-id="${g.id}">Eliminar</button></div></div>
    <h3>${esc(g.nombre)}</h3>
    <p class="muted small">${esc(g.horario || 'Sin horario cargado')}${g.profesor ? ' · ' + esc(g.profesor) : ''}</p>
    <div class="gcard-count"><strong>${ints.length}</strong><span>${g.cupo ? `de ${g.cupo} lugares` : 'integrantes'}</span></div>
    ${barra(ints.length, g.cupo)}
    <dl class="mini"><div><dt>Cuota ${fmtMonthShort(mes)}</dt><dd>${money(base)}</dd></div><div><dt>Inscripción ${cicloActual().anio}</dt><dd>${money(cicloActual().insc?.[g.id])}</dd></div><div><dt>Pagaron ${fmtMonthShort(mes)}</dt><dd>${pag} / ${ints.length}</dd></div></dl>
    <p class="small muted" style="margin:0">${preciosTramo(t)}</p>
    <div class="row2"><button class="btn" data-act="grupoVer" data-id="${g.id}">Ver lista</button><button class="btn" data-act="precios" data-id="${g.id}">Tarifas</button></div>
  </article>`;
}
function grupoForm(g, cat) {
  const nuevo = !g;
  g = g || { nombre: '', categoria: cat || 'recreativo', cupo: '', horario: '', profesor: '' };
  const esAc = g.categoria === 'academy', tv = tarifaVigente(), m = mesTrabajo(), t = nuevo ? ['', '', ''] : tri(m, g.id), ca = cicloActual();
  modal(nuevo ? (esAc ? 'Nueva categoría de Academy' : 'Nuevo grupo') : `Editar ${esAc ? 'categoría' : 'grupo'}`, `<div class="fgrid">
    ${field(esAc ? 'Nombre de la categoría' : 'Nombre del grupo', `<input name="nombre" required value="${esc(g.nombre)}">`, 'span2')}
    ${esAc ? '<input type="hidden" name="categoria" value="academy">' : field('Categoría', select('categoria', ['elite', 'competencia', 'recreativo'].map(k => [k, CATS[k]]), g.categoria))}
    ${field('Cupo máximo', `<input name="cupo" type="number" min="0" value="${esc(g.cupo || '')}" placeholder="Sin límite">`)}
    ${field('Horario', `<input name="horario" value="${esc(g.horario)}">`)}
    ${field(esAc ? 'Docentes' : 'Profesor/a', `<input name="profesor" value="${esc(g.profesor)}">`)}
  </div>
  ${esAc ? `<h4 class="sub">Cuota mensual (sólo Academy) · ${esc(nombreTarifa(tv))} <span class="small muted">(${vigenciaTxt(tv)})</span></h4>
  <div class="fgrid cols3">
    ${[0, 1, 2].map(i => field(`${TRAMO_NOM[i]} (${tramoDias(i)}) $`, `<input name="t${i}" type="number" min="0" value="${esc(t[i])}">`)).join('')}
  </div>` : `<h4 class="sub">Cuota mensual</h4><p class="small muted" style="margin:0">La cuota la define la <strong>categoría</strong> del grupo (mismo valor para todos los grupos de la categoría). Hoy: ${['elite', 'competencia', 'recreativo'].map(k => `<strong>${CATS[k]}</strong> ${preciosTramo(tri(m, 'cat:' + k))}`).join('<br>')}<br>Se cambia en <a href="#config" data-act="precios">Configuración → Tarifas</a>.</p>`}
  <p class="small muted">Desde el día ${tramosOrd()[2].hasta + 1} se cobra la cuota normal + ${db.config.recargo}%.</p>
  ${esAc ? `<h4 class="sub">Para alumnos que ya están en un grupo (se suma a la cuota del grupo)</h4><div class="fgrid">
    ${field('Academy para alumno de grupo $', `<input name="acg" type="number" min="0" value="${nuevo ? '' : extra(m, 'acg:' + g.id)}">`)}
    ${field('Academy + clases abiertas para alumno de grupo $', `<input name="acgca" type="number" min="0" value="${nuevo ? '' : extra(m, 'acgca:' + g.id)}">`)}</div>` : ''}
  <h4 class="sub">Inscripción ciclo ${ca.anio}</h4>
  <div class="fgrid">${field('Valor de la inscripción $', `<input name="insc" type="number" min="0" value="${nuevo ? '' : (+ca.insc?.[g.id] || 0)}">`)}</div>`, {
    wide: true,
    onSubmit: v => {
      const o = { nombre: v('nombre'), categoria: v('categoria'), cupo: +v('cupo') || 0, horario: v('horario'), profesor: v('profesor') };
      let gid = g.id;
      if (nuevo) { gid = uid(); db.grupos.push({ id: gid, precios: [], cuota: 0, inscripcion: 0, ...o }); } else Object.assign(g, o);
      if (esAc) { setTri(gid, [v('t0'), v('t1'), v('t2')]); setExtra('acg:' + gid, v('acg')); setExtra('acgca:' + gid, v('acgca')); }
      setInscCiclo(gid, v('insc'));
      toast(nuevo ? 'Creado' : 'Actualizado');
    }
  });
}
function verGrupo(gid) {
  const g = grupo(gid); if (!g) return;
  const mes = thisMonth(), ints = integrantes(gid), pag = ints.filter(a => pagoDe(a.id, mes)).length;
  modal(`${g.nombre} · ${ints.length} integrante(s)`, `
    <p class="muted" style="margin-top:0">${catBadge(g.categoria)} ${pag} pagaron ${fmtMonth(mes)}, ${ints.length - pag} pendientes</p>
    ${ints.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Nombre</th><th>Edad</th><th>Contacto</th><th>Adicionales</th><th>Inscripción</th><th>Cuota ${fmtMonthShort(mes)}</th><th></th></tr></thead><tbody>
      ${ints.map((a, i) => { const p = pagoDe(a.id, mes); return `<tr><td class="muted">${i + 1}</td><td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a>${descBadge(a)}</td><td>${edad(a.fechaNac)}</td><td>${esc(a.telefono || a.telTutor || '—')}</td><td class="small">${[a.ca ? 'Clases abiertas' : '', a.box ? 'Box' : '', a.acad && g.categoria !== 'academy' ? 'Academy' : ''].filter(Boolean).join(', ') || '—'}</td><td>${inscEstado(a)}</td><td>${p ? badge('Pagó', 'ok') : badge(`Debe ${money(esperado(a, mes))}`, 'warn')}</td><td class="r"><button type="button" class="btn sm" data-act="cobIr" data-id="${a.id}">Cobrar</button></td></tr>`; }).join('')}
    </tbody></table></div>` : empty('Todavía no hay integrantes.')}
    <div class="modal-actions"><button type="button" class="btn" data-act="imprimirGrupo" data-id="${g.id}">Imprimir lista de asistencia</button><button type="button" class="btn" data-act="csvGrupo" data-id="${g.id}">Exportar (CSV)</button></div>`, { wide: true });
}

/* =====================================================================
   ACADEMY
   ===================================================================== */
function vAcademy() {
  const mes = thisMonth(), cats = gruposOrdenados('academy');
  let est = db.alumnos.filter(a => activo(a) && a.acad).sort(byName);
  const total = est.length;
  if (ui.acCat && !grupo(ui.acCat)) ui.acCat = '';
  if (ui.acCat) est = est.filter(a => a.acad === ui.acCat);
  if (ui.acQ) { const q = norm(ui.acQ); est = est.filter(a => norm(`${a.nombre} ${a.apellido} ${a.dni}`).includes(q)); }
  const cs = cuotasDelMes(mes, 'academy'), pg = cs.filter(c => c.pago), np = cs.filter(c => !c.pago);
  return `${head('Academy · Profesorado', `Categorías (${cats.map(g => esc(g.nombre)).join(', ') || 'ninguna'}), especializaciones y precios para alumnos de grupo`, `<button class="btn" data-act="irInscribir" data-tipo="academy">Inscribir estudiante</button><button class="btn" data-act="grupoNuevo" data-cat="academy">+ Nueva categoría</button>`)}
  <div class="kpis">
    ${kpi('Estudiantes activos', total, cats.map(g => `${g.nombre} ${integrantes(g.id).length}`).join(' · '), 'acc')}
    ${kpi('También en un grupo', est.filter(a => schoolGroups(a).length).length, 'con precio especial')}
    ${kpi(`Cobrado ${fmtMonthShort(mes)}`, plata(sum(pg, c => c.monto)), `${pg.length} de ${cs.length} cuotas`, 'ok')}
    ${kpi('Falta cobrar', plata(sum(np, c => c.monto)), `${np.length} cuota(s)`, np.length ? 'warn' : '')}
  </div>
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Categorías y precios</h3></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Categoría</th><th class="r">Sólo Academy<br><span class="small muted">temprana / intermedia / normal</span></th><th class="r">Alumno de grupo</th><th class="r">Grupo + clases abiertas</th><th class="r">Inscripción</th><th></th></tr></thead><tbody>
        ${cats.map(g => `<tr><td><strong>${esc(g.nombre)}</strong><br><span class="small muted">${integrantes(g.id).length} estudiante(s)</span></td><td class="r">${tri(mes, g.id).map(money).join('<br>')}</td><td class="r">${extra(mes, 'acg:' + g.id) ? '+' + money(extra(mes, 'acg:' + g.id)) : '<span class="muted">—</span>'}</td><td class="r">${extra(mes, 'acgca:' + g.id) ? '+' + money(extra(mes, 'acgca:' + g.id)) : '<span class="muted">—</span>'}</td><td class="r">${money(cicloActual().insc?.[g.id])}</td><td class="actions"><button class="lnk" data-act="grupoEditar" data-id="${g.id}">Editar</button><button class="lnk" data-act="grupoVer" data-id="${g.id}">Lista</button><button class="lnk del" data-act="grupoBorrar" data-id="${g.id}">Eliminar</button></td></tr>`).join('')}
      </tbody></table></div>
      <p class="small muted">Para alumnos que ya están en un grupo, el precio de Academy se suma a la cuota de su grupo.</p>
    </section>
    <section class="card"><div class="card-h"><h3>Especializaciones</h3><button class="btn sm primary" data-act="especNueva">+ Nueva</button></div>
      ${db.especializaciones.length ? `<table class="tbl"><thead><tr><th>Estilo</th><th class="r">Extra por mes</th><th class="r">Estudiantes</th><th></th></tr></thead><tbody>
        ${db.especializaciones.map(e => `<tr><td>${esc(e.nombre)}</td><td class="r">+${money(extra(mes, 'esp:' + e.id))}</td><td class="r">${db.alumnos.filter(a => activo(a) && a.especIds.includes(e.id)).length}</td><td class="actions"><button class="lnk" data-act="especEditar" data-id="${e.id}">Editar</button><button class="lnk del" data-act="especBorrar" data-id="${e.id}">✕</button></td></tr>`).join('')}
      </tbody></table>` : empty('Cargá las especializaciones (estilos) con su valor extra.')}
    </section>
  </div>
  <section class="card">
    <div class="card-h"><h3>Estudiantes <span class="muted small">(${est.length})</span></h3>${chipsUi('acCat', [['', 'Todas', total], ...cats.map(g => [g.id, g.nombre, integrantes(g.id).length])], 'margin:0')}</div>
    <div class="filters">${uiSearch('acQ', 'Buscar estudiante o DNI…')}</div>
    ${est.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Estudiante</th><th>Inscripto en</th><th class="r">Cuota mensual</th><th>Inscripción</th><th>Cuota ${fmtMonthShort(mes)}</th><th></th></tr></thead><tbody>
      ${est.map(a => { const p = pagoDe(a.id, mes); return `<tr><td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a>${descBadge(a)}</td><td>${etiquetasAlumno(a)}${a.especIds.length ? `<br><span class="small muted">Esp.: ${a.especIds.map(especialidad).filter(Boolean).map(e => esc(e.nombre)).join(', ')}</span>` : ''}</td><td class="r">${money(cuotaMes(a, mes))}</td><td>${inscEstado(a)}</td><td>${p ? badge('Pagó', 'ok') : badge(`Debe ${money(esperado(a, mes))}`, 'warn')}</td><td class="actions"><button class="btn sm primary" data-act="cobIr" data-id="${a.id}">Cobrar</button></td></tr>`; }).join('')}
    </tbody></table></div>` : empty('No hay estudiantes en Academy.')}
  </section>
  ${inactivosHtml('academy')}`;
}
function especForm(e) {
  const nueva = !e; e = e || { nombre: '' };
  modal(nueva ? 'Nueva especialización' : 'Editar especialización', `<div class="fgrid">${field('Estilo', `<input name="nombre" required value="${esc(e.nombre)}">`)}${field(`Valor extra por mes ($) · ${esc(nombreTarifa(tarifaVigente()))}`, `<input name="precio" type="number" min="0" required value="${nueva ? '' : extra(mesTrabajo(), 'esp:' + e.id)}">`)}</div>`, {
    onSubmit: v => { let id = e.id; if (nueva) { id = uid(); db.especializaciones.push({ id, nombre: v('nombre'), precio: 0 }); } else e.nombre = v('nombre'); setExtra('esp:' + id, v('precio')); toast('Guardado'); }
  });
}

/* =====================================================================
   ALUMNOS E INSCRIPCIÓN
   ===================================================================== */
function alumnoFields(a = {}, mode = 'all') {
  const gIds = a.grupoIds || [], showG = mode === 'grupo' || mode === 'all', showAc = mode !== 'sg', showSG = mode === 'sg' || mode === 'all';
  const picks = showG ? ['elite', 'competencia', 'recreativo'].map(k => {
    const gs = gruposOrdenados().filter(g => g.categoria === k); if (!gs.length) return '';
    return `<div class="gpick"><div class="gpick-h">${catBadge(k)}</div>${gs.map(g => {
      const n = integrantes(g.id).length, tiene = gIds.includes(g.id), lleno = g.cupo && n >= g.cupo && !tiene;
      return `<label class="check ${lleno ? 'disabled' : ''}"><input type="checkbox" name="grupoIds" value="${g.id}" ${tiene ? 'checked' : ''} ${lleno ? 'disabled' : ''}><span>${esc(g.nombre)}</span><small>${n}/${g.cupo || '∞'}${lleno ? ' · completo' : ''}</small></label>`;
    }).join('')}</div>`;
  }).join('') : '';
  const extras = showG ? `<div class="gpick"><div class="gpick-h"><span class="cat cat-or">Adicionales</span> <span class="small muted">para alumnos de grupo</span></div>
      <label class="check"><input type="checkbox" name="ca" ${a.ca ? 'checked' : ''}><span>Clases abiertas</span></label>
      <label class="check"><input type="checkbox" name="box" ${a.box ? 'checked' : ''}><span>Box de entrenamiento</span></label></div>` : '';
  const acHtml = showAc ? `<div class="gpick"><div class="gpick-h">${catBadge('academy')}</div>
      ${mode !== 'academy' ? `<label class="check"><input type="radio" name="acad" value="" ${!a.acad ? 'checked' : ''}><span>No hace Academy</span></label>` : ''}
      ${gruposOrdenados('academy').map((g, i) => `<label class="check"><input type="radio" name="acad" value="${g.id}" ${a.acad === g.id || (mode === 'academy' && !a.acad && i === 0) ? 'checked' : ''}><span>${esc(g.nombre)}</span></label>`).join('')}
      ${db.especializaciones.length ? `<div class="small muted" style="margin:6px 0 2px">Especializaciones</div>${db.especializaciones.map(e => `<label class="check"><input type="checkbox" name="especIds" value="${e.id}" ${(a.especIds || []).includes(e.id) ? 'checked' : ''}><span>${esc(e.nombre)}</span><small>+${money(extra(mesTrabajo(), 'esp:' + e.id))}</small></label>`).join('')}` : ''}
    </div>` : '';
  const sgHtml = showSG ? `<div class="gpick"><div class="gpick-h"><span class="cat cat-or">Sin grupo</span> <span class="small muted">combos semanales</span></div>
      <label class="check"><input type="radio" name="planSG" value="" ${!a.planSG ? 'checked' : ''}><span>${mode === 'sg' ? 'Sólo clases sueltas' : 'Ninguno'}</span></label>
      ${db.planesSG.map(p => `<label class="check"><input type="radio" name="planSG" value="${p.id}" ${a.planSG === p.id ? 'checked' : ''}><span>${esc(p.nombre)}</span><small>${money(tri(mesTrabajo(), 'sg:' + p.id)[2])}/mes</small></label>`).join('')}</div>` : '';
  const nuevoAl = !a.id, cAct = cicloActual(), ciclosAlta = ciclosOrd().filter(c => c.anio === cAct.anio || (c.anio > cAct.anio && c.inscAbierta));
  const insc = (a.inscs || {})[cAct.anio] || { total: '', pagos: 1 };
  return `<input type="hidden" name="_mode" value="${mode}">
  <div class="fgrid cols3">
    ${field('Nombre *', `<input name="nombre" required value="${esc(a.nombre)}">`)}
    ${field('Apellido *', `<input name="apellido" required value="${esc(a.apellido)}">`)}
    ${field('DNI', `<input name="dni" inputmode="numeric" value="${esc(a.dni)}">`)}
    ${field('Fecha de nacimiento', `<input name="fechaNac" type="date" value="${esc(a.fechaNac)}">`)}
    ${field('Teléfono', `<input name="telefono" type="tel" value="${esc(a.telefono)}">`)}
    ${field('Email', `<input name="email" type="email" value="${esc(a.email)}">`)}
    ${field('Adulto responsable', `<input name="tutor" value="${esc(a.tutor)}" placeholder="Si es menor de edad">`)}
    ${field('Teléfono del responsable', `<input name="telTutor" type="tel" value="${esc(a.telTutor)}">`)}
    ${field('Fecha de inscripción *', `<input name="fechaInscripcion" type="date" required value="${esc(a.fechaInscripcion || todayISO())}">`)}
  </div>
  <h4 class="sub">${mode === 'grupo' ? 'Grupo y adicionales' : mode === 'academy' ? 'Academy' : mode === 'sg' ? 'Combo (sin grupo)' : 'Grupos, Academy y combos'}</h4>
  <div class="gpicks">${picks}${extras}${acHtml}${sgHtml}</div>
  <div class="prev" data-prev></div>
  <h4 class="sub">Inscripción por ciclo lectivo y descuento</h4>
  <div class="fgrid cols3">
    ${nuevoAl ? field('Ciclo lectivo de la inscripción', select('inscCiclo', ciclosAlta.map(c => [c.anio, `Ciclo ${c.anio}${c.anio > cAct.anio ? ' (anticipada)' : ' (actual)'}`]), cAct.anio)) : `<input type="hidden" name="inscCiclo" value="${cAct.anio}">${field('Ciclo lectivo', `<input value="Inscripción ${cAct.anio} (las otras se ven en la ficha)" disabled>`)}`}
    ${field('Valor de la inscripción ($)', `<input name="inscTotal" type="number" min="0" value="${esc(insc.total === '' ? '' : insc.total)}" placeholder="Automático">`)}
    ${field('Forma de pago de la inscripción', select('inscPagos', [['1', 'En 1 pago'], ['2', 'En 2 pagos (cancela el mes siguiente)']], String(insc.pagos || 1)))}
    ${field('Apto médico', select('apto', [['no', 'No presentó'], ['si', 'Presentado']], a.apto ? 'si' : 'no'))}
    ${field('Descuento fijo en cuotas (%)', `<input name="descuento" type="number" min="0" max="100" step="0.5" value="${+a.descuento || ''}" placeholder="0">`)}
    ${field('Motivo del descuento', `<input name="descMotivo" value="${esc(a.descMotivo)}" placeholder="Ej: hermanos, beca">`, 'span2')}
    ${field('Observaciones', `<textarea name="notas" rows="2">${esc(a.notas)}</textarea>`, 'span3')}
  </div>`;
}
function leerAlumno(fd, prev = {}) {
  const v = k => String(fd.get(k) ?? '').trim(), mode = v('_mode') || 'all';
  const showG = mode === 'grupo' || mode === 'all', showAc = mode !== 'sg', showSG = mode === 'sg' || mode === 'all';
  const grupoIds = showG ? fd.getAll('grupoIds') : (prev.grupoIds || []);
  const acad = showAc ? v('acad') : (prev.acad || '');
  const r = {
    nombre: v('nombre'), apellido: v('apellido'), dni: v('dni').replace(/\D/g, ''), fechaNac: v('fechaNac'),
    telefono: v('telefono'), email: v('email'), tutor: v('tutor'), telTutor: v('telTutor'),
    fechaInscripcion: v('fechaInscripcion') || todayISO(), grupoIds, acad,
    especIds: acad ? (showAc ? fd.getAll('especIds') : prev.especIds || []) : [],
    ca: showG ? fd.get('ca') === 'on' : !!prev.ca, box: showG ? fd.get('box') === 'on' : !!prev.box,
    planSG: showSG ? v('planSG') : (prev.planSG || ''),
    apto: v('apto') === 'si', descuento: Math.min(100, Math.max(0, +v('descuento') || 0)), descMotivo: v('descMotivo'), notas: v('notas'),
  };
  if (r.grupoIds.length || r.acad) r.planSG = '';
  if (!r.grupoIds.length) { r.ca = false; r.box = false; }
  const anio = +v('inscCiclo') || cicloActual().anio, previa = (prev.inscs || {})[anio] || {};
  r.inscCiclo = anio;
  r.inscs = { ...(prev.inscs || {}), [anio]: { total: v('inscTotal') === '' ? precioInscCiclo(r, anio) : +v('inscTotal') || 0, pagos: +v('inscPagos') || 1, previo: +previa.previo || 0, previoFecha: previa.previoFecha || '' } };
  return r;
}
function previewAlumno(f) {
  const box = $('[data-prev]', f); if (!box) return;
  const a = leerAlumno(new FormData(f), {}), c = composicion(a, mesTrabajo()), ins = a.inscs[a.inscCiclo];
  const inscTxt = `Inscripción ciclo ${a.inscCiclo}: ${money(ins.total)}${ins.pagos === 2 ? ` en 2 pagos de ${money(ins.total / 2)}` : ''}`;
  box.innerHTML = c.total ? `<div class="prev-h">Cuota mensual normal: <strong>${money(aplicar(c.total, 0, a.descuento))}</strong> <span class="small muted">(${c.L.map(l => `${esc(l.txt)} ${money(l.monto)}`).join(' + ')})</span></div><div class="small muted">${preciosTramo(c.t, a.descuento)}</div><div class="small muted">${inscTxt}</div>`
    : `<div class="small muted">Elegí grupo, Academy o combo para ver la cuota. ${ins.total ? inscTxt : ''}</div>`;
}
function validarAlumno(a, id) {
  if (!a.nombre || !a.apellido) { toast('Completá nombre y apellido', 'err'); return false; }
  if (a.dni) { const dup = db.alumnos.find(x => x.dni === a.dni && x.id !== id); if (dup && !confirm(`Ya existe un alumno con DNI ${a.dni}: ${nombreAl(dup)}.\n¿Guardar igual?`)) return false; }
  if (!a.grupoIds.length && !a.acad && !a.planSG && !confirm('No elegiste grupo, Academy ni combo (sólo tomará clases sueltas). ¿Guardar igual?')) return false;
  return true;
}
function vAlumnos() {
  let als = [...db.alumnos];
  if (ui.aEstado === 'activos') als = als.filter(activo); else if (ui.aEstado === 'bajas') als = als.filter(a => !activo(a));
  if (ui.aGrupo === 'sg') als = als.filter(sinGrupo); else if (ui.aGrupo) als = als.filter(a => esMiembro(a, ui.aGrupo));
  if (ui.aQ) { const q = norm(ui.aQ); als = als.filter(a => norm(`${a.nombre} ${a.apellido} ${a.dni} ${a.tutor}`).includes(q)); }
  als.sort(byName);
  const mode = ['grupo', 'academy', 'sg'].includes(ui.insTipo) ? ui.insTipo : 'grupo';
  return `${head('Alumnos e inscripción', 'Grupos, Academy y alumnos sin grupo (combos)', `<button class="btn" data-act="csvAlumnos">Exportar listado (CSV)</button>`)}
  <form class="card" data-form="inscribir" novalidate>
    <div class="card-h"><h3>Nueva inscripción</h3>${chipsUi('insTipo', [['grupo', 'Alumno de grupo'], ['academy', 'Academy'], ['sg', 'Sin grupo (combos)']], 'margin:0')}</div>
    ${alumnoFields({}, mode)}
    <div class="form-foot"><label class="field chk" style="padding:0;margin-right:auto"><input type="checkbox" name="cobrarYa" checked> Ir a cobrar la inscripción al guardar</label><button type="reset" class="btn ghost">Limpiar</button><button type="submit" class="btn primary">Inscribir</button></div>
  </form>
  <section class="card">
    <div class="card-h"><h3>Alumnos <span class="muted small">(${als.length})</span></h3></div>
    <div class="filters">
      ${uiSearch('aQ', 'Buscar por nombre, DNI o responsable…')}
      ${uiSelect('aGrupo', [...grupoOpts(), ['sg', 'Sin grupo (combos / sueltas)']], 'Todos')}
      ${uiSelect('aEstado', [['activos', 'Activos'], ['bajas', 'Dados de baja'], ['todos', 'Todos']], null)}
    </div>
    ${als.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alumno</th><th>DNI</th><th>Edad</th><th>Inscripto en</th><th>Contacto</th><th class="r">Cuota</th><th>Inscripción</th><th>Estado</th><th></th></tr></thead><tbody>
      ${als.map(a => `<tr class="${activo(a) ? '' : 'row-off'}">
        <td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a>${descBadge(a)}</td><td>${esc(a.dni || '—')}</td><td>${edad(a.fechaNac)}</td>
        <td>${etiquetasAlumno(a)}</td><td class="small">${esc(a.telefono || a.telTutor || '—')}${a.tutor ? `<br><span class="muted">${esc(a.tutor)}</span>` : ''}</td>
        <td class="r">${money(aplicar(cuotaMes(a, thisMonth()), 0, a.descuento))}</td><td>${inscEstado(a)}${proxCicloBadge(a)}</td><td>${activo(a) ? deudaBadge(a) : badge('Baja')}</td>
        <td class="actions">${activo(a) ? `<button class="btn sm primary" data-act="cobIr" data-id="${a.id}">Cobrar</button>` : ''}<button class="lnk" data-act="alumnoEditar" data-id="${a.id}">Editar</button>${activo(a) ? `<button class="lnk del" data-act="alumnoBaja" data-id="${a.id}">Baja</button>` : `<button class="lnk" data-act="alumnoAlta" data-id="${a.id}">Reactivar</button>`}</td>
      </tr>`).join('')}
    </tbody></table></div>` : empty('No hay alumnos que coincidan.')}
  </section>`;
}
function registrarCambioGrupos(a, antes) {
  const quitados = antes.filter(id => !a.grupoIds.includes(id) && a.acad !== id), agregados = [...a.grupoIds, a.acad].filter(id => id && !antes.includes(id));
  if (quitados.length || agregados.length) db.cambios.push({ id: uid(), alumnoId: a.id, fecha: todayISO(), quitados, agregados });
}
function alumnoForm(a) {
  modal(`Editar · ${nombreAl(a)}`, alumnoFields(a, 'all'), {
    wide: true, onInput: f => previewAlumno(f),
    onSubmit: (v, fd) => {
      const n = leerAlumno(fd, a); if (!validarAlumno(n, a.id)) return false;
      const antes = [...a.grupoIds, a.acad].filter(Boolean);
      Object.assign(a, n); registrarCambioGrupos(a, antes); toast('Datos actualizados');
    }
  });
}
function fichaAlumno(aid) {
  const a = alumno(aid); if (!a) return;
  const cur = thisMonth(), ins = (a.fechaInscripcion || cur).slice(0, 7);
  let desde = addMonth(cur, -11); if (ins > desde) desde = ins;
  const meses = monthsBetween(desde, addMonth(cur, 2)), deuda = deudaAlumno(a), i = inscInfo(a), comp = composicion(a, cur);
  const movs = db.movs.filter(m => m.alumnoId === aid).sort((x, y) => y.ts.localeCompare(x.ts));
  const grid = `<div class="hist"><table class="tbl hist-t"><thead><tr>${meses.map(m => `<th class="c">${fmtMonthShort(m)}</th>`).join('')}</tr></thead><tbody><tr>${meses.map(m => {
    const p = pagoDe(aid, m);
    if (p) return `<td class="c"><span class="cell ${p.historico ? 'hist' : 'ok'}" title="${esc(detallePago(p).replace(/<[^>]+>/g, ''))} · ${money(p.monto)}">✓</span></td>`;
    const debe = m <= cur && m >= db.config.inicioControl && enMes(a, m) && cuotaMes(a, m) > 0;
    return `<td class="c"><span class="cell ${debe ? 'due' : 'na'}" title="${debe ? 'Adeuda ' + money(esperado(a, m)) : ''}">${debe ? '!' : ''}</span></td>`;
  }).join('')}</tr></tbody></table></div><p class="small muted">✓ verde: cobrado en caja · ✓ gris: pago anterior · ! adeudada</p>`;
  modal(nombreAl(a), `
    <dl class="dl">
      <div><dt>DNI</dt><dd>${esc(a.dni || '—')}</dd></div>
      <div><dt>Edad</dt><dd>${a.fechaNac ? `${edad(a.fechaNac)} años` : '—'}</dd></div>
      <div><dt>Teléfono</dt><dd>${esc(a.telefono || '—')}</dd></div>
      <div><dt>Responsable</dt><dd>${esc(a.tutor || '—')}${a.telTutor ? ' · ' + esc(a.telTutor) : ''}</dd></div>
      <div><dt>Inscripto</dt><dd>${fmtDate(a.fechaInscripcion)}${a.fechaBaja ? ` · <span style="color:var(--err)">Baja ${fmtDate(a.fechaBaja)}${a.motivoBaja ? ' (' + esc(a.motivoBaja) + ')' : ''}</span>` : ''}</dd></div>
      <div><dt>Apto médico</dt><dd>${a.apto ? badge('Presentado', 'ok') : badge('No presentó', 'err')}</dd></div>
      <div style="grid-column:span 2"><dt>Inscripto en</dt><dd>${etiquetasAlumno(a)}</dd></div>
    </dl>
    <h4 class="sub">Cuota mensual ${comp.total ? money(aplicar(comp.total, 0, a.descuento)) : ''}${+a.descuento ? ` <span class="small muted">(con ${a.descuento}% de descuento: ${esc(a.descMotivo)})</span>` : ''}</h4>
    ${comp.L.length ? `<p class="small muted" style="margin:0 0 6px">${comp.L.map(l => `${esc(l.txt)} ${money(l.monto)}`).join(' + ')}</p><p class="small muted" style="margin:0 0 10px">${preciosTramo(comp.t, a.descuento)}</p>` : ''}
    <h4 class="sub">Inscripciones por ciclo lectivo</h4>
    <table class="tbl"><thead><tr><th>Ciclo</th><th>Estado</th><th class="r">Total</th><th>Pagos</th></tr></thead><tbody>
      ${ciclosOrd().filter(c => (a.inscs || {})[c.anio] || inscInfo(a, c.anio).pagos.length || c.anio === cicloActual().anio).map(c => { const x = inscInfo(a, c.anio), r = (a.inscs || {})[c.anio]; return `<tr><td><strong>${c.anio}</strong>${c.anio === cicloActual().anio ? ' <span class="small muted">(actual)</span>' : ''}</td><td>${inscEstado(a, c.anio)}</td><td class="r">${money(x.total)}<br><span class="small muted">${x.modo === 2 ? 'en 2 pagos' : 'en 1 pago'}</span></td><td class="small">${x.pagos.map(p => `${fmtDate(p.fecha)} ${money(p.monto)} (${p.medio})`).join('<br>') || ''}${+r?.previo ? `${x.pagos.length ? '<br>' : ''}Pago anterior: ${money(r.previo)}` : ''}${!x.pagos.length && !+r?.previo ? '—' : ''}</td></tr>`; }).join('')}
    </tbody></table>
    <h4 class="sub">Cuotas ${activo(a) ? (deuda.length ? badge(`Debe ${deuda.length} · ${money(sum(deuda, d => d.monto))}`, 'err') : badge('Al día', 'ok')) : ''}</h4>
    ${grid}
    ${movs.length ? `<h4 class="sub">Pagos registrados en caja</h4><table class="tbl"><thead><tr><th>Fecha</th><th>Detalle</th><th>Medio</th><th>Atendió</th><th class="r">Monto</th></tr></thead><tbody>
      ${movs.map(m => `<tr class="${m.anulado ? 'anul' : ''}"><td>${fmtDate(m.dia)} ${m.hora}</td><td>${esc(m.concepto)}</td><td>${medioBadge(m.medio)} <span class="small">${esc(compTxt(m))}</span></td><td>${esc(m.recep)}</td><td class="r">${money(m.monto)}</td></tr>`).join('')}
    </tbody></table>` : ''}
    <div class="modal-actions"><button type="button" class="btn" data-act="alumnoEditar" data-id="${a.id}">Editar datos</button>${activo(a) ? `<button type="button" class="btn primary" data-act="cobIr" data-id="${a.id}">Cobrar</button>` : ''}</div>`, { wide: true });
}

/* =====================================================================
   CUOTAS (estado) y PONERSE AL DÍA
   ===================================================================== */
function filtrarCuotas(mes) {
  let cs = cuotasDelMes(mes, ui.cTipo);
  if (ui.cGrupo) cs = cs.filter(c => esMiembro(c.a, ui.cGrupo));
  if (ui.cEstado) cs = cs.filter(c => ui.cEstado === 'pagado' ? c.pago : !c.pago);
  if (ui.cQ) { const q = norm(ui.cQ); cs = cs.filter(c => norm(`${c.a.nombre} ${c.a.apellido} ${c.a.dni}`).includes(q)); }
  return cs.sort((x, y) => byName(x.a, y.a));
}
function vCuotas() {
  const mes = ui.mes, cs = filtrarCuotas(mes), pag = cs.filter(c => c.pago), pend = cs.filter(c => !c.pago);
  return `${head('Cuotas', `Quién pagó y quién no · ${fmtMonth(mes)}`, `${monthNav('mes')}<a class="btn" href="#aldia">Ponerse al día</a><button class="btn" data-act="csvCuotas">Exportar (CSV)</button>`)}
  ${chipsUi('cTipo', [['', 'Todos'], ['school', 'Grupos'], ['academy', 'Academy'], ['sg', 'Sin grupo']])}
  <div class="kpis">
    ${kpi('Pagaron', `${pag.length}`, plata(sum(pag, c => c.monto)), 'ok')}
    ${kpi('No pagaron', `${pend.length}`, `${plata(sum(pend, c => c.monto))} si pagan hoy`, pend.length ? 'warn' : '')}
    ${kpi('Cumplimiento', (cs.length ? Math.round(pag.length / cs.length * 100) : 0) + '%', `${cs.length} cuota(s)`, 'acc')}
    ${mes === mesTrabajo() ? kpi(esRetro() ? `Precio al ${fmtDate(hoy())}` : 'Precio de hoy', tramoDe(mes).label.split(' (')[0], tramoDe(mes).key === 'rec' ? `cuota normal + ${db.config.recargo}%` : tramoDias(+tramoDe(mes).key)) : ''}
  </div>
  ${mes < thisMonth() ? `<div class="banner info"><span>Estás viendo un mes anterior. Para registrar un pago que se hizo en ${fmtMonth(mes)} y no se cargó, elegí la <strong>fecha de trabajo</strong> de ese día: se guarda en la caja de esa fecha y no en la de hoy.</span><button class="btn sm" data-act="trabajarEn" data-dia="${mes}-${pad(Math.min(15, new Date(+mes.slice(0, 4), +mes.slice(5), 0).getDate()))}">Trabajar en ${fmtMonth(mes)}</button></div>` : ''}
  <section class="card">
    <div class="filters">${uiSearch('cQ', 'Buscar alumno o DNI…')}${uiSelect('cGrupo', grupoOpts(), 'Todos los grupos')}${uiSelect('cEstado', [['pendiente', 'No pagaron'], ['pagado', 'Pagaron']], 'Todos')}</div>
    ${cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alumno</th><th>Inscripto en</th><th class="r">Monto</th><th>Estado</th><th>Detalle</th><th></th></tr></thead><tbody>
      ${cs.map(({ a, pago, monto }) => `<tr class="${activo(a) ? '' : 'row-off'}"><td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a>${descBadge(a)}</td><td>${etiquetasAlumno(a)}</td><td class="r"><strong>${money(monto)}</strong></td>
        <td>${pago ? badge(pago.historico ? 'Pagó (anterior)' : 'Pagó', 'ok') : thisMonth() > mes ? badge('Atrasada', 'err') : badge('Pendiente', 'warn')}</td>
        <td class="small">${pago ? detallePago(pago) : esc(tramoDe(mes).label)}</td>
        <td class="actions">${pago ? '' : `<button class="btn sm primary" data-act="cobIr" data-id="${a.id}">Cobrar</button>`}</td></tr>`).join('')}
    </tbody></table></div>` : empty(db.alumnos.length ? 'No hay cuotas que coincidan.' : 'Todavía no hay alumnos.')}
  </section>`;
}
function vAlDia() {
  const opciones = [...grupoOpts(), ['sg', 'Sin grupo (combos)']];
  if (!opciones.some(o => o[0] === ui.adG)) ui.adG = opciones[0]?.[0] || '';
  const cur = thisMonth(), meses = monthsBetween(ui.adDesde, cur), anioI = cicloActual().anio;
  const als = db.alumnos.filter(a => activo(a) && (ui.adG === 'sg' ? sinGrupo(a) && a.planSG : esMiembro(a, ui.adG))).sort(byName);
  const cell = (a, m) => {
    const p = pagoDe(a.id, m), d = `data-aid="${a.id}" data-mes="${m}"`;
    if (p) return p.historico ? `<button class="cell hist" data-act="histToggle" ${d} title="Pago anterior · clic para desmarcar">✓</button>` : `<span class="cell ok" title="Cobrado en caja el ${fmtDate(p.fecha)}">✓</span>`;
    if (cuotaMes(a, m) <= 0) return `<span class="cell na">·</span>`;
    if ((a.fechaInscripcion || '').slice(0, 7) > m) return `<span class="cell na" title="Todavía no estaba inscripto">–</span>`;
    return `<button class="cell ${m >= db.config.inicioControl ? 'due' : 'empty'}" data-act="histToggle" ${d} title="Clic para marcar como pagada"></button>`;
  };
  return `${head('Ponerse al día', 'Marcá lo que ya se pagó antes de usar el sistema')}
  <div class="banner info"><span><strong>Esto no suma a la caja.</strong> Sólo deja registrado quién ya pagó. Los cobros nuevos se hacen desde <a href="#cobrar">Cobrar</a>.</span></div>
  <section class="card">
    <div class="filters">
      ${field('Grupo', uiSelect('adG', opciones, null))}
      ${field('Mostrar desde', `<input type="month" id="f-adDesde" data-ch="ui" data-key="adDesde" value="${ui.adDesde}">`)}
      ${field('Se considera deuda desde', `<input type="month" value="${db.config.inicioControl}" data-ch="config" data-key="inicioControl">`)}
    </div>
    <p class="small muted">Clic en un casillero para marcar o desmarcar. Rojo: cuenta como deuda · blanco: antes del inicio del control · ✓ gris: pago anterior · ✓ verde: cobrado en caja.</p>
    ${als.length ? `<div class="hist"><table class="tbl hist-t"><thead><tr><th>Alumno</th>${meses.map(m => `<th class="c">${fmtMonthShort(m)}<br><button class="lnk small" data-act="histCol" data-mes="${m}" title="Marcar a todos como pagado">todos</button></th>`).join('')}<th class="c">Inscripción ${anioI}</th></tr></thead><tbody>
      ${als.map(a => { const i = inscInfo(a, anioI), r = (a.inscs || {})[anioI]; return `<tr><td style="white-space:nowrap"><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a></td>${meses.map(m => `<td class="c">${cell(a, m)}</td>`).join('')}
        <td class="c" style="white-space:nowrap">${!i.total ? '<span class="muted small">—</span>' : i.saldo === 0 ? (+r?.previo ? `<button class="cell hist" data-act="inscPrev" data-id="${a.id}" data-anio="${anioI}" data-v="0" title="Clic para desmarcar">✓</button>` : '<span class="cell ok">✓</span>') : `${i.modo === 2 && !i.pagado ? `<button class="btn sm" data-act="inscPrev" data-id="${a.id}" data-anio="${anioI}" data-v="mitad">Pagó el 1ro</button> ` : ''}<button class="btn sm" data-act="inscPrev" data-id="${a.id}" data-anio="${anioI}" data-v="todo">Pagó todo</button>`}</td></tr>`; }).join('')}
    </tbody></table></div>` : empty('No hay alumnos activos acá.')}
  </section>`;
}

/* =====================================================================
   CARGAR PAGOS ANTERIORES (migración del sistema anterior)
   ===================================================================== */
const cpKey = (mes, aid) => mes + '|' + aid;
function alumnosCP(mes) {
  return db.alumnos.filter(a => (ui.cpG === 'sg' ? sinGrupo(a) && a.planSG : !ui.cpG || esMiembro(a, ui.cpG))
    && (a.fechaInscripcion || '0000').slice(0, 7) <= mes && (!a.fechaBaja || a.fechaBaja.slice(0, 7) >= mes)
    && (cuotaMes(a, mes) > 0 || pagoDe(a.id, mes))).sort(byName);
}
/** Datos de una fila: fecha, medio, importe (calculado según la fecha y la categoría, o escrito a mano). */
function filaCP(a, mes) {
  const r = ui.cp[cpKey(mes, a.id)] || {}, fecha = r.fecha || ui.cpFecha || `${mes}-10`;
  const tr = tramoDe(mes, fecha), calc = precioTramo(composicion(a, mes), tr.key, a.descuento).final;
  const manual = r.importe != null && r.importe !== '' && Math.round(+r.importe) !== calc;
  return { on: !!r.on, fecha, medio: r.medio || 'Efectivo', comp: r.comp || '', tr, calc, manual, importe: manual ? Math.round(+r.importe) : calc };
}
function vMigrar() {
  const mes = ui.cpMes, hoyR = todayISO(), als = alumnosCP(mes);
  const pagos = als.filter(a => pagoDe(a.id, mes)), pend = als.filter(a => !pagoDe(a.id, mes));
  const sel = pend.map(a => ({ a, f: filaCP(a, mes) })).filter(x => x.f.on);
  return `${head('Cargar pagos anteriores', 'Pasá al sistema los cobros de meses anteriores (por ejemplo, octubre y noviembre del sistema anterior)')}
  <div class="banner info"><span>Cada pago se guarda en la <strong>caja del día en que se cobró</strong> (no en la de hoy), con el mes de cuota que elijas acá. Los que ya figuran pagados no se pueden cargar dos veces. El comprobante es opcional para lo que viene del sistema anterior.</span></div>
  <section class="card">
    <div class="filters">
      ${field('Mes de la cuota', monthNav('cpMes'))}
      ${field('Grupo / categoría', uiSelect('cpG', [...grupoOpts(), ['sg', 'Sin grupo (combos)']], 'Todos los alumnos'))}
      ${field('Fecha de pago sugerida', `<input type="date" id="f-cpFecha" data-ch="ui" data-key="cpFecha" value="${ui.cpFecha || `${mes}-10`}" max="${hoyR}">`)}
      <div class="vhead-actions" style="align-self:flex-end"><button class="btn sm" data-act="cpTodos">Tildar todos los pendientes</button><button class="btn sm" data-act="cpNinguno">Destildar</button></div>
    </div>
    <div class="kpis" style="margin:0 0 12px">
      ${kpi(`Pagaron ${fmtMonth(mes)}`, pagos.length, plata(sum(pagos, a => pagoDe(a.id, mes).monto)), 'ok')}
      ${kpi('Pendientes', pend.length, 'los que no tildes siguen como pendientes', pend.length ? 'warn' : '')}
      ${kpi('Para registrar ahora', sel.length, money(sum(sel, x => x.f.importe)), 'acc')}
    </div>
    ${als.length ? `<div class="tbl-wrap"><table class="tbl cp-t"><thead><tr><th></th><th>Alumno</th><th>Fecha real del pago</th><th>Medio</th><th class="r">Importe pagado</th><th>Comprobante (opcional)</th></tr></thead><tbody>
      ${als.map(a => {
        const p = pagoDe(a.id, mes);
        if (p) return `<tr class="row-ok"><td>✓</td><td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a><br><span class="small">${etiquetasAlumno(a)}</span></td><td colspan="4">${badge(p.historico ? 'Ya figuraba pagada (pago anterior)' : 'Ya pagó', 'ok')} <span class="small">${money(p.monto)} · ${detallePago(p)}</span></td></tr>`;
        const f = filaCP(a, mes), k = a.id;
        return `<tr class="${f.on ? 'cp-on' : ''}"><td><input type="checkbox" data-ch="cp" data-aid="${k}" data-f="on" ${f.on ? 'checked' : ''}></td>
          <td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a><br><span class="small">${etiquetasAlumno(a)}</span></td>
          <td><input type="date" data-ch="cp" data-aid="${k}" data-f="fecha" value="${f.fecha}" max="${hoyR}"></td>
          <td><select data-ch="cp" data-aid="${k}" data-f="medio">${opts(M_ALL.map(x => [x, x]), f.medio)}</select></td>
          <td class="r"><input type="number" class="num wide" min="0" data-ch="cp" data-aid="${k}" data-f="importe" value="${f.importe}"><br><span class="small ${f.manual ? 'rec' : 'muted'}">${f.manual ? `a mano (calculado ${money(f.calc)})` : esc(f.tr.label.split(' (')[0])}</span></td>
          <td><input data-ch="cp" data-aid="${k}" data-f="comp" value="${esc(f.comp)}" placeholder="${f.medio === 'Efectivo' ? 'Nº de comprobante' : 'Últimos 4 dígitos'}" style="width:140px"></td></tr>`;
      }).join('')}
    </tbody></table></div>` : empty('No hay alumnos con cuota en ese mes para el filtro elegido.')}
    <div class="form-foot"><span class="small muted" style="margin-right:auto">Registra: <strong>${esc(recep || '—')}</strong></span><button class="btn primary" data-act="cpRegistrar" ${sel.length ? '' : 'disabled'}>Registrar ${sel.length} pago(s) · ${money(sum(sel, x => x.f.importe))}</button></div>
  </section>`;
}
function registrarPagosAnteriores() {
  if (!needRecep()) return;
  const mes = ui.cpMes, hoyR = todayISO();
  const filas = alumnosCP(mes).filter(a => !pagoDe(a.id, mes)).map(a => ({ a, f: filaCP(a, mes) })).filter(x => x.f.on);
  if (!filas.length) return;
  const malas = filas.filter(x => !x.f.fecha || x.f.fecha > hoyR || !(x.f.importe > 0));
  if (malas.length) { toast(`Revisá fecha e importe de: ${malas.map(x => nombreAl(x.a)).join(', ')}`, 'err'); return; }
  const dias = [...new Set(filas.map(x => x.f.fecha))].sort();
  if (!confirm(`Se van a registrar ${filas.length} pago(s) de la cuota de ${fmtMonth(mes)} por ${money(sum(filas, x => x.f.importe))}.\nCada uno queda en la caja de su fecha (${dias.map(fmtDate).join(', ')}), no en la de hoy.\n¿Continuar?`)) return;
  let n = 0;
  for (const { a, f } of filas) {
    if (pagoDe(a.id, mes)) continue;   // nunca duplicar
    const comp = f.medio === 'Efectivo' ? { nro: f.comp, migrado: true } : { ult4: f.comp, migrado: true };
    const txt = `Cuota ${fmtMonth(mes)} · ${f.manual ? 'importe del sistema anterior' : f.tr.label.split(' (')[0]}`;
    const mov = registrarMov({ area: !schoolGroups(a).length && a.acad ? 'academy' : 'cuota', concepto: `Cuota ${fmtMonthShort(mes)} (carga de pagos anteriores)`, alumnoId: a.id, items: [{ tipo: 'cuota', mes, base: f.calc, tramo: f.tr.label, txt, monto: f.importe, manual: f.manual || undefined }], monto: f.importe, medio: f.medio, comp, dia: f.fecha, migracion: true });
    db.pagos.push({ id: uid(), alumnoId: a.id, periodo: mes, monto: f.importe, base: precioTramo(composicion(a, mes), '2').final, tramo: f.manual ? 'Importe del sistema anterior' : f.tr.label, manual: f.manual || undefined, movId: mov.id, historico: false, fecha: f.fecha, medio: f.medio, migracion: true });
    delete ui.cp[cpKey(mes, a.id)]; n++;
  }
  marcarAccion(`Carga de ${n} pago(s) anteriores · cuota ${fmtMonth(mes)}`);
  save(); render(); toast(`${n} pago(s) registrados en sus cajas`);
}

/* ---------- Eliminar / desactivar / reasignar grupos y categorías ---------- */
function grupoBorrarForm(g) {
  if (!g) return;
  const tipo = g.categoria === 'academy' ? 'la categoría' : 'el grupo', miembros = db.alumnos.filter(a => esMiembro(a, g.id)).sort(byName);
  if (!miembros.length) {
    if (!confirm(`¿Eliminar ${tipo} “${g.nombre}”? No tiene alumnos asociados.\n(Se puede deshacer con “Deshacer”.)`)) return;
    marcarAccion(`Eliminar ${tipo} “${g.nombre}”`);
    db.grupos = db.grupos.filter(x => x !== g); db.planes.forEach(p => { if (p.grupoId === g.id) p.grupoId = ''; });
    save(); render(); toast('Eliminado'); return;
  }
  const otros = gruposOrdenados(g.categoria === 'academy' ? 'academy' : 'school').filter(x => x.id !== g.id);
  modal(`Eliminar ${tipo} “${g.nombre}”`, `<div class="banner err-b"><span>Tiene <strong>${miembros.length} alumno(s)</strong> asociados (${miembros.filter(activo).length} activos). Para no perder información, elegí qué hacer:</span></div>
    <label class="check"><input type="radio" name="op" value="reasignar" ${otros.length ? 'checked' : 'disabled'}><span><strong>Pasar los alumnos a otra ${g.categoria === 'academy' ? 'categoría' : 'grupo'} y eliminar ${tipo}</strong></span></label>
    <div style="margin:4px 0 10px 28px">${otros.length ? select('destino', otros.map(x => [x.id, `${CATS[x.categoria]} · ${x.nombre}`]), otros[0].id) : '<span class="small muted">No hay otra opción para reasignar.</span>'}</div>
    <label class="check"><input type="radio" name="op" value="desactivar" ${otros.length ? '' : 'checked'}><span><strong>Desactivar ${tipo}</strong>: deja de aparecer para inscribir y en las listas, pero los alumnos y su historial quedan igual. Se puede reactivar.</span></label>
    <p class="small muted">Alumnos: ${miembros.map(a => esc(nombreAl(a))).join(' · ')}</p>`, {
    submit: 'Confirmar',
    onSubmit: v => {
      if (v('op') === 'desactivar') { marcarAccion(`Desactivar ${tipo} “${g.nombre}”`); g.inactivo = true; toast(`“${g.nombre}” desactivado`); return; }
      const dest = grupo(v('destino')); if (!dest) { toast('Elegí a dónde pasar los alumnos', 'err'); return false; }
      marcarAccion(`Eliminar ${tipo} “${g.nombre}” (alumnos pasados a “${dest.nombre}”)`);
      for (const a of miembros) {
        const antes = [...a.grupoIds, a.acad].filter(Boolean);
        if (a.acad === g.id) a.acad = dest.id;
        if (a.grupoIds.includes(g.id)) a.grupoIds = [...new Set(a.grupoIds.map(id => id === g.id ? dest.id : id))];
        registrarCambioGrupos(a, antes);
      }
      db.grupos = db.grupos.filter(x => x !== g); db.planes.forEach(p => { if (p.grupoId === g.id) p.grupoId = ''; });
      toast(`Eliminado. ${miembros.length} alumno(s) pasados a “${dest.nombre}”`);
    }
  });
}
const inactivosHtml = div => { const gs = gruposOrdenados(div, true).filter(g => g.inactivo); return gs.length ? `<section class="card"><div class="card-h"><h3>Desactivados</h3></div>${gs.map(g => `<div class="hist-row"><span>${catBadge(g.categoria)} ${esc(g.nombre)} · ${db.alumnos.filter(a => esMiembro(a, g.id)).length} alumno(s)</span><span><button class="lnk" data-act="grupoReactivar" data-id="${g.id}">Reactivar</button><button class="lnk del" data-act="grupoBorrar" data-id="${g.id}">Eliminar</button></span></div>`).join('')}</section>` : ''; };

/* ---------- Deshacer ---------- */
const UNDO_KEY = 'andromeda-deshacer';
let undoStack = (() => { try { return JSON.parse(localStorage.getItem(UNDO_KEY)) || []; } catch (e) { return []; } })();
function persistirDeshacer() {
  const s = undoStack.slice();
  while (s.length) { try { localStorage.setItem(UNDO_KEY, JSON.stringify(s)); return; } catch (e) { s.shift(); } }
  try { localStorage.removeItem(UNDO_KEY); } catch (e) { /* sin espacio */ }
}
function deshacerUltima() {
  const u = undoStack[undoStack.length - 1];
  if (!u) { toast('No hay acciones para deshacer'); return; }
  const cuando = new Date(u.ts);
  if (!confirm(`¿Deshacer la última acción?\n\n“${u.label}”\n${u.recep ? `Hecha por ${u.recep} · ` : ''}${fmtDate(isoDate(cuando))} ${pad(cuando.getHours())}:${pad(cuando.getMinutes())}\n\nLos datos vuelven exactamente a como estaban justo antes.`)) return;
  let prev = null;
  try { prev = JSON.parse(u.estado); } catch (e) { prev = null; }
  if (!prev || !Array.isArray(prev.grupos) || !Array.isArray(prev.alumnos)) { toast('No se puede deshacer esta acción de forma segura (la copia está dañada). No se cambió nada.', 'err'); return; }
  const registro = [...(db.deshechos || []), { ts: new Date().toISOString(), recep, accion: u.label, hecha: u.ts }];
  undoStack.pop(); persistirDeshacer();
  const credenciales = db.config.admin;   // el acceso de administración no se revierte con "Deshacer"
  db = normalize(prev); db.deshechos = registro.slice(-200);
  if (credenciales) db.config.admin = credenciales; else delete db.config.admin;
  save({ sinDeshacer: true }); ui.cobInit = null; render();
  toast(`Deshecho: ${u.label}`);
}
/* =====================================================================
   ROLES: ACCESO DE ADMINISTRACIÓN (JEFA)
   Sólo con usuario y contraseña se ven los totales del mes y de la semana.
   La contraseña no se guarda: se guarda su huella (SHA-256 con sal).
   ===================================================================== */
/** SHA-256 en JavaScript puro (funciona también al abrir la app como archivo). */
function sha256(texto) {
  const ascii = unescape(encodeURIComponent(texto));
  const rr = (v, n) => (v >>> n) | (v << (32 - n)), maxWord = Math.pow(2, 32);
  const words = [], bitLen = ascii.length * 8;
  let hash = [], k = [], primos = 0, msg = ascii, res = '';
  const comp = {};
  for (let c = 2; primos < 64; c++) {
    if (!comp[c]) { for (let i = 0; i < 313; i += c) comp[i] = c; hash[primos] = (Math.pow(c, .5) * maxWord) | 0; k[primos++] = (Math.pow(c, 1 / 3) * maxWord) | 0; }
  }
  msg += '\x80'; while (msg.length % 64 - 56) msg += '\x00';
  for (let i = 0; i < msg.length; i++) words[i >> 2] |= msg.charCodeAt(i) << ((3 - i) % 4) * 8;
  words[words.length] = (bitLen / maxWord) | 0; words[words.length] = bitLen;
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16), old = hash; hash = hash.slice(0, 8);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
      const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i]
        + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
      const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(t1 + t2) | 0].concat(hash); hash[4] = (hash[4] + t1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
  }
  for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; res += (b < 16 ? '0' : '') + b.toString(16); }
  return res;
}
const huella = (sal, clave) => { let h = sal + ':' + clave; for (let i = 0; i < 1500; i++) h = sha256(sal + h); return h; };
const nuevaSal = () => Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
const codigoRecuperacion = () => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 10; i++) s += L[Math.floor(Math.random() * L.length)]; return s.slice(0, 5) + '-' + s.slice(5); };

const SESION_KEY = 'andromeda-sesion-admin', INACTIVIDAD_MIN = 15;
let sesionAdmin = (() => { try { const s = JSON.parse(sessionStorage.getItem(SESION_KEY)); return s && s.hasta > Date.now() ? s : null; } catch (e) { return null; } })();
const cuentaAdmin = () => db.config.admin && db.config.admin.hash ? db.config.admin : null;
const hayAdmin = () => !!cuentaAdmin();
/** Puede ver totales del mes/semana: la jefa con sesión iniciada (o todos, si todavía no se creó el acceso). */
const esAdmin = () => !hayAdmin() || !!(sesionAdmin && sesionAdmin.usuario === cuentaAdmin().usuario && sesionAdmin.hasta > Date.now());
function guardarSesion() { if (sesionAdmin) { sesionAdmin.hasta = Date.now() + INACTIVIDAD_MIN * 60000; try { sessionStorage.setItem(SESION_KEY, JSON.stringify(sesionAdmin)); } catch (e) { /* ignorar */ } } }
function cerrarSesion(motivo) { sesionAdmin = null; try { sessionStorage.removeItem(SESION_KEY); } catch (e) { /* ignorar */ } if ($('#dlg').open) $('#dlg').close(); render(); toast(motivo || 'Sesión de administración cerrada'); }
/** Monto que sólo ve la administración. */
const plata = n => esAdmin() ? money(n) : '<span class="oculto" title="Sólo administración">$ ••••</span>';
function bloqueado(titulo, que) {
  return `${head(titulo)}<section class="card bloqueo"><div class="candado">🔒</div><h3>Sólo para administración</h3><p class="muted">${que} se ve únicamente ingresando con el usuario y la contraseña de administración.</p><button class="btn primary" data-act="loginAdmin">Ingresar como administración</button></section>`;
}
function loginForm(despues) {
  const c = cuentaAdmin(); if (!c) return;
  modal('Ingreso de administración', `<div class="fgrid">
    ${field('Usuario', `<input name="usuario" autocomplete="username" required>`)}
    ${field('Contraseña', `<input name="clave" type="password" autocomplete="current-password" required>`)}
  </div><p class="small"><a href="#" data-act="recuperarAdmin">Olvidé la contraseña</a></p>`, {
    submit: 'Ingresar',
    onSubmit: v => {
      if (norm(v('usuario')) !== norm(c.usuario) || huella(c.sal, v('clave')) !== c.hash) { toast('Usuario o contraseña incorrectos', 'err'); return false; }
      sesionAdmin = { usuario: c.usuario, hasta: 0 }; guardarSesion(); toast(`Hola, ${c.usuario}`);
    },
    after: despues
  });
}
function crearAdminForm() {
  if (hayAdmin() && !esAdmin()) return loginForm();
  const c = cuentaAdmin();
  modal(c ? 'Cambiar usuario o contraseña de administración' : 'Crear acceso de administración', `<p class="muted" style="margin-top:0">${c ? 'Escribí los datos nuevos.' : 'Con este usuario y contraseña, sólo la administración (la jefa) va a poder ver los totales del mes y de la semana.'}</p>
    <div class="fgrid">
      ${field('Usuario', `<input name="usuario" required value="${esc(c?.usuario || '')}" autocomplete="username">`, 'span2')}
      ${field('Contraseña (mínimo 6 caracteres)', `<input name="clave" type="password" required autocomplete="new-password">`)}
      ${field('Repetir contraseña', `<input name="clave2" type="password" required autocomplete="new-password">`)}
    </div>`, {
    submit: c ? 'Guardar' : 'Crear acceso', sinDeshacer: true,
    onSubmit: v => {
      if (v('usuario').length < 2) { toast('Escribí un usuario', 'err'); return false; }
      if (v('clave').length < 6) { toast('La contraseña tiene que tener al menos 6 caracteres', 'err'); return false; }
      if (v('clave') !== v('clave2')) { toast('Las contraseñas no coinciden', 'err'); return false; }
      const sal = nuevaSal(), cod = c?.recSal ? null : codigoRecuperacion(), recSal = c?.recSal || nuevaSal();
      db.config.admin = { usuario: v('usuario'), sal, hash: huella(sal, v('clave')), recSal, recHash: cod ? huella(recSal, cod) : c.recHash, creado: c?.creado || new Date().toISOString(), cambiado: new Date().toISOString() };
      sesionAdmin = { usuario: v('usuario'), hasta: 0 }; guardarSesion();
      marcarAccion('Cambiar el acceso de administración');
      if (cod) setTimeout(() => mostrarCodigo(cod), 50); else toast('Acceso actualizado');
    }
  });
}
function mostrarCodigo(cod) {
  modal('Código de recuperación', `<p style="margin-top:0">Si alguna vez se olvida la contraseña, con este código se puede crear una nueva. <strong>Anotalo y guardalo en un lugar seguro</strong>: no se vuelve a mostrar.</p>
    <div class="codigo-rec">${cod}</div><p class="small muted">Recepción no lo necesita: es sólo para la administración.</p>`);
}
function recuperarForm() {
  const c = cuentaAdmin(); if (!c) return;
  modal('Recuperar el acceso de administración', `<div class="fgrid">
    ${field('Código de recuperación', `<input name="cod" required placeholder="XXXXX-XXXXX" style="text-transform:uppercase">`, 'span2')}
    ${field('Contraseña nueva (mínimo 6)', `<input name="clave" type="password" required autocomplete="new-password">`)}
    ${field('Repetir contraseña', `<input name="clave2" type="password" required autocomplete="new-password">`)}
  </div>`, {
    submit: 'Cambiar contraseña', sinDeshacer: true,
    onSubmit: v => {
      if (huella(c.recSal, v('cod').toUpperCase().replace(/\s/g, '')) !== c.recHash) { toast('El código de recuperación no es correcto', 'err'); return false; }
      if (v('clave').length < 6 || v('clave') !== v('clave2')) { toast('Revisá la contraseña nueva', 'err'); return false; }
      const cod = codigoRecuperacion(), sal = nuevaSal(), recSal = nuevaSal();
      Object.assign(c, { sal, hash: huella(sal, v('clave')), recSal, recHash: huella(recSal, cod), cambiado: new Date().toISOString() });
      sesionAdmin = { usuario: c.usuario, hasta: 0 }; guardarSesion();
      marcarAccion('Recuperar el acceso de administración');
      setTimeout(() => mostrarCodigo(cod), 50);
    }
  });
}
// cierre automático por inactividad
['click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (sesionAdmin) guardarSesion(); }, true));
setInterval(() => { if (sesionAdmin && sesionAdmin.hasta < Date.now()) cerrarSesion(`Se cerró la sesión de administración por ${INACTIVIDAD_MIN} minutos sin uso`); }, 30000);

/* =====================================================================
   PRECIOS POR MES, AUMENTOS, PLANES
   ===================================================================== */
/** Nuevo período de vigencia de tarifas (por ejemplo, los valores 2027), copiando los vigentes. */
function tarifaNuevaForm() {
  const sug = `${cicloActual().anio + 1}-02`;
  modal('Nuevo período de tarifas', `<div class="fgrid">
    ${field('Rige desde el mes', `<input name="desde" type="month" required value="${sug}">`)}
    ${field('Nombre', `<input name="nombre" placeholder="Ej: Valores 2027" value="Valores ${sug.slice(0, 4)}">`)}
    ${field('Copiar los importes de', select('base', tarifasOrd().map(t => [t.id, `${nombreTarifa(t)} (${vigenciaTxt(t)})`]), tarifaVigente().id), 'span2')}
    ${field('Aumentar al copiar (%)', `<input name="p" type="number" step="0.5" value="0">`)}
    ${field('Redondear a', select('red', [['1', 'Sin redondeo'], ['100', '$100'], ['500', '$500'], ['1000', '$1.000']], '100'))}
  </div><p class="small muted">Los valores anteriores no se modifican: las cuotas de meses anteriores a esta fecha se siguen calculando con su tarifa, y los pagos ya registrados conservan su importe. Después podés ajustar cada importe a mano.</p>`, {
    submit: 'Crear período',
    onSubmit: v => {
      const desde = v('desde'), base = tarifa(v('base')), p = +v('p') || 0, red = +v('red') || 1;
      if (!desde || !base) return false;
      const up = x => p ? Math.round((+x || 0) * (1 + p / 100) / red) * red : (+x || 0);
      const existente = db.tarifas.find(t => t.desde === desde);
      if (existente && !confirm(`Ya hay un período que rige desde ${fmtMonth(desde)}. ¿Reemplazar sus importes?`)) return false;
      const v2 = {}, x2 = {};
      for (const [k, arr] of Object.entries(base.v)) v2[k] = arr.map(up);
      for (const [k, n] of Object.entries(base.x)) x2[k] = up(n);
      if (existente) Object.assign(existente, { nombre: v('nombre'), v: v2, x: x2 });
      else { const t = { id: uid(), desde, nombre: v('nombre'), v: v2, x: x2 }; db.tarifas.push(t); ui.tarSel = t.id; }
      toast(`Período desde ${fmtMonth(desde)} guardado`);
    }
  });
}
const aumentoForm = tarifaNuevaForm;
function cicloNuevoForm() {
  const ult = ciclosOrd().slice(-1)[0], anio = (ult?.anio || +todayISO().slice(0, 4)) + 1;
  modal('Nuevo ciclo lectivo', `<div class="fgrid">
    ${field('Año del ciclo', `<input name="anio" type="number" min="2000" required value="${anio}">`)}
    ${field('Empieza (pretemporada)', `<input name="desde" type="month" required value="${anio}-02">`)}
    <label class="field chk spanall"><input type="checkbox" name="abierta" checked> Permitir cobrar la inscripción de este ciclo por anticipado</label>
  </div><p class="small muted">Se copian los valores de inscripción del ciclo ${ult?.anio || ''}; después podés cambiarlos.</p>`, {
    submit: 'Crear ciclo',
    onSubmit: (v, fd) => {
      const a = +v('anio'); if (ciclo(a)) { toast('Ese ciclo ya existe', 'err'); return false; }
      db.ciclos.push({ anio: a, desde: v('desde'), inscAbierta: !!fd.get('abierta'), insc: { ...(ult?.insc || {}) } });
      toast(`Ciclo ${a} creado`);
    }
  });
}
function planForm(p) {
  const nuevo = !p; p = p || { nombre: '', meses: 3, modo: 'porcentaje', valor: '' };
  modal(nuevo ? 'Nuevo plan de varios meses' : 'Editar plan', `<div class="fgrid">
    ${field('Nombre', `<input name="nombre" required value="${esc(p.nombre)}" placeholder="Ej: Trimestral">`)}
    ${field('Meses seguidos', `<input name="meses" type="number" min="2" max="12" required value="${p.meses}">`)}
    ${field('Beneficio', select('modo', [['porcentaje', 'Porcentaje de descuento'], ['precio', 'Precio total fijo']], p.modo))}
    ${field('Valor (% o $ total)', `<input name="valor" type="number" min="0" step="0.5" required value="${esc(p.valor)}">`)}
  </div>`, {
    onSubmit: v => { const o = { nombre: v('nombre'), meses: Math.max(2, +v('meses') || 3), modo: v('modo'), valor: +v('valor') || 0 }; if (nuevo) db.planes.push({ id: uid(), ...o }); else Object.assign(p, o); toast('Plan guardado'); }
  });
}

/* =====================================================================
   CLASES ABIERTAS Y BOX DE ENTRENAMIENTO
   ===================================================================== */
const asistDe = (hid, fecha) => db.asist.filter(x => x.horarioId === hid && x.fecha === fecha);
function modoAsist(a, h) {
  if (!a || !activo(a)) return null;
  if (sinGrupo(a) && planSG(a.planSG)) return 'plan';
  if (h.tipo === 'ca' && a.ca && !sinGrupo(a)) return 'ca';
  if (h.tipo === 'box' && a.box && !sinGrupo(a)) return 'box';
  return null;
}
const MODO_TXT = { ca: 'Clases abiertas (mensual)', box: 'Box (mensual)', plan: 'Combo', suelta: 'Clase suelta' };
function vClases() {
  const tab = ui.clTab === 'horarios' ? 'horarios' : 'asist';
  const header = head('Clases abiertas y box de entrenamiento', 'Horarios, listas de asistencia y clases sueltas', `<button class="btn" data-act="csvAsistMes">Exportar asistencia del mes (CSV)</button><button class="btn primary" data-act="horarioNuevo">+ Nueva clase en el horario</button>`);
  const tabs = chipsUi('clTab', [['asist', 'Asistencia'], ['horarios', 'Horarios']]);
  if (tab === 'horarios') {
    const dias = [1, 2, 3, 4, 5, 6, 0].filter(d => db.horarios.some(h => h.dia === d));
    return `${header}${tabs}${db.horarios.length ? dias.map(d => `<section class="card"><div class="card-h"><h3>${DIAS[d]}</h3></div><table class="tbl"><thead><tr><th>Hora</th><th>Clase</th><th>Profesor/a</th><th>Tipo</th><th class="r">Mín.</th><th class="r">Máx.</th><th></th></tr></thead><tbody>
      ${db.horarios.filter(h => h.dia === d).sort((x, y) => x.hora.localeCompare(y.hora)).map(h => `<tr><td><strong>${esc(h.hora)} hs</strong></td><td>${esc(h.estilo)}</td><td>${esc(h.profesor)}</td><td>${badge(TIPOS_H[h.tipo], h.tipo === 'box' ? 'mp' : 'brand')}</td><td class="r">${h.min}</td><td class="r">${h.max}</td><td class="actions"><button class="lnk" data-act="horarioEditar" data-id="${h.id}">Editar</button><button class="lnk del" data-act="horarioBorrar" data-id="${h.id}">✕</button></td></tr>`).join('')}
      </tbody></table></section>`).join('') : empty('Cargá las clases del horario (día, hora, estilo y profesor) con “+ Nueva clase en el horario”.')}`;
  }
  const f = ui.asFecha || todayISO(), dow = diaSemana(f);
  const hs = db.horarios.filter(h => h.dia === dow).sort((x, y) => x.hora.localeCompare(y.hora));
  const tot = sum(hs, h => asistDe(h.id, f).length);
  return `${header}${tabs}
  <div class="filters"><div class="monthnav"><button class="btn sm" data-act="diaNav" data-n="-1">‹</button><input type="date" id="f-asFecha" data-ch="ui" data-key="asFecha" value="${f}"><button class="btn sm" data-act="diaNav" data-n="1">›</button></div><strong style="font-size:16px">${DIAS[dow]} ${fmtDate(f)}</strong>${f !== todayISO() ? `<button class="btn sm" data-act="setui" data-key="asFecha" data-val="${todayISO()}">Hoy</button>` : ''}
    <span class="small muted" style="margin-left:auto">${hs.length} clase(s) · ${tot} asistente(s) · Clase suelta: ${money(db.config.claseSuelta)}</span></div>
  <datalist id="dl-as">${db.alumnos.filter(activo).sort(byName).map(a => `<option value="${esc(nombreCompleto(a))}">`).join('')}</datalist>
  ${hs.length ? `<div class="clases">${hs.map(h => {
    const L = asistDe(h.id, f), n = L.length;
    const est = n >= h.max ? badge('Completa', 'err') : n >= h.min ? badge('Se dicta', 'ok') : badge(`Faltan ${h.min - n} para el mínimo`, 'warn');
    return `<section class="card clase">
      <div class="clase-h"><div>${badge(TIPOS_H[h.tipo], h.tipo === 'box' ? 'mp' : 'brand')}<h3>${esc(h.estilo)}</h3><p class="small muted">${esc(h.hora)} hs${h.profesor ? ' · ' + esc(h.profesor) : ''}</p></div><div class="clase-n"><strong>${n}</strong><span>/ ${h.max}</span>${est}</div></div>
      ${barra(n, h.max)}
      <ol class="asist">${L.map(x => `<li><span>${x.alumnoId && alumno(x.alumnoId) ? `<a href="#" data-act="ficha" data-id="${x.alumnoId}">${esc(x.nombre)}</a>` : esc(x.nombre)}</span><span class="tag ${x.modo === 'suelta' ? 'tag-or' : ''}">${esc(x.modo === 'plan' ? (planSG(alumno(x.alumnoId)?.planSG)?.nombre || 'Combo') : MODO_TXT[x.modo])}</span><button class="lnk del" data-act="asistQuitar" data-id="${x.id}" title="Quitar">✕</button></li>`).join('') || '<li class="muted small">Todavía nadie.</li>'}</ol>
      ${n < h.max ? `<form data-form="asist" class="asist-add" novalidate><input type="hidden" name="h" value="${h.id}"><input name="nombre" list="dl-as" placeholder="Nombre y apellido" autocomplete="off" required><button class="btn sm primary">Agregar</button></form>` : '<p class="small muted">Cupo completo.</p>'}
      <button class="lnk" data-act="imprimirClase" data-id="${h.id}">Imprimir lista</button>
    </section>`;
  }).join('')}</div>` : empty(`No hay clases cargadas para los ${DIAS[dow].toLowerCase()}. Agregalas en la pestaña “Horarios”.`)}
  <p class="small muted">Si la persona tiene clases abiertas o box incluidos en su cuota, o un combo, se anota directamente. Si no, se le cobra la clase suelta.</p>`;
}
function horarioForm(h) {
  const nuevo = !h; h = h || { tipo: 'ca', dia: diaSemana(ui.asFecha || todayISO()) || 1, hora: '18:00', estilo: '', profesor: '', min: db.config.minClase, max: db.config.maxClase };
  modal(nuevo ? 'Nueva clase en el horario' : 'Editar clase', `<div class="fgrid">
    ${field('Tipo', select('tipo', Object.entries(TIPOS_H), h.tipo))}
    ${field('Día', select('dia', [1, 2, 3, 4, 5, 6, 0].map(d => [d, DIAS[d]]), h.dia))}
    ${field('Hora', `<input name="hora" type="time" required value="${esc(h.hora)}">`)}
    ${field('Estilo / clase', `<input name="estilo" required value="${esc(h.estilo)}" placeholder="Ej: House inicial">`)}
    ${field('Profesor/a', `<input name="profesor" value="${esc(h.profesor)}">`, 'span2')}
    ${field('Mínimo para que se dicte', `<input name="min" type="number" min="0" value="${h.min}">`)}
    ${field('Máximo (comodidad del salón)', `<input name="max" type="number" min="1" value="${h.max}">`)}
  </div>`, {
    onSubmit: v => { const o = { tipo: v('tipo'), dia: +v('dia'), hora: v('hora'), estilo: v('estilo'), profesor: v('profesor'), min: +v('min') || 0, max: +v('max') || db.config.maxClase }; if (nuevo) db.horarios.push({ id: uid(), ...o }); else Object.assign(h, o); toast('Guardado'); }
  });
}
function agregarAsistente(hid, nombre) {
  const h = horario(hid), f = ui.asFecha || todayISO(); if (!h || !nombre.trim()) return;
  const L = asistDe(hid, f);
  if (L.length >= h.max) { toast(`Cupo máximo (${h.max}) completo`, 'err'); return; }
  const a = buscarAlumno(nombre), nom = a ? nombreCompleto(a) : nombre.trim();
  if (L.some(x => (a && x.alumnoId === a.id) || norm(x.nombre) === norm(nom))) { toast('Ya está en la lista', 'err'); return; }
  let modo = modoAsist(a, h);
  if (modo === 'plan') {
    const p = planSG(a.planSG), lun = lunesDe(f), dom = addDays(lun, 6);
    const usadas = db.asist.filter(x => x.alumnoId === a.id && x.modo === 'plan' && x.fecha >= lun && x.fecha <= dom).length;
    if (p.veces && usadas >= p.veces) { if (!confirm(`${nom} ya usó ${usadas} de ${p.veces} clase(s) de su combo esta semana.\n¿Cobrarle esta como clase suelta?`)) return; modo = null; }
  }
  if (modo) { db.asist.push({ id: uid(), horarioId: hid, fecha: f, alumnoId: a.id, nombre: nom, modo, movId: null }); save(); render(); setTimeout(() => $(`form[data-form=asist] input[value="${hid}"]`)?.form.elements.nombre.focus(), 0); return; }
  const precio = +db.config.claseSuelta;
  if (!precio) { toast('Cargá el precio de la clase suelta en Configuración', 'err'); return; }
  cobroModal({
    titulo: 'Cobrar clase suelta', area: 'clase', concepto: `Clase suelta ${h.estilo} ${DIAS[h.dia]} ${fmtDate(f)}`, persona: nom, alumnoId: a?.id || null,
    items: [{ tipo: 'clase', txt: `Clase suelta · ${h.estilo} (${h.hora} hs)`, monto: precio }], total: precio, editable: true, medios: M_BASIC,
    apply: mov => db.asist.push({ id: uid(), horarioId: hid, fecha: f, alumnoId: a?.id || null, nombre: nom, modo: 'suelta', movId: mov.id })
  });
}

/* =====================================================================
   TALLERES Y WORKSHOPS
   ===================================================================== */
const insDeTaller = tid => db.tallerIns.filter(i => i.tallerId === tid);
const pagadoIns = i => ix().taller[i.id] || 0;
const saldoIns = i => Math.max(0, (+i.precio || 0) - pagadoIns(i));
function vTalleres() {
  const ts = [...db.talleres].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  if (!ui.tSel || !taller(ui.tSel)) ui.tSel = ts[0]?.id || null;
  const header = head('Talleres y workshops', 'Inscripción y cobro', `<button class="btn primary" data-act="tallerNuevo">+ Nuevo taller / workshop</button>`);
  if (!ts.length) return header + empty('Todavía no hay talleres ni workshops.');
  const t = taller(ui.tSel), ins = insDeTaller(t.id).sort((a, b) => a.persona.localeCompare(b.persona, 'es'));
  return `${header}
  <div class="chips">${ts.map(x => `<button class="chip ${x.id === t.id ? 'on' : ''}" data-act="setui" data-key="tSel" data-val="${x.id}">${esc(x.tipo)}: ${esc(x.nombre)} <span>${fmtDate(x.fecha)}</span></button>`).join('')}</div>
  <section class="card">
    <div class="card-h"><div><h3>${badge(esc(t.tipo), 'brand')} ${esc(t.nombre)}</h3><p class="small muted" style="margin:3px 0 0">${fmtDate(t.fecha)}${t.hora ? ' · ' + esc(t.hora) : ''}${t.profesor ? ' · ' + esc(t.profesor) : ''} · ${money(t.precio)}</p></div>
      <div class="vhead-actions"><button class="btn sm" data-act="tallerEditar" data-id="${t.id}">Editar</button><button class="btn sm danger" data-act="tallerBorrar" data-id="${t.id}">Eliminar</button></div></div>
    <div class="kpis" style="margin:0">${kpi('Inscriptos', `${ins.length}${t.cupo ? ' / ' + t.cupo : ''}`, '', 'acc')}${kpi('Cobrado', money(sum(ins, pagadoIns)), '', 'ok')}${kpi('Falta cobrar', money(sum(ins, saldoIns)), `${ins.filter(i => saldoIns(i) > 0).length} persona(s)`, sum(ins, saldoIns) ? 'warn' : '')}</div>
  </section>
  <section class="card">
    <div class="card-h"><h3>Inscriptos</h3><div class="vhead-actions"><button class="btn sm" data-act="imprimirTaller" data-id="${t.id}">Imprimir lista</button><button class="btn sm primary" data-act="tallerInscribir" data-id="${t.id}" ${t.cupo && ins.length >= t.cupo ? 'disabled' : ''}>+ Inscribir persona</button></div></div>
    ${ins.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Persona</th><th>Teléfono</th><th class="r">Precio</th><th class="r">Pagado</th><th>Estado</th><th></th></tr></thead><tbody>
      ${ins.map(i => `<tr><td>${esc(i.persona)}</td><td>${esc(i.telefono || '—')}</td><td class="r">${money(i.precio)}</td><td class="r">${money(pagadoIns(i))}</td><td>${saldoIns(i) === 0 ? badge('Pagado', 'ok') : pagadoIns(i) ? badge(`Debe ${money(saldoIns(i))}`, 'warn') : badge('No pagó', 'err')}</td>
        <td class="actions">${saldoIns(i) > 0 ? `<button class="btn sm primary" data-act="tallerCobrar" data-id="${i.id}">Cobrar</button>` : ''}<button class="lnk del" data-act="tallerQuitar" data-id="${i.id}">Quitar</button></td></tr>`).join('')}
    </tbody></table></div>` : empty('Todavía no hay inscriptos.')}
  </section>`;
}
function tallerForm(t) {
  const nuevo = !t; t = t || { tipo: 'Taller', nombre: '', fecha: todayISO(), hora: '', precio: '', cupo: '', profesor: '' };
  modal(nuevo ? 'Nuevo taller o workshop' : 'Editar', `<div class="fgrid">
    ${field('Tipo', select('tipo', [['Taller', 'Taller'], ['Workshop', 'Workshop']], t.tipo))}${field('Nombre', `<input name="nombre" required value="${esc(t.nombre)}">`)}
    ${field('Fecha', `<input name="fecha" type="date" required value="${esc(t.fecha)}">`)}${field('Horario', `<input name="hora" value="${esc(t.hora)}">`)}
    ${field('Precio ($)', `<input name="precio" type="number" min="0" required value="${esc(t.precio)}">`)}${field('Cupo', `<input name="cupo" type="number" min="0" value="${esc(t.cupo || '')}" placeholder="Sin límite">`)}
    ${field('Profesor/a', `<input name="profesor" value="${esc(t.profesor)}">`, 'span2')}
  </div>`, {
    onSubmit: v => { const o = { tipo: v('tipo'), nombre: v('nombre'), fecha: v('fecha'), hora: v('hora'), precio: +v('precio') || 0, cupo: +v('cupo') || 0, profesor: v('profesor') }; if (nuevo) { const n = { id: uid(), ...o }; db.talleres.push(n); ui.tSel = n.id; } else Object.assign(t, o); toast('Guardado'); }
  });
}
function tallerInsForm(tid) {
  const t = taller(tid); if (!t) return;
  let nuevoId = null, cobrar = false;
  modal(`Inscribir · ${t.nombre}`, `<div class="fgrid">
    ${field('Nombre y apellido', `<input name="persona" required list="dl-al" autocomplete="off">`, 'span2')}${field('Teléfono', `<input name="telefono" type="tel">`)}${field('Precio ($)', `<input name="precio" type="number" min="0" value="${t.precio}">`)}
    <label class="field chk spanall"><input type="checkbox" name="cobrar" checked> Cobrar ahora</label>
  </div><datalist id="dl-al">${db.alumnos.filter(activo).sort(byName).map(a => `<option value="${esc(nombreCompleto(a))}">`).join('')}</datalist>`, {
    submit: 'Inscribir',
    onSubmit: (v, fd) => { const al = buscarAlumno(v('persona')); const i = { id: uid(), tallerId: tid, persona: v('persona'), alumnoId: al?.id || null, telefono: v('telefono') || al?.telefono || '', precio: +v('precio') || 0 }; db.tallerIns.push(i); nuevoId = i.id; cobrar = !!fd.get('cobrar') && i.precio > 0; toast('Inscripto'); },
    after: () => { if (cobrar) cobrarTaller(nuevoId); }
  });
}
function cobrarTaller(insId) {
  const i = db.tallerIns.find(x => x.id === insId), t = i && taller(i.tallerId); if (!t) return;
  const s = saldoIns(i); if (s <= 0) return;
  cobroModal({ area: 'taller', concepto: `${t.tipo}: ${t.nombre}`, persona: i.persona, alumnoId: i.alumnoId, items: [{ tipo: 'taller', insId: i.id, txt: `${t.tipo}: ${t.nombre}${pagadoIns(i) ? ' (saldo)' : ''}`, monto: s }], total: s, editable: true, medios: M_ALL });
}

/* =====================================================================
   COMPETENCIAS
   ===================================================================== */
const partsDe = cid => db.compPart.filter(p => p.compId === cid);
const pagadoComp = (p, c) => ix().comp[p.id + '|' + c] || 0;
const precioComp = (comp, p, c) => c === 'insc' ? +comp.precioInsc || 0 : (p.viaja ? +comp.precioTraslado || 0 : 0);
const saldoComp = (comp, p, c) => Math.max(0, precioComp(comp, p, c) - pagadoComp(p, c));
function estadoComp(comp, p, c) {
  const pr = precioComp(comp, p, c);
  if (c === 'tras' && !p.viaja) return badge('No viaja');
  if (!pr) return badge('—');
  const pg = pagadoComp(p, c);
  return pg >= pr ? badge('Pagó', 'ok') : pg ? badge(`Debe ${money(pr - pg)}`, 'warn') : badge('No pagó', 'err');
}
function vCompetencias() {
  const cs = [...db.competencias].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  if (!ui.compSel || !competencia(ui.compSel)) ui.compSel = cs[0]?.id || null;
  const header = head('Competencias', 'Inscripción a la competencia y traslado', `<button class="btn primary" data-act="compNueva">+ Nueva competencia</button>`);
  if (!cs.length) return header + empty('Todavía no hay competencias cargadas.');
  const c = competencia(ui.compSel), ps = partsDe(c.id).map(p => ({ p, a: alumno(p.alumnoId) })).filter(x => x.a).sort((x, y) => byName(x.a, y.a));
  const okI = ps.filter(x => saldoComp(c, x.p, 'insc') === 0 && precioComp(c, x.p, 'insc')).length;
  const viajan = ps.filter(x => x.p.viaja), okT = viajan.filter(x => saldoComp(c, x.p, 'tras') === 0 && precioComp(c, x.p, 'tras')).length;
  return `${header}
  <div class="chips">${cs.map(x => `<button class="chip ${x.id === c.id ? 'on' : ''}" data-act="setui" data-key="compSel" data-val="${x.id}">${esc(x.nombre)} <span>${fmtDate(x.fecha)}</span></button>`).join('')}</div>
  <section class="card">
    <div class="card-h"><div><h3>${esc(c.nombre)}</h3><p class="small muted" style="margin:3px 0 0">${fmtDate(c.fecha)}${c.lugar ? ' · ' + esc(c.lugar) : ''} · Inscripción ${money(c.precioInsc)} · Traslado ${money(c.precioTraslado)}</p></div>
      <div class="vhead-actions"><button class="btn sm" data-act="compEditar" data-id="${c.id}">Editar</button><button class="btn sm danger" data-act="compBorrar" data-id="${c.id}">Eliminar</button></div></div>
    <div class="kpis" style="margin:0">
      ${kpi('Participantes', ps.length, `${viajan.length} viajan`, 'acc')}
      ${kpi('Inscripción pagada', `${okI} / ${ps.length}`, `Falta ${money(sum(ps, x => saldoComp(c, x.p, 'insc')))}`, okI === ps.length ? 'ok' : 'warn')}
      ${kpi('Traslado pagado', `${okT} / ${viajan.length}`, `Falta ${money(sum(viajan, x => saldoComp(c, x.p, 'tras')))}`, okT === viajan.length ? 'ok' : 'warn')}
      ${kpi('Recaudado', money(sum(ps, x => pagadoComp(x.p, 'insc') + pagadoComp(x.p, 'tras'))), '', 'ok')}
    </div>
  </section>
  <section class="card">
    <div class="card-h"><h3>Participantes</h3><div class="vhead-actions"><button class="btn sm" data-act="csvComp" data-id="${c.id}">Exportar (CSV)</button><button class="btn sm primary" data-act="compAgregar" data-id="${c.id}">+ Agregar participantes</button></div></div>
    ${ps.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Alumno</th><th>Grupo</th><th>Inscripción a la competencia</th><th>Traslado</th><th></th></tr></thead><tbody>
      ${ps.map(({ p, a }) => `<tr><td><a href="#" data-act="ficha" data-id="${a.id}">${esc(nombreAl(a))}</a></td><td class="small">${schoolGroups(a).map(g => esc(g.nombre)).join(', ')}</td>
        <td>${estadoComp(c, p, 'insc')} ${saldoComp(c, p, 'insc') ? `<button class="btn sm primary" data-act="compCobrar" data-id="${p.id}" data-c="insc">Cobrar</button>` : ''}</td>
        <td>${estadoComp(c, p, 'tras')} ${saldoComp(c, p, 'tras') ? `<button class="btn sm primary" data-act="compCobrar" data-id="${p.id}" data-c="tras">Cobrar</button>` : ''} <button class="lnk" data-act="compViaja" data-id="${p.id}">${p.viaja ? 'No viaja' : 'Viaja'}</button></td>
        <td class="actions"><button class="lnk del" data-act="compQuitar" data-id="${p.id}">✕</button></td></tr>`).join('')}
    </tbody></table></div>` : empty('Agregá participantes (podés sumar un grupo entero).')}
  </section>`;
}
function compForm(c) {
  const nueva = !c; c = c || { nombre: '', fecha: '', lugar: '', precioInsc: '', precioTraslado: '' };
  modal(nueva ? 'Nueva competencia' : 'Editar competencia', `<div class="fgrid">
    ${field('Nombre', `<input name="nombre" required value="${esc(c.nombre)}">`, 'span2')}${field('Fecha', `<input name="fecha" type="date" required value="${esc(c.fecha)}">`)}${field('Lugar', `<input name="lugar" value="${esc(c.lugar)}">`)}
    ${field('Inscripción a la competencia ($ por alumno)', `<input name="precioInsc" type="number" min="0" value="${esc(c.precioInsc)}">`)}${field('Traslado ($ por alumno)', `<input name="precioTraslado" type="number" min="0" value="${esc(c.precioTraslado)}">`)}
  </div>`, {
    onSubmit: v => { const o = { nombre: v('nombre'), fecha: v('fecha'), lugar: v('lugar'), precioInsc: +v('precioInsc') || 0, precioTraslado: +v('precioTraslado') || 0 }; if (nueva) { const n = { id: uid(), ...o }; db.competencias.push(n); ui.compSel = n.id; } else Object.assign(c, o); toast('Guardado'); }
  });
}
function compAgregarForm(cid) {
  const ya = new Set(partsDe(cid).map(p => p.alumnoId));
  modal('Agregar participantes', `<div class="fgrid">
    ${field('Agregar un grupo entero', select('grupo', [['', '—'], ...grupoOpts('school')], ''), 'span2')}
    ${field('O un alumno', select('alumnoId', [['', '—'], ...db.alumnos.filter(a => activo(a) && !ya.has(a.id)).sort(byName).map(a => [a.id, nombreAl(a)])], ''), 'span2')}
  </div>`, {
    submit: 'Agregar',
    onSubmit: v => {
      const ids = new Set(); if (v('grupo')) integrantes(v('grupo')).forEach(a => ids.add(a.id)); if (v('alumnoId')) ids.add(v('alumnoId'));
      let n = 0; for (const id of ids) if (!ya.has(id)) { db.compPart.push({ id: uid(), compId: cid, alumnoId: id, viaja: true }); n++; }
      if (!n) { toast('No hay nadie nuevo para agregar', 'err'); return false; }
      toast(`${n} participante(s) agregado(s)`);
    }
  });
}

/* =====================================================================
   ALMACÉN
   ===================================================================== */
function vAlmacen() {
  const hoy = ui.fechaOp || todayISO(), ventas = db.movs.filter(m => m.area === 'almacen' && m.dia === hoy).sort((a, b) => b.ts.localeCompare(a.ts)), okV = ventas.filter(m => !m.anulado);
  const total = sum(ui.cart, l => l.precio * l.cant);
  return `${head('Almacén', 'Registrá lo que se vende', `<button class="btn" data-act="prodNuevo">+ Producto</button>`)}
  <div class="grid2 wide-left">
    <section class="card"><div class="card-h"><h3>Productos</h3><button class="btn sm" data-act="ventaLibre">+ Venta libre</button></div>
      ${db.productos.length ? `<div class="prods">${db.productos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(p => `<button class="prod" data-act="cartAdd" data-id="${p.id}"><strong>${esc(p.nombre)}</strong><span>${money(p.precio)}</span></button>`).join('')}</div>` : empty('Cargá los productos con “+ Producto”, o usá “+ Venta libre”.')}
    </section>
    <section class="card cart"><div class="card-h"><h3>Venta actual</h3>${ui.cart.length ? '<button class="lnk del" data-act="cartVaciar">Vaciar</button>' : ''}</div>
      ${ui.cart.length ? `<table class="tbl"><tbody>${ui.cart.map((l, i) => `<tr><td>${esc(l.nombre)}<br><span class="small muted">${money(l.precio)} c/u</span></td><td class="c" style="white-space:nowrap"><button class="btn sm" data-act="cartMenos" data-i="${i}">−</button> <strong>${l.cant}</strong> <button class="btn sm" data-act="cartMas" data-i="${i}">+</button></td><td class="r">${money(l.precio * l.cant)}</td></tr>`).join('')}</tbody></table>
        <div class="cobro-total"><span>Total</span><strong>${money(total)}</strong></div><button class="btn primary big" data-act="cartCobrar">Cobrar ${money(total)}</button>` : '<p class="muted">Tocá un producto para agregarlo.</p>'}
    </section>
  </div>
  <section class="card"><div class="card-h"><h3>Ventas de hoy</h3><span class="small muted">Efectivo ${money(sum(okV.filter(m => m.medio === 'Efectivo'), m => m.monto))} · Mercado Pago ${money(sum(okV.filter(m => m.medio === 'Mercado Pago'), m => m.monto))} · Total ${money(sum(okV, m => m.monto))}</span></div>
    ${ventas.length ? `<table class="tbl"><thead><tr><th>Hora</th><th>Detalle</th><th>Medio</th><th>Atendió</th><th class="r">Monto</th></tr></thead><tbody>${ventas.map(m => `<tr class="${m.anulado ? 'anul' : ''}"><td>${m.hora}</td><td>${esc(m.concepto)}</td><td>${medioBadge(m.medio)}</td><td>${esc(m.recep)}</td><td class="r">${money(m.monto)}</td></tr>`).join('')}</tbody></table>` : empty('Sin ventas hoy.')}
  </section>
  ${db.productos.length ? `<section class="card"><div class="card-h"><h3>Lista de productos</h3></div><table class="tbl"><thead><tr><th>Producto</th><th class="r">Precio</th><th></th></tr></thead><tbody>${db.productos.map(p => `<tr><td>${esc(p.nombre)}</td><td class="r">${money(p.precio)}</td><td class="actions"><button class="lnk" data-act="prodEditar" data-id="${p.id}">Editar</button><button class="lnk del" data-act="prodBorrar" data-id="${p.id}">✕</button></td></tr>`).join('')}</tbody></table></section>` : ''}`;
}
function prodForm(p) {
  const nuevo = !p; p = p || { nombre: '', precio: '' };
  modal(nuevo ? 'Nuevo producto' : 'Editar producto', `<div class="fgrid">${field('Producto', `<input name="nombre" required value="${esc(p.nombre)}">`)}${field('Precio ($)', `<input name="precio" type="number" min="0" required value="${esc(p.precio)}">`)}</div>`, {
    onSubmit: v => { const o = { nombre: v('nombre'), precio: +v('precio') || 0 }; if (nuevo) db.productos.push({ id: uid(), ...o }); else Object.assign(p, o); toast('Guardado'); }
  });
}

/* =====================================================================
   MUESTRAS
   ===================================================================== */
const entradasDe = mid => db.entradas.filter(e => e.muestraId === mid);
const nombreVendedor = e => e.alumnoId ? nombreAl(alumno(e.alumnoId)) : (e.nombre || '—');
const rendidoDe = e => (+e.rendidoPrevio || 0) + (ix().muestra[e.id] || 0);
const deudaEntrada = (e, m) => Math.max(0, e.vendidas * (+m.precio || 0) - rendidoDe(e));
function vMuestras() {
  const ms = [...db.muestras].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  if (!ui.mSel || !muestra(ui.mSel)) ui.mSel = ms[0]?.id || null;
  const header = head('Muestras y entradas', 'Quién vendió, quién no y cuánto falta rendir', `<button class="btn primary" data-act="muestraNueva">+ Nueva muestra</button>`);
  if (!ms.length) return header + empty('Todavía no hay muestras.');
  const m = muestra(ui.mSel), es = entradasDe(m.id);
  let rows = es.slice();
  if (ui.mGrupo) rows = rows.filter(e => alumno(e.alumnoId) && esMiembro(alumno(e.alumnoId), ui.mGrupo));
  if (ui.mFiltro === 'novendio') rows = rows.filter(e => !e.vendidas);
  if (ui.mFiltro === 'vendio') rows = rows.filter(e => e.vendidas > 0);
  if (ui.mFiltro === 'debe') rows = rows.filter(e => deudaEntrada(e, m) > 0);
  if (ui.mQ) { const q = norm(ui.mQ); rows = rows.filter(e => norm(nombreVendedor(e)).includes(q)); }
  rows.sort((a, b) => nombreVendedor(a).localeCompare(nombreVendedor(b), 'es'));
  const ent = sum(es, e => e.entregadas), ven = sum(es, e => e.vendidas);
  const estado = e => { const d = deudaEntrada(e, m); if (!e.vendidas) return badge('No vendió', 'err'); if (d > 0) return badge(`Debe ${money(d)}`, 'warn'); return badge('Rindió', 'ok'); };
  return `${header}
  <div class="chips">${ms.map(x => `<button class="chip ${x.id === ui.mSel ? 'on' : ''}" data-act="setui" data-key="mSel" data-val="${x.id}">${esc(x.nombre)} <span>${fmtDate(x.fecha)}</span></button>`).join('')}</div>
  <section class="card"><div class="card-h"><div><h3>${esc(m.nombre)}</h3><p class="muted small" style="margin:2px 0 0">${fmtDate(m.fecha)}${m.lugar ? ' · ' + esc(m.lugar) : ''} · Entrada ${money(m.precio)}</p></div>
      <div class="vhead-actions"><button class="btn sm" data-act="muestraEditar" data-id="${m.id}">Editar</button><button class="btn sm danger" data-act="muestraBorrar" data-id="${m.id}">Eliminar</button></div></div>
    <div class="kpis" style="margin:0">${kpi('Entregadas', ent, m.capacidad ? `de ${m.capacidad} lugares` : '', 'acc')}${kpi('Vendidas', ven, `${ent - ven} sin vender`)}${kpi('Rendido en caja', money(sum(es, rendidoDe)), `de ${money(ven * m.precio)}`, 'ok')}${kpi('Falta rendir', money(sum(es, e => deudaEntrada(e, m))), '', 'warn')}${kpi('No vendieron', es.filter(e => e.entregadas && !e.vendidas).length, '', 'err')}</div>
  </section>
  <section class="card"><div class="card-h"><h3>Vendedores</h3><div class="vhead-actions"><button class="btn sm primary" data-act="asignar" data-id="${m.id}">Repartir entradas</button><button class="btn sm" data-act="vendedorNuevo" data-id="${m.id}">+ Vendedor</button></div></div>
    <div class="filters">${uiSearch('mQ', 'Buscar vendedor…')}${uiSelect('mGrupo', grupoOpts(), 'Todos los grupos')}${uiSelect('mFiltro', [['novendio', 'No vendieron'], ['vendio', 'Vendieron'], ['debe', 'Deben rendir']], 'Todos')}</div>
    ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Vendedor</th><th class="r">Entregadas</th><th class="r">Vendidas</th><th class="r">A rendir</th><th class="r">Rendido</th><th>Estado</th><th></th></tr></thead><tbody>
      ${rows.map(e => `<tr><td>${esc(nombreVendedor(e))}</td><td class="r"><input class="num" type="number" min="0" value="${e.entregadas}" data-ch="entrada" data-id="${e.id}" data-f="entregadas"></td><td class="r"><input class="num" type="number" min="0" value="${e.vendidas}" data-ch="entrada" data-id="${e.id}" data-f="vendidas"></td>
        <td class="r">${money(e.vendidas * m.precio)}</td><td class="r">${money(rendidoDe(e))}</td><td>${estado(e)}</td>
        <td class="actions">${deudaEntrada(e, m) > 0 ? `<button class="btn sm primary" data-act="muestraCobrar" data-id="${e.id}">Cobrar</button>` : ''}<button class="lnk" data-act="vendioTodo" data-id="${e.id}">Vendió todas</button><button class="lnk del" data-act="entradaBorrar" data-id="${e.id}">✕</button></td></tr>`).join('')}
    </tbody></table></div>` : empty(es.length ? 'Nadie coincide.' : 'Todavía no se entregaron entradas.')}
  </section>`;
}
function muestraForm(m) {
  const nueva = !m; m = m || { nombre: '', fecha: '', lugar: '', precio: '', capacidad: '' };
  modal(nueva ? 'Nueva muestra' : 'Editar muestra', `<div class="fgrid">${field('Nombre', `<input name="nombre" required value="${esc(m.nombre)}">`, 'span2')}${field('Fecha', `<input name="fecha" type="date" required value="${esc(m.fecha)}">`)}${field('Lugar', `<input name="lugar" value="${esc(m.lugar)}">`)}${field('Precio de la entrada ($)', `<input name="precio" type="number" min="0" value="${esc(m.precio)}">`)}${field('Capacidad', `<input name="capacidad" type="number" min="0" value="${esc(m.capacidad || '')}">`)}</div>`, {
    onSubmit: v => { const o = { nombre: v('nombre'), fecha: v('fecha'), lugar: v('lugar'), precio: +v('precio') || 0, capacidad: +v('capacidad') || 0 }; if (nueva) { const n = { id: uid(), ...o }; db.muestras.push(n); ui.mSel = n.id; } else Object.assign(m, o); toast('Guardado'); }
  });
}
function asignarForm(mid) {
  modal('Repartir entradas', `<div class="fgrid">${field('Grupo', select('grupo', [['', 'Todos los alumnos activos'], ...grupoOpts()], ''), 'span2')}${field('Entradas por alumno', `<input name="cant" type="number" min="1" value="5" required>`)}${field('Si ya tiene entradas', select('modo', [['saltar', 'No darle más'], ['sumar', 'Sumarle']], 'saltar'))}</div>`, {
    submit: 'Repartir',
    onSubmit: v => {
      const cant = +v('cant') || 0; if (cant <= 0) return false; let n = 0;
      for (const a of db.alumnos.filter(a => activo(a) && (!v('grupo') || esMiembro(a, v('grupo'))))) {
        const e = db.entradas.find(x => x.muestraId === mid && x.alumnoId === a.id);
        if (e) { if (v('modo') === 'sumar') { e.entregadas += cant; n++; } } else { db.entradas.push({ id: uid(), muestraId: mid, alumnoId: a.id, nombre: '', entregadas: cant, vendidas: 0, rendidoPrevio: 0 }); n++; }
      }
      toast(`Entradas entregadas a ${n} alumno(s)`);
    }
  });
}
function vendedorForm(mid) {
  const ya = new Set(entradasDe(mid).map(e => e.alumnoId).filter(Boolean));
  modal('Agregar vendedor', `<div class="fgrid">${field('Alumno', select('alumnoId', [['', '— Otro (no es alumno) —'], ...db.alumnos.filter(a => activo(a) && !ya.has(a.id)).sort(byName).map(a => [a.id, nombreAl(a)])], ''), 'span2')}${field('Nombre (si no es alumno)', `<input name="nombre">`)}${field('Entradas', `<input name="cant" type="number" min="0" value="5">`)}</div>`, {
    onSubmit: v => { if (!v('alumnoId') && !v('nombre')) { toast('Elegí un alumno o escribí un nombre', 'err'); return false; } db.entradas.push({ id: uid(), muestraId: mid, alumnoId: v('alumnoId') || null, nombre: v('alumnoId') ? '' : v('nombre'), entregadas: +v('cant') || 0, vendidas: 0, rendidoPrevio: 0 }); }
  });
}

/* =====================================================================
   CONFIGURACIÓN
   ===================================================================== */
function vConfig() {
  const tam = (new Blob([JSON.stringify(db)]).size / 1024).toFixed(1), T = tramosOrd();
  const num = (k, v, extra = '') => `<input class="num" type="number" min="0" value="${v}" data-ch="cfg" data-k="${k}" ${extra}>`;
  const TS = tarifasOrd(); if (!tarifa(ui.tarSel)) ui.tarSel = tarifaVigente().id;
  const tf = tarifa(ui.tarSel), vig = tarifaDe(thisMonth());
  const triIn = (key, label, sub = '') => `<tr><td>${label}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</td>${[0, 1, 2].map(i => `<td class="r">$ <input class="num wide" type="number" min="0" value="${(tf.v[key] || [0, 0, 0])[i] || 0}" data-ch="tarifaV" data-t="${tf.id}" data-k="${key}" data-i="${i}"></td>`).join('')}<td class="r small">${money(Math.round(((tf.v[key] || [])[2] || 0) * (1 + db.config.recargo / 100)))}</td></tr>`;
  const xIn = (key, label) => `<tr><td>${label}</td><td class="r" style="white-space:nowrap">+ $ <input class="num wide" type="number" min="0" value="${tf.x[key] || 0}" data-ch="tarifaX" data-t="${tf.id}" data-k="${key}"></td></tr>`;
  const ciclos = ciclosOrd(), act = cicloActual().anio;
  const inscFilas = [...gruposOrdenados().map(g => [g.id, `${CATS[g.categoria]} · ${g.nombre}`]), ['sg', 'Alumnos sin grupo (combos)']];
  return `${head('Configuración', 'Recepción, tarifas de cuotas, ciclos lectivos y copias de seguridad')}
  ${(() => {
    const c = cuentaAdmin();
    if (!c) return `<section class="card admin-card"><div class="card-h"><h3>🔒 Acceso de administración (jefa)</h3></div><p class="muted" style="margin-top:0">Todavía no hay usuario de administración, así que <strong>cualquiera ve los totales</strong> del mes y de la semana. Creá el usuario y la contraseña de la jefa para que sólo ella pueda verlos.</p><button class="btn primary" data-act="adminCrear">Crear usuario y contraseña de administración</button></section>`;
    if (!esAdmin()) return `<section class="card admin-card"><div class="card-h"><h3>🔒 Acceso de administración</h3></div><p class="muted" style="margin-top:0">Los totales del mes y de la semana, los reportes y el historial de cajas están protegidos. Sólo la administración puede cambiar este acceso.</p><button class="btn" data-act="loginAdmin">Ingresar como administración</button></section>`;
    return `<section class="card admin-card"><div class="card-h"><h3>🔓 Acceso de administración</h3><span class="badge ok">Sesión iniciada: ${esc(c.usuario)}</span></div><p class="muted" style="margin-top:0">Sólo con este usuario se ven Reportes, el resumen de caja del mes, el historial de cajas y los totales del mes. La sesión se cierra sola después de ${INACTIVIDAD_MIN} minutos sin uso.</p><div class="vhead-actions"><button class="btn" data-act="adminCambiar">Cambiar usuario o contraseña</button><button class="btn" data-act="adminCodigo">Generar nuevo código de recuperación</button><button class="btn" data-act="logoutAdmin">Cerrar sesión</button><button class="btn danger" data-act="adminQuitar">Quitar el acceso</button></div></section>`;
  })()}
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Personas de recepción</h3></div>
      ${db.config.recepcionistas.length ? `<div class="recep-list">${db.config.recepcionistas.map((n, i) => `<span class="tag big">${esc(n)} <button class="lnk del" data-act="recepQuitar" data-i="${i}" title="Quitar">✕</button></span>`).join('')}</div>` : '<p class="muted">Todavía no hay nadie cargado.</p>'}
      <form data-form="recepAdd" class="filters" style="margin-top:10px" novalidate><input name="nombre" placeholder="Nombre" required><button class="btn primary">Agregar</button></form>
      ${field('Próximo número de comprobante (efectivo)', `<input type="number" min="1" value="${db.config.proxRecibo}" data-ch="config" data-key="proxRecibo" style="max-width:160px">`)}
    </section>
    <section class="card"><div class="card-h"><h3>Días de cada tramo y recargo</h3></div>
      <table class="tbl"><thead><tr><th>Tramo</th><th>Hasta el día</th></tr></thead><tbody>
        ${T.map((t, i) => `<tr><td>${TRAMO_NOM[i]} (${tramoDias(i)})</td><td><input class="num" type="number" min="1" max="31" value="${t.hasta}" data-ch="tramo" data-i="${i}" data-k="hasta"></td></tr>`).join('')}
        <tr><td>${recNombre()} en adelante: cuota normal +</td><td>${num('recargo', db.config.recargo, 'step="0.5"')} %</td></tr>
      </tbody></table>
      <p class="small muted">Los tres primeros tramos son <strong>importes fijos</strong> que se cargan en “Tarifas”. Sólo el recargo desde el día ${T[2].hasta + 1} se calcula con porcentaje sobre la cuota normal. Si se paga un mes ya vencido, también lleva recargo.</p>
    </section>
  </div>
  <section class="card" id="tarifas"><div class="card-h"><h3>Tarifas: importes de la cuota mensual</h3><div class="vhead-actions"><button class="btn sm primary" data-act="tarifaNueva">+ Nuevo período (ej. valores 2027)</button></div></div>
    <div class="chips">${TS.map(t => `<button class="chip ${t.id === tf.id ? 'on' : ''}" data-act="setui" data-key="tarSel" data-val="${t.id}">${esc(nombreTarifa(t))} <span>${vigenciaTxt(t)}</span>${t.id === vig.id ? ' <span>· vigente hoy</span>' : ''}</button>`).join('')}</div>
    <div class="filters">${field('Nombre del período', `<input value="${esc(tf.nombre || '')}" data-ch="tarifaNom" data-t="${tf.id}" placeholder="${esc(nombreTarifa(tf))}">`)}${tf.desde > '2000-01' ? field('Rige desde', `<input type="month" value="${tf.desde}" data-ch="tarifaDesde" data-t="${tf.id}">`) : ''}${TS.length > 1 ? `<button class="btn sm danger" data-act="tarifaBorrar" data-id="${tf.id}" style="align-self:flex-end">Eliminar este período</button>` : ''}</div>
    <p class="small muted">Cada cambio se guarda solo. Los pagos ya registrados conservan el importe que se cobró; esta tabla sólo afecta lo que falta cobrar en los meses que cubre este período.</p>
    <div class="tbl-wrap"><table class="tbl tarifa-t"><thead><tr><th>Concepto</th>${[0, 1, 2].map(i => `<th class="r">${TRAMO_NOM[i]}<br><span class="small muted">${tramoDias(i)}</span></th>`).join('')}<th class="r">Desde el ${T[2].hasta + 1}<br><span class="small muted">normal + ${db.config.recargo}%</span></th></tr></thead><tbody>
      <tr class="sep"><td colspan="5">Dance School · por categoría (se aplica a todos sus grupos)</td></tr>
      ${['elite', 'competencia', 'recreativo'].map(k => { const gs = gruposOrdenados('school').filter(g => g.categoria === k); return triIn('cat:' + k, `${catBadge(k)} <strong>${CATS[k]}</strong>`, gs.length ? `${gs.length} grupo(s): ${gs.map(g => esc(g.nombre)).join(', ')}` : 'sin grupos'); }).join('')}
      <tr class="sep"><td colspan="5">Academy (sólo Academy)</td></tr>
      ${gruposOrdenados('academy').map(g => triIn(g.id, `Academy ${esc(g.nombre)}`)).join('')}
      <tr class="sep"><td colspan="5">Sin grupo (combos semanales)</td></tr>
      ${db.planesSG.map(p => triIn('sg:' + p.id, esc(p.nombre), p.veces ? `${p.veces} clase(s) por semana` : 'libre')).join('')}
    </tbody></table></div>
    <h4 class="sub">Adicionales fijos (se suman a la cuota, no cambian según el día)</h4>
    <div class="grid2" style="margin:0"><table class="tbl"><tbody>
      ${xIn('ca', 'Grupo + clases abiertas')}${xIn('box', 'Grupo + box de entrenamiento')}${xIn('boxca', 'Grupo + box + clases abiertas')}
    </tbody></table><table class="tbl"><tbody>
      ${gruposOrdenados('academy').map(g => xIn('acg:' + g.id, `Academy ${esc(g.nombre)} · alumno de grupo`) + xIn('acgca:' + g.id, `Academy ${esc(g.nombre)} + clases abiertas · alumno de grupo`)).join('')}
      ${db.especializaciones.map(e => xIn('esp:' + e.id, `Especialización ${esc(e.nombre)}`)).join('')}
    </tbody></table></div>
  </section>
  <section class="card" id="ciclos"><div class="card-h"><h3>Ciclos lectivos e inscripción</h3><button class="btn sm primary" data-act="cicloNuevo">+ Nuevo ciclo</button></div>
    <p class="small muted" style="margin-top:0">La inscripción se cobra una vez por alumno en cada ciclo. El ciclo en curso hoy es <strong>${act}</strong>. Si un ciclo próximo tiene la inscripción habilitada, aparece en “Cobrar” como inscripción anticipada.</p>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Inscripción ($)</th>${ciclos.map(c => `<th class="r">Ciclo ${c.anio}${c.anio === act ? '<br><span class="small muted">en curso</span>' : ''}</th>`).join('')}</tr></thead><tbody>
      <tr><td class="small muted">Empieza</td>${ciclos.map(c => `<td class="r"><input type="month" value="${c.desde}" data-ch="cicloDesde" data-anio="${c.anio}" style="width:150px"></td>`).join('')}</tr>
      <tr><td class="small muted">Cobro anticipado</td>${ciclos.map(c => `<td class="r">${c.anio > act ? `<label class="small"><input type="checkbox" data-ch="cicloAbierta" data-anio="${c.anio}" ${c.inscAbierta ? 'checked' : ''}> habilitado</label>` : '—'}</td>`).join('')}</tr>
      ${inscFilas.map(([k, l]) => `<tr><td>${esc(l)}</td>${ciclos.map(c => `<td class="r">$ <input class="num wide" type="number" min="0" value="${+c.insc?.[k] || 0}" data-ch="cicloInsc" data-anio="${c.anio}" data-k="${k}"></td>`).join('')}</tr>`).join('')}
      <tr><td class="small muted">Alumnos con la inscripción pagada</td>${ciclos.map(c => `<td class="r small">${db.alumnos.filter(a => activo(a) && inscInfo(a, c.anio).total && !inscInfo(a, c.anio).saldo).length} de ${db.alumnos.filter(activo).length}</td>`).join('')}</tr>
    </tbody></table></div>
  </section>
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Sin grupo: combos y clase suelta</h3><button class="btn sm primary" data-act="planSGNuevo">+ Combo</button></div>
      <table class="tbl"><thead><tr><th>Combo</th><th class="r">Clases por semana</th><th></th></tr></thead><tbody>
        ${db.planesSG.map(p => `<tr><td>${esc(p.nombre)}</td><td class="r">${p.veces || 'libre'}</td><td class="actions"><button class="lnk" data-act="planSGEditar" data-id="${p.id}">Editar</button><button class="lnk del" data-act="planSGBorrar" data-id="${p.id}">✕</button></td></tr>`).join('')}
        <tr><td>Clase suelta (cada clase)</td><td class="r">$ ${num('claseSuelta', db.config.claseSuelta)}</td><td></td></tr>
      </tbody></table>
      <p class="small muted">Los importes mensuales de cada combo se cargan en Tarifas. Clases abiertas y box: mínimo ${num('minClase', db.config.minClase, 'style="width:56px"')} y máximo ${num('maxClase', db.config.maxClase, 'style="width:56px"')} alumnos por clase.</p>
    </section>
    <section class="card"><div class="card-h"><h3>Planes de varios meses (opcional)</h3><button class="btn sm" data-act="planNuevo">+ Plan</button></div>
      ${db.planes.length ? `<table class="tbl"><tbody>${db.planes.map(p => `<tr><td><strong>${esc(p.nombre)}</strong></td><td>${p.meses} meses ${p.modo === 'precio' ? `por ${money(p.valor)}` : `con ${p.valor}% de descuento`}</td><td class="actions"><button class="lnk" data-act="planEditar" data-id="${p.id}">Editar</button><button class="lnk del" data-act="planBorrar" data-id="${p.id}">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Sin planes. Ej: “Trimestral”, 3 meses seguidos con descuento.</p>'}
    </section>
  </div>
  <div class="grid2">
    <section class="card"><div class="card-h"><h3>Copia de seguridad</h3></div>
      <p class="muted" style="margin-top:0">Los datos están <strong>sólo en esta computadora</strong> (${tam} KB). Descargá una copia seguido.</p>
      <p class="small">Última copia: <strong>${db.config.ultimoBackup ? fmtDate(db.config.ultimoBackup.slice(0, 10)) : 'nunca'}</strong></p>
      <div class="vhead-actions"><button class="btn primary" data-act="exportJSON">Descargar copia</button><label class="btn">Restaurar desde archivo…<input type="file" accept=".json,application/json" data-ch="importar" hidden></label></div>
    </section>
    <section class="card"><div class="card-h"><h3>Zona de cuidado</h3></div>
      <div class="vhead-actions"><button class="btn" data-act="demo">Cargar datos de ejemplo</button><button class="btn danger" data-act="borrarTodo">Borrar todo</button></div>
      <p class="small muted">Los datos de ejemplo reemplazan todo lo cargado.</p>
    </section>
  </div>`;
}
function planSGForm(p) {
  const nuevo = !p; p = p || { nombre: '', veces: 1 };
  const t = nuevo ? ['', '', ''] : tri(mesTrabajo(), 'sg:' + p.id);
  modal(nuevo ? 'Nuevo combo sin grupo' : 'Editar combo', `<div class="fgrid">${field('Nombre', `<input name="nombre" required value="${esc(p.nombre)}">`, 'span2')}${field('Clases por semana (0 = libre)', `<input name="veces" type="number" min="0" value="${p.veces}">`)}</div>
    <h4 class="sub">Importe mensual · ${esc(nombreTarifa(tarifaVigente()))}</h4>
    <div class="fgrid cols3">${[0, 1, 2].map(i => field(`${TRAMO_NOM[i]} (${tramoDias(i)}) $`, `<input name="t${i}" type="number" min="0" value="${t[i]}">`)).join('')}</div>`, {
    onSubmit: v => { let id = p.id; const o = { nombre: v('nombre'), veces: +v('veces') || 0 }; if (nuevo) { id = uid(); db.planesSG.push({ id, precio: 0, ...o }); } else Object.assign(p, o); setTri('sg:' + id, [v('t0'), v('t1'), v('t2')]); toast('Guardado'); }
  });
}
function cargarDemo() {
  const N = ['Sofía', 'Valentina', 'Martina', 'Catalina', 'Emma', 'Mía', 'Julieta', 'Lucía', 'Camila', 'Isabella', 'Olivia', 'Renata', 'Delfina', 'Agustina', 'Abril', 'Zoe', 'Malena', 'Bianca', 'Josefina', 'Victoria', 'Lola', 'Alma', 'Pilar'];
  const A = ['González', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'Pérez', 'García', 'Sánchez', 'Romero', 'Sosa', 'Torres', 'Álvarez', 'Ruiz', 'Flores', 'Benítez', 'Acosta', 'Medina', 'Herrera'];
  const r = n => Math.floor(Math.random() * n), cur = thisMonth(), ini = addMonth(cur, -3);
  const d = emptyDb();
  Object.assign(d.config, { inicioControl: ini, recepcionistas: ['Ana', 'Bruno', 'Carla', 'Diego'], combos: { ca: 15000, box: 15000, boxca: 25000 }, claseSuelta: 9000, inscSinGrupo: 20000 });
  d.grupos = [['Elite A', 'elite', 52000, 60000, 10], ['Competencia Infantil', 'competencia', 40000, 45000, 14], ['Recreativo Inicial', 'recreativo', 30000, 30000, 20]].map(([nombre, categoria, cuota, inscripcion, cupo]) => ({ id: uid(), nombre, categoria, cuota, inscripcion, cupo, horario: '', profesor: '', precios: [] }));
  d.grupos.push({ id: uid(), nombre: 'Full', categoria: 'academy', cuota: 70000, precioGrupo: 50000, precioGrupoCA: 60000, inscripcion: 90000, cupo: 0, horario: '', profesor: '', precios: [] }, { id: uid(), nombre: 'Middle', categoria: 'academy', cuota: 50000, precioGrupo: 35000, precioGrupoCA: 45000, inscripcion: 90000, cupo: 0, horario: '', profesor: '', precios: [] });
  d.planesSG.forEach((p, i) => p.precio = [28000, 45000, 60000][i]);
  d.especializaciones = [['Jazz', 12000], ['Contemporáneo', 12000]].map(([nombre, precio]) => ({ id: uid(), nombre, precio }));
  d.horarios = [[1, '17:00', 'House inicial', 'Jaasi'], [1, '18:00', 'Dancehall female', 'Nani'], [1, '19:00', 'Reggaeton femme', 'Bruta'], [2, '18:00', 'House int/av', 'Feli'], [2, '19:00', 'Coreografía', 'Feli']].map(([dia, hora, estilo, profesor]) => ({ id: uid(), tipo: 'ca', dia, hora, estilo, profesor, min: 5, max: 30 }));
  d.horarios.push({ id: uid(), tipo: 'box', dia: 3, hora: '18:00', estilo: 'Box de entrenamiento', profesor: '', min: 5, max: 30 });
  for (let i = 0; i < 36; i++) {
    const tipo = i < 24 ? 'g' : i < 30 ? 'ac' : 'sg', g = d.grupos[i % 3];
    const a = { id: uid(), nombre: N[r(N.length)], apellido: A[r(A.length)], dni: String(40000000 + r(9999999)), fechaNac: `${2005 + r(14)}-0${1 + r(9)}-1${r(9)}`, telefono: `261 ${5000000 + r(4999999)}`, email: '', tutor: '', telTutor: '', fechaInscripcion: `${addMonth(cur, -4 - r(5))}-1${r(9)}`, fechaBaja: '', grupoIds: tipo === 'g' ? [g.id] : [], acad: tipo === 'ac' || i % 8 === 0 ? d.grupos[3 + r(2)].id : '', especIds: [], ca: tipo === 'g' && i % 3 === 0, box: tipo === 'g' && i % 5 === 0, planSG: tipo === 'sg' ? d.planesSG[r(3)].id : '', apto: true, descuento: 0, descMotivo: '', notas: '' };
    a.insc = { total: 45000, pagos: i % 4 === 0 ? 2 : 1, previo: i % 4 === 0 ? 0 : 45000 };
    d.alumnos.push(a);
    for (const m of monthsBetween(ini, addMonth(cur, -1))) if (Math.random() < .85) d.pagos.push({ id: uid(), alumnoId: a.id, periodo: m, monto: 0, base: 0, historico: true, movId: null, fecha: '', medio: '' });
  }
  d.alumnos[3].fechaBaja = todayISO(); d.alumnos[3].motivoBaja = 'Horarios';
  d.competencias = [{ id: uid(), nombre: 'Competencia regional', fecha: `${addMonth(cur, 1)}-12`, lugar: 'Mendoza', precioInsc: 20000, precioTraslado: 15000 }];
  d.alumnos.slice(0, 8).forEach(a => d.compPart.push({ id: uid(), compId: d.competencias[0].id, alumnoId: a.id, viaja: true }));
  d.talleres = [{ id: uid(), tipo: 'Workshop', nombre: 'Workshop intensivo', fecha: `${addMonth(cur, 1)}-07`, hora: '15 a 19 h', precio: 25000, cupo: 30, profesor: '' }];
  d.productos = [['Agua', 1500], ['Remera Andrómeda', 18000], ['Medias', 6000]].map(([nombre, precio]) => ({ id: uid(), nombre, precio }));
  d.tarifas = []; d.ciclos = [];
  return normalize(d);
}

/* =====================================================================
   ACCIONES
   ===================================================================== */
const ACT = {
  setui: d => { ui[d.key] = d.val; render(); },
  mes: d => { ui[d.key] = addMonth(ui[d.key], +d.n); render(); },
  imprimir: () => window.print(),
  /* caja */
  abrirCaja: () => { if (!cajaDe(hoy())) abrirCajaForm(null); },
  cerrarCaja: d => cierreForm(d.dia || hoy()),
  reabrirCaja: d => { const dia = d.dia || hoy(), c = cajaDe(dia); if (c && needRecep() && confirm(`¿Reabrir la caja del ${fmtDate(dia)}? Después hay que volver a cerrarla.`)) { c.cerrada = false; c.reabierta = (c.reabierta || 0) + 1; save(); render(); } },
  trabajarEn: d => fijarFechaTrabajo(d.dia),
  fechaHoy: () => fijarFechaTrabajo(todayISO()),
  verDia: d => { ui.cajaDia = d.dia; ui.cajaVista = 'dia'; if (location.hash !== '#caja') location.hash = 'caja'; else render(); },
  cajaDiaNav: d => { const n = addDays(ui.cajaDia || todayISO(), +d.n); if (n <= todayISO()) { ui.cajaDia = n; render(); } },
  movEditar: d => movEditarForm(movById(d.id)),
  csvMovsMes: () => csv(`caja-${ui.cajaMes}.csv`, filasMovs(db.movs.filter(m => m.dia.startsWith(ui.cajaMes)).sort((a, b) => (a.dia + a.ts).localeCompare(b.dia + b.ts)))),
  tarifaNueva: () => tarifaNuevaForm(),
  tarifaBorrar: d => { const t = tarifa(d.id); if (!t || db.tarifas.length < 2) return; if (!confirm(`¿Eliminar el período “${nombreTarifa(t)}”? Los meses que cubría pasan a usar el período anterior. Los pagos ya registrados no cambian.`)) return; db.tarifas = db.tarifas.filter(x => x !== t); if (!db.tarifas.some(x => x.desde <= '2000-01')) tarifasOrd()[0].desde = '2000-01'; ui.tarSel = null; save(); render(); },
  cicloNuevo: () => cicloNuevoForm(),
  egreso: () => egresoForm(),
  recibo: d => { const m = movById(d.id); if (m) imprimirRecibo(m); },
  anularMov: d => {
    const m = movById(d.id); if (!m || m.anulado || !needRecep()) return;
    const c = cajaDe(m.dia);
    if (c && c.cerrada && !confirm(`La caja del ${fmtDate(m.dia)} ya está cerrada. Anular cambia su resultado. ¿Seguir?`)) return;
    const motivo = prompt(`Anular: ${m.concepto} — ${money(m.monto)} (${m.medio}).\nEscribí el motivo:`);
    if (!motivo || !motivo.trim()) return;
    m.anulado = { ts: new Date().toISOString(), recep, motivo: motivo.trim() };
    db.pagos = db.pagos.filter(p => p.movId !== m.id);
    db.asist = db.asist.filter(x => x.movId !== m.id);
    save(); render(); toast('Movimiento anulado');
  },
  /* cobrar */
  cobElegir: d => { ui.cobAl = d.id; ui.cobInit = null; ui.cobQ = ''; render(); },
  cobLimpiar: () => { ui.cobAl = null; ui.cobQ = ''; render(); setTimeout(() => $('#f-cobQ')?.focus(), 0); },
  cobIr: d => irCobrar(d.id),
  cobConfirmar: () => confirmarCobro(),
  cobAddMes: () => {
    const m = $('#f-cobAddMes')?.value, a = alumno(ui.cobAl); if (!m || !a) { toast('Elegí el mes', 'err'); return; }
    if (pagoDe(a.id, m)) { const p = pagoDe(a.id, m); toast(`La cuota de ${fmtMonth(m)} ya figura pagada (${p.historico ? 'pago anterior' : fmtDate(p.fecha)})`, 'err'); return; }
    if (!(cuotaMes(a, m) > 0)) { toast(`No hay importe de cuota para ${fmtMonth(m)}: revisá las tarifas`, 'err'); return; }
    ui.cobExtra = [...new Set([...(ui.cobExtra || []), m])]; ui.cobSel['c|' + m] = true; render();
  },
  planCobro: d => planCobroForm(d.aid),
  /* grupos y precios */
  grupoNuevo: d => grupoForm(null, d.cat),
  grupoEditar: d => grupoForm(grupo(d.id)),
  grupoVer: d => verGrupo(d.id),
  grupoBorrar: d => grupoBorrarForm(grupo(d.id)),
  grupoReactivar: d => { const g = grupo(d.id); if (!g) return; marcarAccion(`Reactivar “${g.nombre}”`); g.inactivo = false; save(); render(); toast(`“${g.nombre}” reactivado`); },
  deshacer: () => deshacerUltima(),
  loginAdmin: () => loginForm(),
  logoutAdmin: () => cerrarSesion(),
  recuperarAdmin: () => recuperarForm(),
  adminCrear: () => crearAdminForm(),
  adminCambiar: () => crearAdminForm(),
  adminCodigo: () => { if (!esAdmin()) return loginForm(); const c = cuentaAdmin(), cod = codigoRecuperacion(); c.recSal = nuevaSal(); c.recHash = huella(c.recSal, cod); save({ sinDeshacer: true }); render(); mostrarCodigo(cod); },
  adminQuitar: () => { if (!confirm('¿Quitar el acceso de administración? Los totales del mes y la semana van a quedar visibles para todos.')) return; delete db.config.admin; save({ sinDeshacer: true }); cerrarSesion('Acceso de administración eliminado'); },
  cpTodos: () => { const mes = ui.cpMes; for (const a of alumnosCP(mes)) if (!pagoDe(a.id, mes)) ui.cp[cpKey(mes, a.id)] = { ...(ui.cp[cpKey(mes, a.id)] || {}), on: true }; render(); },
  cpNinguno: () => { const mes = ui.cpMes; for (const k of Object.keys(ui.cp)) if (k.startsWith(mes + '|')) ui.cp[k].on = false; render(); },
  cpRegistrar: () => registrarPagosAnteriores(),
  precios: () => { ui.tarSel = tarifaVigente().id; if ($('#dlg').open) $('#dlg').close(); location.hash = 'config'; setTimeout(() => $('#tarifas')?.scrollIntoView({ behavior: 'smooth' }), 80); },
  aumento: () => aumentoForm(),
  planNuevo: () => planForm(), planEditar: d => planForm(plan(d.id)),
  planBorrar: d => { const p = plan(d.id); if (p && confirm(`¿Eliminar el plan "${p.nombre}"?`)) { db.planes = db.planes.filter(x => x !== p); save(); render(); } },
  planSGNuevo: () => planSGForm(), planSGEditar: d => planSGForm(planSG(d.id)),
  planSGBorrar: d => { const p = planSG(d.id); if (!p) return; if (db.alumnos.some(a => a.planSG === p.id)) { toast('Hay alumnos con este combo', 'err'); return; } if (confirm(`¿Eliminar "${p.nombre}"?`)) { db.planesSG = db.planesSG.filter(x => x !== p); save(); render(); } },
  imprimirGrupo: d => { const g = grupo(d.id); if (!g) return; imprimirLista(`${g.nombre}`, `Lista de asistencia · ${fmtMonth(thisMonth())}`, ['#', 'Alumno', 'Teléfono', '', '', '', '', ''], integrantes(g.id).map((a, i) => [i + 1, nombreAl(a), a.telefono || a.telTutor || '', '', '', '', '', '']), 3); },
  csvGrupo: d => { const g = grupo(d.id); if (g) csv(`lista-${norm(g.nombre).replace(/\W+/g, '-')}.csv`, filasLista([g])); },
  /* academy */
  especNueva: () => especForm(), especEditar: d => especForm(especialidad(d.id)),
  especBorrar: d => { const e = especialidad(d.id); if (!e || !confirm(`¿Eliminar "${e.nombre}"? Se quita de los estudiantes que la tengan.`)) return; db.especializaciones = db.especializaciones.filter(x => x !== e); db.alumnos.forEach(a => a.especIds = a.especIds.filter(id => id !== e.id)); save(); render(); },
  irInscribir: d => { ui.insTipo = d.tipo; location.hash = 'alumnos'; },
  /* alumnos */
  ficha: d => fichaAlumno(d.id),
  alumnoEditar: d => { const a = alumno(d.id); if (a) alumnoForm(a); },
  alumnoBaja: d => { const a = alumno(d.id); if (!a) return; const motivo = prompt(`Dar de baja a ${nombreAl(a)}.\nMotivo (opcional):`); if (motivo === null) return; a.fechaBaja = todayISO(); a.motivoBaja = motivo.trim(); save(); render(); toast('Alumno dado de baja'); },
  alumnoAlta: d => { const a = alumno(d.id); if (a) { a.fechaBaja = ''; a.motivoBaja = ''; save(); render(); } },
  /* ponerse al día */
  histToggle: d => {
    const a = alumno(d.aid); if (!a) return;
    const p = pagoDe(a.id, d.mes);
    if (p) { if (p.historico) db.pagos = db.pagos.filter(x => x !== p); }
    else { const base = cuotaMes(a, d.mes); db.pagos.push({ id: uid(), alumnoId: a.id, periodo: d.mes, base, monto: aplicar(base, 0, a.descuento), historico: true, movId: null, fecha: '', medio: '' }); }
    save(); render();
  },
  histCol: d => {
    const als = db.alumnos.filter(a => activo(a) && (ui.adG === 'sg' ? sinGrupo(a) && a.planSG : esMiembro(a, ui.adG)) && (a.fechaInscripcion || '').slice(0, 7) <= d.mes && !pagoDe(a.id, d.mes) && cuotaMes(a, d.mes) > 0);
    if (!als.length || !confirm(`¿Marcar ${fmtMonth(d.mes)} como pagado para ${als.length} alumno(s)?`)) return;
    for (const a of als) { const base = cuotaMes(a, d.mes); db.pagos.push({ id: uid(), alumnoId: a.id, periodo: d.mes, base, monto: aplicar(base, 0, a.descuento), historico: true, movId: null, fecha: '', medio: '' }); }
    save(); render();
  },
  inscPrev: d => {
    const a = alumno(d.id); if (!a) return;
    const anio = +d.anio || cicloActual().anio, info = inscInfo(a, anio);
    a.inscs = a.inscs || {};
    const r = a.inscs[anio] || (a.inscs[anio] = { total: info.total, pagos: info.modo, previo: 0, previoFecha: '' });
    const enCaja = ix().insc[a.id + '|' + anio] || 0, t = +r.total || 0;
    if (d.v === '0') { if (confirm(`¿Desmarcar la inscripción ${anio} como pagada?`)) { r.previo = 0; r.previoFecha = ''; } }
    else if (d.v === 'mitad') { r.pagos = 2; r.previo = Math.max(0, Math.round(t / 2) - enCaja); r.previoFecha = a.fechaInscripcion || todayISO(); }
    else { r.previo = Math.max(0, t - enCaja); r.previoFecha = a.fechaInscripcion || todayISO(); }
    save(); render();
  },
  /* clases abiertas y box */
  diaNav: d => { ui.asFecha = addDays(ui.asFecha || todayISO(), +d.n); render(); },
  horarioNuevo: () => horarioForm(), horarioEditar: d => horarioForm(horario(d.id)),
  horarioBorrar: d => { const h = horario(d.id); if (!h) return; if (db.asist.some(x => x.horarioId === h.id)) { if (!confirm(`"${h.estilo}" tiene asistencias registradas. Se conservan en los reportes pero la clase deja de aparecer. ¿Eliminar?`)) return; } else if (!confirm(`¿Eliminar "${h.estilo}" del horario?`)) return; db.horarios = db.horarios.filter(x => x !== h); save(); render(); },
  asistQuitar: d => { const x = db.asist.find(y => y.id === d.id); if (!x) return; if (x.movId && !movById(x.movId)?.anulado) { toast('Pagó la clase suelta: anulá el cobro en la caja para quitarla', 'err'); return; } db.asist = db.asist.filter(y => y !== x); save(); render(); },
  imprimirClase: d => { const h = horario(d.id), f = ui.asFecha; if (!h) return; imprimirLista(`${h.estilo} · ${h.hora} hs`, `${TIPOS_H[h.tipo]} · ${DIAS[h.dia]} ${fmtDate(f)}${h.profesor ? ' · ' + h.profesor : ''}`, ['#', 'Nombre', 'Tipo', 'Presente'], asistDe(h.id, f).map((x, i) => [i + 1, x.nombre, MODO_TXT[x.modo], '']), Math.max(0, h.max - asistDe(h.id, f).length)); },
  /* talleres */
  tallerNuevo: () => tallerForm(), tallerEditar: d => tallerForm(taller(d.id)),
  tallerBorrar: d => { const t = taller(d.id); if (!t) return; if (insDeTaller(t.id).some(i => pagadoIns(i) > 0)) { toast('Tiene cobros registrados: anulalos en la caja antes', 'err'); return; } if (confirm(`¿Eliminar "${t.nombre}"?`)) { db.talleres = db.talleres.filter(x => x !== t); db.tallerIns = db.tallerIns.filter(i => i.tallerId !== t.id); save(); render(); } },
  tallerInscribir: d => tallerInsForm(d.id),
  tallerCobrar: d => cobrarTaller(d.id),
  tallerQuitar: d => { const i = db.tallerIns.find(x => x.id === d.id); if (!i) return; if (pagadoIns(i) > 0) { toast('Ya pagó: primero anulá el cobro en la caja', 'err'); return; } if (confirm(`¿Quitar a ${i.persona}?`)) { db.tallerIns = db.tallerIns.filter(x => x !== i); save(); render(); } },
  imprimirTaller: d => { const t = taller(d.id); if (t) imprimirLista(`${t.tipo}: ${t.nombre}`, `${fmtDate(t.fecha)} ${t.hora || ''}`, ['#', 'Nombre', 'Teléfono', 'Pago', 'Presente'], insDeTaller(t.id).map((i, n) => [n + 1, i.persona, i.telefono, saldoIns(i) ? `Debe ${money(saldoIns(i))}` : 'Pagado', '']), 3); },
  /* competencias */
  compNueva: () => compForm(), compEditar: d => compForm(competencia(d.id)),
  compBorrar: d => { const c = competencia(d.id); if (!c) return; if (partsDe(c.id).some(p => pagadoComp(p, 'insc') || pagadoComp(p, 'tras'))) { toast('Tiene cobros registrados: anulalos en la caja antes', 'err'); return; } if (confirm(`¿Eliminar "${c.nombre}"?`)) { db.competencias = db.competencias.filter(x => x !== c); db.compPart = db.compPart.filter(p => p.compId !== c.id); save(); render(); } },
  compAgregar: d => compAgregarForm(d.id),
  compViaja: d => { const p = db.compPart.find(x => x.id === d.id); if (!p) return; if (p.viaja && pagadoComp(p, 'tras')) { toast('Ya pagó el traslado: anulá el cobro antes', 'err'); return; } p.viaja = !p.viaja; save(); render(); },
  compQuitar: d => { const p = db.compPart.find(x => x.id === d.id); if (!p) return; if (pagadoComp(p, 'insc') || pagadoComp(p, 'tras')) { toast('Tiene pagos: anulalos en la caja antes', 'err'); return; } if (confirm('¿Quitar de la competencia?')) { db.compPart = db.compPart.filter(x => x !== p); save(); render(); } },
  compCobrar: d => {
    const p = db.compPart.find(x => x.id === d.id), c = p && competencia(p.compId), a = p && alumno(p.alumnoId); if (!c || !a) return;
    const s = saldoComp(c, p, d.c), txt = `${d.c === 'insc' ? 'Inscripción' : 'Traslado'} · ${c.nombre}`;
    cobroModal({ area: 'competencia', concepto: txt, alumnoId: a.id, items: [{ tipo: 'comp', partId: p.id, c: d.c, txt, monto: s }], total: s, editable: true, medios: M_BASIC });
  },
  /* almacén */
  prodNuevo: () => prodForm(), prodEditar: d => prodForm(db.productos.find(p => p.id === d.id)),
  prodBorrar: d => { const p = db.productos.find(x => x.id === d.id); if (p && confirm(`¿Eliminar "${p.nombre}"?`)) { db.productos = db.productos.filter(x => x !== p); save(); render(); } },
  cartAdd: d => { const p = db.productos.find(x => x.id === d.id); if (!p) return; const l = ui.cart.find(x => x.pid === p.id); if (l) l.cant++; else ui.cart.push({ pid: p.id, nombre: p.nombre, precio: p.precio, cant: 1 }); render(); },
  cartMas: d => { ui.cart[+d.i].cant++; render(); },
  cartMenos: d => { const l = ui.cart[+d.i]; if (--l.cant <= 0) ui.cart.splice(+d.i, 1); render(); },
  cartVaciar: () => { ui.cart = []; render(); },
  ventaLibre: () => modal('Venta libre', `<div class="fgrid">${field('Descripción', `<input name="nombre" required>`, 'span2')}${field('Precio unitario ($)', `<input name="precio" type="number" min="1" required>`)}${field('Cantidad', `<input name="cant" type="number" min="1" value="1">`)}</div>`, { submit: 'Agregar', onSubmit: v => { ui.cart.push({ pid: null, nombre: v('nombre'), precio: +v('precio') || 0, cant: Math.max(1, +v('cant') || 1) }); } }),
  cartCobrar: () => { if (!ui.cart.length) return; const items = ui.cart.map(l => ({ tipo: 'almacen', txt: `${l.cant} × ${l.nombre}`, monto: l.precio * l.cant })); cobroModal({ area: 'almacen', concepto: ui.cart.map(l => `${l.cant} ${l.nombre}`).join(', '), items, total: sum(items, i => i.monto), medios: M_BASIC, apply: () => { ui.cart = []; } }); },
  /* muestras */
  muestraNueva: () => muestraForm(), muestraEditar: d => muestraForm(muestra(d.id)),
  muestraBorrar: d => { const m = muestra(d.id); if (!m) return; if (entradasDe(m.id).some(e => ix().muestra[e.id])) { toast('Tiene cobros registrados en caja', 'err'); return; } if (confirm(`¿Eliminar "${m.nombre}"?`)) { db.muestras = db.muestras.filter(x => x !== m); db.entradas = db.entradas.filter(e => e.muestraId !== m.id); save(); render(); } },
  asignar: d => asignarForm(d.id), vendedorNuevo: d => vendedorForm(d.id),
  vendioTodo: d => { const e = db.entradas.find(x => x.id === d.id); if (e) { e.vendidas = e.entregadas; save(); render(); } },
  entradaBorrar: d => { const e = db.entradas.find(x => x.id === d.id); if (!e) return; if (ix().muestra[e.id]) { toast('Tiene cobros registrados en caja', 'err'); return; } if (confirm(`¿Quitar a ${nombreVendedor(e)}?`)) { db.entradas = db.entradas.filter(x => x !== e); save(); render(); } },
  muestraCobrar: d => { const e = db.entradas.find(x => x.id === d.id), m = e && muestra(e.muestraId); if (!m) return; const s = deudaEntrada(e, m); cobroModal({ area: 'muestra', concepto: `Entradas ${m.nombre}`, persona: nombreVendedor(e), alumnoId: e.alumnoId, items: [{ tipo: 'muestra', entradaId: e.id, txt: `Rendición entradas · ${m.nombre}`, monto: s }], total: s, editable: true, medios: M_ALL }); },
  /* configuración y exportaciones */
  recepQuitar: d => { const n = db.config.recepcionistas[+d.i]; if (confirm(`¿Quitar a ${n}? Sus movimientos quedan registrados.`)) { db.config.recepcionistas.splice(+d.i, 1); save(); render(); } },
  exportJSON: () => { db.config.ultimoBackup = new Date().toISOString(); save(); download(`andromeda-respaldo-${todayISO()}.json`, JSON.stringify(db, null, 1), 'application/json'); render(); toast('Copia descargada'); },
  csvMovs: d => csv(`caja-${d.dia}.csv`, filasMovs(movsDia(d.dia))),
  csvTodosMovs: () => csv(`movimientos-${todayISO()}.csv`, filasMovs(db.movs)),
  csvCuotas: () => csv(`cuotas-${ui.mes}.csv`, [['Alumno', 'DNI', 'Inscripto en', 'Mes', 'Estado', 'Monto', 'Detalle'], ...filtrarCuotas(ui.mes).map(({ a, pago, monto }) => [nombreAl(a), a.dni, etiquetasAlumno(a).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), ui.mes, pago ? 'Pagó' : 'No pagó', monto, pago ? detallePago(pago).replace(/&[^;]+;/g, '') : ''])]),
  csvAlumnos: () => csv(`alumnos-${todayISO()}.csv`, [['Apellido', 'Nombre', 'DNI', 'Edad', 'Teléfono', 'Responsable', 'Tel. responsable', 'Grupos', 'Academy', 'Clases abiertas', 'Box', 'Combo sin grupo', 'Cuota mensual (normal)', 'Inscripto', `Inscripción ${cicloActual().anio}`, `Inscripción ${cicloActual().anio} pagada`, 'Apto', 'Baja', 'Motivo baja'], ...db.alumnos.slice().sort(byName).map(a => [a.apellido, a.nombre, a.dni, edad(a.fechaNac), a.telefono, a.tutor, a.telTutor, schoolGroups(a).map(g => g.nombre).join(' / '), acadDe(a)?.nombre || '', a.ca ? 'Sí' : '', a.box ? 'Sí' : '', planSG(a.planSG)?.nombre || '', aplicar(cuotaMes(a, thisMonth()), 0, a.descuento), fmtDate(a.fechaInscripcion), inscInfo(a).total, inscInfo(a).pagado, a.apto ? 'Sí' : 'No', a.fechaBaja ? fmtDate(a.fechaBaja) : '', a.motivoBaja || ''])]),
  csvListas: () => csv(`listas-por-grupo-${todayISO()}.csv`, filasLista(gruposOrdenados())),
  csvAsistMes: () => {
    const mes = (ui.clTab === 'asist' && ui.asFecha ? ui.asFecha : todayISO()).slice(0, 7);
    const rows = db.asist.filter(x => x.fecha.startsWith(mes)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(x => { const h = horario(x.horarioId); return [fmtDate(x.fecha), DIAS[diaSemana(x.fecha)], h?.hora || '', h ? TIPOS_H[h.tipo] : '', h?.estilo || '(clase eliminada)', h?.profesor || '', x.nombre, MODO_TXT[x.modo]]; });
    csv(`asistencia-${mes}.csv`, [['Fecha', 'Día', 'Hora', 'Tipo', 'Clase', 'Profesor/a', 'Persona', 'Cómo asiste'], ...rows]);
  },
  csvComp: d => { const c = competencia(d.id); if (!c) return; csv(`competencia-${norm(c.nombre).replace(/\W+/g, '-')}.csv`, [['Alumno', 'DNI', 'Grupo', 'Inscripción pagada', 'Debe inscripción', 'Viaja', 'Traslado pagado', 'Debe traslado'], ...partsDe(c.id).map(p => { const a = alumno(p.alumnoId); return a ? [nombreAl(a), a.dni, schoolGroups(a).map(g => g.nombre).join(' / '), pagadoComp(p, 'insc'), saldoComp(c, p, 'insc'), p.viaja ? 'Sí' : 'No', pagadoComp(p, 'tras'), saldoComp(c, p, 'tras')] : null; }).filter(Boolean)]); },
  csvReporte: () => {
    const R = datosReporte(), rows = [[`Reporte Andrómeda · ${R.nombre}`], [], ['RECAUDACIÓN'], ['Medio', 'Monto']];
    ['Efectivo', 'Mercado Pago', 'Transferencia'].forEach(m => rows.push([m, sum(R.ing.filter(x => x.medio === m), x => x.monto)]));
    rows.push(['Total', sum(R.ing, x => x.monto)], ['Egresos', -sum(R.eg, x => x.monto)], [], ['Sector', 'Monto']);
    Object.keys(AREAS).filter(k => k !== 'egreso').forEach(k => rows.push([AREAS[k], sum(R.ing.filter(x => x.area === k), x => x.monto)]));
    rows.push([], ['BAJAS'], ['Alumno', 'Fecha', 'Motivo']); R.bajas.forEach(a => rows.push([nombreAl(a), fmtDate(a.fechaBaja), a.motivoBaja || '']));
    R.salidas.forEach(c => rows.push([nombreAl(alumno(c.alumnoId)), fmtDate(c.fecha), `Salió de ${c.quitados.map(id => grupo(id)?.nombre || '').join(', ')}`]));
    rows.push([], ['ALTAS'], ['Alumno', 'Fecha']); R.altas.forEach(a => rows.push([nombreAl(a), fmtDate(a.fechaInscripcion)]));
    rows.push([], ['ADEUDAN'], ['Alumno', 'Meses', 'Inscripción', 'Total']); R.deudores.forEach(x => { const si = x.i.vence && thisMonth() < x.i.vence ? 0 : x.i.saldo; rows.push([nombreAl(x.a), x.d.map(d => fmtMonthShort(d.mes)).join(' '), si, sum(x.d, d => d.monto) + si]); });
    csv(`reporte-${R.d}-a-${R.h}.csv`, rows);
  },
  demo: () => { if (confirm('Esto reemplaza TODOS los datos por datos de ejemplo. ¿Continuar?')) { db = cargarDemo(); save(); location.hash = 'caja'; render(); } },
  borrarTodo: () => { if (prompt('Se borran todos los datos de esta computadora. Escribí BORRAR para confirmar.') === 'BORRAR') { db = emptyDb(); save(); render(); toast('Datos borrados'); } },
};
const filasMovs = ms => [['Fecha', 'Hora', 'Atendió', 'Sector', 'Persona', 'Detalle', 'Medio', 'Comprobante', 'Monto', 'Anulado'], ...ms.map(m => [fmtDate(m.dia), m.hora, m.recep, AREAS[m.area] || m.area, m.persona, m.concepto, m.medio, compTxt(m), m.monto, m.anulado ? `Sí: ${m.anulado.motivo}` : ''])];
const filasLista = gs => [['Grupo', 'Categoría', 'Apellido', 'Nombre', 'DNI', 'Edad', 'Teléfono', 'Responsable', 'Adicionales', 'Cuota ' + fmtMonthShort(thisMonth()), 'Inscripción'], ...gs.flatMap(g => integrantes(g.id).map(a => [g.nombre, CATS[g.categoria], a.apellido, a.nombre, a.dni, edad(a.fechaNac), a.telefono || a.telTutor, a.tutor, [a.ca ? 'Clases abiertas' : '', a.box ? 'Box' : '', a.acad && g.categoria !== 'academy' ? 'Academy' : ''].filter(Boolean).join(' + '), pagoDe(a.id, thisMonth()) ? 'Pagó' : 'Debe', inscInfo(a).saldo ? `Debe ${inscInfo(a).saldo}` : 'Pagada']))];
const CH = {
  ui: el => { if ((el.type === 'month' || el.type === 'date') && !el.value) return; ui[el.dataset.key] = el.value; render(); },
  recep: el => { recep = el.value; localStorage.setItem(RECEP_KEY, recep); render(); if (recep) toast(`Atiende: ${recep}`); },
  cobItem: el => { ui.cobSel[el.dataset.key] = el.checked; render(); },
  cobInsc: el => { ui.cobInsc[el.dataset.anio] = el.value; ui.cobSel['i|' + el.dataset.anio] = true; render(); },
  cp: el => {
    const k = cpKey(ui.cpMes, el.dataset.aid), r = ui.cp[k] = ui.cp[k] || {}, f = el.dataset.f;
    r[f] = el.type === 'checkbox' ? el.checked : el.value;
    if (f === 'fecha') delete r.importe;          // al cambiar la fecha se recalcula el importe
    if (f !== 'on') r.on = true;                  // si completa datos, queda tildado
    render();
  },
  cobMonto: el => { ui.cobMonto = ui.cobMonto || {}; ui.cobMonto[el.dataset.key] = el.value; ui.cobSel[el.dataset.key] = true; render(); },
  cobInscModo: el => { const a = alumno(ui.cobAl); ui.cobInscModo[el.dataset.anio] = el.value; if (a) ui.cobInsc[el.dataset.anio] = String(inscSugerido(a, el.dataset.anio, +el.value)); ui.cobSel['i|' + el.dataset.anio] = true; render(); },
  fechaOp: el => { if (!el.value) return; fijarFechaTrabajo(el.value > todayISO() ? todayISO() : el.value); },
  config: el => { if (!el.value) return; db.config[el.dataset.key] = el.type === 'number' ? +el.value : el.value; save(); render(); toast('Guardado'); },
  cfg: el => { const k = el.dataset.k, v = Math.max(0, +el.value || 0); db.config[k] = v; save(); render(); toast('Guardado'); },
  tramo: el => {
    const T = tramosOrd(), i = +el.dataset.i, v = Math.min(31, Math.max(1, Math.round(+el.value || 1)));
    if ((i > 0 && v <= T[i - 1].hasta) || (i < 2 && v >= T[i + 1].hasta)) { toast('Los días tienen que ir en orden (ej: 5, 10, 15)', 'err'); render(); return; }
    T[i].hasta = v; db.config.tramos = T; save(); render(); toast('Guardado');
  },
  tarifaV: el => { const t = tarifa(el.dataset.t); if (!t) return; const k = el.dataset.k; t.v[k] = (t.v[k] || [0, 0, 0]).slice(); t.v[k][+el.dataset.i] = Math.max(0, Math.round(+el.value || 0)); save(); render(); toast('Importe guardado'); },
  tarifaX: el => { const t = tarifa(el.dataset.t); if (!t) return; t.x[el.dataset.k] = Math.max(0, Math.round(+el.value || 0)); save(); render(); toast('Importe guardado'); },
  tarifaNom: el => { const t = tarifa(el.dataset.t); if (t) { t.nombre = el.value.trim(); save(); render(); } },
  tarifaDesde: el => { const t = tarifa(el.dataset.t); if (!t || !el.value) return; if (db.tarifas.some(x => x !== t && x.desde === el.value)) { toast('Ya hay un período que empieza ese mes', 'err'); render(); return; } t.desde = el.value; save(); render(); toast('Guardado'); },
  cicloInsc: el => { const c = ciclo(el.dataset.anio); if (!c) return; c.insc = c.insc || {}; c.insc[el.dataset.k] = Math.max(0, Math.round(+el.value || 0)); save(); render(); toast('Guardado'); },
  cicloDesde: el => { const c = ciclo(el.dataset.anio); if (c && el.value) { c.desde = el.value; save(); render(); toast('Guardado'); } },
  cicloAbierta: el => { const c = ciclo(el.dataset.anio); if (c) { c.inscAbierta = el.checked; save(); render(); } },
  entrada: el => { const e = db.entradas.find(x => x.id === el.dataset.id); if (!e) return; e[el.dataset.f] = Math.max(0, Math.round(+el.value || 0)); if (e.vendidas > e.entregadas) e.entregadas = e.vendidas; save(); render(); },
  importar: el => {
    const f = el.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const d = JSON.parse(rd.result);
        if (!Array.isArray(d.grupos) || !Array.isArray(d.alumnos)) throw new Error('El archivo no es una copia de Andrómeda.');
        if (!confirm(`Se reemplazan los datos actuales por la copia (${d.alumnos.length} alumnos). ¿Continuar?`)) return;
        db = normalize(d); save(); render(); toast('Copia restaurada');
      } catch (err) { toast('No se pudo leer el archivo: ' + err.message, 'err'); }
    };
    rd.readAsText(f); el.value = '';
  },
};
const IN = { ui: el => { ui[el.dataset.key] = el.value; render(); } };
const FORMS = {
  inscribir: f => {
    if (!f.reportValidity()) return;
    const fd = new FormData(f), a = leerAlumno(fd);
    if (!validarAlumno(a)) return;
    const n = { id: uid(), ...a, fechaBaja: '' };
    db.alumnos.push(n); save();
    toast(`${a.nombre} ${a.apellido} quedó inscripto/a`);
    if (fd.get('cobrarYa')) irCobrar(n.id); else { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  },
  asist: f => agregarAsistente(f.elements.h.value, f.elements.nombre.value),
  recepAdd: f => {
    const n = f.elements.nombre.value.trim(); if (!n) return;
    if (db.config.recepcionistas.includes(n)) { toast('Ya está en la lista', 'err'); return; }
    db.config.recepcionistas.push(n); if (!recep) { recep = n; localStorage.setItem(RECEP_KEY, n); }
    save(); render(); setTimeout(() => $('[data-form=recepAdd] input')?.focus(), 0);
  },
};

/** Cambia la fecha en la que se registran los cobros (hoy o un día anterior). */
function fijarFechaTrabajo(f) {
  if (!f) return;
  if (f > todayISO()) f = todayISO();
  ui.fechaOp = f === todayISO() ? '' : f;
  ui.cajaDia = f; ui.cajaVista = 'dia'; ui.cobInit = null; ui.asFecha = f;
  render();
  if (f !== todayISO()) toast(`Trabajando en el ${fmtDate(f)}`); else toast('Volviste a la fecha de hoy');
}

/* ---------- Render ---------- */
const VIEWS = { caja: vCaja, cobrar: vCobrar, migrar: vMigrar, panel: vPanel, reportes: vReportes, alumnos: vAlumnos, cuotas: vCuotas, aldia: vAlDia, grupos: vGrupos, clases: vClases, competencias: vCompetencias, muestras: vMuestras, academy: vAcademy, talleres: vTalleres, almacen: vAlmacen, config: vConfig };
function render() {
  const r = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'caja';
  $$('.nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + r));
  const act = document.activeElement, fid = act && act.id && $('#main').contains(act) ? act.id : null;
  let sel = null; try { sel = act.selectionStart; } catch (e) { /* no aplica */ }
  const aviso = esRetro() ? `<div class="banner retro-b"><span>📅 <strong>Fecha de trabajo: ${DIAS[diaSemana(hoy())]} ${fmtDate(hoy())}.</strong> Los cobros y movimientos que registres se guardan en la caja de ese día (no en la de hoy) y las cuotas se calculan con esa fecha de pago.</span><button class="btn sm" data-act="fechaHoy">Volver a hoy</button></div>` : '';
  $('#main').innerHTML = aviso + VIEWS[r]();
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) { /* no aplica */ } } }
  const ins = $('form[data-form=inscribir]'); if (ins) previewAlumno(ins);
  const rs = db.config.recepcionistas;
  $('#sideRecep').innerHTML = `<span>Atiende</span><select id="recepSel" data-ch="recep">${opts([['', rs.length ? '— Elegí tu nombre —' : '(cargar en Configuración)'], ...rs.map(n => [n, n])], rs.includes(recep) ? recep : '')}</select>
    <span style="margin-top:6px">Fecha de trabajo</span><input type="date" id="fechaOpSel" data-ch="fechaOp" value="${hoy()}" max="${todayISO()}" class="${esRetro() ? 'retro' : ''}">${esRetro() ? '<button class="lnk side-hoy" data-act="fechaHoy">Volver a hoy</button>' : ''}
    ${(() => { const u = undoStack[undoStack.length - 1]; return `<button class="btn-undo" data-act="deshacer" ${u ? '' : 'disabled'} title="${u ? esc('Deshacer: ' + u.label) : 'No hay acciones para deshacer'}">↶ Deshacer${u ? `<small>${esc(u.label.length > 42 ? u.label.slice(0, 40) + '…' : u.label)}</small>` : ''}</button>`; })()}
    ${hayAdmin() ? (esAdmin() ? `<div class="side-admin on">🔓 Administración: <strong>${esc(cuentaAdmin().usuario)}</strong><button class="lnk" data-act="logoutAdmin">Salir</button></div>` : `<button class="side-admin" data-act="loginAdmin">🔒 Ingresar como administración</button>`) : ''}`;
  const c = cajaDe(todayISO());
  $('#sideFoot').innerHTML = `Caja de hoy: <strong>${!c ? 'sin abrir' : c.cerrada ? 'cerrada' : 'abierta'}</strong><br>Efectivo: ${money(resumenCaja(todayISO()).esperado)}<br><span style="opacity:.7">Versión ${APP_VERSION}</span>`;
}

/** Nombre que se muestra en “Deshacer” para cada tipo de acción. */
const ACT_TXT = { anularMov: 'Anular un movimiento de caja', alumnoBaja: 'Dar de baja a un alumno', alumnoAlta: 'Reactivar un alumno', histToggle: 'Marcar/desmarcar una cuota anterior', histCol: 'Marcar un mes completo como pagado', inscPrev: 'Marcar una inscripción anterior', especBorrar: 'Eliminar una especialización', planBorrar: 'Eliminar un plan', planSGBorrar: 'Eliminar un combo', tallerBorrar: 'Eliminar un taller', tallerQuitar: 'Quitar a alguien de un taller', compBorrar: 'Eliminar una competencia', compQuitar: 'Quitar un participante de competencia', compViaja: 'Cambiar si viaja a la competencia', muestraBorrar: 'Eliminar una muestra', entradaBorrar: 'Quitar un vendedor de entradas', vendioTodo: 'Marcar entradas vendidas', asistQuitar: 'Quitar un asistente de una clase', horarioBorrar: 'Eliminar una clase del horario', tarifaBorrar: 'Eliminar un período de tarifas', recepQuitar: 'Quitar una persona de recepción', reabrirCaja: 'Reabrir una caja', abrirCaja: 'Abrir caja', prodBorrar: 'Eliminar un producto', claseBorrar: 'Eliminar una asistencia', borrarTodo: 'Borrar todos los datos', demo: 'Cargar datos de ejemplo' };
const CH_TXT = { tarifaV: 'Cambiar un importe de cuota', tarifaX: 'Cambiar un adicional', tarifaNom: 'Cambiar el nombre de un período', tarifaDesde: 'Cambiar desde cuándo rige un período', cicloInsc: 'Cambiar el valor de una inscripción', cicloDesde: 'Cambiar el inicio de un ciclo', cicloAbierta: 'Habilitar/deshabilitar inscripción anticipada', tramo: 'Cambiar los días de un tramo', cfg: 'Cambiar la configuración', config: 'Cambiar la configuración', entrada: 'Cambiar entradas de una muestra', importar: 'Restaurar una copia de seguridad' };
/** Acciones que sólo puede hacer la administración (cuando ya se creó su acceso). */
const SOLO_ADMIN = new Set(['csvMovsMes', 'csvTodosMovs', 'csvReporte', 'csvCuotas', 'demo', 'borrarTodo', 'adminQuitar', 'adminCambiar']);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  e.preventDefault();
  if (SOLO_ADMIN.has(el.dataset.act) && !esAdmin()) { toast('Esto es sólo para administración', 'err'); loginForm(); return; }
  marcarAccion(ACT_TXT[el.dataset.act] || null);
  fn(el.dataset, el);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-ch]'); if (!el || !CH[el.dataset.ch]) return;
  if (el.dataset.ch === 'importar' && !esAdmin()) { el.value = ''; toast('Restaurar una copia es sólo para administración', 'err'); loginForm(); return; }
  marcarAccion(CH_TXT[el.dataset.ch] || null); CH[el.dataset.ch](el);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-in]'); if (el && IN[el.dataset.in]) IN[el.dataset.in](el);
  const f = e.target.closest('form[data-form=inscribir]'); if (f) previewAlumno(f);
});
document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); marcarAccion({ inscribir: 'Inscribir un alumno', asist: 'Agregar un asistente a una clase', recepAdd: 'Agregar una persona de recepción' }[f.dataset.form] || null); FORMS[f.dataset.form](f); });
document.addEventListener('reset', e => { const f = e.target.closest('form[data-form=inscribir]'); if (f) setTimeout(() => previewAlumno(f), 0); });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
window.addEventListener('storage', e => { if (e.key === KEY) { db = load(); render(); } });
save();
render();
