// Generate platform icons / splash screens from the SoundIsland logo.
// Usage: npm install --no-save sharp && node scripts/apply-logo-icons.js [exe|android|all]
//   exe     -> build/icon.png (electron-builder) + assets/icon.png (window icon)
//   android -> overwrite Capacitor ic_launcher*.png / splash.png in place,
//              keeping each file's original pixel size
const fs = require('fs');
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  console.error('sharp is required: npm install --no-save sharp');
  process.exit(1);
}
const mode = process.argv[2] || 'all';
const BG = { r: 11, g: 14, b: 19, alpha: 1 }; // #0B0E13, matches logo background

async function png(src, w, h, out, fit) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(src, { density: 384 })
    .resize(w, h, { fit: fit || 'cover', background: BG })
    .png().toFile(out);
  console.log(out, w + 'x' + h);
}

// Adaptive-icon foreground: logo at 72% on the logo background colour,
// so the launcher mask never crops the artwork.
async function foreground(w, h, out) {
  const inner = Math.round(Math.min(w, h) * 0.72);
  const buf = await sharp('assets/logo.svg', { density: 384 })
    .resize(inner, inner).png().toBuffer();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 4, background: BG } })
    .composite([{ input: buf, gravity: 'center' }]).png().toFile(out);
  console.log(out, w + 'x' + h, 'foreground');
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

(async () => {
  if (mode === 'exe' || mode === 'all') {
    await png('assets/logo.svg', 1024, 1024, 'build/icon.png');
    await png('assets/logo.svg', 512, 512, 'assets/icon.png');
  }
  if (mode === 'android' || mode === 'all') {
    const res = 'android/app/src/main/res';
    if (!fs.existsSync(res)) throw new Error(res + ' not found; run cap add android first');
    let icons = 0, splashes = 0;
    for (const file of walk(res)) {
      const base = path.basename(file);
      if (/^ic_launcher.*\.png$/.test(base)) {
        const m = await sharp(file).metadata();
        if (base.includes('foreground')) await foreground(m.width, m.height, file);
        else await png('assets/logo.svg', m.width, m.height, file);
        icons++;
      } else if (base === 'splash.png') {
        const m = await sharp(file).metadata();
        await png('assets/splash.svg', m.width, m.height, file, 'contain');
        splashes++;
      }
    }
    const bg = path.join(res, 'values/ic_launcher_background.xml');
    if (fs.existsSync(bg)) {
      fs.writeFileSync(bg, fs.readFileSync(bg, 'utf8').replace(/#[0-9A-Fa-f]{6,8}/, '#0B0E13'));
      console.log(bg, '-> #0B0E13');
    }
    console.log('android icons=' + icons + ' splashes=' + splashes);
    if (!icons) throw new Error('no ic_launcher*.png found under ' + res);
  }
})().catch((e) => { console.error(e); process.exit(1); });
