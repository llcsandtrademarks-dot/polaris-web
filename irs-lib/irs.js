// Generador 1120 + 5472 (pro forma, LLC extranjera de un solo miembro) con pdf-lib, para el NAVEGADOR (generar-irs.html).
// Derivado de irs-autorrelleno/src/irs.mjs: misma lógica de relleno. Cambios: imports locales (sin CDN ni Node),
// carga de los PDFs del IRS por fetch del mismo origen (/irs-pdf/) y nombre del país en inglés en el texto libre.
import { PDFDocument, PDFName, StandardFonts } from "./pdf-lib.esm.min.js";
import { PREPARADOR, ATRASADOS, FAX_IRS, NAICS_POR_DEFECTO, nombrePais } from "./config.js";

const MAP_1120 = {
  2023: { nombre:"f1_4", calle:"f1_5", csz:"f1_6", ein:"f1_7", inc:"f1_8", ceros:["f1_39","f1_43","f1_44"], titulo:"f1_52" },
  2024: { nombre:"f1_4", calle:"f1_5", csz:"f1_6", ein:"f1_7", inc:"f1_8", ceros:["f1_39","f1_43","f1_44"], titulo:"f1_52" },
  2025: { nombre:"f1_4", calle:"f1_5", suite:"f1_6", ciudad:"f1_7", estado:"f1_8", pais:"f1_9", zip:"f1_10", ein:"f1_11", inc:"f1_12", ceros:["f1_43","f1_47","f1_48"], titulo:"f1_58" },
};
const PREP = {
  2023: { nombre:"f1_53", ptin:"f1_54", firma:"f1_55", dir:"f1_56", ein:"f1_57", tel:"f1_58", si:"c1_11" },
  2024: { nombre:"f1_53", ptin:"f1_54", firma:"f1_55", dir:"f1_56", ein:"f1_57", tel:"f1_58", si:"c1_11" },
  2025: { nombre:"f1_59", ptin:"f1_60", firma:"f1_61", ein:"f1_62", dir:"f1_63", tel:"f1_64", si:"c1_12" },
};
const NO_P3 = ["c3_1[1]","c3_4[1]","c3_5[1]","c3_6[1]","c3_7[1]","c3_8[1]","c3_9[1]"];

const fus = iso => { const [y,m,d] = iso.split("-"); return `${m}-${d}-${y}`; };
export function periodo(d, anio) {
  const fc = d.fecha_creacion || "";
  const primer = !!fc && +fc.slice(0,4) === anio;
  const cerrada = !!d.fecha_cierre && +d.fecha_cierre.slice(0,4) === anio;
  return { ini: primer ? [fc.slice(5,7), fc.slice(8,10)] : ["01","01"],
           fin: cerrada ? [d.fecha_cierre.slice(5,7), d.fecha_cierre.slice(8,10)] : ["12","31"], primer, cerrada };
}
async function cargar(bytes) {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm(); form.acroForm.dict.delete(PDFName.of("XFA"));
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const campo = n => { const f = form.getFields().find(x => ("."+x.getName()).endsWith("."+n+(/\]$/.test(n)?"":"[0]"))); if(!f) throw new Error("campo "+n); return f; };
  const set = (n, v) => campo(n).setText(String(v));
  const marcaX = (n) => { const w = campo(n).acroField.getWidgets()[0]; const r = w.getRectangle();
    const pg = doc.getPages().find(p => p.ref === w.P()) || doc.getPages()[+n[1]-1];
    pg.drawText("X", { x: r.x + 1.2, y: r.y + 0.8, size: 9, font }); };
  return { doc, form, font, set, marcaX, pag: i => doc.getPages()[i] };
}
export async function pdf1120(d, anio, base, prep) {
  const m = MAP_1120[anio], { ini, fin, primer, cerrada } = periodo(d, anio);
  const { doc, form, font, set, marcaX, pag } = await cargar(base);
  set(m.nombre, d.nombre); set(m.calle, d.calle); set(m.ein, d.ein);
  set("f1_1", `${ini[0]}, ${ini[1]}`); set("f1_2", `${fin[0]}, ${fin[1]}`); set("f1_3", String(anio).slice(2));
  if (d.fecha_creacion) set(m.inc, fus(d.fecha_creacion));
  m.ceros.forEach(c => set(c, "0")); set(m.titulo, "Sole Member");
  if (anio < 2025) set(m.csz, `${d.ciudad}, ${d.estado} ${d.zip}`);
  else { set(m.suite, d.suite || ""); set(m.ciudad, d.ciudad); set(m.estado, d.estado); set(m.pais, d.pais || "USA"); set(m.zip, d.zip); }
  if (primer) marcaX("c1_6"); if (cerrada) marcaX("c1_7");
  if (prep) { const e = PREP[anio];
    set(e.nombre, prep.nombre); set(e.ptin, prep.ptin); set(e.firma, prep.empresa); set(e.dir, prep.direccion); set(e.ein, prep.ein_empresa); set(e.tel, prep.telefono); marcaX(e.si); }
  pag(0).drawText("FOREIGN - OWNED U.S. DE", { x: 36, y: 772, size: 11, font });
  form.updateFieldAppearances(font); return doc;
}
export async function pdf5472(d, anio, base) {
  const { ini, fin, primer } = periodo(d, anio);
  const { doc, form, font, set, marcaX, pag } = await cargar(base);
  const cont = d.aporte_capital ?? 0;
  const p1 = { f1_5:d.nombre, f1_6:d.calle, f1_7:`${d.ciudad}, ${d.estado} ${d.zip}`, f1_8:d.ein,
    f1_1:`${ini[0]}-${ini[1]}`, f1_2:String(anio), f1_3:`${fin[0]}-${fin[1]}`, f1_4:String(anio),
    f1_9:d.activos_totales, f1_10:d.actividad, f1_11:d.codigo_actividad, f1_12:cont, f1_14:cont, f1_13:1, f1_15:0,
    f1_16:d.pais_constitucion, f1_17: d.fecha_creacion ? fus(d.fecha_creacion) : "", f1_18:d.pais_residente_fiscal, f1_19:d.pais_negocio,
    f1_20:d.socio_nombre_direccion, f1_21:d.socio_id_us, f1_22:d.socio_ref_id, f1_23:d.socio_ftin,
    f1_24:d.socio_paises_negocio, f1_25:d.socio_nacionalidad, f1_26:d.socio_pais_residente,
    f2_1:d.rel_nombre_direccion, f2_2:d.rel_id_us, f2_3:d.rel_ref_id, f2_4:d.rel_ftin, f2_5:d.rel_actividad,
    f2_6:d.rel_codigo_actividad, f2_7:d.rel_paises_negocio, f2_8:d.rel_pais_residente, f2_40:0 };
  for (const [k,v] of Object.entries(p1)) if (v !== undefined && v !== "") set(k, v);
  marcaX("c1_4"); if (primer) marcaX("c1_2"); marcaX("c2_1"); marcaX("c2_4"); marcaX("c2_6");
  const w6 = form.getFields().find(x=>x.getName().endsWith(".c2_6[0]")).acroField.getWidgets()[0].getRectangle();
  pag(1).drawText("Statement #5x", { x: w6.x + w6.width + 8, y: w6.y + 1, size: 9, font });
  pag(1).drawText(d.nombre, { x: 133, y: 750, size: 9, font }); pag(1).drawText(d.ein, { x: 424, y: 750, size: 9, font });
  for (const n of NO_P3) marcaX(n);
  form.updateFieldAppearances(font); return doc;
}

function envolver(texto, font, size, ancho) {
  const out = []; let linea = "";
  for (const w of texto.split(/\s+/)) { const t = linea ? linea + " " + w : w;
    if (font.widthOfTextAtSize(t, size) > ancho && linea) { out.push(linea); linea = w; } else linea = t; }
  if (linea) out.push(linea); return out;
}
const MESES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const fechaEn = iso => { const [y,m,dd] = iso.split("-"); return `${MESES[+m-1]} ${+dd}, ${y}`; };

async function paginaTexto(doc, bloques) {  // bloques: [{t, size, bold, gap}]
  const f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
  const pg = doc.addPage([612, 792]); let y = 740;
  for (const b of bloques) { const font = b.bold ? fb : f; const size = b.size || 10;
    for (const ln of envolver(b.t, font, size, 468)) { pg.drawText(ln, { x: 72, y, size, font }); y -= size + 4; }
    y -= b.gap ?? 6; }
  return pg;
}
export async function portadaFax(doc, d, anio, nPaginas, prep = PREPARADOR) {
  await paginaTexto(doc, [
    { t: prep.empresa, size: 18, bold: true }, { t: prep.direccion, gap: 24 }, { t: "FAX", size: 24, bold: true, gap: 16 },
    { t: "To: Internal Revenue Service (Ogden, UT)" }, { t: "Fax: " + FAX_IRS }, { t: "From: " + prep.empresa },
    { t: "Fax: " + (prep.fax || prep.telefono) }, { t: `Pages: ${nPaginas} (including cover)` },
    { t: "Subject: FOREIGN OWNED SINGLE MEMBER LLC", gap: 16 }, { t: "Message:", bold: true },
    { t: "LLC: " + d.nombre }, { t: "EIN: " + d.ein }, { t: "TAX FORMS # " + anio }]);
}
export async function paginaDeclaracion(doc, d, anio) {
  const bl = [{ t: "Federal Supporting Statements", size: 12, bold: true }, { t: "Tax year " + anio },
    { t: "Name(s) as shown on return: " + d.nombre }, { t: "Employer identification number: " + d.ein, gap: 14 },
    { t: "FORM 5472 - PAGE 2 - PART V", bold: true, gap: 0 }, { t: "Statement #5x", bold: true, gap: 12 },
    { t: "THE LLC IS NOT ENGAGED IN US TRADE OR BUSINESS AND THE LLC DOES NOT GENERATE ANY US SOURCE INCOME THAT IS EFFECTIVELY CONNECTED WITH US TRADE OR BUSINESS.", gap: 10 },
    { t: `CAPITAL CONTRIBUTION :$ ${d.aporte_capital ?? 0}` }, { t: `CAPITAL DISTRIBUTION :$ ${d.distribucion ?? 0}` }];
  if (d.prestamo_dueno) bl.push({ t: `LOAN FROM OWNER TO THE LLC :$ ${d.prestamo_dueno}` });
  if (d.devolucion_prestamo) bl.push({ t: `LOAN REPAYMENT TO OWNER :$ ${d.devolucion_prestamo}` });
  await paginaTexto(doc, bl);
}
export async function paginaCausaRazonable(doc, d, anio) {
  const dueno = d.dueno_nombre || d.socio_nombre_direccion.split(",")[0].trim();
  const dir = d.socio_nombre_direccion.includes(",") ? d.socio_nombre_direccion.split(",").slice(1).join(",").trim() : "";
  const creada = d.fecha_creacion ? `formed on ${fechaEn(d.fecha_creacion)}, ` : "";
  await paginaTexto(doc, [
    { t: `Reasonable Cause Statement for Late Filing of Form 5472 for Tax Year ${anio}`, size: 11, bold: true, gap: 10 },
    { t: `Under penalties of perjury, I, ${dueno}, the sole foreign owner of ${d.nombre} (EIN ${d.ein}), declare the following:`, gap: 8 },
    { t: `I am a resident of ${nombrePais(d.socio_pais_residente)} (non-U.S. person) with no physical presence, permanent establishment, employees, or significant contact in the United States. The LLC is a single-member disregarded entity ${creada}with limited activity (${d.actividad}). In tax year ${anio}, the LLC reported a capital contribution of $${d.aporte_capital ?? 0} and distributions to the owner of $${d.distribucion ?? 0}.`, gap: 8 },
    { t: "I was completely unaware of the Form 5472 filing requirement for foreign-owned U.S. disregarded entities until recently discovered through consultation with a U.S. tax professional. I received no professional advice, no notification from the IRS, and no other information about this specific U.S. reporting obligation prior to that time. There was no willful neglect or intentional disregard of the rules; the failure to file timely was due solely to my lack of knowledge of this requirement as a non-resident alien with minimal U.S. activity and no prior U.S. tax compliance experience.", gap: 8 },
    { t: "This is a first-time filing issue with no prior penalties or noncompliance history. I have now promptly and fully complied by voluntarily preparing and filing this delinquent Form 5472 (attached to pro forma Form 1120) to come into full compliance.", gap: 8 },
    { t: "I exercised ordinary business care and prudence under the circumstances but was unable to comply earlier due to this unawareness. I respectfully request abatement of any penalty under IRC Section 6038A for reasonable cause. I am willing to provide additional information or documentation if requested.", gap: 14 },
    { t: "Signed: _______________________________", gap: 14 }, { t: dueno, gap: 0 }, { t: "Sole Owner", gap: 0 }, { t: "Date: ____________", gap: 8 },
    ...(dir ? [{ t: "Address: " + dir, gap: 10 }] : []),
    { t: "Prepared by: ______________________  Paid Preparer", gap: 0 }, { t: "PTIN: ____________   Date: ____________" }]);
}
/** PDFs oficiales del IRS del mismo origen (formularios públicos): [1120 del año, 5472 Rev. dic 2023]. */
export async function cargarFormularios(anio) {
  const leer = async (ruta) => { const r = await fetch(ruta, { credentials: "omit" });
    if (!r.ok) throw new Error("No se pudo cargar " + ruta + " (" + r.status + ")"); return r.arrayBuffer(); };
  return Promise.all([leer("/irs-pdf/f1120-" + anio + ".pdf"), leer("/irs-pdf/f5472-2023.pdf")]);
}
/** Paquete listo para fax: portada + 1120 (pag. 1) + 5472 + declaracion + causa razonable (si atrasada). */
export async function paquete(d, anio, b1120, b5472, prep = PREPARADOR) {
  const out = await PDFDocument.create();
  const a = await pdf1120(d, anio, b1120, prep), b = await pdf5472(d, anio, b5472);
  const atrasada = d.atrasada ?? ATRASADOS.includes(anio);
  const nPag = 1 + 1 + b.getPageCount() + 1 + (atrasada ? 1 : 0);
  await portadaFax(out, d, anio, nPag, prep);
  const [p1120] = await out.copyPages(a, [0]); out.addPage(p1120);
  for (const p of await out.copyPages(b, b.getPageIndices())) out.addPage(p);
  await paginaDeclaracion(out, d, anio);
  if (atrasada) await paginaCausaRazonable(out, d, anio);
  return out;
}
