/**
 * Pone la contraseña de una cuenta de la base de datos local.
 *
 * Solo para la máquina de quien desarrolla. Las cuentas de prueba se crearon
 * desde scripts, sin contraseña que nadie conozca, y hace falta una para
 * poder entrar por la pantalla como entra cualquiera.
 *
 * La contraseña se teclea aquí y no se escribe en ninguna parte: ni en el
 * repositorio, ni en el historial del terminal, ni en un registro. Lo que se
 * guarda es el hash de bcrypt, igual que en el registro normal.
 *
 *   node scripts/clave-local.mjs <correo>
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import readline from 'node:readline';

const email = String(process.argv[2] || '').trim().toLowerCase();
if (!email) {
  console.error('Falta el correo. Uso: node scripts/clave-local.mjs <correo>');
  process.exit(1);
}

const prisma = new PrismaClient();
const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true } });
if (!user) {
  console.error('No hay ninguna cuenta con ese correo en esta base de datos.');
  process.exit(1);
}

/* Una sola interfaz para las dos preguntas: si se crea una por pregunta, la
   primera se traga toda la entrada y la segunda se queda esperando. */
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });

async function pedirClaves() {
  /* Sin terminal —la entrada viene de una tubería, que es como se prueba
     esto— `rl.question` no vuelve a llamar después de la primera respuesta.
     Ahí se leen las dos líneas de corrido. Tampoco hay eco que apagar. */
  if (!process.stdin.isTTY) {
    const lineas = [];
    for await (const linea of rl) { lineas.push(linea); if (lineas.length === 2) break; }
    return [lineas[0] || '', lineas[1] || ''];
  }
  let pidiendo = '';
  const escribir = rl._writeToOutput.bind(rl);
  rl._writeToOutput = (s) => { if (s === pidiendo) escribir(s); };
  const pedir = (texto) => {
    pidiendo = texto;
    return new Promise((resolve) => rl.question(texto, (v) => { process.stdout.write('\n'); resolve(v); }));
  };
  return [await pedir(`Contraseña nueva para ${user.name}: `), await pedir('Repítela: ')];
}

function salir(codigo, mensaje) {
  rl.close();
  if (mensaje) (codigo ? console.error : console.log)(mensaje);
  process.exit(codigo);
}

const [clave, repetida] = await pedirClaves();
if (clave.length < 8) salir(1, 'Demasiado corta: el servidor pide ocho caracteres como mínimo.');
if (clave !== repetida) salir(1, 'No coinciden. No se cambió nada.');

await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(clave, 12) } });
salir(0, 'Listo. Ya puedes entrar en http://localhost:3000/registro.html con ese correo.');
