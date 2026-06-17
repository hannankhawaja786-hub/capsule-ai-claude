// generate-icons.js
// Run: node generate-icons.js
// Requires: npm install canvas

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function createIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#6366f1');
  grad.addColorStop(1, '#8b5cf6');

  // Rounded rect background
  const r = size * 0.22;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(size - r, 0);
  ctx.quadraticCurveTo(size, 0, size, r);
  ctx.lineTo(size, size - r);
  ctx.quadraticCurveTo(size, size, size - r, size);
  ctx.lineTo(r, size);
  ctx.quadraticCurveTo(0, size, 0, size - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Capsule pill shape
  const pw = size * 0.55;
  const ph = size * 0.24;
  const px = (size - pw) / 2;
  const py = (size - ph) / 2;
  const pr = ph / 2;

  ctx.beginPath();
  ctx.moveTo(px + pr, py);
  ctx.lineTo(px + pw - pr, py);
  ctx.arc(px + pw - pr, py + pr, pr, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(px + pr, py + ph);
  ctx.arc(px + pr, py + pr, pr, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();

  // Left half white
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();

  // Right half slightly transparent
  ctx.beginPath();
  ctx.rect(px + pw / 2, py, pw / 2, ph);
  ctx.arc(px + pw - pr, py + pr, pr, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fill();

  // Divider line
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py);
  ctx.lineTo(px + pw / 2, py + ph);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = size * 0.02;
  ctx.stroke();

  return canvas.toBuffer('image/png');
}

const sizes = [16, 48, 128];
const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir);

sizes.forEach(size => {
  const buffer = createIcon(size);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), buffer);
  console.log(`✅ Created icon${size}.png`);
});

console.log('\n🎉 Icons generated! Now load the extension in Chrome.');
