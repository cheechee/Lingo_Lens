const canvas = document.getElementById('screen'), ctx = canvas.getContext('2d');
const image = new Image(); let start = null, end = null, finished = false, ready = false;
function rect() { return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), w: Math.abs(start.x - end.x), h: Math.abs(start.y - end.y) }; }
function draw() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(0,0,0,.40)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (start && end) { const { x, y, w, h } = rect(); const sx = image.width / canvas.width, sy = image.height / canvas.height;
    ctx.drawImage(image, x * sx, y * sy, w * sx, h * sy, x, y, w, h); ctx.strokeStyle = '#68e2b2'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }
}
function point(e) { return { x: Math.max(0, Math.min(innerWidth, e.clientX)), y: Math.max(0, Math.min(innerHeight, e.clientY)) }; }
image.onload = () => { ready = true; draw(); }; window.lens.image().then(src => image.src = src);
window.addEventListener('resize', () => { if (ready) draw(); });
canvas.addEventListener('pointerdown', e => { if (!ready || finished || e.button !== 0) return; start = end = point(e); canvas.setPointerCapture(e.pointerId); draw(); });
canvas.addEventListener('pointermove', e => { if (start && !finished) { end = point(e); draw(); } });
canvas.addEventListener('pointerup', e => {
  if (!start || finished) return; end = point(e); const { x, y, w, h } = rect(); if (w < 8 || h < 8) { start = end = null; draw(); return; }
  finished = true; const sx = image.width / canvas.width, sy = image.height / canvas.height;
  const crop = document.createElement('canvas'); crop.width = Math.round(w * sx); crop.height = Math.round(h * sy);
  crop.getContext('2d').drawImage(image, x * sx, y * sy, w * sx, h * sy, 0, 0, crop.width, crop.height);
  window.lens.ocr(crop.toDataURL('image/png')).catch(() => { finished = false; });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') window.lens.cancel(); });
