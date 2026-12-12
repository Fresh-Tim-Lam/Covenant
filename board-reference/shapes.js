/* 40+ 形状：SVG path 与边界多边形（供 render/anchor 共用）。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const P = Math.PI;
  function verts(type, x, y, w, h) {
    const cx = x + w / 2, cy = y + h / 2;
    if (type === "right_triangle") return [[x, y + h], [x + w, y + h], [x, y]];
    if (type === "pentagon") return Array.from({ length: 5 }, (_, i) => { const a = -P / 2 + i * 2 * P / 5; return [cx + Math.cos(a) * w / 2, cy + Math.sin(a) * h / 2]; });
    if (type === "octagon") { const k = Math.min(w, h) * .29; return [[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]]; }
    if (type === "cross") { const kx = w * .32, ky = h * .32; return [[x + kx, y], [x + w - kx, y], [x + w - kx, y + ky], [x + w, y + ky], [x + w, y + h - ky], [x + w - kx, y + h - ky], [x + w - kx, y + h], [x + kx, y + h], [x + kx, y + h - ky], [x, y + h - ky], [x, y + ky], [x + kx, y + ky]]; }
    if (type === "parallelogram") { const k = w * .2; return [[x + k, y], [x + w, y], [x + w - k, y + h], [x, y + h]]; }
    if (type === "trapezoid") { const k = w * .18; return [[x + k, y], [x + w - k, y], [x + w, y + h], [x, y + h]]; }
    if (type === "arrow_right") { const s = h * .28; return [[x, y + s], [x + w * .62, y + s], [x + w * .62, y], [x + w, y + h / 2], [x + w * .62, y + h], [x + w * .62, y + h - s], [x, y + h - s]]; }
    if (type === "arrow_left") { const s = h * .28; return [[x + w, y + s], [x + w * .38, y + s], [x + w * .38, y], [x, y + h / 2], [x + w * .38, y + h], [x + w * .38, y + h - s], [x + w, y + h - s]]; }
    if (type === "arrow_up") { const s = w * .28; return [[x + s, y + h], [x + s, y + h * .38], [x, y + h * .38], [x + w / 2, y], [x + w, y + h * .38], [x + w - s, y + h * .38], [x + w - s, y + h]]; }
    if (type === "arrow_down") { const s = w * .28; return [[x + s, y], [x + s, y + h * .62], [x, y + h * .62], [x + w / 2, y + h], [x + w, y + h * .62], [x + w - s, y + h * .62], [x + w - s, y]]; }
    if (type === "double_arrow") { const s = h * .26; return [[x, y + h / 2], [x + w * .22, y], [x + w * .22, y + s], [x + w * .78, y + s], [x + w * .78, y], [x + w, y + h / 2], [x + w * .78, y + h], [x + w * .78, y + h - s], [x + w * .22, y + h - s], [x + w * .22, y + h]]; }
    if (type === "chevron") { const k = w * .28; return [[x, y], [x + w - k, y], [x + w, y + h / 2], [x + w - k, y + h], [x, y + h], [x + k, y + h / 2]]; }
    if (type === "shield") return [[cx, y], [x + w, y + h * .16], [x + w * .86, y + h * .7], [cx, y + h], [x + w * .14, y + h * .7], [x, y + h * .16]];
    if (type === "flag") return [[x, y], [x + w, y], [x + w * .72, y + h * .3], [x + w, y + h * .6], [x, y + h * .6]];
    if (type === "pin") return [[cx, y + h], [x + w * .2, y + h * .42], [x + w * .2, y + h * .2], [x, y + h * .2], [x, y], [x + w, y], [x + w, y + h * .2], [x + w * .8, y + h * .2], [x + w * .8, y + h * .42]];
    if (type === "document") return [[x, y], [x + w, y], [x + w, y + h * .82], [x + w * .75, y + h], [x + w * .5, y + h * .82], [x + w * .25, y + h], [x, y + h * .82]];
    if (type === "page") return [[x + w * .18, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + h * .18]];
    if (type === "note") return [[x, y], [x + w * .82, y], [x + w, y + h * .18], [x + w, y + h], [x, y + h]];
    if (type === "card") return [[x + w * .06, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + h * .06]];
    if (type === "banner") return [[x, y], [x + w, y], [x + w, y + h * .72], [cx, y + h], [x, y + h * .72]];
    if (type === "ribbon") return [[x, y], [x + w, y], [x + w, y + h * .7], [x + w * .86, y + h], [cx, y + h * .82], [x + w * .14, y + h], [x, y + h * .7]];
    if (type === "plus") { const kx = w * .34, ky = h * .34; return [[x + kx, y], [x + w - kx, y], [x + w - kx, y + ky], [x + w, y + ky], [x + w, y + h - ky], [x + w - kx, y + h - ky], [x + w - kx, y + h], [x + kx, y + h], [x + kx, y + h - ky], [x, y + h - ky], [x, y + ky], [x + kx, y + ky]]; }
    if (type === "minus") { const ky = h * .28; return [[x, y + ky], [x + w, y + ky], [x + w, y + h - ky], [x, y + h - ky]]; }
    if (type === "times") { const k = Math.min(w, h) * .2; return [[x + k, y], [cx, y + h * .2], [x + w - k, y], [x + w, y + k], [cx, y + h * .8], [x + w, y + h - k], [x + w - k, y + h], [cx, y + h * .8], [x + k, y + h], [x, y + h - k], [cx, y + h * .2], [x, y + k]]; }
    if (type === "check") return [[x, y + h * .5], [x + w * .28, y + h], [x + w, y], [x + w * .82, y], [x + w * .28, y + h * .7], [x + w * .12, y + h * .5]];
    if (type === "question") return [[x + w * .18, y], [x + w * .82, y], [x + w, y + h * .2], [x + w, y + h * .5], [x + w * .62, y + h * .66], [x + w * .62, y + h * .8], [x + w * .38, y + h * .8], [x + w * .38, y + h * .6], [x + w * .72, y + h * .48], [x + w * .72, y + h * .24], [x + w * .28, y + h * .24], [x + w * .18, y + h * .3]];
    if (type === "lightning") return [[x + w * .62, y], [x + w * .12, y + h * .55], [x + w * .45, y + h * .55], [x + w * .3, y + h], [x + w * .88, y + h * .4], [x + w * .55, y + h * .4]];
    if (type === "exclamation") return [[x + w * .38, y], [x + w * .62, y], [x + w * .58, y + h * .68], [x + w * .42, y + h * .68]];
    return null;
  }
  function polyPath(pts) { return pts && pts.length ? "M" + pts.map((p) => p[0] + "," + p[1]).join(" L") + " Z" : ""; }
  function path(type, x, y, w, h) {
    const r = Math.min(16, w / 4, h / 4), cx = x + w / 2, cy = y + h / 2;
    const pv = verts(type, x, y, w, h);
    if (pv) return polyPath(pv);
    if (type === "rect" || type === "banner" || type === "note" || type === "page") return `M${x},${y} h${w} v${h} h${-w} z`;
    if (type === "round_rect" || type === "card" || type === "speech_bubble" || type === "thought_bubble" || type === "folder") return `M${x + r},${y} h${w - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - 2 * r)} a${r},${r} 0 0 1 ${-r},${-r} v${-(h - 2 * r)} a${r},${r} 0 0 1 ${r},${-r} z`;
    if (type === "ellipse" || type === "circle") return `M${x},${cy} a${w / 2},${h / 2} 0 1 0 ${w},0 a${w / 2},${h / 2} 0 1 0 ${-w},0 z`;
    if (type === "diamond") return polyPath([[cx, y], [x + w, cy], [cx, y + h], [x, cy]]);
    if (type === "triangle") return polyPath([[cx, y], [x + w, y + h], [x, y + h]]);
    if (type === "hexagon") { const k = w * .25; return polyPath([[x + k, y], [x + w - k, y], [x + w, cy], [x + w - k, y + h], [x + k, y + h], [x, cy]]); }
    if (type === "star") { const pts = []; for (let i = 0; i < 10; i++) { const a = -P / 2 + i * P / 5, k = i % 2 ? .42 : 1; pts.push([cx + Math.cos(a) * (w / 2) * k, cy + Math.sin(a) * (h / 2) * k]); } return polyPath(pts); }
    if (type === "cylinder") return `M${x},${y + r} a${w / 2},${r} 0 0 1 ${w},0 v${h - 2 * r} a${w / 2},${r} 0 0 1 ${-w},0 z M${x},${y + r} a${w / 2},${r} 0 0 0 ${w},0`;
    if (type === "cube") { const k = Math.min(w, h) * .22; return `M${x + k},${y} h${w - k} v${h - k} h${-(w - k)} z M${x + k},${y} l${-k},${k} v${h - k} l${k},${-k} M${x + w},${y} l${-k},${k}`; }
    if (type === "cloud") return `M${x + w * .22},${y + h * .7} a${w * .18},${h * .2} 0 0 1 0,${-h * .35} a${w * .2},${h * .2} 0 0 1 ${w * .32},${-h * .1} a${w * .22},${h * .2} 0 0 1 ${w * .38},${h * .1} a${w * .18},${h * .2} 0 0 1 ${0},${h * .35} z`;
    if (type === "heart") return `M${cx},${y + h * .3} C${cx},${y - h * .05} ${x - w * .05},${y + h * .2} ${x + w * .1},${y + h * .5} C${x + w * .02},${y + h * .85} ${cx},${y + h} ${cx},${y + h} C${cx},${y + h} ${x + w * .98},${y + h * .85} ${x + w * .9},${y + h * .5} C${x + w * 1.05},${y + h * .2} ${cx},${y - h * .05} ${cx},${y + h * .3} z`;
    if (type === "moon") return `M${x + w * .7},${y} a${w * .5},${h * .5} 0 1 0 0,${h} a${w * .38},${h * .38} 0 1 1 0,${-h} z`;
    if (type === "sun") { let d = `M${cx - w * .28},${cy} a${w * .28},${h * .28} 0 1 0 ${w * .56},0 a${w * .28},${h * .28} 0 1 0 ${-w * .56},0 z`; for (let i = 0; i < 8; i++) { const a = i * P / 4; d += ` M${cx + Math.cos(a) * w * .36},${cy + Math.sin(a) * h * .36} L${cx + Math.cos(a) * w * .5},${cy + Math.sin(a) * h * .5}`; } return d; }
    if (type === "wave") return `M${x},${y + h * .6} C${x + w * .2},${y + h * .25} ${x + w * .35},${y + h * .85} ${x + w * .5},${y + h * .6} C${x + w * .65},${y + h * .35} ${x + w * .8},${y + h * .85} ${x + w},${y + h * .55} L${x + w},${y + h} L${x},${y + h} z`;
    if (type === "target") return `M${cx},${y} a${w / 2},${h / 2} 0 1 0 .01,0 z M${cx},${y + h * .2} a${w * .3},${h * .3} 0 1 1 -.01,0 z M${cx},${y + h * .42} a${w * .08},${h * .08} 0 1 0 .01,0 z`;
    if (type === "gear") return `M${cx - w * .12},${y} h${w * .24} l${w * .03},${h * .08} l${w * .1},${-h * .03} l${w * .12},${h * .12} l${-h * .06},${w * .1} l${h * .08},${w * .03} v${h * .24} l${-h * .08},${w * .03} l${h * .06},${w * .1} l${-w * .12},${h * .12} l${-w * .1},${-h * .03} l${-w * .03},${h * .08} h${-w * .24} l${-w * .03},${-h * .08} l${-w * .1},${h * .03} l${-w * .12},${-h * .12} l${h * .06},${-w * .1} l${-h * .08},${-w * .03} v${-h * .24} l${h * .08},${-w * .03} l${-h * .06},${-w * .1} l${w * .12},${-h * .12} l${w * .1},${h * .03} z`;
    if (type === "plus" || type === "minus" || type === "times" || type === "check" || type === "question" || type === "exclamation") return polyPath(verts(type, x, y, w, h));
    return `M${x},${y} h${w} v${h} h${-w} z`;
  }
  function polygon(type, x, y, w, h) {
    const pts = verts(type, x, y, w, h);
    return pts ? pts.map((p) => ({ x: p[0], y: p[1] })) : null;
  }
  BR.shapes = { path, polygon };
})();
