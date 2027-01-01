import { LAKES, LAND, POLE } from '../../data/globeLand';

/**
 * The website's canvas globe (infliq_web/src/features/pulse/Globe.tsx) as one self-contained page for a WebView.
 * Cards differ from the website: each place is a small fan of white-framed photos with a date badge.
 *
 * App -> page: window.globe.setPlaces(list), fly(lat, lng, zoom), zoom(k), reset(), setPaused(bool), setRunning(bool)
 * Page -> app: {type:'ready'} and {type:'tap', keys:[place keys in the tapped group]}
 */
const ENGINE = String.raw`
(function () {
  var RAD = Math.PI / 180, MIN = 1, MAX = 7, START = { lat: 18, lng: 62 };
  var unit = function (lng, lat) { return [Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lng * RAD)]; };
  var inside = function (r, lng, lat) {
    var on = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      var xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) on = !on;
    }
    return on;
  };
  var contains = function (r, lng, lat) { return inside(r, lng, lat) || inside(r, lng + 360, lat); };
  var CAP = POLE.concat([[180, -78.5], [180, -91], [-180, -91]]);
  // Unit vectors every 4 degrees or less, so straight segments follow the curve of the sphere.
  var shape = function (r, box) {
    var v = [];
    r.forEach(function (p, i) {
      var q = r[(i + 1) % r.length], x0 = p[0], y0 = p[1], y1 = q[1];
      var x1 = q[0] - x0 > 180 ? q[0] - 360 : q[0] - x0 < -180 ? q[0] + 360 : q[0];
      var steps = Math.max(1, Math.ceil(Math.hypot((x1 - x0) * Math.cos(((y0 + y1) / 2) * RAD), y1 - y0) / 4));
      for (var s = 0; s < steps; s++) v.push.apply(v, unit(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps));
    });
    return { v: new Float32Array(v), n: v.length / 3, box: box || r };
  };
  var SHAPES = LAND.map(function (r) { return shape(r); }).concat([shape(POLE, CAP)]);
  var WATERS = LAKES.map(function (r) { return shape(r); });
  var DOTS = (function () {
    var v = [], STEP = 2.1;
    var boxes = LAND.map(function (r) {
      var xs = r.map(function (p) { return p[0]; }), ys = r.map(function (p) { return p[1]; });
      return { r: r, x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys) };
    });
    for (var lat = -84; lat < 84; lat += STEP) {
      var n = Math.max(1, Math.round((360 * Math.cos(lat * RAD)) / STEP));
      for (var i = 0; i < n; i++) {
        var lng = -180 + (360 * i) / n;
        var land = lat < -62 ? inside(CAP, lng, lat) : boxes.some(function (b) { return lat >= b.y0 && lat <= b.y1 && ((lng >= b.x0 && lng <= b.x1) || lng + 360 <= b.x1) && contains(b.r, lng, lat); });
        if (land && !LAKES.some(function (r) { return inside(r, lng, lat); })) v.push.apply(v, unit(lng, lat));
      }
    }
    return new Float32Array(v);
  })();
  var GRID = (function () {
    var lines = [];
    var line = function (f) { var a = []; for (var t = 0; t <= 60; t++) a.push.apply(a, f(t / 60)); lines.push(new Float32Array(a)); };
    for (var g1 = -180; g1 < 180; g1 += 30) (function (lng) { line(function (t) { return unit(lng, -80 + 160 * t); }); })(g1);
    for (var g2 = -60; g2 <= 60; g2 += 30) (function (lat) { line(function (t) { return unit(-180 + 360 * t, lat); }); })(g2);
    return lines;
  })();

  var wrap = function (d) { return ((((d + 180) % 360) + 360) % 360) - 180; };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var post = function (m) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.getElementById('c'), g = canvas.getContext('2d');
  var W = 0, H = 0, raf = 0, last = 0, running = true, paused = false, lat = START.lat, lng = START.lng, zoom = MIN, vx = 0, vy = 0, idleAt = 0, fly = null;
  var pointers = new Map(), moved = 0, pinch = 0, lastMove = 0, spots = [], places = [], groups = [], groupedFor = '', pressed = null;
  var images = {};
  var image = function (src) {
    if (!src) return null;
    var im = images[src];
    if (!im) { im = images[src] = new Image(); im.onload = function () { wake(); }; im.src = src; }
    return im.complete && im.naturalWidth ? im : null;
  };
  var radius = function () { return Math.min(W, H) * 0.44 * zoom; };

  // Places whose cards would overlap share one fan. This depends on the zoom only, so groups stay put while the globe turns.
  var CARD = 38;
  var regroup = function () {
    var R = radius(), sig = places.length + ':' + Math.round(Math.log(R) * 8) + ':' + (places.stamp || 0);
    if (sig === groupedFor) return; groupedFor = sig; groups = [];
    places.forEach(function (p) {
      var near = null, best = CARD * 1.12;
      groups.forEach(function (q) { var d = Math.hypot(p.u[0] - q.u[0], p.u[1] - q.u[1], p.u[2] - q.u[2]) * R; if (d < best) { best = d; near = q; } });
      if (near) { near.list.push(p); near.count += p.count; } else groups.push({ u: p.u, lead: p, list: [p], count: p.count });
    });
    groups.forEach(function (q) { var t = []; q.list.forEach(function (p) { p.thumbs.forEach(function (s) { if (t.indexOf(s) < 0) t.push(s); }); }); q.thumbs = t.slice(0, 3); });
  };

  var photo = function (src, w, rot, dx) {
    g.save(); g.translate(dx, 0); g.rotate(rot);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-w / 2, -w / 2, w, w, 7); g.fill(); g.shadowColor = 'transparent';
    var i = w - 5, im = image(src);
    g.beginPath(); g.roundRect(-i / 2, -i / 2, i, i, 5); g.clip();
    if (im) { var k = Math.max(i / im.naturalWidth, i / im.naturalHeight); g.drawImage(im, (-im.naturalWidth * k) / 2, (-im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); }
    else { var f = g.createLinearGradient(-i / 2, -i / 2, i / 2, i / 2); f.addColorStop(0, '#5F03FF'); f.addColorStop(1, '#8D57FF'); g.fillStyle = f; g.fillRect(-i / 2, -i / 2, i, i); }
    g.restore();
  };

  var draw = function (now) {
    var R = radius(), cx = W / 2, cy = H / 2, dpr = Math.min(2, window.devicePixelRatio || 1), i, k, d, x, y, z;
    var sl = Math.sin(lng * RAD), cl = Math.cos(lng * RAD), sp = Math.sin(lat * RAD), cp = Math.cos(lat * RAD);
    // Rotated coordinates: x right, y up, z towards the viewer.
    var X = function (a, i) { return a[i] * cl - a[i + 2] * sl; };
    var D = function (a, i) { return a[i] * sl + a[i + 2] * cl; };
    var Y = function (a, i, d) { return a[i + 1] * cp - d * sp; };
    var Z = function (a, i, d) { return a[i + 1] * sp + d * cp; };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

    var orbit = function (rx, ry, rot, from, to) { g.beginPath(); g.ellipse(cx, cy, R * rx, R * ry, rot, from, to); g.stroke(); };
    g.lineWidth = 1; g.strokeStyle = 'rgba(141,87,255,0.3)';
    if (zoom < 1.4) { orbit(1.13, 0.4, -0.42, Math.PI, Math.PI * 2); orbit(1.1, 0.62, 0.7, Math.PI, Math.PI * 2); }

    var gr = g.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.16);
    gr.addColorStop(0, 'rgba(95,3,255,0.42)'); gr.addColorStop(0.45, 'rgba(141,87,255,0.15)'); gr.addColorStop(1, 'rgba(141,87,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 1.16, 0, 7); g.fill();

    gr = g.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.05, cx, cy, R);
    gr.addColorStop(0, '#2B49D8'); gr.addColorStop(0.45, '#BRAND#'); gr.addColorStop(1, '#060A3C');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();

    g.strokeStyle = 'rgba(255,255,255,0.075)'; g.beginPath();
    GRID.forEach(function (l) { var pen = false; for (var i = 0; i < l.length; i += 3) { var d = D(l, i); if (Z(l, i, d) > 0) { var x = cx + X(l, i) * R, y = cy - Y(l, i, d) * R; if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } else pen = false; } });
    g.stroke();

    var antiLat = -lat, antiLng = wrap(lng + 180);
    // Hidden points slide to the rim. If a shape covers the far pole of the view, the rim itself is added to turn the fill inside out.
    var trace = function (sh) {
      var any = false, i, k, d, x, y;
      for (i = 0; i < sh.n && !any; i++) { k = i * 3; if (Z(sh.v, k, D(sh.v, k)) > 0) any = true; }
      if (!any) return false;
      for (i = 0; i < sh.n; i++) {
        k = i * 3; d = D(sh.v, k); x = X(sh.v, k); y = Y(sh.v, k, d);
        if (Z(sh.v, k, d) < 0) { var m = Math.hypot(x, y) || 1; x /= m; y /= m; }
        if (i) g.lineTo(cx + x * R, cy - y * R); else g.moveTo(cx + x * R, cy - y * R);
      }
      g.closePath();
      if (contains(sh.box, antiLng, antiLat)) { g.moveTo(cx + R, cy); g.arc(cx, cy, R, 0, Math.PI * 2); }
      return true;
    };
    gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gr.addColorStop(0, 'rgba(150,120,255,0.62)'); gr.addColorStop(1, 'rgba(93,37,180,0.5)');
    g.fillStyle = gr;
    SHAPES.forEach(function (sh) { g.beginPath(); if (trace(sh)) g.fill('evenodd'); });
    g.fillStyle = 'rgba(16,24,120,0.9)'; WATERS.forEach(function (sh) { g.beginPath(); if (trace(sh)) g.fill('evenodd'); });

    g.strokeStyle = 'rgba(214,201,255,0.62)'; g.lineWidth = Math.min(1.6, 0.8 + zoom * 0.15); g.lineJoin = 'round'; g.beginPath();
    SHAPES.concat(WATERS).forEach(function (sh) {
      var pen = false;
      for (var i = 0; i <= sh.n; i++) { var k = (i % sh.n) * 3, d = D(sh.v, k); if (Z(sh.v, k, d) > 0) { var x = cx + X(sh.v, k) * R, y = cy - Y(sh.v, k, d) * R; if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; } else pen = false; }
    });
    g.stroke();

    var size = Math.max(1, (R / 300) * 2);
    [[0.04, 0.4, 0.22], [0.4, 0.75, 0.42], [0.75, 1.01, 0.62]].forEach(function (b) {
      g.fillStyle = 'rgba(226,217,255,' + b[2] + ')';
      for (var i = 0; i < DOTS.length; i += 3) { var d = D(DOTS, i), z = Z(DOTS, i, d); if (z > b[0] && z <= b[1]) { var x = cx + X(DOTS, i) * R, y = cy - Y(DOTS, i, d) * R; if (x > -4 && y > -4 && x < W + 4 && y < H + 4) g.fillRect(x - size / 2, y - size / 2, size, size); } }
    });

    gr = g.createRadialGradient(cx - R * 0.34, cy - R * 0.38, R * 0.3, cx - R * 0.12, cy - R * 0.14, R * 1.24);
    gr.addColorStop(0, 'rgba(4,6,40,0)'); gr.addColorStop(0.62, 'rgba(4,6,40,0.12)'); gr.addColorStop(1, 'rgba(4,6,40,0.72)');
    g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.restore();
    g.strokeStyle = 'rgba(190,170,255,0.5)'; g.lineWidth = 1.25; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(141,87,255,0.45)'; g.lineWidth = 1;
    if (zoom < 1.4) { orbit(1.13, 0.4, -0.42, 0, Math.PI); orbit(1.1, 0.62, 0.7, 0, Math.PI); }

    // ---------- photo cards ----------
    regroup(); spots = [];
    var vis = groups.map(function (q) { var d = D(q.u, 0); return { q: q, z: Z(q.u, 0, d), x: cx + X(q.u, 0) * R, y: cy - Y(q.u, 0, d) * R }; })
      .filter(function (m) { return m.z > 0.08 && m.x > -30 && m.y > -30 && m.x < W + 30 && m.y < H + 30; }).sort(function (a, b) { return a.z - b.z; });
    vis.forEach(function (m) {
      var q = m.q, p = q.lead, t = paused || reduced ? 0.45 : Math.abs((now / 2200 + (p.lat + p.lng) / 50) % 1), a = Math.min(1, m.z * 2.6);
      var s = (0.74 + 0.26 * Math.min(1, m.z * 1.3)) * (pressed === q ? 0.9 : 1), w = CARD;
      g.save(); g.translate(m.x, m.y); g.scale(s, s);
      g.strokeStyle = '#EAFF00'; g.lineWidth = 1.5; g.globalAlpha = a * (1 - t) * 0.7; g.beginPath(); g.arc(0, 0, 18 + t * 18, 0, 7); g.stroke();
      g.globalAlpha = a;
      // Same lean as the big fan: back cards to the left, front card to the right.
      var n = q.thumbs.length;
      if (n > 2) photo(q.thumbs[2], w * 0.9, -0.38, -9);
      if (n > 1) photo(q.thumbs[1], w * 0.94, -0.16, -5);
      photo(q.thumbs[0], w, n > 1 ? 0.2 : 0, n > 1 ? 4 : 0);
      // Date badge
      g.save(); g.translate(n > 1 ? 23 : 16, -18); g.rotate(n > 1 ? 0.2 : 0.06);
      g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 3; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-10, -10, 20, 20, 4); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = '#FF2D2D'; g.beginPath(); g.roundRect(-10, -10, 20, 9, [4, 4, 0, 0]); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '700 6.5px sans-serif'; g.fillText(p.month, 0, -5.2);
      g.fillStyle = '#101828'; g.font = '800 9px sans-serif'; g.fillText(p.day, 0, 4.8);
      g.restore();
      if (q.count > 1) {
        g.fillStyle = '#5F03FF'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(18, 19, 9, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.font = '700 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.count > 99 ? '99+' : String(q.count), 18, 19.5);
      }
      if (zoom > 1.4) {
        g.font = '600 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var tw = g.measureText(p.name).width + 14;
        g.fillStyle = 'rgba(8,10,40,0.82)'; g.beginPath(); g.roundRect(-tw / 2, 31, tw, 19, 9.5); g.fill(); g.fillStyle = '#fff'; g.fillText(p.name, 0, 41);
      }
      g.restore();
      spots.push({ q: q, x: m.x, y: m.y, r: 27 * s });
    });
  };

  var frame = function (now) {
    raf = 0; var dt = Math.min(50, now - last || 16), more = false; last = now;
    if (fly) {
      var t = Math.min(1, (now - fly.t0) / fly.ms), k = ease(t), a = fly.from, b = fly.to;
      // Pulls back a little in the middle of long flights.
      var dip = Math.sin(Math.PI * t) * Math.min(1, Math.hypot(b[0] - a[0], wrap(b[1] - a[1])) / 90) * 0.35;
      lat = a[0] + (b[0] - a[0]) * k; lng = a[1] + wrap(b[1] - a[1]) * k; zoom = Math.max(MIN, (a[2] + (b[2] - a[2]) * k) * (1 - dip)); more = true;
      if (t >= 1) { fly = null; idleAt = now + 6000; }
    } else if (!pointers.size) {
      if (Math.abs(vx) + Math.abs(vy) > 0.002) { lng -= vx * dt; lat = Math.max(-85, Math.min(85, lat + vy * dt)); var f = Math.pow(0.9958, dt); vx *= f; vy *= f; more = true; }
      else if (!paused && !reduced && now > idleAt) lng += (dt / 1000) * (3.4 / zoom);
    }
    draw(now);
    if (!paused && !reduced) more = true;
    if (more && running) raf = requestAnimationFrame(frame);
  };
  var wake = function () { if (!raf && running && W) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  var touch = function () { fly = null; idleAt = performance.now() + 4000; wake(); };
  var setZoom = function (z) { zoom = Math.max(MIN, Math.min(MAX, z)); };
  var flyTo = function (la, ln, z, ms) {
    vx = vy = 0;
    if (reduced) { lat = la; lng = ln; zoom = z; } else fly = { t0: performance.now(), ms: ms || Math.min(1700, 700 + Math.hypot(la - lat, wrap(ln - lng)) * 9), from: [lat, wrap(lng), zoom], to: [la, ln, z] };
    wake();
  };

  var at = function (e) { return { x: e.clientX, y: e.clientY }; };
  var pick = function (p) { for (var i = spots.length - 1; i >= 0; i--) if (Math.hypot(spots[i].x - p.x, spots[i].y - p.y) <= spots[i].r) return spots[i].q; return null; };
  canvas.addEventListener('pointerdown', function (e) {
    var p = at(e); if (!pointers.size) { moved = 0; pressed = pick(p); }
    pointers.set(e.pointerId, p); vx = vy = 0; pinch = 0; lastMove = performance.now(); touch();
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = at(e), prev = pointers.get(e.pointerId); if (!prev) return;
    pointers.set(e.pointerId, p);
    if (pointers.size === 2) { var two = Array.from(pointers.values()), d = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y); if (pinch) setZoom((zoom * d) / pinch); pinch = d; moved = 99; pressed = null; touch(); return; }
    var now = performance.now(), dt = Math.max(1, now - lastMove); lastMove = now;
    var k = 1 / (radius() * RAD), dx = (p.x - prev.x) * k, dy = (p.y - prev.y) * k;
    moved += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y); if (moved >= 8) pressed = null;
    lng -= dx; lat = Math.max(-85, Math.min(85, lat + dy)); vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4; touch();
  });
  var up = function (e) {
    if (!pointers.delete(e.pointerId)) return;
    pinch = 0; if (performance.now() - lastMove > 90 || reduced) vx = vy = 0;
    var hit = pressed; pressed = null;
    if (moved < 8 && e.type === 'pointerup' && hit) { vx = vy = 0; post({ type: 'tap', keys: hit.list.map(function (p) { return p.key; }) }); }
    wake();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  var fit = function () {
    W = window.innerWidth; H = window.innerHeight; var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    groupedFor = ''; if (W && H) { draw(performance.now()); wake(); }
  };
  window.addEventListener('resize', fit);

  var stamp = 0;
  window.globe = {
    setPlaces: function (list) { places = list.map(function (p) { p.u = new Float32Array(unit(p.lng, p.lat)); p.thumbs = p.thumbs.map(function (s) { return THUMBS[s] ? 'data:image/jpeg;base64,' + THUMBS[s] : s; }); return p; }); places.stamp = ++stamp; wake(); if (!running && W) draw(performance.now()); },
    fly: function (la, ln, z) { flyTo(la, ln, z); },
    zoom: function (k) { flyTo(lat, lng, Math.max(MIN, Math.min(MAX, zoom * k)), 320); },
    reset: function () { flyTo(START.lat, lng, MIN); },
    setPaused: function (v) { paused = v; wake(); },
    setRunning: function (v) { running = v; if (v) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  };
  fit(); post({ type: 'ready' });
})();
`;

/** `thumbs` maps photo names to base64 JPEGs, so the page needs no files from the app. */
export const globePage = (thumbs: Record<string, string>, brand: string) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}canvas{display:block;touch-action:none}</style></head>
<body><canvas id="c"></canvas><script>
var LAND=${JSON.stringify(LAND)},LAKES=${JSON.stringify(LAKES)},POLE=${JSON.stringify(POLE)},THUMBS=${JSON.stringify(thumbs)};
${ENGINE.replace('#BRAND#', brand)}</script></body></html>`;
