// Generador del navegador (irs-lib/) ejecutado en Node: fórmula 1f = 1h, enlaces v1 y v2, validación estricta y firma.
// Uso: node --test tests-irs/   (datos 100 % ficticios). El render visual y las firmas se prueban en un navegador real (ver LEEME del repo irs-autorrelleno).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { centimos, fmt, fmtImporte, total1f, paquete, pdf5472, pdf1120, periodo } from "../irs-lib/irs.js";
import { decodificar, validar, validarFirma } from "../irs-lib/validar.js";
import { PREPARADOR, ACTIVIDADES, NAICS_VALIDOS, PAISES_IRS, LINEA_1N } from "../irs-lib/config.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pdf = (n) => fs.readFileSync(path.join(RAIZ, "irs-pdf", n));
const campoDe = (doc, nombre) => doc.getForm().getFields().find((f) => f.getName().endsWith("." + nombre + "[0]"));
const texto = (doc, nombre) => campoDe(doc, nombre)?.getText?.();
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const firma = (r = 313) => ({ r, s: [[[10, 500], [200, 300], [400, 700], [600, 300], [900, 500]], [[100, 900]]] });

const v2 = (extra = {}) => ({ v: 2, anio: 2025, nombre: "EJEMPLO TEST LLC", calle: "123 Sample Street", suite: "", ciudad: "Sheridan", estado: "WY", zip: "82801",
  ein: "99-9999999", fecha_creacion: "2023-07-07", primera_vez: false, fecha_envio: "12/12/2026", actividad: "E-COMMERCE", codigo_actividad: "459990",
  dueno_nombre: "JUAN EJEMPLO PEREZ", dueno_direccion: "Calle Falsa 1, 28001 Madrid, Spain", pais_residencia: "SP", pais_fiscal: "MX", nacionalidad: "CO",
  id_us: "", id_fiscal_pais: "X1234567Z", activos_totales: "820", gastos_personales: "375.50", aporte_capital: "4000", distribucion: "1250.50",
  prestamo_dueno: "1000", devolucion_prestamo: "400", saldo_prestamo: "600", firma_dueno: firma(), ...extra });
// Enlace ANTIGUO (v1, anterior al 12-dic-2026), tal como lo generaba el Worker: sin firma ni campos nuevos.
const v1 = (extra = {}) => ({ v: 1, anio: 2023, nombre: "EJEMPLO TEST LLC", calle: "123 Sample Street", suite: "", ciudad: "Sheridan", estado: "WY", zip: "82801", pais: "USA",
  ein: "99-9999999", fecha_creacion: "2023-07-07", activos_totales: "820", actividad: "E-COMMERCE", codigo_actividad: "454110", pais_constitucion: "US",
  pais_residente_fiscal: "SP", pais_negocio: "US", dueno_nombre: "JUAN EJEMPLO PEREZ", socio_nombre_direccion: "JUAN EJEMPLO PEREZ, Calle Falsa 1, 28001 Madrid, Spain",
  socio_id_us: "FOREIGNUS", socio_ref_id: "JUAN001", socio_ftin: "X1234567Z", socio_paises_negocio: "SP", socio_nacionalidad: "SP", socio_pais_residente: "SP",
  rel_nombre_direccion: "JUAN EJEMPLO PEREZ, Calle Falsa 1, 28001 Madrid, Spain", rel_id_us: "FOREIGNUS", rel_ref_id: "JUAN001", rel_ftin: "X1234567Z",
  rel_actividad: "E-COMMERCE", rel_codigo_actividad: "454110", rel_paises_negocio: "SP", rel_pais_residente: "SP", aporte_capital: "4375", distribucion: "1250.50",
  prestamo_dueno: "300", devolucion_prestamo: "100.25", atrasada: true, ...extra });

test("importes en céntimos y formato con miles", () => {
  assert.equal(centimos("1250.5"), 125050); assert.equal(centimos("0"), 0); assert.equal(centimos(undefined), 0);
  assert.equal(fmt(437500), "4,375"); assert.equal(fmt(125050), "1,250.50"); assert.equal(fmt(5), "0.05"); assert.equal(fmt(100000000), "1,000,000");
  assert.equal(fmtImporte("0"), "0"); assert.equal(fmtImporte("999999999.99"), "999,999,999.99");
});

test("1f = 1h = aporte + gastos + distribuciones + SALDO del préstamo (préstamo parcialmente devuelto)", async () => {
  const { datos } = validar(v2());
  // 4000 + 375.50 + 1250.50 + 600 (saldo; no 1000 ni 1000-400 restados) = 6226
  assert.equal(total1f(datos), 622600);
  const doc = await pdf5472(datos, 2025, pdf("f5472-2023.pdf"));
  assert.equal(texto(doc, "f1_12"), "6,226"); assert.equal(texto(doc, "f1_14"), "6,226"); // 1f = 1h
});

test("1f = 1h con préstamo totalmente devuelto (saldo 0) y con decimales", async () => {
  const { datos } = validar(v2({ prestamo_dueno: "1000", devolucion_prestamo: "1000", saldo_prestamo: "0", distribucion: "500.25", gastos_personales: "0" }));
  assert.equal(total1f(datos), 450025); // 4000 + 0 + 500.25 + 0
  const doc = await pdf5472(datos, 2025, pdf("f5472-2023.pdf"));
  assert.equal(texto(doc, "f1_12"), "4,500.25"); assert.equal(texto(doc, "f1_14"), "4,500.25");
  // sin préstamo: suma 0 del saldo
  assert.equal(total1f(validar(v2({ prestamo_dueno: "0", devolucion_prestamo: "0", saldo_prestamo: "0", distribucion: "0", gastos_personales: "0", aporte_capital: "0" })).datos), 0);
});

test("países del 5472 (regla 3) y casilla 1j según primera_vez", async () => {
  const { datos } = validar(v2());
  const d5 = await pdf5472(datos, 2025, pdf("f5472-2023.pdf"));
  assert.equal(texto(d5, "f1_16"), "US");                      // 1l
  assert.equal(texto(d5, "f1_18"), LINEA_1N === "yadira" ? "SP" : "US"); // 1n (ver config.js)
  assert.equal(texto(d5, "f1_19"), "SP");                      // 1o = país donde vive y trabaja
  assert.equal(texto(d5, "f1_24"), "SP");                      // 4c
  assert.equal(texto(d5, "f1_25"), "CO");                      // 4d = nacionalidad
  assert.equal(texto(d5, "f1_26"), "MX");                      // 4e = país fiscal
  assert.equal(texto(d5, "f2_7"), "SP"); assert.equal(texto(d5, "f2_8"), "MX"); // 8f y 8g
  assert.match(texto(d5, "f1_20"), /Madrid, Spain$/);          // texto libre con el nombre del país
  assert.equal(texto(d5, "f1_11"), "459990");
});

test("enlace antiguo (v1) sigue abriéndose y se normaliza (saldo, país fiscal, primera vez, NAICS)", () => {
  const { anio, datos } = validar(decodificar(b64url(v1())));
  assert.equal(anio, 2023);
  assert.equal(datos.saldo_prestamo, "199.75");          // max(0, 300 − 100.25)
  assert.equal(datos.pais_fiscal, "SP"); assert.equal(datos.pais_residencia, "SP");
  assert.equal(datos.primera_vez, true);                  // creada en 2023 = año declarado
  assert.equal(datos.codigo_actividad, "459990");         // NAICS antiguo e-commerce
  assert.equal(datos.gastos_personales, "0"); assert.equal(datos.aporte_capital, "4375");
  assert.equal(datos.firma_dueno, undefined);             // sin firma
  assert.equal(validar(v1({ anio: 2024 })).datos.primera_vez, false); // creada en 2023, declara 2024
  assert.equal(validar(v1({ prestamo_dueno: "100", devolucion_prestamo: "300" })).datos.saldo_prestamo, "0"); // nunca negativo
  for (const [desc, naics] of [["DIGITAL MARKETING", "541800"], ["SOFTWARE AND WEB DEVELOPMENT", "541511"], ["CONTENT CREATION", "516210"], ["VIRTUAL ASSISTANCE", "561410"], ["PELUQUERIA CANINA", "541990"]])
    assert.equal(validar(v1({ actividad: desc })).datos.codigo_actividad, naics, desc);
});

test("validación estricta del formato v2", () => {
  assert.doesNotThrow(() => validar(v2()));
  const malos = [{ v: 3 }, { v: undefined }, { anio: 2022 }, { anio: "2025" }, { ein: "999999999" }, { codigo_actividad: "454110" }, { codigo_actividad: "123456" },
    { pais_fiscal: "ZZ" }, { pais_fiscal: undefined }, { primera_vez: "si" }, { primera_vez: undefined }, { fecha_envio: "2026-12-12" }, { fecha_envio: "13/40/2026" }, { fecha_envio: "12/12/2020" },
    { saldo_prestamo: "-1" }, { saldo_prestamo: "1.234" }, { saldo_prestamo: 600 }, { saldo_prestamo: undefined }, { extra: 1 }, { nombre: "x<b>" }, { nombre: "minúsculas" },
    { fecha_cierre: "2024-05-05" }, { fecha_creacion: "2026-01-01" }, { dueno_direccion: "Ł" }, { id_us: "123456789" }, { zip: "82801-1" }, { firma_dueno: undefined }, { firma_dueno: { r: 313, s: [[[1000, 1]]] } }];
  for (const m of malos) assert.throws(() => validar(v2(m)), undefined, JSON.stringify(m));
  assert.doesNotThrow(() => validar(v2({ fecha_cierre: "2025-05-26" })));
  assert.throws(() => validar(decodificar("!!!")), undefined, "base64url inválido");
  assert.throws(() => validar(decodificar(b64url([1, 2]))));
});

test("firma: límites de trazos y puntos (20 trazos, 600 puntos, enteros 0–999, r 1–1000)", () => {
  assert.doesNotThrow(() => validarFirma(firma()));
  assert.throws(() => validarFirma({ r: 0, s: firma().s })); assert.throws(() => validarFirma({ r: 1001, s: firma().s }));
  assert.throws(() => validarFirma({ r: 313, s: Array.from({ length: 21 }, () => [[1, 1]]) }));
  assert.throws(() => validarFirma({ r: 313, s: [Array.from({ length: 601 }, () => [1, 1])] }));
  assert.throws(() => validarFirma({ r: 313, s: [[[1000, 1]]] })); assert.throws(() => validarFirma({ r: 313, s: [[[1.5, 1]]] })); assert.throws(() => validarFirma({ r: 313, s: [[]] }));
});

test("actividades y países de config.js", () => {
  assert.equal(Object.keys(ACTIVIDADES).length, 16); assert.equal(NAICS_VALIDOS.length, 16); assert.ok(!NAICS_VALIDOS.includes("454110"));
  assert.equal(Object.keys(PAISES_IRS).length, 32);
});

test("periodo: inicio en la fecha de creación solo si el año de creación coincide con el declarado", () => {
  assert.deepEqual(periodo({ fecha_creacion: "2025-03-01" }, 2025).ini, ["03", "01"]);
  assert.deepEqual(periodo({ fecha_creacion: "2023-07-07" }, 2025).ini, ["01", "01"]);
  assert.deepEqual(periodo({ fecha_creacion: "2023-07-07", fecha_cierre: "2025-05-26" }, 2025).fin, ["05", "26"]);
});

test("paquete completo de 7 páginas (3 años) con y sin firmas", async () => {
  const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
  for (const anio of [2023, 2024, 2025]) {
    const { datos } = validar(v2({ anio }));
    const doc = await paquete(datos, anio, pdf(`f1120-${anio}.pdf`), pdf("f5472-2023.pdf"), PREPARADOR, { firmaPreparadora: anio === 2025 ? png : undefined, fechaGeneracion: "12/12/2026" });
    assert.equal(doc.getPageCount(), 7, "año " + anio);
  }
  const sinFirma = validar(v1()).datos; // enlace antiguo: sin firma del dueño
  assert.equal((await paquete(sinFirma, 2023, pdf("f1120-2023.pdf"), pdf("f5472-2023.pdf"))).getPageCount(), 7);
  const d1120 = await pdf1120(validar(v2({ primera_vez: true })).datos, 2025, pdf("f1120-2025.pdf"), PREPARADOR, {});
  assert.ok(d1120.getPageCount() >= 1);
});
