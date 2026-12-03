# Control Event v6.1 · Zuzu y rendimiento

La actualización parte del ZIP de Control Event del 2 de diciembre de 2026. La raíz del paquete contiene la aplicación, la configuración de Vercel, el archivo de dependencias bloqueadas, las pruebas y los informes.

## Zuzu

- La ruta activa `/api/event-ai/analyze-vnext` comprueba una cookie firmada emitida al iniciar sesión. Usa la identidad de la cuenta autenticada y valida que el contexto proceda de un turno de esa cuenta. Al cerrar sesión se limpia la cookie. La sesión dura ocho horas.
- El historial de colaboradores resuelve identificadores, nombre, nombre de uso y alias activos. Un alias ambiguo exige elegir ficha. Las aportaciones y donaciones se agrupan por evento usando el dossier existente. El seguimiento conserva el identificador de la ficha y el ámbito. Un nombre nuevo sustituye al sujeto anterior.
- El Cuadre Banco se consulta para peticiones bancarias explícitas o informes integrales. Los perfiles RO solo acceden a Cuadre Banco en eventos finalizados. El informe entrega los bloques disponibles y explica la ausencia de conciliación o gestión.
- Para una crónica, Zuzu consulta la descripción, los objetivos registrados, LG, notas e hitos y los pasa a la fase de síntesis de Gemini. Si el proveedor falla, muestra la descripción registrada y explica el fallo. Las crónicas se acotan a 40 LG y 40 hitos.
- La previsión usa Open-Meteo bajo demanda. La localidad debe figurar en el evento. Si la base de datos no dispone de un campo dedicado, escribe una línea como `Localidad: Mora, Toledo` en la descripción del evento. El proveedor geocodifica coincidencias inequívocas y no rellena valores ausentes.
- El catálogo de eventos conserva el alcance de lectura vigente de Control Event para perfiles GD, RW y RO. El esquema suministrado no define permisos por evento fuera de las reglas específicas de Cuadre Banco. Las fichas con nombres similares siguen separadas y una ficha conjunta se consulta por su propio identificador.

## Rendimiento

- El diálogo bancario monta el DOM al abrirlo. Sus manejadores conservan el orden de instalación de la versión original.
- El histórico reutiliza la ordenación de la misma instantánea, aplica sugerencias de ingresos solo a la página visible y muestra 30 movimientos por página en pantallas pequeñas o táctiles. En escritorio con ratón mantiene 60.
- La consola ITV y sus dos laboratorios descargan sus scripts al abrirse por primera vez. Su botón sigue reservado a GD.
- El arranque tras el login solicita el estado ligero. Las lecturas de arranque simultáneas comparten una petición. La lectura por evento y la actualización bancaria consultan datos vigentes.
- Vercel sirve el bootstrap vacío como estático. Las lecturas de Supabase reutilizan el cliente y las lecturas independientes de arranque y evento se ejecutan en paralelo. Las rutas de estado y Zuzu exponen sus duraciones en `Server-Timing`.

## Despliegue en el proyecto existente

1. Descomprime el ZIP en una carpeta temporal. En GitHub Desktop, crea una rama del repositorio vinculado a Vercel y copia el contenido de la raíz del ZIP en la raíz del repositorio, incluidos los archivos ocultos de configuración. Conserva el directorio `.git` de tu repositorio.
2. En Vercel, conserva el proyecto, la conexión con Supabase y las variables actuales. Usa Node.js 22.x o 24.x. El proyecto se verificó con Node.js 24.22.3. Revisa `.env.example` para conocer las variables admitidas. La firma de sesión usa `SUPABASE_SERVICE_ROLE_KEY` por defecto. Si el proyecto solo dispone de una clave pública de Supabase, configura `CONTROLEVENT_SESSION_SECRET` con un valor privado aleatorio.
3. Ejecuta `npm ci` y `npm run test:zuzu-v61-event-sources`. Publica la rama desde GitHub Desktop para que Vercel cree su despliegue de prueba. Entra por el dominio de Vercel y vuelve a iniciar sesión para recibir la cookie nueva.
4. Comprueba en esa rama un evento autorizado con incidencias conocidas y contrasta ingresos, compras, donaciones y conciliación con la versión vigente antes de fusionar. Esta actualización no requiere ejecutar SQL.

Para arrancar con las tablas reales en local, usa `npm run dev:supabase` con tus variables en un `.env` local. El ZIP incluye únicamente la plantilla.
