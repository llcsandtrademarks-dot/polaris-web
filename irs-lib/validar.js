// Decodificación y validación ESTRICTA de los datos del fragmento de generar-irs.html (#<base64url de un JSON>).
// El JSON lo produce polaris-api (POST /irs-formulario, irs/irs-formulario.mjs -> datosPdf) pero aquí se trata como
// NO fiable: lista cerrada de claves, tipos, longitudes, año 2023-2025, códigos de país de la lista, fechas ISO,
// importes numéricos y solo caracteres que las fuentes estándar del PDF (WinAnsi) pueden escribir.
import { PAISES_IRS } from "./config.js";

export const VERSION_DATOS = 1;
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

class DatosInvalidos extends Error {}
const mal = (k) => { throw new DatosInvalidos(k); };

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
  if (typeof fragmento !== "string" || !fragmento || fragmento.length > FRAGMENTO_MAX || !/^[A-Za-z0-9_-]+$/.test(fragmento)) mal("fragmento");
  let bytes;
  try {
    const b64 = fragmento.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((fragmento.length + 3) % 4);
    bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch { mal("base64"); }
  let obj;
  try { obj = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch { mal("json"); }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) mal("json");
  return obj;
}

/** Valida el objeto y devuelve { anio, datos } listos para paquete(datos, anio). */
export function validar(o) {
  for (const k of Object.keys(o)) if (!CLAVES.includes(k)) mal("clave " + k);
  for (const k of CLAVES) if (!OPCIONALES.has(k) && !(k in o)) mal("falta " + k);
  exacto(o.v, "v", VERSION_DATOS);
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
  // irs.mjs imprime las líneas de préstamo solo si el valor es "verdadero": "0" (texto) no debe contar.
  const datos = { ...o, prestamo_dueno: Number(o.prestamo_dueno) ? o.prestamo_dueno : 0,
    devolucion_prestamo: Number(o.devolucion_prestamo) ? o.devolucion_prestamo : 0 };
  delete datos.v; delete datos.anio;
  return { anio, datos };
}
export { DatosInvalidos };
