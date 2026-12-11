// generar-irs.html: lee #<base64url>, lo borra de la URL ANTES de nada más, valida y genera el paquete en el navegador.
// Sin fetch de datos, sin cookies ni sessionStorage. Todo texto del cliente se inserta con textContent.
// Única escritura permitida en el navegador: la firma de la preparadora en localStorage (clave CLAVE_FIRMA), que Yadira carga
// ella misma; nunca se sube, no está en el repositorio y no se envía por red.
const fragmento = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
// Otro enlace abierto en esta misma pestaña solo cambia el fragmento (sin recargar): recargar para procesarlo desde cero.
window.addEventListener("hashchange", () => location.reload());

const CLAVE_FIRMA = "polaris_firma_preparadora_v1";
const FIRMA_MAX_ANCHO = 600, FIRMA_MAX_ALTO = 200, FIRMA_MAX_ARCHIVO = 8 * 1024 * 1024, FIRMA_MAX_DATAURL = 600 * 1024;
const $ = (id) => document.getElementById(id);
function estado(msg, esError) {
  $("estado").textContent = msg;
  $("estado").classList.toggle("error", !!esError);
}

// ---- Firma de la preparadora (localStorage) ----
function leerFirma() {
  try {
    const v = localStorage.getItem(CLAVE_FIRMA);
    return typeof v === "string" && v.startsWith("data:image/png;base64,") && v.length <= FIRMA_MAX_DATAURL ? v : null;
  } catch { return null; }
}
function bytesDeDataUrl(url) { return Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0)); }
function pintarEstadoFirma() {
  const f = leerFirma();
  $("firma-estado").textContent = f ? "Firma cargada en este navegador. Se estampará en el bloque «Paid Preparer» del 1120, con la fecha de hoy." : "Sin firma cargada: el bloque de la preparadora queda en blanco.";
  $("firma-vista").hidden = !f; if (f) $("firma-vista").src = f;
  $("firma-quitar").hidden = !f;
}
/** Imagen del archivo -> PNG con fondo claro transparente, recortado al trazo y de ≤ 600×200 px. */
async function procesarImagen(archivo) {
  if (!/^image\//.test(archivo.type) || archivo.size > FIRMA_MAX_ARCHIVO) throw new Error("archivo");
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, FIRMA_MAX_ANCHO / img.naturalWidth, FIRMA_MAX_ALTO / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h), d = px.data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 20 || (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235)) { d[i + 3] = 0; continue; }
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) throw new Error("vacia");
    g.putImageData(px, 0, 0);
    const o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    const png = o.toDataURL("image/png");
    if (png.length > FIRMA_MAX_DATAURL) throw new Error("grande");
    return png;
  } finally { URL.revokeObjectURL(url); }
}

// ---- Generación ----
let datos = null, anio = 0, urlPdf = null;
async function generar() {
  estado("Generando el PDF…");
  try {
    const { paquete, cargarFormularios, fechaUS } = await import("/irs-lib/irs.js");
    const [f1120, f5472] = await cargarFormularios(anio);
    const firma = leerFirma();
    const doc = await paquete(datos, anio, f1120, f5472, undefined, { firmaPreparadora: firma ? bytesDeDataUrl(firma) : undefined, fechaGeneracion: fechaUS() });
    const bytes = await doc.save();
    const nuevo = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    if (urlPdf) URL.revokeObjectURL(urlPdf);
    urlPdf = nuevo;
    $("r-anio").textContent = String(anio);
    $("r-nombre").textContent = datos.nombre;
    $("r-paginas").textContent = String(doc.getPageCount());
    $("r-firma-dueno").textContent = datos.firma_dueno ? "Sí (dibujada por el cliente)" : "No (enlace antiguo, sin firma)";
    const a = $("descargar");
    a.href = nuevo;
    a.download = "Paquete-1120-5472-" + anio + ".pdf";
    $("vista").src = nuevo;
    $("resultado").hidden = false;
    $("vista").hidden = false;
    estado("PDF generado.");
  } catch (e) {
    estado("No se pudo generar el PDF. Recarga el enlace del correo; si sigue fallando, avisa a Samir.", true);
  }
}

async function main() {
  if (!fragmento) {
    estado("Este enlace no trae datos. Ábrelo desde el botón «Generar PDF» del correo de avisos@.", true);
    return;
  }
  try {
    const { decodificar, validar } = await import("/irs-lib/validar.js");
    ({ anio, datos } = validar(decodificar(fragmento)));
  } catch (e) {
    // Sin detalles: el motivo podría contener datos del enlace.
    estado("El enlace está incompleto o no es válido. Vuelve a abrirlo desde el correo de avisos@ (sin modificarlo).", true);
    return;
  }
  $("firma-caja").hidden = false;
  pintarEstadoFirma();
  $("firma-cargar").addEventListener("click", () => $("firma-archivo").click());
  $("firma-archivo").addEventListener("change", async () => {
    const f = $("firma-archivo").files[0]; $("firma-archivo").value = ""; if (!f) return;
    try { localStorage.setItem(CLAVE_FIRMA, await procesarImagen(f)); }
    catch { $("firma-estado").textContent = "No se pudo usar esa imagen. Prueba con una foto o captura de tu firma (PNG o JPG) sobre fondo claro."; return; }
    pintarEstadoFirma(); generar();
  });
  $("firma-quitar").addEventListener("click", () => { try { localStorage.removeItem(CLAVE_FIRMA); } catch {} pintarEstadoFirma(); generar(); });
  await generar();
}
main();
