# Alta de un prescriptor/afiliado nuevo

Proceso manual (no hay UI de administración — con pocos prescriptores no se justifica).

El enlace con `?presc=CODIGO` registra los leads y genera la comisión por sí solo. **No hace falta cupón ni Promotion Code en Stripe**: solo se crean si ese prescriptor ofrece descuento a su audiencia.

1. **Negociar condiciones.** Samir/Yadira acuerdan con el creador de contenido el % de comisión que Polaris le paga y, si lo hay, el % de descuento al cliente. Es una decisión de negocio, fuera de cualquier sistema.

2. **Crear la fila en Notion → base "Prescriptores".**
   - Nombre
   - Email
   - Código corto — de 2 a 30 caracteres: letras sin acentos, números, `-` o `_` (ej. `MARIA10`). Da igual mayúsculas o minúsculas
   - % comisión — el % que Polaris paga al creador (no el % de descuento al cliente)
   - Fecha de alta

3. **Opcional, solo si tiene descuento: crear el Coupon + Promotion Code en Stripe.** En el dashboard de Stripe, crear un Coupon con el % de descuento acordado y un Promotion Code con el mismo texto que el "Código corto" (en este caso, solo letras y números). El % de descuento al cliente vive solo en Stripe — Notion nunca lo duplica. Sin descuento, salta este paso.

4. **Generar el token del portal.** Pídeselo a Claude Code o genéralo con cualquier generador de strings aleatorios seguro (largo, no adivinable — mismo criterio que los tokens de factura). Pégalo en el campo "Token del portal" de la fila creada en el paso 2.

5. **Compartir con el creador dos enlaces:**
   - `https://proyecto-polaris.com/precios-llc.html?presc=MARIA10` — para que lo difunda entre su audiencia
   - `https://proyecto-polaris.com/prescriptor.html?token=xxx` — su portal privado de comisiones (de solo lectura, sin login)

## Cuándo hay comisión

- Solo por la **primera compra** de cada cliente nuevo (una por email). Nada por renovaciones, mensualidades, compras posteriores ni cobros personalizados.
- El navegador del cliente recuerda el código 30 días.
- Con tarjeta se registra al pagar. Por transferencia, al confirmarse el pago (aviso de Mercury o al enviar la factura).
- La fila aparece en Notion → base "Comisiones" como `Pendiente`, con "Comisión calculada".

## Cómo se confirma y se marca como pagada

"Comisión confirmada" se rellena a mano en la fila: es el importe que ve el prescriptor en su portal.

Cuando Samir/Yadira pagan una comisión, cambian a mano el campo "Estado" de la fila de `Pendiente` a `Pagada`. El portal del prescriptor lo lee en vivo — no hace falta ninguna otra acción.

## Qué NO es esto

Este programa es independiente del programa de referidos de clientes ($10, `referidos.html`, parámetro `?ref=`). No lo toques al tocar esto ni viceversa.
