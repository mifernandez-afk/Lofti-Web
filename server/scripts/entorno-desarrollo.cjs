/* Precarga del script `npm run dev`, y solo de él.
 *
 * lib/config.js ya no acepta que NODE_ENV falte: una omisión arrancaba el
 * servidor en desarrollo, con la cookie sin secure y un secreto de sesión
 * escrito en el código. Pero exigirla a secas rompe `npm run dev` para quien
 * clona el repositorio y no exporta nada, y en Windows el prefijo
 * `NODE_ENV=development node ...` de los scripts de npm no funciona, porque
 * los ejecuta cmd.exe y no un intérprete POSIX.
 *
 * Node carga este fichero con --require antes del módulo principal, en
 * cualquier sistema operativo. No pisa un valor existente: si alguien exporta
 * NODE_ENV=staging y luego lanza `npm run dev`, manda lo que exportó.
 *
 * `npm start` NO lo carga: en producción la variable la pone quien despliega,
 * y si falta, el servidor tiene que negarse a arrancar.
 */
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'development';
