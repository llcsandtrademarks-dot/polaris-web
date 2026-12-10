// Valores configurables. Los marcados PENDIENTE dependen de la respuesta de Yadira (correos del 11 dic 2026).
export const FAX_IRS = "855-887-7737";                 // IRS, instrucciones del 5472 (Rev. dic 2024): fax para DE extranjeras
export const ATRASADOS = [2023, 2024, 2025];            // todos fuera de plazo a dic 2026
export const NAICS_POR_DEFECTO = "454110";              // e-commerce (visto en sus PDFs). PENDIENTE: tabla de Yadira por actividad
// Preparadora: datos que constan impresos en sus declaraciones y que Samir indica que estan publicados en la web.
export const PREPARADOR = {
  nombre: "Yadira Chavez Ochoa", ptin: "P03407206", empresa: "WY FAMILY LLC", ein_empresa: "36-5101264",
  direccion: "3780 Pine Forest Rd Macon GA 31206", telefono: "(478) 262-2316",
};
// Códigos de país del IRS (https://www.irs.gov/e-file-providers/country-codes, revisada 16-sep-2026) -> nombre en inglés.
// Son los 32 del desplegable de declaracion-irs.html. Deben coincidir con PAISES de polaris-api/irs/irs-formulario.mjs.
// Los campos de código del 5472 llevan el código; el texto libre (carta de causa razonable, direcciones) lleva el nombre.
export const PAISES_IRS = {
  SP: "Spain", DR: "Dominican Republic", MX: "Mexico", CO: "Colombia", AR: "Argentina", CI: "Chile", PE: "Peru",
  EC: "Ecuador", VE: "Venezuela", BL: "Bolivia", PA: "Paraguay", UY: "Uruguay", CS: "Costa Rica", PM: "Panama",
  GT: "Guatemala", HO: "Honduras", ES: "El Salvador", NU: "Nicaragua", CU: "Cuba", BR: "Brazil", IT: "Italy",
  PO: "Portugal", FR: "France", GM: "Germany", UK: "United Kingdom", EI: "Ireland", NL: "Netherlands", BE: "Belgium",
  SZ: "Switzerland", CA: "Canada", EK: "Equatorial Guinea", AN: "Andorra",
};
/** Nombre del país para texto libre: si es un código de la tabla, su nombre; si no (p. ej. ya es un nombre), tal cual. */
export const nombrePais = (v) => (Object.prototype.hasOwnProperty.call(PAISES_IRS, v) ? PAISES_IRS[v] : v);
