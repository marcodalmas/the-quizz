// Disegno delle figure delle matrici (SVG). Una cella è un elenco di livelli: [forma, quantità, colore, grandezza, rotazione]
(function () {
  const FILL = { w: "#ffffff", g: "#9a9a9a", b: "#151515" };
  const LAYOUT = {
    1: [[.5, .5]], 2: [[.3, .5], [.7, .5]], 3: [[.5, .27], [.27, .73], [.73, .73]],
    4: [[.3, .3], [.7, .3], [.3, .7], [.7, .7]], 5: [[.24, .24], [.76, .24], [.5, .5], [.24, .76], [.76, .76]],
    6: [[.3, .19], [.7, .19], [.3, .5], [.7, .5], [.3, .81], [.7, .81]]
  };
  const BASE = { 1: .36, 2: .19, 3: .19, 4: .16, 5: .14, 6: .12 };
  const ZF = { 1: .55, 2: .78, 3: 1 };

  function poly(n, cx, cy, R, start) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = start + i * 2 * Math.PI / n; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
    return pts;
  }
  function pts2(p) { return p.map(x => x[0].toFixed(1) + "," + x[1].toFixed(1)).join(" "); }

  function shape(s, cx, cy, R, rot, fill, stroke) {
    const st = `fill="${fill}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"`;
    const tr = (s === "t" || s === "a") && rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : "";
    switch (s) {
      case "c": return `<circle cx="${cx}" cy="${cy}" r="${R * .92}" ${st}/>`;
      case "q": { const h = R * .8; return `<rect x="${cx - h}" y="${cy - h}" width="${2 * h}" height="${2 * h}" ${st}/>`; }
      case "t": return `<polygon points="${pts2(poly(3, cx, cy + R * .12, R * 1.02, -Math.PI / 2))}" ${st}${tr}/>`;
      case "r": return `<polygon points="${pts2([[cx, cy - R], [cx + R * .78, cy], [cx, cy + R], [cx - R * .78, cy]])}" ${st}/>`;
      case "p": return `<polygon points="${pts2(poly(5, cx, cy + R * .05, R * .95, -Math.PI / 2))}" ${st}/>`;
      case "e": return `<polygon points="${pts2(poly(6, cx, cy, R * .92, 0))}" ${st}/>`;
      case "s": {
        const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? R * .42 : R; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
        return `<polygon points="${pts2(p)}" ${st}/>`;
      }
      case "a": {
        const w = R * .38, hw = R * .85;
        const p = [[cx, cy - R], [cx + hw, cy - R * .1], [cx + w, cy - R * .1], [cx + w, cy + R], [cx - w, cy + R], [cx - w, cy - R * .1], [cx - hw, cy - R * .1]];
        return `<polygon points="${pts2(p)}" ${st}${tr}/>`;
      }
    }
    return "";
  }

  // disegna un livello dentro il riquadro (x0,y0,size)
  function layer(l, x0, y0, size, stroke) {
    const [s, n, f, z, r] = l;
    const lay = LAYOUT[n] || LAYOUT[1];
    const R = size * BASE[n] * ZF[z || 3];
    return lay.map(([px, py]) => shape(s, x0 + px * size, y0 + py * size, R, r, FILL[f] || FILL.w, stroke)).join("");
  }

  function cellSVG(cell) {
    let out = "";
    if (cell.length === 1) {
      out = layer(cell[0], 0, 0, 100, "#151515");
    } else {
      const outer = cell[0], inner = cell[1];
      out = shape(outer[0], 50, 50, 46, 0, FILL[outer[2]] || FILL.w, "#151515");
      const box = outer[0] === "r" ? 40 : 52;
      const stroke = outer[2] === "b" ? "#ffffff" : "#151515";
      out += layer(inner, 50 - box / 2, 50 - box / 2, box, stroke);
    }
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${out}</svg>`;
  }

  window.QZFig = { cellSVG };
})();
