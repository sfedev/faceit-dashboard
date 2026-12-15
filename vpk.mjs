// Lector mínimo de VPK v2 (Source 2) para extraer ficheros del CS2 instalado. Sin dependencias.
import fs from 'fs';
import path from 'path';

export function openVpk(dirPath) {
  const buf = fs.readFileSync(dirPath);
  if (buf.readUInt32LE(0) !== 0x55aa1234) throw new Error('No es un VPK válido');
  const ver = buf.readUInt32LE(4);
  if (ver !== 2) throw new Error('Versión VPK no soportada: ' + ver);
  const treeSize = buf.readUInt32LE(8);
  const hdr = 28, treeEnd = hdr + treeSize, dataOffset = treeEnd;
  let p = hdr;
  const str = () => { const s = p; while (buf[p] !== 0) p++; const r = buf.toString('utf8', s, p); p++; return r; };
  const entries = new Map();
  for (;;) {
    const ext = str(); if (!ext) break;
    for (;;) {
      const dir = str(); if (!dir) break;
      for (;;) {
        const name = str(); if (!name) break;
        const crc = buf.readUInt32LE(p); p += 4;
        const preloadBytes = buf.readUInt16LE(p); p += 2;
        const archive = buf.readUInt16LE(p); p += 2;
        const offset = buf.readUInt32LE(p); p += 4;
        const length = buf.readUInt32LE(p); p += 4;
        p += 2; // terminador 0xFFFF
        const preload = buf.subarray(p, p + preloadBytes); p += preloadBytes;
        const full = (dir === ' ' ? '' : dir + '/') + (name === ' ' ? '' : name) + (ext === ' ' ? '' : '.' + ext);
        entries.set(full, { crc, archive, offset, length, preload });
      }
    }
  }
  const base = dirPath.replace(/_dir\.vpk$/i, '');
  const read = e => {
    const parts = [e.preload];
    if (e.length) {
      if (e.archive === 0x7fff) parts.push(buf.subarray(dataOffset + e.offset, dataOffset + e.offset + e.length));
      else {
        const fd = fs.openSync(`${base}_${String(e.archive).padStart(3, '0')}.vpk`, 'r');
        const b = Buffer.alloc(e.length); fs.readSync(fd, b, 0, e.length, e.offset); fs.closeSync(fd); parts.push(b);
      }
    }
    return Buffer.concat(parts);
  };
  return { entries, read: name => { const e = entries.get(name); if (!e) throw new Error('No existe ' + name); return read(e); } };
}
