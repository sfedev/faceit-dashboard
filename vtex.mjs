// Parser mínimo de .vtex_c (Source 2): cabecera + localización de los datos de píxeles.
export function parseVtex(b) {
  const fileSize = b.readUInt32LE(0), blkOff = b.readUInt32LE(8), blkCnt = b.readUInt32LE(12);
  let p = 8 + blkOff, data = null;
  for (let i = 0; i < blkCnt; i++) {
    const type = b.toString('ascii', p, p + 4), off = p + 4 + b.readUInt32LE(p + 4), size = b.readUInt32LE(p + 8);
    if (type === 'DATA') data = { off, size };
    p += 12;
  }
  if (!data) throw new Error('Sin bloque DATA');
  const o = data.off;
  const h = { version: b.readUInt16LE(o), flags: b.readUInt16LE(o + 2), width: b.readUInt16LE(o + 20), height: b.readUInt16LE(o + 22), depth: b.readUInt16LE(o + 24), format: b[o + 26], mips: b[o + 27], pixelOffset: fileSize, extra: [] };
  const exOff = b.readUInt32LE(o + 32), exCnt = b.readUInt32LE(o + 36);
  for (let i = 0; i < exCnt; i++) {
    const e = o + 32 + exOff + i * 12;
    const type = b.readUInt32LE(e), off = e + 4 + b.readUInt32LE(e + 4), size = b.readUInt32LE(e + 8);
    h.extra.push({ type, off, size, bytes: b.subarray(off, off + size) });
  }
  return h;
}
