// Piets Client Hub - the signal field: a quiet grid of dots with slow ripples, behind everything.
// Light on purpose: about 30 pictures a second, stops when the tab is hidden, a still picture for reduced motion or slow screens.
const cv = document.getElementById('field');
if (cv) {
  const ctx = cv.getContext('2d');
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, dpr = 1, gap = 34, small = false, raf = 0, last = 0, slow = 0, stopped = false;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5); w = innerWidth; h = innerHeight; small = w < 640; gap = small ? 34 : 36;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(performance.now());
  }
  function draw(now) {
    const t = now / 1000; ctx.clearRect(0, 0, w, h);
    const ax = w * (0.5 + 0.34 * Math.sin(t * 0.11)), ay = h * (0.3 + 0.2 * Math.cos(t * 0.09));   // where the signal comes from; it drifts
    for (let y = gap / 2; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) {
        const d = Math.hypot(x - ax, y - ay);
        const wave = 0.5 + 0.5 * Math.sin(d / 46 - t * 1.25);
        const fade = Math.max(0, 1 - d / (Math.max(w, h) * 0.9));
        // quieter on phones, where small white text sits right on the field: a dot must never read like a full stop
        const a = (small ? 0.05 : 0.08) + (small ? 0.2 : 0.36) * wave * wave * fade, r = (small ? 0.9 : 1.1) + (small ? 1.0 : 1.5) * wave * fade;
        ctx.fillStyle = `rgba(190,240,255,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      }
    }
  }
  function frame(now) {
    raf = 0; if (stopped || document.hidden) return;
    if (now - last >= 32) {
      const t0 = performance.now(); draw(now); const cost = performance.now() - t0;
      slow = cost > 14 ? slow + 1 : Math.max(0, slow - 1); last = now;
      if (slow > 40) { stopped = true; return; }                                                  // slow screen: keep the last still picture
    }
    raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && !still && !stopped && !document.hidden) raf = requestAnimationFrame(frame); };
  addEventListener('resize', () => { size(); kick(); });
  document.addEventListener('visibilitychange', kick);
  size(); kick();
}
