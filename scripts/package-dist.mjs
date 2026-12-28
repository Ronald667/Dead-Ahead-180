import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const distDir = path.resolve(process.cwd(), 'dist');
const outDir = path.resolve(process.cwd(), 'dist-package');
const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
const zipName = `${pkg.name || 'app'}-v${pkg.version || '1.0.0'}.zip`;
const outPath = path.join(outDir, zipName);

if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ directory not found. Run "npm run build" first.');
  process.exit(1);
}

const requiredFiles = [
  'index.html',
  'manifest.json',
  'offline.html',
  'sw.js',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-192x192.png',
  'pwa-maskable-512x512.png',
  'apple-touch-icon.png',
  'screenshots/desktop-wide.png',
  'screenshots/mobile-narrow.png',
  'assets/aistudio/1796723202914_b6fc4335.jpg',
  'assets/aistudio/1798081744042_74b2b86d.jpg',
];

for (const rel of requiredFiles) {
  if (!fs.existsSync(path.join(distDir, rel))) {
    console.error(`Error: Missing required packaged file in dist/: ${rel}`);
    process.exit(1);
  }
}

// Validate manifest.json structure for PWABuilder compatibility
const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8'));
for (const field of ['id', 'name', 'short_name', 'start_url', 'scope', 'display', 'icons', 'screenshots']) {
  if (!manifest[field]) {
    console.error(`Error: manifest.json missing required PWABuilder field: ${field}`);
    process.exit(1);
  }
}
if (manifest.short_name.length > 12) {
  console.error(`Error: manifest.json short_name exceeds 12 chars: ${manifest.short_name}`);
  process.exit(1);
}
const hasAnyIcon = manifest.icons.some((i) => i.purpose === 'any' && i.sizes === '512x512');
const hasMaskableIcon = manifest.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512');
if (!hasAnyIcon || !hasMaskableIcon) {
  console.error('Error: manifest.json must include separate 512x512 any and maskable icons.');
  process.exit(1);
}

function collectFiles(dir, baseDir) {
  const entries = fs.readdirSync(dir, {withFileTypes: true});
  const list = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      list.push(...collectFiles(full, baseDir));
    } else if (entry.isFile()) {
      list.push({
        full,
        rel: path.relative(baseDir, full).split(path.sep).join('/'),
      });
    }
  }
  return list;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.full);
    const compressed = zlib.deflateRawSync(raw, {level: 9});
    const nameBuf = Buffer.from(file.rel, 'utf8');
    const crc = crc32(raw);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralBuf.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, endRecord]);
}

fs.mkdirSync(outDir, {recursive: true});
const files = collectFiles(distDir, distDir);
const zipBuffer = buildZip(files);
fs.writeFileSync(outPath, zipBuffer);

console.log(`Packaged ${files.length} files into ${path.relative(process.cwd(), outPath)} (${(zipBuffer.length / 1024).toFixed(1)} KB)`);
