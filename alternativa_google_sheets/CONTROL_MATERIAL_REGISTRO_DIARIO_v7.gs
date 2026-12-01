/**
 * CONTROL DE MATERIAL — REGISTRO DIARIO v7.0 | Google Apps Script completo.
 * @OnlyCurrentDoc
 * Sustituir el código del proyecto vinculado a la hoja; no sumar v6 y v7.
 * Servicios: SpreadsheetApp, su UI/HtmlService, LockService y Utilities.
 * Sin web app, Drive, cámara, servicios pagos ni disparadores instalables.
 * HISTORIAL B:I antiguo nunca se migra, reordena, borra ni reescribe.
 * Identidad nueva: código estable (no cambiar/reutilizar). Legacy: nombre único.
 * NO renombrar equipos con historial legacy sin conciliación previa documentada.
 * Orden operativo: # positivo secuencial principal; fecha desempata. Si falta #,
 * hay duplicidad por equipo o fecha inválida, se exige conciliación, no se asume estado.
 * Días: calendario de la zona de la hoja. 30 días es umbral operativo sugerido,
 * NO certificado clínico. EN ALMACÉN es retorno pendiente de validación empresa.
 * La confirmación física NO certifica esterilidad ni autenticación del técnico.
 * Actualización al abrir, por menú y captura; no actualiza con la hoja cerrada.
 */
const V7 = Object.freeze({
  cat: 'CATÁLOGO', hist: 'HISTORIAL', panel: 'PANEL DE CONTROL',
  cfg: 'CONFIGURACIÓN', diario: 'REGISTRO DIARIO', marca: 'CONTROL_MATERIAL_REGISTRO_DIARIO_V7',
  hc: ['NOMBRE DEL EQUIPO / SET', 'TIPO / CATEGORÍA', 'CÓDIGO INTERNO', 'NOTAS'],
  hh: ['#', 'FECHA / HORA', 'EQUIPO / SET', 'TIPO', 'MOVIMIENTO', 'HOSPITAL / DESTINO', 'TÉCNICO', 'OBSERVACIONES'],
  hx: ['CODIGO EQUIPO', 'ID MOVIMIENTO', 'CANAL CAPTURA'],
  hp: ['EQUIPO / SET', 'ESTADO', 'DÍAS FUERA', 'FECHA SALIDA', 'HOSPITAL', 'TÉCNICO']
});
// Exclusivamente para CATÁLOGO AUSENTE: 39 filas del CSV real, nombres literales.
const CATALOGO_INICIAL_V7 = [
  ['MINI FRAGMENTOS 1.5 2.0 2.4','Instrumental','MIN-001','Sistema mini fragmentos 1.5 / 2.0 / 2.4'],
  ['RADIO DISTAL ORTHOTECH #1','Instrumental','RDO-001','Sistema de radio distal Orthotech'],
  ['RADIO DISTAL ORTHOTECH #2','Instrumental','RDO-002','Sistema de radio distal Orthotech'],
  ['RADIO DISTAL ORTHOTECH #3','Instrumental','RDO-003','Sistema de radio distal Orthotech'],
  ['RADIO DISTAL BONETECH #1','Instrumental','RDB-001','Sistema de radio distal Bonetech'],
  ['DCP 3.5 #1','Instrumental','DCP35-001','Sistema DCP 3.5'],
  ['DCP 3.5 #2','Instrumental','DCP35-002','Sistema DCP 3.5'],
  ['DCP 3.5 #3','Instrumental','DCP35-003','Sistema DCP 3.5'],
  ['DCP 3.5 #4','Instrumental','DCP35-004','Sistema DCP 3.5'],
  ['DCP 3.5 #5','Instrumental','DCP35-005','Sistema DCP 3.5'],
  ['DCP 3.5 #6','Instrumental','DCP35-006','Sistema DCP 3.5'],
  ['DCP 3.5 AGM','Instrumental','DCP35-AGM','Sistema DCP 3.5 AGM'],
  ['DCP 4.5 #1','Instrumental','DCP45-001','Sistema DCP 4.5'],
  ['DCP 4.5 #2','Instrumental','DCP45-002','Sistema DCP 4.5'],
  ['LCP 3.5 #1','Instrumental','LCP35-001','Sistema LCP 3.5'],
  ['LCP 3.5 #2','Instrumental','LCP35-002','Sistema LCP 3.5'],
  ['LCP 3.5 #3','Instrumental','LCP35-003','Sistema LCP 3.5'],
  ['LCP 3.5 #4','Instrumental','LCP35-004','Sistema LCP 3.5'],
  ['LCP 3.5 #5','Instrumental','LCP35-005','Sistema LCP 3.5'],
  ['LCP 5.0 #1 TRAUFIX','Instrumental','LCP50-TF-001','Sistema LCP 5.0 Traufix'],
  ['LCP 5.0 #2 TRAUFIX','Instrumental','LCP50-TF-002','Sistema LCP 5.0 Traufix'],
  ['LCP 5.0 #1TRAUMEX','Instrumental','LCP50-TX-001','Sistema LCP 5.0 Traumex'],
  ['LCP 5.0 #2 TRAUMEX','Instrumental','LCP50-TX-002','Sistema LCP 5.0 Traumex'],
  ['LCP 5.0 #1 ORTHOTECH','Instrumental','LCP50-OT-001','Sistema LCP 5.0 Orthotech'],
  ['DHS #1','Instrumental','DHS-001','Sistema DHS'],
  ['DHS #2','Instrumental','DHS-002','Sistema DHS'],
  ['THOMPSON #1','Instrumental','THO-001','Sistema Thompson'],
  ['THOMPSON #2','Instrumental','THO-002','Sistema Thompson'],
  ['CLAVOS TENS','Implante','TENS-001','Sistema de clavos TENS'],
  ['CCM FEMUR NX','Instrumental','CCM-FEM-NX','Sistema de clavo centromedular fémur NX'],
  ['CCM FEMUR ANTEROGRADO','Instrumental','CCM-FEM-ANT','Sistema de clavo centromedular fémur anterógrado'],
  ['CCM TIBIA','Instrumental','CCM-TIB-001','Sistema de clavo centromedular tibia'],
  ['CCM HUMERO','Instrumental','CCM-HUM-001','Sistema de clavo centromedular húmero'],
  ['CANULADOS 4.0 #1','Instrumental','CAN40-001','Sistema de tornillos canulados 4.0'],
  ['CANULADOS 4.0 #2','Instrumental','CAN40-002','Sistema de tornillos canulados 4.0'],
  ['CANULADOS 6.5','Instrumental','CAN65-001','Sistema de tornillos canulados 6.5'],
  ['REDUCCION PELVIS','Instrumental','PEL-RED-001','Sistema de reducción de pelvis'],
  ['CHIP 15 CC','Biomaterial','CHIP-15CC','Material CHiP 15 cc'],
  ['MATRIZ 10 CC','Biomaterial','MAT-10CC','Material matriz 10 cc']
];
function texto_(v) { return v == null ? '' : String(v).replace(/[\u00a0\u202f]/g, ' ').trim(); }
function clave_(v) { return texto_(v).normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toUpperCase(); }
function cab_(v) { return texto_(v) === '#' ? '#' : clave_(v).replace(/[^A-Z0-9]/g, ''); }
function codigoClave_(v) { return texto_(v).toUpperCase(); }
function literal_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function valorLog_(v) { return typeof v === 'string' && /^'[=+\-@]/.test(v) ? v.slice(1) : v; }
function ss_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Abre el archivo de Sheets y usa su proyecto vinculado.');
  return ss;
}
function lock_(fn) {
  const l = LockService.getDocumentLock() || LockService.getScriptLock();
  if (!l.tryLock(20000)) throw new Error('Otra captura está trabajando. Reintenta el MISMO intento.');
  try { return fn(); } finally { l.releaseLock(); }
}
function capacidad_(s, filas, cols) {
  if (s.getMaxRows() < filas) s.insertRowsAfter(s.getMaxRows(), filas - s.getMaxRows());
  if (s.getMaxColumns() < cols) s.insertColumnsAfter(s.getMaxColumns(), cols - s.getMaxColumns());
}
function encabezado_(s, fila, col, opciones) {
  if (s.getMaxColumns() < col + opciones.length - 1 || s.getMaxRows() < fila)
    throw new Error(s.getName() + ': estructura incompleta. No se escribió nada en sus datos.');
  const actual = s.getRange(fila, col, 1, opciones.length).getValues()[0];
  opciones.forEach((permitidos, i) => {
    if (!permitidos.map(cab_).includes(cab_(actual[i])))
      throw new Error(s.getName() + ': encabezado incompatible en ' + s.getRange(fila, col + i).getA1Notation() + '. Esperado: ' + permitidos[0]);
  });
}
const HC_V7 = [['NOMBRE DEL EQUIPO / SET','EQUIPO / SET','EQUIPO','NOMBRE'],['TIPO / CATEGORÍA','TIPO','CATEGORÍA'],['CÓDIGO INTERNO','CÓDIGO','CODIGO EQUIPO'],['NOTAS','OBSERVACIONES']];
const HH_V7 = [['#','NÚMERO','NRO'],['FECHA / HORA','FECHA HORA','FECHA'],['EQUIPO / SET','EQUIPO','NOMBRE DEL EQUIPO / SET'],['TIPO','TIPO / CATEGORÍA'],['MOVIMIENTO','MOV'],['HOSPITAL / DESTINO','HOSPITAL','DESTINO'],['TÉCNICO','TÉCNICO RESPONSABLE'],['OBSERVACIONES','OBS']];
const HP_V7 = [['EQUIPO / SET','EQUIPO'],['ESTADO'],['DÍAS FUERA','DÍAS'],['FECHA SALIDA','FECHA'],['HOSPITAL','HOSPITAL / DESTINO'],['TÉCNICO','TÉCNICO RESPONSABLE']];
function extensionHist_(s, exigir) {
  for (let i = 0; i < 3; i++) {
    const c = 10 + i;
    if (c > s.getMaxColumns()) { if (exigir) throw new Error('Ejecuta instalarControlDiario para habilitar HISTORIAL J:L.'); else continue; }
    const rango = s.getRange(1, c, s.getMaxRows(), 1);
    if (rango.getMergedRanges().length) throw new Error('HISTORIAL J:L tiene celdas combinadas ajenas; no se tocarán.');
    const v = rango.getValues(), f = rango.getFormulas(), n = rango.getNotes();
    const propio = v.length >= 6 && v[5][0] === V7.hx[i] && !f[5][0];
    if (!propio && (v.some(r => r[0] !== '') || f.some(r => r[0]) || n.some(r => r[0])))
      throw new Error('HISTORIAL: columna ' + c + ' ocupada o encabezado distinto de "' + V7.hx[i] + '". No se sobrescribe.');
    if (exigir && !propio) throw new Error('Ejecuta instalarControlDiario para habilitar encabezados J:L.');
  }
}
function verificar_(ss, exigir) {
  const c = ss.getSheetByName(V7.cat), h = ss.getSheetByName(V7.hist), p = ss.getSheetByName(V7.panel), d = ss.getSheetByName(V7.diario);
  if (c) encabezado_(c, 4, 2, HC_V7);
  if (h) { encabezado_(h, 6, 2, HH_V7); extensionHist_(h, exigir); }
  if (p) encabezado_(p, 6, 2, HP_V7);
  if (d) {
    if (d.getRange('A1').getValue() !== V7.marca || d.getRange('A1').getFormula())
      throw new Error('REGISTRO DIARIO ya existe y no tiene el marcador propio v7. No se tocará.');
    encabezado_(d, 6, 2, V7.hh.concat(V7.hx).map(x => [x]));
  }
  if (exigir && (!c || !h || !p || !d)) throw new Error('Faltan hojas. Ejecuta instalarControlDiario desde el menú.');
  return {c: c, h: h, p: p, d: d};
}
function filasHist_(h) {
  if (!h || h.getLastRow() < 7) return [];
  const cols = Math.min(11, h.getMaxColumns() - 1);
  return h.getRange(7, 2, h.getLastRow() - 6, cols).getValues()
    .map(r => { while (r.length < 11) r.push(''); return r.map(valorLog_); })
    .filter(r => r.some(v => v !== ''));
}
function catalogo_(s, historial) {
  const filas = s ? (s.getLastRow() >= 5 ? s.getRange(5, 2, s.getLastRow() - 4, 4).getValues() : []) : CATALOGO_INICIAL_V7;
  const formulas = s && filas.length ? s.getRange(5, 4, filas.length, 1).getFormulas() : [];
  const nombres = new Map(), codigos = new Map(), lista = [], reservados = new Set();
  historial.forEach(r => { if (texto_(r[8])) reservados.add(codigoClave_(r[8])); });
  filas.forEach((r, i) => {
    if (!r.some(v => v !== '')) return;
    if (!texto_(r[0])) throw new Error('CATÁLOGO fila ' + (i + 5) + ': faltó nombre pero hay otros datos.');
    const e = {nombre: String(r[0]), tipo: String(r[1] || ''), codigo: r[2] === '' ? '' : String(r[2]), fila: i + 5};
    const k = clave_(e.nombre);
    if (nombres.has(k)) throw new Error('CATÁLOGO: nombres equivalentes en filas ' + nombres.get(k).fila + ' y ' + e.fila + ': ' + e.nombre + '. Conciliar, no deduplicar.');
    if (formulas[i] && formulas[i][0]) throw new Error('CATÁLOGO D' + e.fila + ': no se admiten fórmulas como códigos.');
    if (e.codigo && !/^[A-Za-z1-9][A-Za-z0-9-]{0,39}$/.test(e.codigo))
      throw new Error('CATÁLOGO D' + e.fila + ': código inválido. ASCII alfanumérico/guion, 1–40 caracteres, sin cero inicial ni espacios. No se cambia automáticamente.');
    if (e.codigo && codigos.has(codigoClave_(e.codigo))) throw new Error('CATÁLOGO: código repetido ' + e.codigo + ' en filas ' + codigos.get(codigoClave_(e.codigo)).fila + ' y ' + e.fila);
    nombres.set(k, e); lista.push(e);
    if (e.codigo) { codigos.set(codigoClave_(e.codigo), e); reservados.add(codigoClave_(e.codigo)); }
  });
  let consecutivo = 1;
  const pendientes = [];
  lista.forEach(e => {
    if (e.codigo) return;
    let c;
    do { c = 'EQ-' + String(consecutivo++).padStart(6, '0'); } while (reservados.has(c));
    e.codigo = c; pendientes.push(e); reservados.add(c); codigos.set(c, e);
  });
  return {lista: lista, nombres: nombres, codigos: codigos, pendientes: pendientes};
}
function completarCodigos_(s, cat) {
  // Solo celdas verdaderamente vacías; nunca reescribir D entero ni nombres.
  cat.pendientes.forEach(e => {
    const r = s.getRange(e.fila, 4);
    if (r.getValue() !== '' || r.getFormula()) throw new Error('Cambió CATÁLOGO D' + e.fila + '; actualiza antes de continuar.');
    r.setNumberFormat('@').setValue(e.codigo);
  });
}
function fecha_(v, tz, consulta) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : new Date(v.getTime());
  const t = texto_(v);
  const formato = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(t) ? 'dd/MM/yyyy HH:mm'
    : consulta && /^\d{2}\/\d{2}\/\d{4}$/.test(t) ? 'dd/MM/yyyy'
    : /^\d{4}-\d{2}-\d{2}$/.test(t) ? 'yyyy-MM-dd' : '';
  if (formato) {
    try { const d = Utilities.parseDate(t, tz, formato); return Utilities.formatDate(d, tz, formato) === t ? d : null; } catch (e) { return null; }
  }
  // ISO explícito con zona: no usar Date.parse para formatos ambiguos o días imposibles.
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{3}))?(Z|[+-]\d{2}:\d{2})$/);
  if (!m) return null;
  const a = m.slice(1, 7).map(Number), prueba = new Date(Date.UTC(a[0], a[1]-1, a[2], a[3], a[4], a[5]));
  if (a[0] < 100 || prueba.getUTCFullYear() !== a[0] || prueba.getUTCMonth() !== a[1]-1 || prueba.getUTCDate() !== a[2] || a[3] > 23 || a[4] > 59 || a[5] > 59) return null;
  if (m[8] !== 'Z' && (Number(m[8].slice(1,3)) > 23 || Number(m[8].slice(4)) > 59)) return null;
  const d = new Date(t); return isNaN(d.getTime()) ? null : d;
}
function dia_(d, tz) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); }
function ordinal_(d, tz) {
  const p = dia_(d, tz).split('-').map(Number);
  return Date.UTC(p[0], p[1]-1, p[2]) / 86400000;
}
function numero_(v) { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : 0; }
function comparar_(a, b) {
  if (a.n !== b.n) return a.n - b.n;
  return (a.fecha ? a.fecha.getTime() : -Infinity) - (b.fecha ? b.fecha.getTime() : -Infinity) || JSON.stringify(a.r).localeCompare(JSON.stringify(b.r));
}
function modelo_(cat, filas, tz) {
  const grupos = new Map(), bloqueados = new Set();
  const registros = filas.map(r => {
    const codigo = texto_(r[8]), nombre = clave_(r[2]);
    // Un código desconocido JAMÁS se reasocia por el nombre.
    const equipo = codigo ? cat.codigos.get(codigoClave_(codigo)) : cat.nombres.get(nombre);
    const id = equipo ? 'C:' + codigoClave_(equipo.codigo) : codigo ? 'O:C:' + codigoClave_(codigo) : 'O:N:' + (nombre || JSON.stringify(r));
    if (!equipo && nombre) bloqueados.add(nombre);
    const reg = {r: r, fecha: fecha_(r[1], tz, false), n: numero_(r[0]), mov: clave_(r[4]), equipo: equipo, id: id};
    if (!grupos.has(id)) grupos.set(id, {equipo: equipo, regs: [], huerfano: !equipo});
    grupos.get(id).regs.push(reg); return reg;
  });
  grupos.forEach(g => {
    g.regs.sort(comparar_); g.ultimo = g.regs[g.regs.length - 1];
    const numeros = new Set();
    g.errorFecha = g.regs.some(r => !r.fecha || ordinal_(r.fecha, tz) > ordinal_(new Date(), tz));
    g.errorOrden = g.regs.some(r => { const repetido = !r.n || numeros.has(r.n); numeros.add(r.n); return repetido; });
    g.errorMov = g.regs.some(r => !['SALIDA','ENTRADA'].includes(r.mov));
  });
  return {grupos: grupos, registros: registros, bloqueados: bloqueados};
}
function estado_(g, tz) {
  if (!g) return {texto: 'SIN REGISTRO', dias: '', color: '#E5E7EB', bloqueo: false};
  if (g.huerfano) return {texto: 'REVISAR CATÁLOGO' + (g.errorFecha ? ' / REVISAR FECHA' : ''), dias: '', color: '#FADBD8', bloqueo: true};
  if (g.errorFecha) return {texto: 'REVISAR FECHA', dias: '', color: '#FADBD8', bloqueo: true};
  if (g.errorOrden || g.errorMov) return {texto: 'REVISAR HISTORIAL', dias: '', color: '#FADBD8', bloqueo: true};
  if (g.ultimo.mov === 'ENTRADA') return {texto: 'EN ALMACÉN — PENDIENTE VALIDACIÓN', dias: '', color: '#D5F5E3', bloqueo: false};
  const dias = ordinal_(new Date(), tz) - ordinal_(g.ultimo.fecha, tz);
  return {texto: dias >= 30 ? 'ALERTA' : dias >= 20 ? 'PRECAUCIÓN' : 'EN HOSPITAL', dias: dias, color: dias >= 30 ? '#FADBD8' : dias >= 20 ? '#FDEBD0' : '#D6E4F0', bloqueo: false};
}
function config_(ss) {
  const s = ss.getSheetByName(V7.cfg), out = {hospitales: [], tecnicos: []};
  if (!s || s.getLastRow() < 5) return out; // Sin fallback ficticio. Fila 4 es encabezado.
  const f = s.getRange(5, 2, s.getLastRow() - 4, 3).getValues();
  const valido = x => x && !['AGREGARHOSPITAL','AGREGARTECNICO'].includes(clave_(x));
  out.hospitales = [...new Set(f.map(r => texto_(r[0])).filter(valido))];
  out.tecnicos = [...new Set(f.map(r => texto_(r[2])).filter(valido))];
  return out;
}
function instalarControlDiario() {
  try {
    lock_(() => {
      const ss = ss_(), s = verificar_(ss, false), filas = filasHist_(s.h), cat = catalogo_(s.c, filas);
      // Prevalidación completa de hojas existentes y catálogo ANTES de crear o escribir.
      if (s.p) mergesVista_(s.p, 6, true);
      if (s.d) mergesVista_(s.d, 11, false);
      if (!s.c) {
        s.c = ss.insertSheet(V7.cat); capacidad_(s.c, 43, 5);
        s.c.getRange('B2').setValue('CATÁLOGO DE EQUIPOS');
        s.c.getRange('B3').setValue('Código estable: no cambiar/reutilizar. No renombrar legacy sin conciliación.');
        s.c.getRange(4, 2, 1, 4).setValues([V7.hc]);
        s.c.getRange(5, 2, CATALOGO_INICIAL_V7.length, 4).setValues(CATALOGO_INICIAL_V7);
      }
      if (!s.h) { s.h = ss.insertSheet(V7.hist); capacidad_(s.h, 7, 12); s.h.getRange('B2').setValue('HISTORIAL — FUENTE ÚNICA'); s.h.getRange(6, 2, 1, 8).setValues([V7.hh]); }
      capacidad_(s.h, 7, 12); s.h.getRange(6, 10, 1, 3).setValues([V7.hx]);
      if (!s.p) { s.p = ss.insertSheet(V7.panel); capacidad_(s.p, 7, 7); s.p.getRange('B2').setValue('PANEL DE CONTROL'); s.p.getRange(6, 2, 1, 6).setValues([V7.hp]); }
      if (!ss.getSheetByName(V7.cfg)) {
        const c = ss.insertSheet(V7.cfg); capacidad_(c, 5, 4);
        c.getRange('B2').setValue('CONFIGURACIÓN: completar con datos reales');
        c.getRange('B3').setValue('Hospitales en B5:B; técnicos en D5:D. Responsable declarativo, no identidad autenticada.');
        c.getRange('B4').setValue('HOSPITALES / DESTINOS'); c.getRange('D4').setValue('TÉCNICOS');
      }
      if (!s.d) {
        s.d = ss.insertSheet(V7.diario); capacidad_(s.d, 7, 12); s.d.getRange('A1').setValue(V7.marca);
        s.d.getRange('B2').setValue('REGISTRO DIARIO — CONSULTA DEL HISTORIAL');
        s.d.getRange('A3').setValue('Fecha:'); s.d.getRange('B3').setValue(new Date()).setNumberFormat('dd/MM/yyyy');
        s.d.getRange(6, 2, 1, 11).setValues([V7.hh.concat(V7.hx)]);
      }
      completarCodigos_(s.c, cat); SpreadsheetApp.flush(); actualizarVistas_();
    });
    SpreadsheetApp.getUi().alert('Instalación no destructiva completada. Completa CONFIGURACIÓN B5:B y D5:D con datos reales. No renombres equipos legacy sin conciliación.');
  } catch (e) { aviso_(e.message); throw e; }
}
function crearEstructura() { return instalarControlDiario(); } // Alias v6, JAMÁS reinicia.
function mergesVista_(s, ancho, leyenda) {
  const fin = Math.max(7, s.getLastRow()), rango = s.getRange(7, 2, fin - 6, ancho), merges = rango.getMergedRanges();
  if (!merges.length) return [];
  const valores = s.getRange(7, 2, fin - 6, 1).getValues();
  const index = valores.findIndex(r => ['LEYENDADECOLORES','LEYENDAOPERATIVAV7'].includes(cab_(r[0])));
  const inicio = index < 0 ? -1 : 7 + index;
  merges.forEach(m => {
    if (!leyenda || inicio < 0 || m.getRow() < inicio || m.getLastRow() > inicio + 4 || m.getColumn() < 2 || m.getLastColumn() > 7)
      throw new Error(s.getName() + ': combinación ajena en área dinámica ' + m.getA1Notation() + '. No se borró la vista.');
  });
  return merges; // Solo romper antiguas combinaciones de leyenda conocidas.
}
function escribirVista_(s, datos, fondos, ancho, merges) {
  const antes = s.getLastRow(), fin = Math.max(7, 6 + datos.length);
  capacidad_(s, fin, ancho + 1); merges.forEach(m => m.breakApart());
  if (datos.length) {
    const r = s.getRange(7, 2, datos.length, ancho);
    r.setValues(datos.map(f => f.map(literal_))); // Nuevo batch ANTES de limpiar cola.
    r.setBackgrounds(fondos).setFontFamily('Arial').setFontSize(10).setFontColor('#172B4D').setWrap(true);
  }
  if (antes > fin) s.getRange(fin + 1, 2, antes - fin, ancho).clearContent().setBackground('#FFFFFF');
  if (!datos.length) s.getRange(7, 2, 1, ancho).clearContent().setBackground('#FFFFFF');
}
function datosPanel_(cat, m, tz) {
  const datos = [], fondos = [];
  function agregar(nombre, g, conflicto) {
    const e = conflicto ? {texto: 'REVISAR CATÁLOGO — HISTÓRICO HUÉRFANO', dias: '', color: '#FADBD8'} : estado_(g, tz);
    const r = g ? g.ultimo.r : null;
    // FECHA SALIDA, HOSPITAL y TÉCNICO describen únicamente una salida activa.
    // Tras un retorno válido se limpian; la fecha de recepción sigue en HISTORIAL.
    const externaORevision = !!r && (g.ultimo.mov !== 'ENTRADA' || conflicto || g.huerfano || e.bloqueo);
    datos.push([nombre, e.texto, e.dias, externaORevision ? (g.ultimo.fecha ? Utilities.formatDate(g.ultimo.fecha, tz, 'dd/MM/yyyy HH:mm') : 'REVISAR FECHA: ' + texto_(r[1])) : '', externaORevision ? r[5] : '', externaORevision ? r[6] : '']);
    fondos.push(Array(6).fill(e.color));
  }
  cat.lista.forEach(e => agregar(e.nombre, m.grupos.get('C:' + codigoClave_(e.codigo)), m.bloqueados.has(clave_(e.nombre))));
  m.grupos.forEach(g => { if (g.huerfano) agregar((g.ultimo.r[2] || '(SIN NOMBRE)') + ' [código: ' + (g.ultimo.r[8] || 'legacy sin código') + ']', g, false); });
  const leyenda = [
    ['LEYENDA OPERATIVA (V7)', '#D6E4F0'],
    ['VERDE / EN ALMACÉN: retorno bajo custodia, PENDIENTE VALIDACIÓN de la empresa; NO disponibilidad clínica.', '#D5F5E3'],
    ['AZUL: fuera <20 días; ÁMBAR: 20–29; ROJO: ≥30. Umbral operativo, NO certificado clínico.', '#FDEBD0'],
    ['SIN REGISTRO no presume existencia física. Confirmar entrega/recepción; no certifica esterilidad.', '#E5E7EB'],
    ['REVISAR: conciliar catálogo/fechas/historial. Nunca reasociar un código huérfano por nombre.', '#FADBD8']
  ];
  datos.push(Array(6).fill('')); fondos.push(Array(6).fill('#FFFFFF'));
  leyenda.forEach(l => { datos.push([l[0], '', '', '', '', '']); fondos.push(Array(6).fill(l[1])); });
  return {datos: datos, fondos: fondos};
}
function actualizarVistas_() {
  const ss = ss_(), s = verificar_(ss, true), tz = ss.getSpreadsheetTimeZone(), filas = filasHist_(s.h), cat = catalogo_(s.c, filas);
  const m = modelo_(cat, filas, tz), panel = datosPanel_(cat, m, tz), fecha = fecha_(s.d.getRange('B3').getValue(), tz, true);
  if (!fecha) throw new Error('REGISTRO DIARIO B3: fecha inválida. Usa una fecha real o dd/MM/yyyy; no se borraron las vistas.');
  const elegidos = m.registros.filter(r => r.fecha && dia_(r.fecha, tz) === dia_(fecha, tz)).sort(comparar_);
  const diario = elegidos.map(r => r.r.slice()), colores = elegidos.map(r => Array(11).fill(r.mov === 'SALIDA' ? '#D6E4F0' : r.mov === 'ENTRADA' ? '#D5F5E3' : '#FADBD8'));
  const mp = mergesVista_(s.p, 6, true), md = mergesVista_(s.d, 11, false);
  completarCodigos_(s.c, cat); // Después de construir y validar datasets.
  escribirVista_(s.p, panel.datos, panel.fondos, 6, mp); escribirVista_(s.d, diario, colores, 11, md);
  s.p.getRange('B4').setValue('Última actualización: ' + Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm') + ' · Custodia/logística, no liberación clínica.');
  s.d.getRange('B4').setValue(elegidos.length + ' movimientos del ' + dia_(fecha, tz) + '. Fechas inválidas excluidas de consulta: ' + m.registros.filter(r => !r.fecha).length + '; revisar PANEL/HISTORIAL.');
  if (diario.length) s.d.getRange(7, 3, diario.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  SpreadsheetApp.flush(); return {equipos: cat.lista.length, movimientosDia: diario.length};
}
function aviso_(mensaje) { ss_().toast(String(mensaje), 'CONTROL MATERIAL v7', 10); }
function actualizarSemaforo() {
  try { return lock_(() => actualizarVistas_()); } catch (e) { aviso_(e.message); throw e; }
}
function actualizarVistas() { return actualizarSemaforo(); }
function sincronizarPanel() { return actualizarSemaforo(); }
function consultarFechaElegida() { const r = actualizarSemaforo(); ss_().setActiveSheet(ss_().getSheetByName(V7.diario)); return r; }
function verRegistroDeHoy() {
  try { return lock_(() => { const ss = ss_(), s = verificar_(ss, true); s.d.getRange('B3').setValue(new Date()).setNumberFormat('dd/MM/yyyy'); const r = actualizarVistas_(); ss.setActiveSheet(s.d); return r; }); }
  catch (e) { aviso_(e.message); throw e; }
}
function irACatalogo() { const s = ss_().getSheetByName(V7.cat); if (!s) throw new Error('Falta CATÁLOGO. Instala primero.'); ss_().setActiveSheet(s); }
function irAConfiguracion() { const s = ss_().getSheetByName(V7.cfg); if (!s) throw new Error('Falta CONFIGURACIÓN. Instala primero.'); ss_().setActiveSheet(s); }
function onOpen() {
  SpreadsheetApp.getUi().createMenu('CONTROL DE MATERIAL')
    .addItem('Registrar SALIDA', 'dialogSalida').addItem('Registrar ENTRADA', 'dialogEntrada')
    .addItem('Ver registro de hoy', 'verRegistroDeHoy').addItem('Consultar fecha elegida (B3)', 'consultarFechaElegida')
    .addSeparator().addItem('Actualizar panel y registro', 'sincronizarPanel')
    .addItem('Editar catálogo', 'irACatalogo').addItem('Editar hospitales / técnicos', 'irAConfiguracion')
    .addSeparator().addItem('Instalar / verificar (sin borrar)', 'instalarControlDiario').addToUi();
  try { lock_(() => actualizarVistas_()); } catch (e) { aviso_(e.message); } // Error visible; nunca instala al abrir.
}
function getDatosCaptura() {
  return lock_(() => {
    const ss = ss_(), s = verificar_(ss, true), tz = ss.getSpreadsheetTimeZone(), filas = filasHist_(s.h), cat = catalogo_(s.c, filas), m = modelo_(cat, filas, tz);
    completarCodigos_(s.c, cat); SpreadsheetApp.flush(); const cfg = config_(ss);
    return {equipos: cat.lista.map(e => ({nombre: e.nombre, codigo: e.codigo, tipo: e.tipo, estado: m.bloqueados.has(clave_(e.nombre)) ? 'REVISAR CATÁLOGO — HISTÓRICO HUÉRFANO' : estado_(m.grupos.get('C:' + codigoClave_(e.codigo)), tz).texto})), hospitales: cfg.hospitales, tecnicos: cfg.tecnicos};
  });
}
function payload_(p) {
  if (!p || typeof p !== 'object') throw new Error('Solicitud incompleta.');
  const q = {id: texto_(p.id).toLowerCase(), codigo: texto_(p.codigo), nombre: p.nombre == null ? '' : String(p.nombre), movimiento: texto_(p.movimiento).toUpperCase(), hospital: texto_(p.hospital), tecnico: texto_(p.tecnico), obs: texto_(p.obs), canal: texto_(p.canal), confirmado: p.confirmado === true};
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(q.id)) throw new Error('ID de intento inválido. Usa la captura v7.');
  if (!['SALIDA','ENTRADA'].includes(q.movimiento) || !['SIDEBAR-HID','SIDEBAR-MANUAL'].includes(q.canal)) throw new Error('Movimiento o canal inválido.');
  if (!q.confirmado) throw new Error('Confirma la entrega/recepción FÍSICA. No certifica esterilidad.');
  if (!q.codigo || !q.nombre || !q.tecnico || !q.hospital) throw new Error('Equipo, destino y técnico son obligatorios.');
  if (q.obs.length > 1000 || q.nombre.length > 500 || q.hospital.length > 200 || q.tecnico.length > 200) throw new Error('Datos demasiado largos. Observaciones: máximo 1000 caracteres.');
  return q;
}
function mismoIntento_(r, q) {
  return String(r[2]) === q.nombre && texto_(r[8]) === q.codigo && texto_(r[4]) === q.movimiento && texto_(r[5]) === q.hospital && texto_(r[6]) === q.tecnico && texto_(r[7]) === q.obs && texto_(r[10]) === q.canal;
}
function respuestaCommit_(r, repetido) {
  let warning = '';
  try { actualizarVistas_(); } catch (e) { warning = 'Movimiento registrado, actualiza vistas, NO volver a capturar. Detalle: ' + e.message; }
  return {status: 'SUCCESS', numero: r[0], id: r[9], equipo: r[2], movimiento: r[4], repetido: repetido, warning: warning};
}
function registrarMovimiento(p) {
  return lock_(() => {
    const ss = ss_(), h = ss.getSheetByName(V7.hist), q = payload_(p);
    if (!h) throw new Error('Falta HISTORIAL. Instala primero.');
    encabezado_(h, 6, 2, HH_V7); extensionHist_(h, true);
    const filas = filasHist_(h);
    const previos = filas.filter(r => texto_(r[9]).toLowerCase() === q.id);
    if (previos.length > 1) throw new Error('ID repetido en HISTORIAL. Conciliar; no se agregó movimiento.');
    // Antes del catálogo/configuración: un retry exacto debe recuperar incluso si cambió después.
    if (previos.length) {
      if (!mismoIntento_(previos[0], q)) throw new Error('Este UUID ya registró otros datos. NO se permite reutilizarlo con cambios.');
      return respuestaCommit_(previos[0], true);
    }
    try { // UUID confirmado AUSENTE bajo lock: solo aquí un rechazo permite corregir.
    const s = verificar_(ss, true);
    const cat = catalogo_(s.c, filas), e = cat.codigos.get(codigoClave_(q.codigo));
    if (!e || q.nombre !== e.nombre || q.codigo !== e.codigo) throw new Error('Código y nombre no coinciden exactamente con CATÁLOGO. Recarga la captura.');
    const cfg = config_(ss);
    if (!cfg.tecnicos.includes(q.tecnico)) throw new Error('Selecciona un técnico real de CONFIGURACIÓN D5:D. Dato declarativo.');
    if (q.movimiento === 'SALIDA' && !cfg.hospitales.includes(q.hospital)) throw new Error('Selecciona hospital/destino de CONFIGURACIÓN B5:B.');
    if (q.movimiento === 'ENTRADA' && q.hospital !== 'Almacén Central') throw new Error('La ENTRADA se registra en Almacén Central.');
    const tz = ss.getSpreadsheetTimeZone(), m = modelo_(cat, filas, tz), g = m.grupos.get('C:' + codigoClave_(e.codigo)), estado = estado_(g, tz);
    if (m.bloqueados.has(clave_(e.nombre))) throw new Error('REVISAR CATÁLOGO: hay historial huérfano del mismo nombre. Conciliar antes de capturar; nunca reasociar por nombre.');
    if (estado.bloqueo) throw new Error(estado.texto + ': conciliar HISTORIAL antes de capturar.');
    if (g && q.movimiento === g.ultimo.mov) throw new Error('Doble ' + q.movimiento + ' bloqueada. Último movimiento: ' + g.ultimo.mov + '.');
    // Sin historial: se permite entrada inicial o salida inicial, ambas con confirmación física.
    completarCodigos_(s.c, cat);
    const max = filas.reduce((n, r) => Math.max(n, numero_(r[0])), 0);
    if (!Number.isSafeInteger(max + 1)) throw new Error('Secuencia numérica fuera de rango.');
    const fila = Math.max(s.h.getLastRow() + 1, 7), ahora = new Date(); capacidad_(s.h, fila, 12);
    const r = [max + 1, ahora, e.nombre, e.tipo, q.movimiento, q.hospital, q.tecnico, q.obs, e.codigo, q.id, q.canal];
    // Preparar formatos ANTES de escribir. No tocar filas históricas antiguas.
    s.h.getRange(fila, 3).setNumberFormat('dd/MM/yyyy HH:mm'); s.h.getRange(fila, 10, 1, 3).setNumberFormat('@');
    try {
      s.h.getRange(fila, 2, 1, 11).setValues([r.map(literal_)]);
      SpreadsheetApp.flush(); // Punto de commit. Solo warnings por fallos visuales posteriores.
    } catch (error) {
      // Una excepción durante escritura/flush NO prueba que no se haya guardado.
      return {status: 'UNCERTAIN', id: q.id, message: 'Resultado de escritura incierto. Reintenta SOLO este UUID; no liberes otro intento. ' + error.message};
    }
    return respuestaCommit_(r, false);
    } catch (error) { error.rechazoSeguro = true; throw error; }
  });
}
function dialogSalida() { mostrarCaptura_('SALIDA'); }
function dialogEntrada() { mostrarCaptura_('ENTRADA'); }
function mostrarCaptura_(modo) {
  const html = HtmlService.createHtmlOutput(htmlCaptura_(modo)).setTitle('Registro diario de material');
  SpreadsheetApp.getUi().showSidebar(html);
}
function htmlCaptura_(modo) {
  return `<!doctype html><html lang="es"><head><base target="_top"><meta charset="utf-8">
<style>
*{box-sizing:border-box}body{font:13px Arial,sans-serif;color:#172b4d;padding:12px;background:#f4f6f8}
h2{font-size:18px;margin:0 0 10px}label{display:block;margin-top:12px;font-weight:bold}
select,input,textarea,button{width:100%;font:inherit;padding:9px;margin-top:5px;border:1px solid #9ca3af;border-radius:5px;background:white}
button{cursor:pointer;background:#174a78;color:white;font-weight:bold}button.secondary{background:white;color:#174a78}
button:disabled{opacity:.55;cursor:wait}small{display:block;color:#4b5563;margin-top:5px;line-height:1.35}
#estado,#msg{white-space:pre-wrap;padding:9px;margin-top:10px;border-radius:5px;background:#e5e7eb;overflow-wrap:anywhere}
#msg.error{background:#fadbd8}#msg.ok{background:#d6e4f0}label.check{display:flex;gap:8px;font-weight:normal;align-items:flex-start}
.check input{width:auto;margin-top:1px}textarea{resize:vertical}#pendiente{display:none;background:#fff3cd;padding:8px;margin-top:10px}
</style></head><body>
<h2>Registro diario de material</h2>
<small>Escanea con lector USB/Bluetooth HID como teclado. Enter identifica; NUNCA registra por sí solo.</small>
<label>Movimiento<select id="mov"><option>SALIDA</option><option>ENTRADA</option></select></label>
<label>Código de equipo<input id="codigo" autocomplete="off" maxlength="40" placeholder="Escanear y pulsar Enter"></label>
<label>O selección manual<select id="equipo"><option value="">Cargando catálogo…</option></select></label>
<div id="estado">Selecciona o identifica un equipo.</div>
<label>Hospital / destino<select id="hospital"></select></label>
<label>Técnico responsable (declarativo)<select id="tecnico"></select></label>
<small>No se autentica al técnico seleccionado. Completa CONFIGURACIÓN B5:B y D5:D con datos reales.</small>
<label>Observaciones (opcional)<textarea id="obs" maxlength="1000" rows="3"></textarea></label>
<label class="check"><input id="confirmado" type="checkbox"><span>Confirmo entrega/recepción física. Esto NO certifica esterilidad ni liberación clínica.</span></label>
<small>EN ALMACÉN: retorno pendiente de validación de la empresa. 30 días fuera es alerta operativa, no certificado clínico.</small>
<button id="guardar" type="button">Registrar movimiento confirmado</button>
<div id="pendiente">Intento pendiente: formulario bloqueado para conservar sus datos. Si hubo error de comunicación, reintenta el MISMO UUID.
<button id="reintentar" type="button">Reintentar / recuperar mismo intento</button>
<button id="liberar" type="button" class="secondary">Corregir intento rechazado (no registrado)</button></div>
<button id="recargar" type="button" class="secondary">Recargar catálogo y configuración</button>
<div id="msg" role="status" aria-live="polite">Cargando…</div>
<script>
'use strict';
const $=id=>document.getElementById(id);let datos=null,seleccion=null,canal='SIDEBAR-MANUAL',pendiente=null,ocupado=false,rechazado=false;
let hospitalSalida='';$('mov').value='${modo}';
function mensaje(t,error){$('msg').textContent=t;$('msg').className=error?'error':'ok';}
function opciones(id,lista,titulo){const s=$(id);s.replaceChildren();const o=document.createElement('option');o.value='';o.textContent=titulo;s.append(o);
 lista.forEach(v=>{const x=document.createElement('option');x.value=v;x.textContent=v;s.append(x);});}
function cargar(){if(pendiente||ocupado)return;ocupado=true;bloquear();const ht=$('hospital').value,tt=$('tecnico').value;
 google.script.run.withSuccessHandler(d=>{datos=d;seleccion=null;opciones('equipo',d.equipos.map(e=>e.codigo),'— Selecciona —');
 Array.from($('equipo').options).slice(1).forEach((o,i)=>o.textContent=d.equipos[i].nombre+' · '+d.equipos[i].codigo);
 opciones('tecnico',d.tecnicos,'— Técnico real —');$('tecnico').value=tt;destinos();if($('mov').value==='SALIDA')$('hospital').value=ht;
 $('codigo').value='';$('estado').textContent='Selecciona o identifica un equipo.';ocupado=false;bloquear();
 mensaje(d.tecnicos.length?'Listo para identificar un equipo.':'Completa CONFIGURACIÓN D5:D. No hay técnicos. ',!d.tecnicos.length);$('codigo').focus();
 }).withFailureHandler(e=>{ocupado=false;bloquear();mensaje(e.message,true);}).getDatosCaptura();}
function destinos(){if(!datos)return;if($('mov').value==='ENTRADA'){opciones('hospital',['Almacén Central'],'— Destino —');$('hospital').value='Almacén Central';}
 else{opciones('hospital',datos.hospitales,'— Hospital / destino real —');$('hospital').value=hospitalSalida;}bloquear();}
function elegir(e,c){seleccion=e||null;canal=c;if(e){$('codigo').value=e.codigo;$('equipo').value=e.codigo;$('estado').textContent=e.nombre+'\\n'+e.estado;}
 else{$('equipo').value='';$('estado').textContent='Código no encontrado: REVISAR CATÁLOGO. No se guardó nada.';}}
$('codigo').addEventListener('input',()=>{seleccion=null;$('equipo').value='';$('estado').textContent='Pulsa Enter para identificar. No registra.';});
$('codigo').addEventListener('keydown',ev=>{if(ev.key!=='Enter')return;ev.preventDefault();if(pendiente||ocupado||!datos)return;
 const c=$('codigo').value.trim().toUpperCase();elegir(datos.equipos.find(e=>e.codigo.toUpperCase()===c),'SIDEBAR-HID');});
$('equipo').addEventListener('change',()=>elegir(datos.equipos.find(e=>e.codigo===$('equipo').value),'SIDEBAR-MANUAL'));
$('mov').addEventListener('change',destinos);$('hospital').addEventListener('change',()=>{if($('mov').value==='SALIDA')hospitalSalida=$('hospital').value;});
function uuid(){if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();if(!window.crypto||!crypto.getRandomValues)throw Error('Este navegador no permite generar UUID seguro.');
 const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
function bloquear(){const b=ocupado||!!pendiente;['mov','codigo','equipo','hospital','tecnico','obs','confirmado','recargar','guardar'].forEach(id=>$(id).disabled=b);
 if(!b&&$('mov').value==='ENTRADA')$('hospital').disabled=true;$('pendiente').style.display=pendiente?'block':'none';$('reintentar').disabled=ocupado;$('liberar').style.display=rechazado?'block':'none';}
function registrar(){if(pendiente||ocupado)return;if(!seleccion||$('codigo').value!==seleccion.codigo)return mensaje('Identifica un código o selecciona un equipo.',true);
 if(!$('hospital').value||!$('tecnico').value||!$('confirmado').checked)return mensaje('Completa destino, técnico y confirmación física.',true);
 try{pendiente={id:uuid(),codigo:seleccion.codigo,nombre:seleccion.nombre,movimiento:$('mov').value,hospital:$('hospital').value,tecnico:$('tecnico').value,obs:$('obs').value.trim(),canal:canal,confirmado:true};rechazado=false;enviar();}
 catch(e){mensaje(e.message,true);}}
function enviar(){if(!pendiente||ocupado)return;ocupado=true;rechazado=false;bloquear();mensaje('Registrando / verificando UUID '+pendiente.id+'…',false);
 google.script.run.withSuccessHandler(r=>{ocupado=false;
 if(r.status!=='SUCCESS'){rechazado=r.status==='REJECTED';bloquear();mensaje(r.message||'Reintenta el mismo UUID.',true);return;}
 pendiente=null;seleccion=null;rechazado=false;$('equipo').value='';$('codigo').value='';$('obs').value='';$('confirmado').checked=false;
 $('estado').textContent='Selecciona el siguiente equipo.';bloquear();mensaje((r.repetido?'Recuperado sin duplicar: ':'Registrado: ')+r.movimiento+' #'+r.numero+' · '+r.equipo+(r.warning?'\\n'+r.warning:''),!!r.warning);
 // Conservar destino/técnico. No iniciar otro guardado ni resetear avisos tras el éxito.
 if(datos){const e=datos.equipos.find(e=>e.codigo===pendienteCodigo(r));if(e)e.estado=r.movimiento==='ENTRADA'?'EN ALMACÉN — PENDIENTE VALIDACIÓN':'EN HOSPITAL';}$('codigo').focus();
 }).withFailureHandler(e=>{ocupado=false;rechazado=false;bloquear();mensaje(e.message+'\\nSi la respuesta fue incierta, NO abras otro intento: reintenta el mismo UUID.',true);}).registrarMovimientoSeguro(pendiente);}
function pendienteCodigo(r){const e=datos.equipos.find(e=>e.nombre===r.equipo);return e?e.codigo:'';}
$('guardar').addEventListener('click',registrar);$('reintentar').addEventListener('click',enviar);
$('liberar').addEventListener('click',()=>{if(!rechazado||ocupado)return;pendiente=null;rechazado=false;bloquear();mensaje('Intento rechazado liberado. Corrige los datos antes de registrar.',false);});
$('recargar').addEventListener('click',cargar);
// Enter en CUALQUIER campo nunca dispara captura: no hay form ni botones submit.
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName!=='TEXTAREA')e.preventDefault();});cargar();
</script></body></html>`;
}
function registrarMovimientoSeguro(p) {
  // Bloqueo/lectura fallidos no prueban que un UUID de un intento previo esté ausente.
  try { return registrarMovimiento(p); } catch (e) {
    return {status: e.rechazoSeguro ? 'REJECTED' : 'UNCERTAIN', message: e.message + (e.rechazoSeguro ? '' : ' Conserva y reintenta SOLO este UUID; concilia la estructura si hace falta.')};
  }
}
