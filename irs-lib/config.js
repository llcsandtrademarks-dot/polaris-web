// Valores configurables del generador (generar-irs.html). Respuestas de Yadira y decisiones de Samir del 12 dic 2026.
export const FAX_IRS = "855-887-7737";                 // IRS, instrucciones del 5472 (Rev. dic 2024): fax para DE extranjeras
export const ATRASADOS = [2023, 2024, 2025];            // todos fuera de plazo a dic 2026
// Preparadora: datos que constan impresos en sus declaraciones y que Samir indica que estan publicados en la web.
export const PREPARADOR = {
  nombre: "Yadira Chavez Ochoa", ptin: "P03407206", empresa: "WY FAMILY LLC", ein_empresa: "36-5101264",
  direccion: "3780 Pine Forest Rd Macon GA 31206", telefono: "(478) 262-2316", correo: "contacto@proyecto-polaris.com",
};
export const IRS_DESTINO = { nombre: "Internal Revenue Service", linea2: "M/S 6112 – Attn: PIN Unit", linea3: "Ogden, UT 84201" };

// Actividad -> descripción en inglés (línea 1d del 5472) y código NAICS (instrucciones del Form 1120; el 454110 ya no existe).
// Claves = valores del desplegable de declaracion-irs.html. Deben coincidir con ACTIVIDADES de polaris-api/irs/irs-formulario.mjs.
// «otros_profesionales»: la descripción la escribe el cliente (obligatoria).
export const ACTIVIDADES = {
  ecommerce:           { en: "E-COMMERCE", naics: "459990" },
  marketing:           { en: "DIGITAL MARKETING AND ADVERTISING", naics: "541800" },
  software_medida:     { en: "CUSTOM SOFTWARE AND WEB DEVELOPMENT", naics: "541511" },
  saas:                { en: "SOFTWARE SALES AND SUBSCRIPTIONS (SAAS)", naics: "513210" },
  diseno:              { en: "GRAPHIC DESIGN", naics: "541400" },
  consultoria:         { en: "BUSINESS CONSULTING", naics: "541600" },
  contenido:           { en: "CONTENT CREATION", naics: "516210" },
  artista:             { en: "INDEPENDENT ARTIST, WRITER OR CREATOR", naics: "711510" },
  asistencia:          { en: "VIRTUAL ASSISTANCE AND ADMINISTRATIVE SERVICES", naics: "561410" },
  cursos:              { en: "ONLINE COURSES AND EDUCATION", naics: "611000" },
  mayoreo:             { en: "WHOLESALE, IMPORT AND EXPORT", naics: "423990" },
  agente_comision:     { en: "COMMISSION SALES AGENT", naics: "425120" },
  dispatch:            { en: "FREIGHT DISPATCH SERVICES", naics: "488510" },
  trucking:            { en: "FREIGHT TRUCKING", naics: "484120" },
  renta:               { en: "REAL ESTATE RENTAL", naics: "531110" },
  otros_profesionales: { en: null, naics: "541990" },
};
export const NAICS_VALIDOS = Object.values(ACTIVIDADES).map((a) => a.naics);
// Compatibilidad con los enlaces ANTIGUOS (formato v1, anteriores al 12-dic-2026): traían la descripción en inglés
// (ecommerce, marketing, software, contenido, asistencia, otra) y el NAICS 454110 para todas. Equivalencias:
//   ecommerce -> 459990, marketing -> 541800, software -> 541511, contenido -> 516210, asistencia -> 561410, otra -> 541990.
export const NAICS_ENLACES_ANTIGUOS = {
  "E-COMMERCE": "459990", "DIGITAL MARKETING": "541800", "SOFTWARE AND WEB DEVELOPMENT": "541511",
  "CONTENT CREATION": "516210", "VIRTUAL ASSISTANCE": "561410",
};
export const NAICS_OTRA_ACTIVIDAD = "541990";

// Líneas 1n y 1o del 5472. Tabla del último mensaje de Yadira (12-dic-2026): 1n = país donde el dueño declara sus impuestos como
// residente; 1o = país donde el dueño vive y trabaja. Valores admitidos en las dos: "pais_fiscal" | "pais_residencia" | "US".
// - 1n: la etiqueta impresa habla de la corporación declarante (la LLC); hasta la versión anterior salía US.
// - 1o: en un mensaje anterior Yadira dijo «dejen US en la línea 1o»; el último pone el país donde vive. Para volver a US,
//   poner LINEA_1O = "US".
export const LINEA_1N = "pais_fiscal";
export const LINEA_1O = "pais_residencia";

// Posiciones (pt, origen abajo-izquierda) en la página 1 del 1120, verificadas por render sobre los PDFs oficiales:
// cli = caja de la firma del dueño [x, y, ancho, alto], fcli = fecha junto a ella, pre/fpre = firma y fecha de la preparadora.
// La del 2024 es igual que la del 2023.
// pre = recuadros posibles para la firma de la preparadora (la celda impresa mide 24 pt de alto): a la derecha del rótulo
// «Preparer's signature», a toda la altura, o debajo de él, a todo el ancho. Se usa el que deje la imagen más grande.
const POS_2023 = { cli: [78, 110, 180, 19], fcli: [270, 113], pre: [[308, 72.3, 79.5, 23], [240, 72.3, 147, 14.7]], fpre: [398, 77] };
export const POS_FIRMAS = {
  2023: POS_2023, 2024: POS_2023,
  2025: { cli: [78, 92, 180, 13], fcli: [270, 95], pre: [[308, 54.3, 79.5, 23], [240, 54.3, 147, 14.7]], fpre: [398, 61] },
};

// Códigos de país del IRS (https://www.irs.gov/e-file-providers/country-codes, revisada 16-sep-2026) -> nombre en inglés.
// Son los 32 del desplegable de declaracion-irs.html. Deben coincidir con PAISES_IRS de polaris-api/irs/irs-formulario.mjs.
// Los campos de código del 5472 llevan el código; el texto libre (direcciones) lleva el nombre.
export const PAISES_IRS = {
  SP: "Spain", DR: "Dominican Republic", MX: "Mexico", CO: "Colombia", AR: "Argentina", CI: "Chile", PE: "Peru",
  EC: "Ecuador", VE: "Venezuela", BL: "Bolivia", PA: "Paraguay", UY: "Uruguay", CS: "Costa Rica", PM: "Panama",
  GT: "Guatemala", HO: "Honduras", ES: "El Salvador", NU: "Nicaragua", CU: "Cuba", BR: "Brazil", IT: "Italy",
  PO: "Portugal", FR: "France", GM: "Germany", UK: "United Kingdom", EI: "Ireland", NL: "Netherlands", BE: "Belgium",
  SZ: "Switzerland", CA: "Canada", EK: "Equatorial Guinea", AN: "Andorra",
};
/** Nombre del país para texto libre: si es un código de la tabla, su nombre; si no (p. ej. ya es un nombre), tal cual. */
export const nombrePais = (v) => (Object.prototype.hasOwnProperty.call(PAISES_IRS, v) ? PAISES_IRS[v] : v);
