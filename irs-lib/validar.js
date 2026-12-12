// Decodificación y validación ESTRICTA de los datos del fragmento de generar-irs.html (#<base64url de un JSON>).
// El JSON lo produce polaris-api (POST /irs-formulario, irs/irs-formulario.mjs -> datosPdf) pero aquí se trata como
// NO fiable: lista cerrada de claves, tipos, longitudes, año 2023-2025, códigos de país de la lista, fechas ISO,
// importes numéricos, actividades de la lista, trazos de la firma acotados y solo caracteres que las fuentes estándar
// del PDF (WinAnsi) pueden escribir.
// Dos formatos: v = 1 (enlaces anteriores al 12-dic-2026, sin firma ni campos nuevos) y v = 2 (actual). Ambos se normalizan
// a la misma forma de datos para irs.js (ver normalizarV1 / validarV2).
import { PAISES_IRS, ATRASADOS, NAICS_VALIDOS, NAICS_ENLACES_ANTIGUOS, NAICS_OTRA_ACTIVIDAD } from "./config.js?v=3";

export const VERSION_DATOS = 2;
export const FRAGMENTO_MAX = 12000; // caracteres base64url (el JSON real ocupa ~2 KB)
const ANIOS = [2023, 2024, 2025];
const ESTADOS = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY",
  "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR",
  "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"];
const TEXTO_RE = /^[\x20-\x7E -ÿ]*$/;
const NOMBRE_LLC_RE = /^[A-Z0-9À-ÿ][A-Z0-9À-ÿ .,&'()\/#-]*$/;
const IMPORTE_RE = /^(0|[1-9]\d{0,8})(\.\d{2})?$/;
const CLAVES = ["v", "anio", "nombre", "calle", "suite", "ciudad", "estado", "zip", "pais", "ein", "fecha_creacion", "fecha_cierre",
  "activos_totales", "actividad", "codigo_actividad", "pais_constitucion", "pais_residente_fiscal", "pais_negocio", "dueno_nombre",
  "socio_nombre_direccion", "socio_id_us", "socio_ref_id", "socio_ftin", "socio_paises_negocio", "socio_nacionalidad",
  "socio_pais_residente", "rel_nombre_direccion", "rel_id_us", "rel_ref_id", "rel_ftin", "rel_actividad", "rel_codigo_actividad",
  "rel_paises_negocio", "rel_pais_residente", "aporte_capital", "distribucion", "prestamo_dueno", "devolucion_prestamo", "atrasada"];
const OPCIONALES = new Set(["fecha_cierre"]);
// Formato v2: claves permitidas (fecha_cierre y firma_dueno... ver validarV2).
const CLAVES_V2 = ["v", "anio", "nombre", "calle", "suite", "ciudad", "estado", "zip", "ein", "fecha_creacion", "fecha_cierre", "primera_vez",
  "fecha_envio", "actividad", "codigo_actividad", "dueno_nombre", "dueno_direccion", "pais_residencia", "pais_fiscal", "nacionalidad", "id_us",
  "id_fiscal_pais", "activos_totales", "gastos_personales", "aporte_capital", "distribucion", "prestamo_dueno", "devolucion_prestamo",
  "saldo_prestamo", "firma_dueno"];
export const FIRMA_MAX_TRAZOS = 20, FIRMA_MAX_PUNTOS = 600;

// Los errores llevan .codigo (código de diagnóstico que se muestra en la página) y .campo (SOLO el nombre del campo, nunca su valor).
class DatosInvalidos extends Error {
  constructor(codigo, campo) { super(campo ? codigo + ":" + campo : codigo); this.codigo = codigo; this.campo = campo; }
}
const mal = (k) => { throw new DatosInvalidos(k === "firma" ? "VAL_FIRMA" : "VAL_CAMPO", k === "firma" ? undefined : k); };
const falla = (codigo) => { throw new DatosInvalidos(codigo); };

function texto(v, k, max, { vacio = false } = {}) {
  if (typeof v !== "string" || v.length > max || !TEXTO_RE.test(v) || v !== v.trim()) mal(k);
  if (!vacio && !v) mal(k);
  return v;
}
function fecha(v, k) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) mal(k);
  const d = new Date(v + "T00:00:00Z");
  if (isNaN(d) || d.toISOString().slice(0, 10) !== v || +v.slice(0, 4) < 1990) mal(k);
  return v;
}
const importe = (v, k) => (typeof v === "string" && IMPORTE_RE.test(v) ? v : mal(k));
const pais = (v, k) => (typeof v === "string" && Object.prototype.hasOwnProperty.call(PAISES_IRS, v) ? v : mal(k));
const exacto = (v, k, esperado) => (v === esperado ? v : mal(k));

/** base64url (sin relleno) -> objeto JSON. Lanza DatosInvalidos si no es exactamente eso. */
export function decodificar(fragmento) {
  if (typeof fragmento !== "string" || !fragmento) falla("DEC_VACIO");
  if (!/^[A-Za-z0-9_-]+$/.test(fragmento)) falla("DEC_ALFABETO");
  if (fragmento.length > FRAGMENTO_MAX) falla("DEC_LARGO");
  let bytes;
  try {
    const b64 = fragmento.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((fragmento.length + 3) % 4);
    bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch { falla("DEC_BASE64"); }
  let json;
  try { json = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { falla("DEC_UTF8"); }
  let obj;
  try { obj = JSON.parse(json); } catch { falla("DEC_JSON"); }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) falla("DEC_JSON");
  return obj;
}

/** Formato v1 (antiguo). Devuelve { anio, datos } en la forma normalizada de irs.js. */
function validarV1(o) {
  for (const k of Object.keys(o)) if (!CLAVES.includes(k)) mal("clave_no_permitida");
  for (const k of CLAVES) if (!OPCIONALES.has(k) && !(k in o)) mal(k);
  exacto(o.v, "v", 1);
  if (!Number.isInteger(o.anio) || !ANIOS.includes(o.anio)) mal("anio");
  const anio = o.anio;
  if (typeof o.nombre !== "string" || o.nombre.length > 120 || !NOMBRE_LLC_RE.test(o.nombre)) mal("nombre");
  texto(o.calle, "calle", 100); texto(o.suite, "suite", 40, { vacio: true }); texto(o.ciudad, "ciudad", 60);
  if (!ESTADOS.includes(o.estado)) mal("estado");
  if (typeof o.zip !== "string" || !/^\d{5}$/.test(o.zip)) mal("zip");
  exacto(o.pais, "pais", "USA");
  if (typeof o.ein !== "string" || !/^\d{2}-\d{7}$/.test(o.ein)) mal("ein");
  fecha(o.fecha_creacion, "fecha_creacion");
  if (+o.fecha_creacion.slice(0, 4) > anio) mal("fecha_creacion");
  if ("fecha_cierre" in o) {
    fecha(o.fecha_cierre, "fecha_cierre");
    if (+o.fecha_cierre.slice(0, 4) !== anio || o.fecha_cierre < o.fecha_creacion) mal("fecha_cierre");
  }
  for (const k of ["activos_totales", "aporte_capital", "distribucion", "prestamo_dueno", "devolucion_prestamo"]) importe(o[k], k);
  texto(o.actividad, "actividad", 80); texto(o.rel_actividad, "rel_actividad", 80);
  for (const k of ["codigo_actividad", "rel_codigo_actividad"]) if (typeof o[k] !== "string" || !/^\d{6}$/.test(o[k])) mal(k);
  exacto(o.pais_constitucion, "pais_constitucion", "US"); exacto(o.pais_negocio, "pais_negocio", "US");
  for (const k of ["pais_residente_fiscal", "socio_paises_negocio", "socio_nacionalidad", "socio_pais_residente", "rel_paises_negocio", "rel_pais_residente"]) pais(o[k], k);
  texto(o.dueno_nombre, "dueno_nombre", 100);
  for (const k of ["socio_nombre_direccion", "rel_nombre_direccion"]) texto(o[k], k, 300);
  for (const k of ["socio_id_us", "rel_id_us"]) if (typeof o[k] !== "string" || !/^(FOREIGNUS|\d{3}-\d{2}-\d{4})$/.test(o[k])) mal(k);
  for (const k of ["socio_ref_id", "rel_ref_id"]) { texto(o[k], k, 110); if (!/001$/.test(o[k])) mal(k); }
  for (const k of ["socio_ftin", "rel_ftin"]) texto(o[k], k, 30, { vacio: true });
  if (typeof o.atrasada !== "boolean") mal("atrasada");
  return { anio, datos: normalizarV1(o, anio) };
}
const aTexto = (c) => String(Math.floor(c / 100)) + (c % 100 ? "." + String(c % 100).padStart(2, "0") : "");
const aCent = (v) => { const [e, d = ""] = String(v).split("."); return Number(e) * 100 + Number((d + "00").slice(0, 2)); };
/** Enlaces antiguos: faltan los campos nuevos. saldo_prestamo = max(0, préstamo − devolución); pais_fiscal = pais_residencia;
 *  primera_vez = sí solo si el año de creación coincide con el declarado; sin firma del dueño; NAICS antiguos (config.js). */
function normalizarV1(o, anio) {
  const d = { nombre: o.nombre, calle: o.calle, suite: o.suite, ciudad: o.ciudad, estado: o.estado, zip: o.zip, pais: "USA", ein: o.ein,
    fecha_creacion: o.fecha_creacion, primera_vez: +o.fecha_creacion.slice(0, 4) === anio,
    activos_totales: o.activos_totales, actividad: o.actividad, codigo_actividad: NAICS_ENLACES_ANTIGUOS[o.actividad] || NAICS_OTRA_ACTIVIDAD,
    dueno_nombre: o.dueno_nombre, socio_nombre_direccion: o.socio_nombre_direccion, socio_id_us: o.socio_id_us, socio_ref_id: o.socio_ref_id,
    id_fiscal_pais: o.socio_ftin, pais_residencia: o.socio_pais_residente, pais_fiscal: o.socio_pais_residente, nacionalidad: o.socio_nacionalidad,
    gastos_personales: "0", aporte_capital: o.aporte_capital, distribucion: o.distribucion, prestamo_dueno: o.prestamo_dueno,
    devolucion_prestamo: o.devolucion_prestamo, saldo_prestamo: aTexto(Math.max(0, aCent(o.prestamo_dueno) - aCent(o.devolucion_prestamo))),
    atrasada: o.atrasada };
  if ("fecha_cierre" in o) d.fecha_cierre = o.fecha_cierre;
  return d;
}

function fechaUS(v, k) {
  if (typeof v !== "string" || !/^\d{2}\/\d{2}\/\d{4}$/.test(v)) mal(k);
  const iso = v.slice(6) + "-" + v.slice(0, 2) + "-" + v.slice(3, 5), d = new Date(iso + "T00:00:00Z");
  if (isNaN(d) || d.toISOString().slice(0, 10) !== iso || +v.slice(6) < 2026) mal(k);
  return v;
}
/** Firma del dueño: { r: 1–1000, s: [[[x, y], ...], ...] } con enteros 0–999, ≤ 20 trazos y ≤ 600 puntos en total. */
export function validarFirma(f) {
  if (!f || typeof f !== "object" || Array.isArray(f) || Object.keys(f).sort().join() !== "r,s") mal("firma");
  if (!Number.isInteger(f.r) || f.r < 1 || f.r > 1000) mal("firma");
  if (!Array.isArray(f.s) || f.s.length < 1 || f.s.length > FIRMA_MAX_TRAZOS) mal("firma");
  let n = 0;
  for (const tr of f.s) {
    if (!Array.isArray(tr) || tr.length < 1 || (n += tr.length) > FIRMA_MAX_PUNTOS) mal("firma");
    for (const p of tr) if (!Array.isArray(p) || p.length !== 2 || !Number.isInteger(p[0]) || !Number.isInteger(p[1]) || p[0] < 0 || p[0] > 999 || p[1] < 0 || p[1] > 999) mal("firma");
  }
  return f;
}
/** Formato v2 (actual). Devuelve { anio, datos } normalizado. */
function validarV2(o) {
  for (const k of Object.keys(o)) if (!CLAVES_V2.includes(k)) mal("clave_no_permitida");
  for (const k of CLAVES_V2) if (k !== "fecha_cierre" && !(k in o)) mal(k);
  if (!Number.isInteger(o.anio) || !ANIOS.includes(o.anio)) mal("anio");
  const anio = o.anio;
  if (typeof o.nombre !== "string" || o.nombre.length > 120 || !NOMBRE_LLC_RE.test(o.nombre)) mal("nombre");
  texto(o.calle, "calle", 100); texto(o.suite, "suite", 40, { vacio: true }); texto(o.ciudad, "ciudad", 60);
  if (!ESTADOS.includes(o.estado)) mal("estado");
  if (typeof o.zip !== "string" || !/^\d{5}$/.test(o.zip)) mal("zip");
  if (typeof o.ein !== "string" || !/^\d{2}-\d{7}$/.test(o.ein)) mal("ein");
  fecha(o.fecha_creacion, "fecha_creacion");
  if (+o.fecha_creacion.slice(0, 4) > anio) mal("fecha_creacion");
  if ("fecha_cierre" in o) { fecha(o.fecha_cierre, "fecha_cierre"); if (+o.fecha_cierre.slice(0, 4) !== anio || o.fecha_cierre < o.fecha_creacion) mal("fecha_cierre"); }
  if (typeof o.primera_vez !== "boolean") mal("primera_vez");
  fechaUS(o.fecha_envio, "fecha_envio");
  texto(o.actividad, "actividad", 80);
  if (typeof o.codigo_actividad !== "string" || !NAICS_VALIDOS.includes(o.codigo_actividad)) mal("codigo_actividad");
  texto(o.dueno_nombre, "dueno_nombre", 100); texto(o.dueno_direccion, "dueno_direccion", 200);
  for (const k of ["pais_residencia", "pais_fiscal", "nacionalidad"]) pais(o[k], k);
  if (typeof o.id_us !== "string" || !/^(\d{3}-\d{2}-\d{4})?$/.test(o.id_us)) mal("id_us");
  texto(o.id_fiscal_pais, "id_fiscal_pais", 30, { vacio: true });
  for (const k of ["activos_totales", "gastos_personales", "aporte_capital", "distribucion", "prestamo_dueno", "devolucion_prestamo", "saldo_prestamo"]) importe(o[k], k);
  const ref = o.dueno_nombre.split(" ")[0].toUpperCase() + "001";
  texto(ref, "dueno_nombre", 110);
  const d = { nombre: o.nombre, calle: o.calle, suite: o.suite, ciudad: o.ciudad, estado: o.estado, zip: o.zip, pais: "USA", ein: o.ein,
    fecha_creacion: o.fecha_creacion, primera_vez: o.primera_vez, fecha_envio: o.fecha_envio, activos_totales: o.activos_totales,
    actividad: o.actividad, codigo_actividad: o.codigo_actividad, dueno_nombre: o.dueno_nombre,
    socio_nombre_direccion: o.dueno_nombre + ", " + o.dueno_direccion, socio_id_us: o.id_us || "FOREIGNUS", socio_ref_id: ref,
    id_fiscal_pais: o.id_fiscal_pais, pais_residencia: o.pais_residencia, pais_fiscal: o.pais_fiscal, nacionalidad: o.nacionalidad,
    gastos_personales: o.gastos_personales, aporte_capital: o.aporte_capital, distribucion: o.distribucion, prestamo_dueno: o.prestamo_dueno,
    devolucion_prestamo: o.devolucion_prestamo, saldo_prestamo: o.saldo_prestamo, atrasada: ATRASADOS.includes(anio), firma_dueno: validarFirma(o.firma_dueno) };
  if ("fecha_cierre" in o) d.fecha_cierre = o.fecha_cierre;
  return { anio, datos: d };
}

/** Valida el objeto (v1 o v2) y devuelve { anio, datos } listos para paquete(datos, anio). */
export function validar(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) falla("DEC_JSON");
  if (o.v === 1) return validarV1(o);
  if (o.v === 2) return validarV2(o);
  return falla("VAL_V");
}
export { DatosInvalidos };
