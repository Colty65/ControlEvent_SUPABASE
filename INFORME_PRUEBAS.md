# Pruebas de Control Event v6.1

Se ejecutaron las pruebas en Linux con Node.js 24.22.3. Las pruebas nuevas sustituyen Supabase, Gemini y Open-Meteo por datos y respuestas sintéticos cuando corresponde.

| Caso | Verificación |
|---|---|
| A · Identidad | La ruta HTTP devolvió el nombre y la identificación de una cuenta sintética con cookie firmada. Una petición sin cookie recibió HTTP 401. El cuerpo con identidad y estado sustituidos se ignoró. El cierre de sesión emitió la limpieza de la cookie. |
| B · Historial | El alias sintético resolvió una ficha con registros en dos eventos. Un registro fuera del catálogo de eventos leído quedó excluido. |
| C · Continuidad | El turno siguiente recuperó la misma ficha, enumeró ambos eventos y atendió el seguimiento sobre las aportaciones. |
| D · Cambio de sujeto | «Ahora dime las aportaciones de Colty» y «Sí, las de Colty» cambiaron de ficha sin arrastrar ingresos de la anterior. |
| Ambigüedad | Un alias que coincide con dos fichas pide elegir identificador. Se cubrió también la ausencia de coincidencias y el rechazo de contexto manipulado. |
| E · Informe | En el caso sintético se verificaron ingresos, compras, tickets, donaciones, LG, conciliación, documentación y cinco gráficas. Una lectura bancaria fallida no anuló los otros apartados. Un perfil RO en un evento abierto no pudo consultar Cuadre Banco. |
| F · Narrativa | El contrato de Gemini simulado recibió descripción, comentarios de LG e hitos del evento. La respuesta citó el identificador de su evidencia. La calidad del texto generado por Gemini en producción requiere comprobación adicional. |
| G · Meteorología | La integración simulada resolvió el municipio y la provincia correctos, solicitó la fecha del evento y conservó un valor ausente como «Sin dato». Sin localidad no hizo una consulta externa. |

## Regresiones del ZIP original y de la entrega

Se ejecutaron los comandos `test:*` de `package.json` y los scripts de regresión adicionales de `scripts/`, una vez sobre cada versión. De 223 comandos originales, pasaron 51 y fallaron 172 tanto en la base como en la actualización. El nuevo comando añadió cinco pruebas funcionales y pasó. Los mismos 172 comandos fallaron en ambas ejecuciones. Entre las causas observadas hubo archivos ausentes en el ZIP de partida, aserciones estáticas sobre arquitecturas anteriores y la ausencia de GEMINI_API_KEY para la prueba en vivo del router sombra.

Comprobaciones heredadas que pasaron:

- Compras y mantenimiento de donaciones (`test:compras-donaciones-maintenance`), estado de entrega y apertura del visor (`ce-20261125-donaciones-historico-ux-regression.cjs`).
- Conciliación multievento, aislamiento del movimiento en saldo, impacto cero, asociaciones de ingresos y justificantes del histórico (`test:bank-multievento`, `bank-event-in-saldo-isolation-regression.cjs`, `bank-event-impact-zero-regression.cjs`, `ce-bank-history-global-cpu-regression.cjs`).
- Gráficas y LG del informe integral, pruebas de invariantes de Zuzu y pruebas de roles ZIS (`v6-1-integral-report-regression.cjs`, `v6-1-integral-lg-regression.cjs`, `test:zuzu-invariants`, `test:zis-authorization`).

Se actualizaron tres comprobaciones estáticas que exigían una cadena de versión fija, una llamada directa al lector global de gestión o exactamente 60 filas de histórico en todo dispositivo. Ahora verifican el versionado de recursos, la inyección del lector de gestión y los tamaños de página vigentes. Se conservaron los demás controles de esos scripts.

Los casos anteriores no sustituyen una prueba de integración con cuentas, datos y storage del proyecto. Quedan pendientes el inicio de sesión completo contra las tablas reales, la comprobación contable con los datos del usuario y la validación de textos de Gemini y de previsiones reales de Open-Meteo. Tampoco se verificó un despliegue en Vercel. No se conectó ni escribió en la base de datos del usuario.

## Revisión 2 · Regresión del PDF de conversación

Se reprodujeron las diez preguntas del PDF en orden, con fichas, alias e ingresos sintéticos. Se verificó que el primer «sí» ya devuelve la tabla, que los seguimientos conservan el evento y que «¿Dónde está?» vuelve a mostrarla. La secuencia se resolvió con cero llamadas a Gemini y cero lecturas bancarias.

Se comprobó también que una lista con 54 fichas conserva las 54 aunque el usuario sugiera 35, que una afirmación del usuario no convierte un rango sin verificar en un dato del catálogo y que una consulta FETCH sin VISUALIZE devuelve la tabla cuando se pide expresamente. La prueba del renderizador de exportación comprobó que las 34 filas de la lista sintética aparecen en el HTML que se imprime como PDF.

El comando `npm run test:zuzu-v61-event-sources` ejecuta diez pruebas, cinco de la entrega inicial y cinco de esta revisión. La reproducción usa datos sintéticos. El recuento real del evento depende de sus fichas registradas en Supabase.

## Revisión 3 · Segunda conversación del usuario

Se reprodujeron los diez turnos del segundo PDF mediante peticiones HTTP a la ruta activa de Express. La prueba inicia sesión mediante `/api/login`, conserva la cookie, mantiene el identificador de conversación y reenvía los contextos firmados que devuelve la API. El estado se obtiene mediante la integración Supabase habitual, contra un servidor local que imita sus tablas con datos sintéticos.

La comprobación incluyó el nombre de Zuzu con la errata original, dos maneras de preguntar por la misma persona, una pregunta y una rectificación sobre el identificador de la cuenta autenticada, un historial con dos eventos y un desglose de aportaciones que distingue ingresos pendientes de donaciones. La secuencia ejecutó cero llamadas a Gemini, cero lecturas bancarias y cero escrituras en el servidor sintético.

El comando `npm run test:zuzu-v61-event-sources` ejecuta once pruebas, incluidas las diez de REV2. La prueba nueva cubre la ruta HTTP y datos sintéticos. No se conectó al Supabase real del usuario ni se verificaron los importes o el despliegue de Control Event en su proyecto Vercel.
