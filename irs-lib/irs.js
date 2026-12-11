// Generador 1120 + 5472 (pro forma, LLC extranjera de un solo miembro) con pdf-lib, para el NAVEGADOR (generar-irs.html).
// Derivado de irs-autorrelleno/src/irs.mjs: misma lógica de relleno. Cambios: imports locales (sin CDN ni Node),
// carga de los PDFs del IRS por fetch del mismo origen (/irs-pdf/) y nombre del país en inglés en el texto libre.
// 12-dic-2026: reglas de Yadira (1f/1h, hoja de la Parte V, países, primera vez, portada de fax, firmas). Ver irs-lib/config.js.
import { PDFDocument, PDFName, StandardFonts, rgb, LineCapStyle } from "./pdf-lib.esm.min.js";
import { PREPARADOR, ATRASADOS, FAX_IRS, IRS_DESTINO, LINEA_1N, POS_FIRMAS, nombrePais } from "./config.js";

// ---- Importes: siempre en céntimos enteros (sin errores de coma flotante) ----
/** "1250.50" -> 125050. Acepta solo texto numérico con hasta 2 decimales (lo valida validar.js). */
export const centimos = (v) => { const [e, d = ""] = String(v ?? "0").split("."); return Number(e || "0") * 100 + Number((d + "00").slice(0, 2)); };
/** 125050 -> "1,250.50"; 437500 -> "4,375" (separador de miles y decimales solo si los hay). */
export const fmt = (c) => { const e = Math.floor(c / 100), r = c % 100; return String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (r ? "." + String(r).padStart(2, "0") : ""); };
export const fmtImporte = (v) => fmt(centimos(v));
/** Regla 1 (Yadira): 1f = 1h = aporte de capital + gastos de formación/mantenimiento pagados por el dueño + distribuciones
 *  + SALDO pendiente del préstamo al 31-dic (no se suma el préstamo entero ni se resta lo devuelto). En céntimos. */
export const total1f = (d) => centimos(d.aporte_capital) + centimos(d.gastos_personales) + centimos(d.distribucion) + centimos(d.saldo_prestamo);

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
export async function pdf1120(d, anio, base, prep, op = {}) {
  const m = MAP_1120[anio], { ini, fin, primer, cerrada } = periodo(d, anio);
  const { doc, form, font, set, marcaX, pag } = await cargar(base);
  set(m.nombre, d.nombre); set(m.calle, d.calle); set(m.ein, d.ein);
  set("f1_1", `${ini[0]}, ${ini[1]}`); set("f1_2", `${fin[0]}, ${fin[1]}`); set("f1_3", String(anio).slice(2));
  if (d.fecha_creacion) set(m.inc, fus(d.fecha_creacion));
  m.ceros.forEach(c => set(c, "0")); set(m.titulo, "Sole Member");
  if (anio < 2025) set(m.csz, `${d.ciudad}, ${d.estado} ${d.zip}`);
  else { set(m.suite, d.suite || ""); set(m.ciudad, d.ciudad); set(m.estado, d.estado); set(m.pais, d.pais || "USA"); set(m.zip, d.zip); }
  // Regla 5: E(1) Initial return SOLO si el cliente dijo primera_vez = sí; E(2) Final return si la LLC cerró en el año (pueden coincidir).
  if (d.primera_vez) marcaX("c1_6"); if (cerrada) marcaX("c1_7");
  if (prep) { const e = PREP[anio];
    set(e.nombre, prep.nombre); set(e.ptin, prep.ptin); set(e.firma, prep.empresa); set(e.dir, prep.direccion); set(e.ein, prep.ein_empresa); set(e.tel, prep.telefono); marcaX(e.si); }
  pag(0).drawText("FOREIGN - OWNED U.S. DE", { x: 36, y: 772, size: 11, font });
  await firmas(doc, pag(0), anio, d, op);
  form.updateFieldAppearances(font); return doc;
}
export async function pdf5472(d, anio, base) {
  const { ini, fin } = periodo(d, anio);
  const { doc, form, font, set, marcaX, pag } = await cargar(base);
  const t1f = fmt(total1f(d));
  const resid = LINEA_1N === "yadira" ? d.pais_residencia : "US"; // 1n: ver LINEA_1N en config.js
  const p1 = { f1_5:d.nombre, f1_6:d.calle, f1_7:`${d.ciudad}, ${d.estado} ${d.zip}`, f1_8:d.ein,
    f1_1:`${ini[0]}-${ini[1]}`, f1_2:String(anio), f1_3:`${fin[0]}-${fin[1]}`, f1_4:String(anio),
    f1_9:d.activos_totales, f1_10:d.actividad, f1_11:d.codigo_actividad, f1_12:t1f, f1_14:t1f, f1_13:1, f1_15:0,
    // Regla 3: 1l = US siempre; 1m fecha; 1n ver arriba; 1o, 4c, 8f = país donde vive y trabaja el dueño; 4d = nacionalidad;
    // 4e y 8g = país donde presenta impuestos como residente (pais_fiscal).
    f1_16:"US", f1_17: d.fecha_creacion ? fus(d.fecha_creacion) : "", f1_18:resid, f1_19:d.pais_residencia,
    f1_20:d.socio_nombre_direccion, f1_21:d.socio_id_us, f1_22:d.socio_ref_id, f1_23:d.id_fiscal_pais,
    f1_24:d.pais_residencia, f1_25:d.nacionalidad, f1_26:d.pais_fiscal,
    f2_1:d.socio_nombre_direccion, f2_2:d.socio_id_us, f2_3:d.socio_ref_id, f2_4:d.id_fiscal_pais, f2_5:d.actividad,
    f2_6:d.codigo_actividad, f2_7:d.pais_residencia, f2_8:d.pais_fiscal, f2_40:0 };
  for (const [k,v] of Object.entries(p1)) if (v !== undefined && v !== "") set(k, v);
  marcaX("c1_4"); if (d.primera_vez) marcaX("c1_2"); marcaX("c2_1"); marcaX("c2_4"); marcaX("c2_6");
  const w6 = form.getFields().find(x=>x.getName().endsWith(".c2_6[0]")).acroField.getWidgets()[0].getRectangle();
  pag(1).drawText("Statement #5x", { x: w6.x + w6.width + 8, y: w6.y + 1, size: 9, font });
  pag(1).drawText(d.nombre, { x: 133, y: 750, size: 9, font }); pag(1).drawText(d.ein, { x: 424, y: 750, size: 9, font });
  for (const n of NO_P3) marcaX(n);
  form.updateFieldAppearances(font); return doc;
}

// ---- Firmas (reglas 7 y 8) ----
/** Dibuja la firma del dueño (trazos normalizados 0–999 en un recuadro de relación r = alto/ancho × 1000) como líneas vectoriales,
 *  escalada para caber en `caja` [x, y, ancho, alto] conservando la proporción. */
function dibujarFirmaDueno(page, firma, caja) {
  const [bx, by, bw, bh] = caja, W = 1000, H = firma.r;
  // Rectángulo real del trazo (en unidades del recuadro de dibujo: x 0–1000, y 0–r): se escala ese rectángulo, no todo el recuadro,
  // para que la firma ocupe el espacio disponible conservando la proporción.
  const X = (p) => (p[0] / 999) * W, Y = (p) => (p[1] / 999) * H;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const tr of firma.s) for (const p of tr) { x0 = Math.min(x0, X(p)); x1 = Math.max(x1, X(p)); y0 = Math.min(y0, Y(p)); y1 = Math.max(y1, Y(p)); }
  const tw = Math.max(x1 - x0, 1), th = Math.max(y1 - y0, 1), s = Math.min(bw / tw, bh / th);
  const ox = bx + (bw - tw * s) / 2, oy = by + (bh - th * s) / 2;
  const P = (p) => ({ x: ox + (X(p) - x0) * s, y: oy + th * s - (Y(p) - y0) * s });
  for (const tr of firma.s) {
    if (tr.length === 1) { const a = P(tr[0]); page.drawCircle({ x: a.x, y: a.y, size: 0.45, color: rgb(0, 0, 0) }); continue; }
    for (let i = 1; i < tr.length; i++)
      page.drawLine({ start: P(tr[i - 1]), end: P(tr[i]), thickness: 0.8, color: rgb(0, 0, 0), lineCap: LineCapStyle.Round });
  }
}
/** Estampa en la página 1 del 1120: firma del dueño + fecha de recepción (fecha_envio, la calcula el Worker) y, si Yadira cargó su
 *  firma en el navegador, la firma de la preparadora + fecha de generación. Sin firma, sin fecha (queda en blanco). */
async function firmas(doc, page, anio, d, op) {
  const pos = POS_FIRMAS[anio], f = await doc.embedFont(StandardFonts.Helvetica);
  if (d.firma_dueno) {
    dibujarFirmaDueno(page, d.firma_dueno, pos.cli);
    if (d.fecha_envio) page.drawText(d.fecha_envio, { x: pos.fcli[0], y: pos.fcli[1], size: 8, font: f });
  }
  if (op.firmaPreparadora) {
    const img = await doc.embedPng(op.firmaPreparadora), [x, y, w, h] = pos.pre, k = Math.min(w / img.width, h / img.height);
    page.drawImage(img, { x, y, width: img.width * k, height: img.height * k });
    if (op.fechaGeneracion) page.drawText(op.fechaGeneracion, { x: pos.fpre[0], y: pos.fpre[1], size: 8, font: f });
  }
}

// ---- Páginas de texto ----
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

// ---- Portada de fax (regla 6): reproduce el diseño de la muestra de Yadira (referencia-yadira/portada-fax-muestra.pdf) ----
const GRIS = rgb(0.4, 0.4, 0.4), GRIS_CLARO = rgb(0.55, 0.55, 0.55), NEGRO = rgb(0, 0, 0);
function anchoEsp(txt, size, font, sp) { return [...txt].reduce((a, ch) => a + font.widthOfTextAtSize(ch, size) + sp, 0) - sp; }
function espaciado(page, txt, x, y, size, font, sp, color = NEGRO) {
  let cx = x; for (const ch of txt) { if (ch !== " ") page.drawText(ch, { x: cx, y, size, font, color }); cx += font.widthOfTextAtSize(ch, size) + sp; } return cx - sp;
}
/** Texto con espaciado entre letras calculado para ocupar exactamente `ancho` pt. */
function ajustado(page, txt, x, y, size, font, ancho, color) {
  const n = [...txt].length, nat = anchoEsp(txt, size, font, 0); espaciado(page, txt, x, y, size, font, n > 1 ? (ancho - nat) / (n - 1) : 0, color);
}
function ajustaTamano(txt, font, size, ancho, min = 7) { let s = size; while (s > min && font.widthOfTextAtSize(txt, s) > ancho) s -= 0.25; return s; }
const rect = (page, x, y, w, h) => page.drawRectangle({ x, y, width: w, height: h, color: NEGRO });
/** Cuadro de fecha MM/DD/YYYY (fecha local del navegador). */
export const fechaUS = (dt = new Date()) => `${String(dt.getMonth() + 1).padStart(2, "0")}/${String(dt.getDate()).padStart(2, "0")}/${dt.getFullYear()}`;

export async function portadaFax(doc, d, anio, nPaginas, prep = PREPARADOR, fechaGen = fechaUS()) {
  const pg = doc.addPage([612, 792]);
  const H = await doc.embedFont(StandardFonts.Helvetica), HB = await doc.embedFont(StandardFonts.HelveticaBold), TB = await doc.embedFont(StandardFonts.TimesRomanBold);
  const L = 46.5, W = 519;
  // Logo: dos círculos concéntricos y estrella de cuatro puntas con rombo blanco central
  const cx = 81, cy = 717.8;
  pg.drawCircle({ x: cx, y: cy, size: 33.2, borderWidth: 1.3, borderColor: NEGRO });
  pg.drawCircle({ x: cx, y: cy, size: 30.1, borderWidth: 0.6, borderColor: NEGRO });
  pg.drawSvgPath("M 0 -210 L 43 -43 L 210 0 L 43 43 L 0 210 L -43 43 L -210 0 L -43 -43 Z", { x: cx, y: cy, scale: 0.115, color: NEGRO });
  pg.drawSvgPath("M -63 -63 L 0 -28 L 63 -63 L 28 0 L 63 63 L 0 28 L -63 63 L -28 0 Z", { x: cx, y: cy, scale: 0.115, color: rgb(1, 1, 1) });
  // Marca y título
  ajustado(pg, "POLARIS", 127, 722, 30, TB, 147);
  ajustado(pg, "TAX & BUSINESS SERVICES", 127, 704, 9, H, 172, GRIS);
  ajustado(pg, prep.empresa, 127, 690, 9, HB, Math.min(110, anchoEsp(prep.empresa, 9, HB, 1.2)), GRIS);
  ajustado(pg, "FAX", 435, 705, 50, TB, 118);
  ajustado(pg, "COVER SHEET", 469, 686, 9, H, 94, GRIS);
  rect(pg, L, 669.75, W, 3); rect(pg, L, 666.75, W, 0.75);
  // Cuadros TO / FROM / FAX / PHONE-EMAIL / DATE / PAGES
  const lw = 0.75, yT = 650.25, y2 = 583.5, y3 = 544.5, yB = 505.5, xM = 306;
  for (const y of [yT, y2, y3, yB]) rect(pg, L, y - lw / 2, W, lw);
  for (const x of [L, xM, L + W - lw]) rect(pg, x, yB - lw / 2, lw, yT - yB + lw);
  const lab = (t, x, y) => espaciado(pg, t, x, y, 8, HB, 1.6, GRIS_CLARO);
  const val = (t, x, y) => pg.drawText(t, { x, y, size: ajustaTamano(t, H, 11, 240), font: H, color: NEGRO });
  lab("TO", 55, 635); val(IRS_DESTINO.nombre, 55, 621); val(IRS_DESTINO.linea2, 55, 608); val(IRS_DESTINO.linea3, 55, 594);
  lab("FROM", 315, 635); val(prep.empresa, 315, 621); val(`${prep.nombre}, Paid Preparer`, 315, 608); val(`PTIN: ${prep.ptin}`, 315, 594);
  lab("FAX", 55, 569); val(FAX_IRS, 55, 555);
  lab("PHONE / EMAIL", 315, 569); val(`${prep.telefono} · ${prep.correo || "contacto@proyecto-polaris.com"}`, 315, 555);
  lab("DATE", 55, 530); val(fechaGen, 55, 516);
  lab("PAGES (INCLUDING COVER)", 315, 530); val(String(nPaginas), 315, 516);
  // RE
  espaciado(pg, "RE", 46, 479, 9, HB, 1.8, GRIS_CLARO); rect(pg, L, 471.75, W, 1.5);
  pg.drawText("FOREIGN-OWNED U.S. DE — Pro Forma Form 1120 with Form 5472 attached", { x: 46, y: 452, size: 12, font: H });
  const ent = `Entity: ${d.nombre} · EIN: ${d.ein} · Tax year: ${anio}`;
  pg.drawText(ent, { x: 46, y: 434, size: ajustaTamano(ent, H, 12, W - 2), font: H });
  // DOCUMENTS ENCLOSED (los tres documentos se marcan como enviados)
  espaciado(pg, "DOCUMENTS ENCLOSED", 46, 403, 9, HB, 1.8, GRIS_CLARO); rect(pg, L, 396, W, 1.5);
  const docs = ["Form 1120 (pro forma) – Foreign-owned U.S. DE", "Form 5472 – Information Return of a 25% Foreign-Owned U.S. Corporation", "Federal Supporting Statement – Form 5472, Part V"];
  docs.forEach((t, i) => { const y = 374 - 25 * i;
    pg.drawRectangle({ x: 48, y: y - 1, width: 8, height: 8, borderWidth: 0.75, borderColor: NEGRO });
    pg.drawLine({ start: { x: 49.5, y: y + 0.5 }, end: { x: 54.5, y: y + 5.5 }, thickness: 1, color: NEGRO });
    pg.drawLine({ start: { x: 49.5, y: y + 5.5 }, end: { x: 54.5, y: y + 0.5 }, thickness: 1, color: NEGRO });
    pg.drawText(t, { x: 66, y, size: 11, font: H }); });
  // NOTES (vacío)
  espaciado(pg, "NOTES", 46, 289, 9, HB, 1.8, GRIS_CLARO); rect(pg, L, 282, W, 1.5);
  pg.drawRectangle({ x: 46.9, y: 208.9, width: 518.3, height: 66.75, borderWidth: 0.75, borderColor: NEGRO });
  // Aviso de confidencialidad
  pg.drawRectangle({ x: 47.25, y: 138.75, width: 517.5, height: 52.5, borderWidth: 0.75, borderColor: NEGRO });
  let x = espaciado(pg, "CONFIDENTIALITY NOTICE.", 57, 174, 9, HB, 1.2) + 4, y = 174;
  for (const w of "This facsimile contains confidential taxpayer information intended only for the Internal Revenue Service. If you received it in error, please notify the sender immediately at the phone number above and destroy all copies.".split(" ")) {
    const ww = H.widthOfTextAtSize(w, 9); if (x + ww > 555) { x = 57; y -= 12; }
    pg.drawText(w, { x, y, size: 9, font: H }); x += ww + H.widthOfTextAtSize(" ", 9); }
  // Pie
  rect(pg, L, 55.5, 518.25, 0.75);
  const pie = `${prep.empresa} · ${prep.direccion} · ${prep.telefono} · proyecto-polaris.com`;
  const sp = 0.8, ap = anchoEsp(pie, 8, H, sp); espaciado(pg, pie, 306 - ap / 2, 42, 8, H, sp, GRIS_CLARO);
  return pg;
}

// ---- Hoja «Federal Supporting Statements» (regla 2): texto fijo de Yadira, solo cambian los importes ----
export async function paginaDeclaracion(doc, d, anio) {
  const m = (k) => fmtImporte(d[k] ?? "0");
  await paginaTexto(doc, [{ t: "Federal Supporting Statements", size: 12, bold: true }, { t: "Tax year " + anio },
    { t: "Name(s) as shown on return: " + d.nombre }, { t: "Employer identification number: " + d.ein, gap: 14 },
    { t: "FORM 5472 - PAGE 2 - PART V", bold: true, gap: 10 },
    { t: "THE LLC IS NOT ENGAGED IN US TRADE OR BUSINESS AND THE LLC", gap: 0 },
    { t: "DOES NOT GENERATE ANY US SOURCE INCOME THAT IS EFFECTIVELY", gap: 0 },
    { t: "CONNECTED WITH US TRADE OR BUSINESS.", gap: 10 },
    { t: `CAPITAL CONTRIBUTION: $ ${m("aporte_capital")}`, gap: 2 },
    { t: `CAPITAL DISTRIBUTION: $ ${m("distribucion")}`, gap: 2 },
    { t: `FORMATION AND MAINTENANCE COSTS PAID BY OWNER: $ ${m("gastos_personales")}`, gap: 2 },
    { t: `LOAN FROM OWNER: $ ${m("prestamo_dueno")}`, gap: 2 },
    { t: `LOAN REPAYMENT TO OWNER: $ ${m("devolucion_prestamo")}`, gap: 2 },
    { t: `LOAN BALANCE AT YEAR END: $ ${m("saldo_prestamo")}`, gap: 2 }]);
}
export async function paginaCausaRazonable(doc, d, anio) {
  const dueno = d.dueno_nombre || d.socio_nombre_direccion.split(",")[0].trim();
  const dir = d.socio_nombre_direccion.includes(",") ? d.socio_nombre_direccion.split(",").slice(1).join(",").trim() : "";
  const creada = d.fecha_creacion ? `formed on ${fechaEn(d.fecha_creacion)}, ` : "";
  const aporte = fmt(centimos(d.aporte_capital) + centimos(d.gastos_personales)), dist = fmtImporte(d.distribucion ?? "0");
  await paginaTexto(doc, [
    { t: `Reasonable Cause Statement for Late Filing of Form 5472 for Tax Year ${anio}`, size: 11, bold: true, gap: 10 },
    { t: `Under penalties of perjury, I, ${dueno}, the sole foreign owner of ${d.nombre} (EIN ${d.ein}), declare the following:`, gap: 8 },
    { t: `I am a resident of ${nombrePais(d.pais_residencia)} (non-U.S. person) with no physical presence, permanent establishment, employees, or significant contact in the United States. The LLC is a single-member disregarded entity ${creada}with limited activity (${d.actividad}). In tax year ${anio}, the LLC reported a capital contribution of $${aporte} and distributions to the owner of $${dist}.`, gap: 8 },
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
/** Paquete listo para fax: portada + 1120 (pag. 1) + 5472 + hoja de declaración + causa razonable (si atrasada).
 *  op = { firmaPreparadora: Uint8Array PNG | undefined, fechaGeneracion: "MM/DD/YYYY" } */
export async function paquete(d, anio, b1120, b5472, prep = PREPARADOR, op = {}) {
  const fechaGeneracion = op.fechaGeneracion || fechaUS();
  const out = await PDFDocument.create();
  const a = await pdf1120(d, anio, b1120, prep, { ...op, fechaGeneracion }), b = await pdf5472(d, anio, b5472);
  const atrasada = d.atrasada ?? ATRASADOS.includes(anio);
  const nPag = 1 + 1 + b.getPageCount() + 1 + (atrasada ? 1 : 0);
  await portadaFax(out, d, anio, nPag, prep, fechaGeneracion);
  const [p1120] = await out.copyPages(a, [0]); out.addPage(p1120);
  for (const p of await out.copyPages(b, b.getPageIndices())) out.addPage(p);
  await paginaDeclaracion(out, d, anio);
  if (atrasada) await paginaCausaRazonable(out, d, anio);
  return out;
}
