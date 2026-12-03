# Rendimiento de Control Event v6.1

## Navegador

Medición local en Chromium sin extensiones, con caché fría y dependencias externas bloqueadas. El estado, la sesión y la API bancaria procedían de un servidor sintético. Se usaron 1.500 movimientos y perfiles de 390 × 844 con limitación de CPU ×4, 820 × 1180 con ×2 y 1366 × 900 con ×1. Las cifras se refieren a una navegación por perfil y versión. La duración varió entre ejecuciones del mismo perfil, particularmente en la tableta.

| Indicador | Móvil original → entrega | Tableta original → entrega | Escritorio original → entrega |
|---|---:|---:|---:|
| Carga de página | 29.207 → 9.907 ms | 8.619 → 24.488 ms | 2.596 → 2.507 ms |
| DOM tras la carga | 2.160 → 1.116 elementos | 1.263 → 1.159 elementos | 1.142 → 1.038 elementos |
| Solicitudes al origen hasta la carga | 189 → 178 | 180 → 177 | 179 → 178 |
| Tareas largas hasta la captura | 93 → 16 | 22 → 24 | 6 → 4 |
| Memoria JS usada | 12,28 → 12,16 MB | 13,28 → 10,21 MB | 12,85 → 13,04 MB |
| Apertura del listado del histórico | 86 → 70 ms | 161 → 29 ms | 16 → 34 ms |
| Filas del histórico renderizadas | 60 → 30 | 60 → 30 | 60 → 60 |

Los scripts descargados al arranque pasaron de 4.374.582 a 4.245.380 bytes sin compresión. El diálogo bancario no estaba en el DOM de arranque en ninguno de los tres perfiles de la entrega. El histórico se pudo desplazar en los tres perfiles con datos sintéticos. Se comprobó también que el disparador de ITV cargó sus tres scripts y montó la consola. La simulación del histórico activó el rol y la selección mediante el navegador para aislar el tiempo de render de la autenticación real.

En una ejecución adicional de la variante actualizada previa al ajuste final de login, la tableta abrió la página en 4.608 ms. Esa variación impide atribuir una mejora general de latencia a la actualización con estas muestras. No se midieron INP real, fotogramas durante el desplazamiento, latencias de redes móviles, Safari ni dispositivos físicos. El número de peticiones del flujo completo de login y selección siguió variando según los manejadores heredados. Los cambios de recursos y nodos sí se observaron directamente.

Las imágenes del histórico conservan la carga bajo demanda, la decodificación asíncrona y la deduplicación por evento que ya tenía este ZIP. Las URL originales siguen disponibles en el visor. No se activó un proveedor de miniaturas transformadas. Todavía puede haber una primera consulta de metadatos cuando entra en pantalla un ticket de un evento que aún no está en la caché.

## Zuzu y Vercel

- La prueba funcional de historial y continuidad completó varios turnos sintéticos en aproximadamente 18 ms acumulados en una ejecución local. Es una medición del procesamiento en memoria, sin viajes a Supabase ni Gemini. La comparación de latencia extremo a extremo con producción queda pendiente.
- En la ruta activa se eliminó la lectura bancaria previa automática. En las pruebas de historial, seguimiento, identidad y meteorología no hubo lecturas bancarias. El informe integral con permisos hizo una. La identidad se resolvió a partir de la sesión sin cargar el estado completo.
- El bootstrap de Vercel se resuelve en una ruta estática. Supabase reutiliza su cliente en la instancia activa y habilita lecturas paralelas para el estado ligero y el estado por evento. El informe integral y la crónica consultan gestión por evento cuando el ámbito está resuelto. Las consultas globales de catálogo e historial siguen usando la base existente.
- Las medidas del navegador, el tiempo de pared de la API y Fluid Active CPU de Vercel son indicadores distintos. No se dispone de métricas de producción de Fluid Active CPU. Los cambios eliminan operaciones concretas en el código y en pruebas sintéticas. Queda por medir el consumo de la función desplegada y su variación con tráfico real.
