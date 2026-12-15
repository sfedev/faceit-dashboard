// Cifrado de la página: AES-256-GCM con clave PBKDF2-SHA256. Mismo formato que descifra el navegador con WebCrypto:
// ciphertext || tag(16 B), IV de 12 B aleatorio por build, sal fija (permite "recordar" la clave entre builds).
import crypto from 'crypto';

export const ITERATIONS = 600000;
export const SALT = crypto.createHash('sha256').update('faceit-dashboard-v1').digest().subarray(0, 16);

export const deriveKey = (password, iterations = ITERATIONS) => crypto.pbkdf2Sync(password, SALT, iterations, 32, 'sha256');

export function encrypt(plain, password, iterations = ITERATIONS) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', deriveKey(password, iterations), iv);
  return { iv, ct: Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]) };
}

export function decrypt({ iv, ct }, password, iterations = ITERATIONS) {
  const d = crypto.createDecipheriv('aes-256-gcm', deriveKey(password, iterations), iv);
  d.setAuthTag(ct.subarray(ct.length - 16));
  return Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);   // lanza si la contraseña es incorrecta
}
