# Control Event v6.1 — Donación a Compra pendiente (09/12/2026)

Base: versión completa del 09/12/2026 con corrección de TK12.

Al marcar «Pasar a compras» encima de Eliminar en Donaciones, el botón pasa a «Traspasar». La operación requiere confirmación y un único PUT al registro existente en ce_compras. No se elimina ni se duplica la fila.

- DONADO TIENDA: tienda de compra = identificador T: de donorRef, cuando existe.
- DONADO SOCIO / DONADO OTROS: tienda de compra sin informar.
- Siempre ticketDonacion vacío, que CE muestra como Pte.Compra u otros gastos.
- Conserva evento, producto, unidades, precio y responsable.
- Vacía el donante en la compra.
- Si el evento está finalizado o la petición falla, la operación no se confirma.
- El botón Eliminar sigue siendo eliminación normal si no está marcada la casilla.

Archivos: public/index.html y public/app/features/convertir-donacion-compra-20261209.js.

Pruebas: node --check; cinco casos sintéticos con tipos de donación y respuesta del servidor simulada. Sin ejecución contra Supabase ni navegador real.

Despliegue: copiar parche al repositorio GitHub Desktop (rama main), revisar cambios y ausencia de .env, Commit y Push. Vercel actualizará cuando su integración GitHub esté activa.
