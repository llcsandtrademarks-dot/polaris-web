// generar-irs.html: lee #<base64url>, lo borra de la URL ANTES de nada más, valida y genera el paquete en el navegador.
// Sin fetch de datos, sin localStorage/sessionStorage/cookies. Todo texto del cliente se inserta con textContent.
const fragmento = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
// Otro enlace abierto en esta misma pestaña solo cambia el fragmento (sin recargar): recargar para procesarlo desde cero.
window.addEventListener("hashchange", () => location.reload());

const $ = (id) => document.getElementById(id);
function estado(msg, esError) {
  $("estado").textContent = msg;
  $("estado").classList.toggle("error", !!esError);
}

async function main() {
  if (!fragmento) {
    estado("Este enlace no trae datos. Ábrelo desde el botón «Generar PDF» del correo de avisos@.", true);
    return;
  }
  let anio, datos;
  try {
    const { decodificar, validar } = await import("/irs-lib/validar.js");
    ({ anio, datos } = validar(decodificar(fragmento)));
  } catch (e) {
    // Sin detalles: el motivo podría contener datos del enlace.
    estado("El enlace está incompleto o no es válido. Vuelve a abrirlo desde el correo de avisos@ (sin modificarlo).", true);
    return;
  }
  estado("Generando el PDF…");
  try {
    const { paquete, cargarFormularios } = await import("/irs-lib/irs.js");
    const [f1120, f5472] = await cargarFormularios(anio);
    const doc = await paquete(datos, anio, f1120, f5472);
    const bytes = await doc.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    $("r-anio").textContent = String(anio);
    $("r-nombre").textContent = datos.nombre;
    $("r-paginas").textContent = String(doc.getPageCount());
    const a = $("descargar");
    a.href = url;
    a.download = "Paquete-1120-5472-" + anio + ".pdf";
    $("vista").src = url;
    $("resultado").hidden = false;
    $("vista").hidden = false;
    estado("PDF generado.");
  } catch (e) {
    estado("No se pudo generar el PDF. Recarga el enlace del correo; si sigue fallando, avisa a Samir.", true);
  }
}
main();
