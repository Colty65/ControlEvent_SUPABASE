# Control Event v6.1 — Donaciones pendientes: actualización visual y de caché

## Cambios realizados
- El archivo `public/index.html` incorpora una nueva versión de la URL del script de agrupación para evitar reutilizar la copia antigua de agosto.
- El renderer de grupos marca también el fondo y el borde de las donaciones con entregas pendientes, con texto e importe rojos.
- Si una agrupación de donaciones contiene una línea Supuesta, Comprometida o sin situación de entrega, se considera pendiente. Todas Entregadas -> negro.
- Se añade comprobación de grupo precalculada una sola vez por render para recuperar el indicador aunque haya filas heredadas.
- No se cambia Supabase, el cálculo de importes, ni la lógica de Zuzu.

## Limitaciones y pruebas pendientes
- Verificación real en navegador y producción; no es posible confirmar el estado exacto de cada donación sin acceso a los datos del usuario.
- El PDF de conversación de Zuzu entregado se creó a las 22:35:45 del 02/12/2026, por lo que no certifica el funcionamiento de un despliegue posterior. Para diagnóstico de Zuzu, enviar nuevo diálogo y traza producidos DESPUÉS de verificar el commit de producción.
- No contiene `.env` con credenciales, y no deben subirse esos secretos a GitHub.

## Despliegue
1. Copiar todo el contenido del ZIP sobre la carpeta limpia del repositorio Git (nunca copiar `.git` ni secretos).
2. Verificar los cambios en GitHub Desktop, commit y push a main.
3. Confirmar despliegue Ready en Vercel.
4. Recargar con Ctrl+F5 y verificar un donante mixto y otro con todo entregado.
