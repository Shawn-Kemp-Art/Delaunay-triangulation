
document.body.innerHTML = '<style>div{color: grey;text-align:center;position:absolute;margin:auto;top:0;right:0;bottom:0;left:0;width:500px;height:100px;}</style><body><div id="loading"><p>This could take a while, please give it at least 5 minutes to render.</p><br><h1 class="spin">⏳</h1><br><h3>Press <strong>?</strong> for shortcut keys</h3><br><p><small>Output contains an embedded blueprint for creating an IRL wall sculpture</small></p></div></body>';

paper.install(window);
window.onload = function() {

document.body.innerHTML = '<style>body {margin: 0px;text-align: center;}</style><canvas resize="true" style="display:block;width:100%;" id="myCanvas"></canvas>';

setquery("fxhash",$fx.hash);
var initialTime = new Date().getTime();

//file name 
var fileName = $fx.hash;

var canvas = document.getElementById("myCanvas");

paper.setup('myCanvas');
paper.activate();

//vvvvvvvvvvvvvvv CLIPPER BOOLEAN ENGINE vvvvvvvvvvvvvvv
var CLIP_SCALE = 100;   // Integer precision for Clipper (100 = 0.01 unit resolution)
var CLIP_FLATTEN = 0.1; // Bezier-to-polygon tolerance (lower = smoother, more points)

function _toClipperPaths(paperItem) {
    var clone = paperItem.clone({ insert: false });
    clone.flatten(CLIP_FLATTEN);
    var children = (clone.className === 'CompoundPath') ? clone.children : [clone];
    var result = [];
    for (var i = 0; i < children.length; i++) {
        var segs = children[i].segments;
        if (segs.length < 3) continue;
        var pts = new Array(segs.length);
        for (var j = 0; j < segs.length; j++) {
            pts[j] = { X: Math.round(segs[j].point.x * CLIP_SCALE),
                       Y: Math.round(segs[j].point.y * CLIP_SCALE) };
        }
        result.push(pts);
    }
    clone.remove();
    return result;
}

function _fromClipperPaths(clipperPaths) {
    if (!clipperPaths || clipperPaths.length === 0) return new Path();
    var compound = new CompoundPath({});
    for (var i = 0; i < clipperPaths.length; i++) {
        var pts = clipperPaths[i];
        if (pts.length < 3) continue;
        var paperPts = new Array(pts.length);
        for (var j = 0; j < pts.length; j++) {
            paperPts[j] = new Point(pts[j].X / CLIP_SCALE, pts[j].Y / CLIP_SCALE);
        }
        compound.addChild(new Path({ segments: paperPts, closed: true, insert: false }));
    }
    // Use non-zero winding — matches Paper.js canvas default and Clipper's output orientation.
    // CleanPolygons removes near-degenerate edges that can cause winding flips at fine tolerances.
    ClipperLib.Clipper.CleanPolygons(clipperPaths, 0.5);
    compound.reorient(true, true);
    return compound;
}

function _clipBool(a, b, clipType) {
    var savedStyle = a.style;
    var clipper = new ClipperLib.Clipper();
    clipper.AddPaths(_toClipperPaths(a), ClipperLib.PolyType.ptSubject, true);
    clipper.AddPaths(_toClipperPaths(b), ClipperLib.PolyType.ptClip, true);
    var solution = new ClipperLib.Paths();
    clipper.Execute(clipType, solution,
        ClipperLib.PolyFillType.pftNonZero,
        ClipperLib.PolyFillType.pftNonZero);
    var result = _fromClipperPaths(solution);
    result.style = savedStyle;
    return result;
}

function clipUnite(a, b)     { return _clipBool(a, b, ClipperLib.ClipType.ctUnion); }
function clipSubtract(a, b)  { return _clipBool(a, b, ClipperLib.ClipType.ctDifference); }
function clipIntersect(a, b) { return _clipBool(a, b, ClipperLib.ClipType.ctIntersection); }
//^^^^^^^^^^^^^ END CLIPPER BOOLEAN ENGINE ^^^^^^^^^^^^^

console.log('hash: '+$fx.hash)
console.log('#'+$fx.iteration)

canvas.style.background = "white";

//Set a seed value for Perlin
var seed = Math.floor($fx.rand()*10000000000000000);

//initialize perlin noise 
var noise = new perlinNoise3d();
noise.noiseSeed(seed);

//read in query strings
var qcolor1 = "AllColors";
if(new URLSearchParams(window.location.search).get('c1')){qcolor1 = new URLSearchParams(window.location.search).get('c1')}; //colors1
var qcolor2 = "None";
if(new URLSearchParams(window.location.search).get('c2')){qcolor2 = new URLSearchParams(window.location.search).get('c2')}; //colors2
var qcolor3 = "None";
if(new URLSearchParams(window.location.search).get('c3')){qcolor3 = new URLSearchParams(window.location.search).get('c3')}; //colors3
var qcolors = R.random_int(1,6);
if(new URLSearchParams(window.location.search).get('c')){qcolors = new URLSearchParams(window.location.search).get('c')}; //number of colors
var qsize = "2";
if(new URLSearchParams(window.location.search).get('s')){qsize = new URLSearchParams(window.location.search).get('s')}; //size

var qaspect = "4:5";
if(new URLSearchParams(window.location.search).get('aspect')){qaspect = new URLSearchParams(window.location.search).get('aspect')}; //aspect ratio

// Small URL override helper — reads ?key=value and returns null when absent.
// Used both as slider defaults AND as hard overrides at the $fx.getParam sites
// below, so e.g. ?d=10 forces density=10 regardless of what fxparams picked.
function qParam(key) {
    var v = new URLSearchParams(window.location.search).get(key);
    return (v !== null && v !== '') ? v : null;
}

var qdensity = R.random_int(1,10);
if(qParam('d') !== null){qdensity = parseInt(qParam('d'))}; //density
qdensity = qdensity+3;
var qvariation = 10;
if(qParam('v') !== null){qvariation = parseInt(qParam('v'))}; //cell size variation
var qdepthvariation = false;
if(qParam('dv') !== null){
    var _dv = qParam('dv').toLowerCase();
    qdepthvariation = (_dv === '1' || _dv === 'true' || _dv === 'on' || _dv === 'yes');
}; //depth variation (boolean)
var qstyle = R.random_choice(["Full","Towers","Split"]);
if(qParam('st') !== null){qstyle = qParam('st')}; //style

var qorientation =R.random_int(1,2) < 2 ? "portrait" : "landscape";
var qframecolor = R.random_int(0,3) < 1 ? "White" : R.random_int(1,3) < 2 ? "Mocha" : "Random";     
var qmatwidth = R.random_int(50,100);


//fxparams
definitions = [
    {
        id: "layers",
        name: "Layers",
        type: "number",
        default: 12,
        options: {
            min: 6,
            max: 24,
            step: 1,
        },  
    },
    {
        id: "orientation",
        name: "Orientation",
        type: "select",
        default: qorientation,
        options: {options: ["portrait", "landscape"]},
    },
    {
        id: "aspectratio",
        name: "Aspect ratio",
        type: "select",
        default: qaspect,
        options: {options: ["1:1", "2:5","3:5","4:5","54:86","296:420"]},
    },
    {
        id: "size",
        name: "Size",
        type: "select",
        default: qsize,
        options: {options: ["1", "2", "3","4","5","6"]},
    },
    {
        id: "colors",
        name: "Max # of colors",
        type: "number",
        default: qcolors,
        options: {
            min: 1,
            max: 6,
            step: 1,
        },  
    },
    {
        id: "colors1",
        name: "Pallete 1",
        type: "select",
        default: qcolor1,
        options: {options: palleteNames},
    },
    {
        id: "colors2",
        name: "Pallete 2",
        type: "select",
        default: qcolor2,
        options: {options: palleteNames},
    },
    {
        id: "colors3",
        name: "Pallete 3",
        type: "select",
        default: qcolor3,
        options: {options: palleteNames},
    },
    {
        id: "framecolor",
        name: "Frame color",
        type: "select",
        default: qframecolor,
        options: {options: ["Random","White","Mocha"]},
    },
    {
        id: "density",
        name: "Density",
        type: "number",
        default: qdensity,
        options: {
            min: 3,
            max: 13,
            step: 1,
        },
    },
    {
        id: "variation",
        name: "Cell size variation",
        type: "number",
        default: qvariation,
        options: {
            min: 1,
            max: 10,
            step: 1,
        },
    },
    {
        id: "depthvariation",
        name: "Depth variation",
        type: "boolean",
        default: qdepthvariation,
    },
    {
        id: "style",
        name: "Style",
        type: "select",
        default: qstyle,
        options: {options: ["Full","Towers","Split"]},
    },
    {
        id: "matwidth",
        name: "Mat size",
        type: "number",
        default: qmatwidth,
        options: {
            min: 50,
            max: 150,
            step: 10,
        },  
    },
   
    ]


$fx.params(definitions)
var scale = $fx.getParam('size');
var stacks = $fx.getParam('layers');
var numofcolors = $fx.getParam('colors');


//Set the properties for the artwork where 100 = 1 inch
var wide = 800; 
var high = 1000; 

if ($fx.getParam('aspectratio')== "1:1"){wide = 800; high = 800};
if ($fx.getParam('aspectratio')== "2:5"){wide = 400; high = 1000};
if ($fx.getParam('aspectratio')== "3:5"){wide = 600; high = 1000};
if ($fx.getParam('aspectratio')== "4:5"){wide = 800; high = 1000};
if ($fx.getParam('aspectratio')== "54:86"){wide = 540; high = 860};
if ($fx.getParam('aspectratio')== "296:420"){wide =705; high = 1000};


var ratio = 1/scale;//use 1/4 for 32x40 - 1/3 for 24x30 - 1/2 for 16x20 - 1/1 for 8x10
var minOffset = ~~(7*ratio); //this is aproximatly .125"
var framewidth = ~~($fx.getParam('matwidth')*ratio*scale); 
var framradius = 0;


// Set a canvas size for when layers are exploded where 100=1in
var panelWide = 1600; 
var panelHigh = 2000; 
 
paper.view.viewSize.width = 2400;
paper.view.viewSize.height = 2400;


var colors = []; var palette = []; 

// set a pallete based on color schemes
var newPalette = [];
newPalette = this[$fx.getParam('colors1')].concat(this[$fx.getParam('colors2')],this[$fx.getParam('colors3')]);
// pal: the exact paper colors to draw from, as "Name:HEX" pairs separated by commas
// (the studio sends the colors in stock for the chosen tones). It replaces the named
// palettes above; without it the generator works as before.
var qpal = parseColorList(new URLSearchParams(window.location.search).get('pal'));
if (qpal.length) newPalette = qpal;
function parseColorList(s){
    if (!s) return [];
    return s.split(',').map(function(entry){
        var i = entry.lastIndexOf(':');
        var name = (i >= 0 ? entry.slice(0, i) : '').trim();
        var hex = (i >= 0 ? entry.slice(i+1) : entry).trim().replace(/^#/, '').toUpperCase();
        if (!/^[0-9A-F]{6}$/.test(hex)) return null;
        return {"Hex": "#"+hex, "Name": name || "#"+hex};
    }).filter(function(c){ return c; });
}
for (c=0; c<numofcolors; c=c+1){palette[c] = newPalette[R.random_int(0, newPalette.length-1)]}  
console.log(newPalette);

//randomly assign colors to layers
for (c=0; c<stacks; c=c+1){colors[c] = palette[R.random_int(0, palette.length-1)];};

//or alternate colors
p=0;for (var c=0; c<stacks; c=c+1){colors[c] = palette[p];p=p+1;if(p==palette.length){p=0};}

console.log(colors);

if ($fx.getParam('framecolor')=="White"){colors[stacks-1]={"Hex":"#FFFFFF", "Name":"Smooth White"}};
if ($fx.getParam('framecolor')=="Mocha"){colors[stacks-1]={"Hex":"#4C4638", "Name":"Mocha"}};
// fc: the color of the top (frame) layer, as "Name:HEX". Overrides the frame color above.
var qfc = parseColorList(new URLSearchParams(window.location.search).get('fc'));
if (qfc.length) colors[stacks-1] = qfc[0];


var woodframe = new Path();var framegap = new Path();
var fColor = frameColors[R.random_int(0, frameColors.length-1)];
fColor = {"Hex":"#60513D","Name":"Walnut"};
var frameColor = fColor.Hex;

//adjust the canvas dimensions
w=wide;h=high;
var orientation="Portrait";
 
if ($fx.getParam('orientation')=="landscape"){wide = h;high = w;orientation="Landscape";};
if ($fx.getParam('orientation')=="portrait"){wide = w;high = h;orientation="Portrait";};

//setup the project variables


//Set the line color
linecolor={"Hex":"#4C4638", "Name":"Mocha"};


//************* Draw the layers ************* 


sheet = []; //This will hold each layer

var px=0;var py=0;var pz=0;var prange=.1; 


//define the Delaunay triangulation (deterministic via $fx.rand)
        var drawareawide = wide-framewidth*2;
        var drawareahigh = high-framewidth*2;
        var densityParam = qParam('d') !== null ? parseInt(qParam('d')) : $fx.getParam('density'); // 3..13
        var avgCellSize = drawareawide / densityParam;
        var avgCellArea = avgCellSize * avgCellSize;
        // A Delaunay triangulation over N interior points produces ~2N triangles,
        // so halve the site count to hit roughly the same on-screen cell count.
        var numSites = Math.max(8, Math.floor((drawareawide * drawareahigh) / avgCellArea * 0.5));

        var bbox = {
            minX: framewidth,
            minY: framewidth,
            maxX: wide - framewidth,
            maxY: high - framewidth
        };

        var cellGap = minOffset * R.random_num(1, 2);

        // Sutherland-Hodgman half-plane clip. Used during Lloyd's relaxation to
        // build Voronoi cells (the relaxation dual) — the final output is Delaunay.
        function clipHalfPlane(poly, mx, my, dx, dy) {
            var out = [];
            var n = poly.length;
            if (n < 3) return out;
            for (var i = 0; i < n; i++) {
                var s = poly[i];
                var e = poly[(i + 1) % n];
                var sd = (s.x - mx) * dx + (s.y - my) * dy;
                var ed = (e.x - mx) * dx + (e.y - my) * dy;
                var sIn = sd <= 0;
                var eIn = ed <= 0;
                if (sIn) {
                    if (eIn) {
                        out.push(e);
                    } else {
                        var t = sd / (sd - ed);
                        out.push({x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t});
                    }
                } else if (eIn) {
                    var t = sd / (sd - ed);
                    out.push({x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t});
                    out.push(e);
                }
            }
            return out;
        }

        // Voronoi cell of site idx, clipped to the given starting region
        // (defaults to the full drawing bbox). Relaxation-only.
        function computeVoronoiCell(idx, siteList, startRegion) {
            var cell = startRegion ? startRegion.slice() : [
                {x: bbox.minX, y: bbox.minY},
                {x: bbox.maxX, y: bbox.minY},
                {x: bbox.maxX, y: bbox.maxY},
                {x: bbox.minX, y: bbox.maxY}
            ];
            var s = siteList[idx];
            for (var i = 0; i < siteList.length; i++) {
                if (i === idx) continue;
                var p = siteList[i];
                var dx = p.x - s.x;
                var dy = p.y - s.y;
                var d2 = dx*dx + dy*dy;
                if (d2 < 1e-9) continue;
                var mx = (s.x + p.x) * 0.5;
                var my = (s.y + p.y) * 0.5;
                cell = clipHalfPlane(cell, mx, my, dx, dy);
                if (cell.length < 3) return null;
            }
            return cell;
        }

        function polygonCentroid(poly) {
            var cx = 0, cy = 0, area = 0;
            for (var j = 0; j < poly.length; j++) {
                var p = poly[j], q = poly[(j+1)%poly.length];
                var cross = p.x*q.y - q.x*p.y;
                area += cross;
                cx += (p.x + q.x) * cross;
                cy += (p.y + q.y) * cross;
            }
            area *= 0.5;
            if (Math.abs(area) < 1e-6) return null;
            return {x: cx / (6 * area), y: cy / (6 * area)};
        }

        // Inward polygon offset via Clipper (returns largest resulting piece, or null).
        function offsetPolygonClipper(points, delta) {
            if (!points || points.length < 3) return null;
            var co = new ClipperLib.ClipperOffset();
            var scaled = new Array(points.length);
            for (var k = 0; k < points.length; k++) {
                scaled[k] = { X: Math.round(points[k].x * CLIP_SCALE), Y: Math.round(points[k].y * CLIP_SCALE) };
            }
            co.AddPath(scaled, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
            var solution = new ClipperLib.Paths();
            co.Execute(solution, delta * CLIP_SCALE);
            if (!solution || solution.length === 0) return null;
            var best = null, bestArea = 0;
            for (var s = 0; s < solution.length; s++) {
                if (solution[s].length < 3) continue;
                var a = Math.abs(ClipperLib.Clipper.Area(solution[s]));
                if (a > bestArea) { bestArea = a; best = solution[s]; }
            }
            if (!best) return null;
            var out = new Array(best.length);
            for (var k = 0; k < best.length; k++) {
                out[k] = {x: best[k].X / CLIP_SCALE, y: best[k].Y / CLIP_SCALE};
            }
            return out;
        }

        // Circumcircle of triangle (a,b,c) used by Bowyer-Watson.
        function circumcircle(a, b, c) {
            var ax = a.x, ay = a.y, bx = b.x, by = b.y, cx = c.x, cy = c.y;
            var d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
            if (Math.abs(d) < 1e-12) return null;
            var ax2 = ax*ax + ay*ay, bx2 = bx*bx + by*by, cx2 = cx*cx + cy*cy;
            var ux = (ax2 * (by - cy) + bx2 * (cy - ay) + cx2 * (ay - by)) / d;
            var uy = (ax2 * (cx - bx) + bx2 * (ax - cx) + cx2 * (bx - ax)) / d;
            var rdx = ux - ax, rdy = uy - ay;
            return { x: ux, y: uy, r2: rdx*rdx + rdy*rdy };
        }

        // Bowyer-Watson Delaunay triangulation. Returns [i,j,k] index triples into points.
        function delaunayTriangulate(points) {
            var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (var i = 0; i < points.length; i++) {
                if (points[i].x < minX) minX = points[i].x;
                if (points[i].y < minY) minY = points[i].y;
                if (points[i].x > maxX) maxX = points[i].x;
                if (points[i].y > maxY) maxY = points[i].y;
            }
            var rdx = maxX - minX, rdy = maxY - minY;
            var delta = Math.max(rdx, rdy) * 20 + 1;
            var midx = (minX + maxX) / 2, midy = (minY + maxY) / 2;
            var superA = { x: midx - delta, y: midy - delta };
            var superB = { x: midx + delta, y: midy - delta };
            var superC = { x: midx, y: midy + delta };
            var superStart = points.length;
            var verts = points.slice();
            verts.push(superA, superB, superC);

            var tris = [];
            tris.push({ a: superStart, b: superStart + 1, c: superStart + 2,
                        circ: circumcircle(superA, superB, superC) });

            for (var pi = 0; pi < points.length; pi++) {
                var p = points[pi];
                var edges = [];
                var kept = [];
                for (var ti = 0; ti < tris.length; ti++) {
                    var tri = tris[ti];
                    var cc = tri.circ;
                    if (!cc) { kept.push(tri); continue; }
                    var dxp = p.x - cc.x, dyp = p.y - cc.y;
                    if (dxp*dxp + dyp*dyp < cc.r2 - 1e-9) {
                        edges.push([tri.a, tri.b]);
                        edges.push([tri.b, tri.c]);
                        edges.push([tri.c, tri.a]);
                    } else {
                        kept.push(tri);
                    }
                }
                tris = kept;

                // Boundary edges of the polygonal hole = edges that appear exactly once.
                var counts = {};
                for (var ei = 0; ei < edges.length; ei++) {
                    var e = edges[ei];
                    var key = Math.min(e[0], e[1]) + '_' + Math.max(e[0], e[1]);
                    counts[key] = (counts[key] || 0) + 1;
                }
                for (var ei = 0; ei < edges.length; ei++) {
                    var e = edges[ei];
                    var key = Math.min(e[0], e[1]) + '_' + Math.max(e[0], e[1]);
                    if (counts[key] !== 1) continue;
                    var va = verts[e[0]], vb = verts[e[1]];
                    tris.push({ a: e[0], b: e[1], c: pi,
                                circ: circumcircle(va, vb, p) });
                }
            }

            var out = [];
            for (var ti = 0; ti < tris.length; ti++) {
                var tri = tris[ti];
                if (tri.a >= superStart || tri.b >= superStart || tri.c >= superStart) continue;
                out.push([tri.a, tri.b, tri.c]);
            }
            return out;
        }

        // --- Region helpers: each style produces a list of convex region polygons
        //     inside which one independent Delaunay triangulation will be built.
        function polygonSignedArea(poly) {
            var a = 0;
            for (var i = 0; i < poly.length; i++) {
                var p = poly[i], q = poly[(i+1) % poly.length];
                a += p.x * q.y - q.x * p.y;
            }
            return a * 0.5;
        }
        function polygonArea(poly) { return Math.abs(polygonSignedArea(poly)); }
        function polygonBBox(poly) {
            var nX = Infinity, nY = Infinity, xX = -Infinity, xY = -Infinity;
            for (var i = 0; i < poly.length; i++) {
                if (poly[i].x < nX) nX = poly[i].x;
                if (poly[i].y < nY) nY = poly[i].y;
                if (poly[i].x > xX) xX = poly[i].x;
                if (poly[i].y > xY) xY = poly[i].y;
            }
            return {minX: nX, minY: nY, maxX: xX, maxY: xY};
        }
        function pointInConvexPolygon(pt, poly) {
            // Assumes CCW winding.
            for (var i = 0; i < poly.length; i++) {
                var a = poly[i], b = poly[(i+1) % poly.length];
                var cross = (b.x - a.x) * (pt.y - a.y) - (b.y - a.y) * (pt.x - a.x);
                if (cross < 0) return false;
            }
            return true;
        }
        // Clip convex poly against convex region by successive half-plane clips.
        function clipPolygonToConvex(poly, region) {
            var clipped = poly;
            for (var i = 0; i < region.length; i++) {
                var a = region[i], b = region[(i+1) % region.length];
                var dxE = b.x - a.x, dyE = b.y - a.y;
                // CCW region: inside is to the left of each edge. clipHalfPlane
                // keeps (p-m).d <= 0, so pass the right-pointing normal (dy, -dx).
                clipped = clipHalfPlane(clipped, a.x, a.y, dyE, -dxE);
                if (clipped.length < 3) return null;
            }
            return clipped;
        }

        // Inset every edge of a CCW convex polygon inward by `insetDist`.
        // Edges between two lockVerts are treated specially: their inset is
        // scaled by lockedScale (0 = fully flush; small positive = slight
        // inset so the edge still participates in the organic hull outline).
        function effectiveRegionFor(poly, lockVerts, insetDist, lockedScale) {
            var lockedSet = {};
            for (var li = 0; li < lockVerts.length; li++) lockedSet[lockVerts[li]] = true;
            var lockedInset = insetDist * (lockedScale || 0);
            var effective = poly.slice();
            for (var i = 0; i < poly.length; i++) {
                var v1 = i, v2 = (i + 1) % poly.length;
                var edgeLocked = lockedSet[v1] && lockedSet[v2];
                var useInset = edgeLocked ? lockedInset : insetDist;
                if (useInset <= 0) continue;
                var a = poly[v1], b = poly[v2];
                var dxE = b.x - a.x, dyE = b.y - a.y;
                var len = Math.hypot(dxE, dyE);
                if (len < 1e-6) continue;
                var nx = -dyE / len, ny = dxE / len;
                var mx = a.x + nx * useInset;
                var my = a.y + ny * useInset;
                effective = clipHalfPlane(effective, mx, my, -nx, -ny);
                if (effective.length < 3) return poly;
            }
            return effective;
        }

        // Places locked "hull anchor" sites along each edge at jittered
        // tangent positions AND jittered inward offsets. The convex hull of
        // the anchors forms an irregular polygon roughly insetDist inside the
        // region — this keeps the triangulation outline organic (not a clean
        // rectangle) while the average inset keeps canvas fill consistent.
        //
        // For edges where both endpoints are in lockVerts, the inset base is
        // scaled by `lockedScale` (0 = anchors flush on the edge, small
        // positive = anchors slightly inset so the edge still has organic
        // variation). Corner lockVerts are always added flush.
        function generateHullAnchors(poly, lockVerts, insetDist, anchorsPerEdge, lockedScale) {
            var lockedSet = {};
            for (var li = 0; li < lockVerts.length; li++) lockedSet[lockVerts[li]] = true;
            var scale = (lockedScale || 0);
            var anchors = [];
            // Only pin lockVerts corners when the edge is hard-locked (scale=0).
            // With soft locks, letting the corner float lets adjacent edge
            // anchors form an organic cut-corner where two locked edges meet
            // — otherwise the hull snaps to the exact corner point and looks
            // rigid (a sharp + at the center of a 4-axis split).
            if (scale === 0) {
                for (var lv = 0; lv < lockVerts.length; lv++) {
                    var vi = lockVerts[lv];
                    anchors.push({x: poly[vi].x, y: poly[vi].y, locked: true});
                }
            }
            for (var i = 0; i < poly.length; i++) {
                var v1 = i, v2 = (i + 1) % poly.length;
                var a = poly[v1], b = poly[v2];
                var edgeLocked = (lockedSet[v1] && lockedSet[v2]);
                var edgeBase = edgeLocked ? insetDist * scale : insetDist;
                var dxE = b.x - a.x, dyE = b.y - a.y;
                var len = Math.hypot(dxE, dyE);
                if (len < 1e-6) continue;
                var nx = -dyE / len, ny = dxE / len; // inward normal for CCW poly
                for (var k = 0; k < anchorsPerEdge; k++) {
                    var baseT = (k + 1) / (anchorsPerEdge + 1);
                    // Keep jitter below the slot size so adjacent anchors on
                    // the same edge can't swap or cluster into a sliver.
                    var t = baseT + (R.random_dec() - 0.5) * 0.4 / (anchorsPerEdge + 1);
                    t = Math.max(0.08, Math.min(0.92, t));
                    var px = a.x + dxE * t;
                    var py = a.y + dyE * t;
                    // Inset jitter: 0.4x..1.4x of the edge's base inset.
                    var insetPx = edgeBase * (0.4 + R.random_dec());
                    anchors.push({
                        x: px + nx * insetPx,
                        y: py + ny * insetPx,
                        locked: true
                    });
                }
            }
            return anchors;
        }

        // Larger gap so discrete regions read as separate elements; most of the
        // visual breathing room now also comes from the organic convex hull
        // (interior sites never reach region boundaries).
        var regionGap = minOffset * 4;
        function buildRegions(style) {
            var bw = bbox.maxX - bbox.minX, bh = bbox.maxY - bbox.minY;
            var cx = (bbox.minX + bbox.maxX) / 2;
            var cy = (bbox.minY + bbox.maxY) / 2;
            var regions = [];

            function R_(poly, lockVerts, lockedScale) {
                return {
                    poly: poly,
                    lockVerts: lockVerts || [],
                    lockedScale: lockedScale || 0, // 0 = locked edges flush; >0 = subtle organic inset
                };
            }

            if (style === 'Towers') {
                var numTowers = R.random_int(2, 6);
                // Pick an axis (horizontal = top/bottom edges; vertical = left/right).
                // Sometimes all towers share one edge (uniform skyline); sometimes
                // each tower independently picks either of the two opposite edges
                // (mixed — stalactites and stalagmites).
                var horiz = R.random_int(0, 1) === 0;
                var edgeOpts = horiz ? ['bottom','top'] : ['left','right'];
                var mixedAlign = R.random_int(0, 1) === 0; // 50% mixed, 50% uniform
                var fixedAlign = R.random_choice(edgeOpts);
                var slot = (horiz ? bw : bh) / numTowers;
                var gap = regionGap * 0.5;
                for (var i = 0; i < numTowers; i++) {
                    var alignment = mixedAlign ? R.random_choice(edgeOpts) : fixedAlign;
                    var extent = (horiz ? bh : bw);
                    var len = extent * (0.35 + R.random_dec() * 0.65);
                    if (horiz) {
                        var x0 = bbox.minX + i * slot + gap;
                        var x1 = bbox.minX + (i+1) * slot - gap;
                        var y0, y1, lock;
                        if (alignment === 'bottom') {
                            y1 = bbox.maxY; y0 = y1 - len;
                            lock = [2, 3]; // (x1,y1) and (x0,y1) — bottom edge flush
                        } else {
                            y0 = bbox.minY; y1 = y0 + len;
                            lock = [0, 1]; // (x0,y0) and (x1,y0) — top edge flush
                        }
                        if (x1 - x0 < regionGap) continue;
                        regions.push(R_([{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}], lock));
                    } else {
                        var y0v = bbox.minY + i * slot + gap;
                        var y1v = bbox.minY + (i+1) * slot - gap;
                        var x0v, x1v, lockV;
                        if (alignment === 'left') {
                            x0v = bbox.minX; x1v = x0v + len;
                            lockV = [0, 3]; // (x0v,y0v) and (x0v,y1v) — left edge flush
                        } else {
                            x1v = bbox.maxX; x0v = x1v - len;
                            lockV = [1, 2]; // (x1v,y0v) and (x1v,y1v) — right edge flush
                        }
                        if (y1v - y0v < regionGap) continue;
                        regions.push(R_([{x:x0v,y:y0v},{x:x1v,y:y0v},{x:x1v,y:y1v},{x:x0v,y:y1v}], lockV));
                    }
                }
            } else if (style === 'Split') {
                var splitCount = R.random_choice([2,4]);
                var splitStyle = R.random_choice(['diagonal','axis']);
                var g = regionGap * 0.5;

                if (splitCount === 2 && splitStyle === 'diagonal') {
                    var diag = R.random_int(0,1);
                    if (diag === 0) { // TL-BR diagonal
                        regions.push(R_([{x:bbox.minX+g,y:bbox.minY},{x:bbox.maxX,y:bbox.minY},{x:bbox.maxX,y:bbox.maxY-g}]));
                        regions.push(R_([{x:bbox.minX,y:bbox.minY+g},{x:bbox.maxX-g,y:bbox.maxY},{x:bbox.minX,y:bbox.maxY}]));
                    } else {          // TR-BL diagonal
                        regions.push(R_([{x:bbox.minX,y:bbox.minY},{x:bbox.maxX-g,y:bbox.minY},{x:bbox.minX,y:bbox.maxY-g}]));
                        regions.push(R_([{x:bbox.maxX,y:bbox.minY+g},{x:bbox.maxX,y:bbox.maxY},{x:bbox.minX+g,y:bbox.maxY}]));
                    }
                } else if (splitCount === 2) { // axis
                    if (R.random_int(0,1) === 0) { // vertical split
                        regions.push(R_([{x:bbox.minX,y:bbox.minY},{x:cx-g,y:bbox.minY},{x:cx-g,y:bbox.maxY},{x:bbox.minX,y:bbox.maxY}]));
                        regions.push(R_([{x:cx+g,y:bbox.minY},{x:bbox.maxX,y:bbox.minY},{x:bbox.maxX,y:bbox.maxY},{x:cx+g,y:bbox.maxY}]));
                    } else { // horizontal split
                        regions.push(R_([{x:bbox.minX,y:bbox.minY},{x:bbox.maxX,y:bbox.minY},{x:bbox.maxX,y:cy-g},{x:bbox.minX,y:cy-g}]));
                        regions.push(R_([{x:bbox.minX,y:cy+g},{x:bbox.maxX,y:cy+g},{x:bbox.maxX,y:bbox.maxY},{x:bbox.minX,y:bbox.maxY}]));
                    }
                } else if (splitCount === 4 && splitStyle === 'diagonal') {
                    // X split — four triangles meeting near center, each pulled in by g.
                    regions.push(R_([{x:bbox.minX,y:bbox.minY},{x:bbox.maxX,y:bbox.minY},{x:cx,y:cy-g}]));
                    regions.push(R_([{x:bbox.maxX,y:bbox.minY},{x:bbox.maxX,y:bbox.maxY},{x:cx+g,y:cy}]));
                    regions.push(R_([{x:bbox.maxX,y:bbox.maxY},{x:bbox.minX,y:bbox.maxY},{x:cx,y:cy+g}]));
                    regions.push(R_([{x:bbox.minX,y:bbox.maxY},{x:bbox.minX,y:bbox.minY},{x:cx-g,y:cy}]));
                } else {
                    // Four axis-aligned quadrants. Center-facing edges lock
                    // their endpoints and use a small lockedScale so their
                    // anchors are only slightly inset — the quadrants stay
                    // close to center, but the inner boundary is organic
                    // rather than a perfectly straight +.
                    var qScale = 0.3;
                    regions.push(R_([{x:bbox.minX,y:bbox.minY},{x:cx-g,y:bbox.minY},{x:cx-g,y:cy-g},{x:bbox.minX,y:cy-g}], [1,2,3], qScale));
                    regions.push(R_([{x:cx+g,y:bbox.minY},{x:bbox.maxX,y:bbox.minY},{x:bbox.maxX,y:cy-g},{x:cx+g,y:cy-g}], [0,2,3], qScale));
                    regions.push(R_([{x:cx+g,y:cy+g},{x:bbox.maxX,y:cy+g},{x:bbox.maxX,y:bbox.maxY},{x:cx+g,y:bbox.maxY}], [0,1,3], qScale));
                    regions.push(R_([{x:bbox.minX,y:cy+g},{x:cx-g,y:cy+g},{x:cx-g,y:bbox.maxY},{x:bbox.minX,y:bbox.maxY}], [0,1,2], qScale));
                }
            } else { // Full
                regions.push(R_([
                    {x:bbox.minX,y:bbox.minY},{x:bbox.maxX,y:bbox.minY},
                    {x:bbox.maxX,y:bbox.maxY},{x:bbox.minX,y:bbox.maxY}
                ]));
            }

            // Polys we construct are already CCW (verified), but re-winding the
            // poly would invalidate lockVerts indices — so skip ensureCCW here.
            return regions;
        }

        var styleParam = qParam('st') !== null ? qParam('st') : $fx.getParam('style');
        var regions = buildRegions(styleParam);
        console.log('Style: ' + styleParam + ' / regions: ' + regions.length);

        var regionAreas = new Array(regions.length);
        var totalRegionArea = 0;
        for (var ri = 0; ri < regions.length; ri++) {
            regionAreas[ri] = polygonArea(regions[ri].poly);
            totalRegionArea += regionAreas[ri];
        }

        // Shared driver knobs.
        var variation = qParam('v') !== null ? parseInt(qParam('v')) : $fx.getParam('variation');
        var variationT = (variation - 1) / 9;
        var blend = 1.0 - variationT * 0.96;
        var relaxIters = 4;

        var depthVariation = qParam('dv') !== null ? qdepthvariation : $fx.getParam('depthvariation');
        var depthVarT = depthVariation ? 1 : 0; // boolean: full range vs uniform
        var firstVoronoiLayer = stacks - 1; // every layer participates in the triangulation
        var fullMaxDepth = firstVoronoiLayer;
        // Full depth by default — cuts reach layer 1, only z=0 (the backing board)
        // stays solid. depthVariation opens the range to [1, firstVoronoiLayer]
        // so some cells cut all the way through and others are shallower.
        var midDepth = firstVoronoiLayer;
        var halfRangeDown = (midDepth - 1) * depthVarT;
        var halfRangeUp = (fullMaxDepth - midDepth) * depthVarT;
        var minDepth = Math.max(1, Math.round(midDepth - halfRangeDown));
        var maxDepth = Math.min(fullMaxDepth, Math.round(midDepth + halfRangeUp));
        if (maxDepth < minDepth) maxDepth = minDepth;
        console.log('Depth: dv=' + depthVariation + ' range=[' + minDepth + '..' + maxDepth + '] mid=' + midDepth);


        var cells = [];

        for (var ri = 0; ri < regions.length; ri++) {
            var region = regions[ri].poly;
            var lockVerts = regions[ri].lockVerts;
            var lockedScale = regions[ri].lockedScale || 0;

            // Two inset polygons:
            //   - effRegion bounds interior site placement (so the outermost
            //     sites are always the hull anchors, regardless of density).
            //   - anchors live between region and effRegion, at jittered insets,
            //     so the hull outline stays organic instead of rectilinear.
            // Both scale with the region's short dimension so thin towers
            // don't collapse; floor at minOffset*4.
            var rOuter = polygonBBox(region);
            var rShort = Math.min(rOuter.maxX - rOuter.minX, rOuter.maxY - rOuter.minY);
            var organicInset = Math.max(minOffset * 4, rShort * 0.1);
            // Interior clip is inset further than anchors' average, so anchors
            // stay on the hull even when interior sites spread out.
            var effRegion = effectiveRegionFor(region, lockVerts, organicInset * 1.4, lockedScale);
            var rbbox = polygonBBox(effRegion);

            // Region's share of the global site budget, proportional to area.
            var interiorTarget = Math.max(4, Math.round(numSites * regionAreas[ri] / totalRegionArea));

            // Hull anchors — jittered positions + jittered insets give an
            // irregular convex hull at ~consistent size across densities.
            var sites = generateHullAnchors(region, lockVerts, organicInset, 2, lockedScale);

            // Rejection-sample interior sites inside the inset region.
            var attempts = 0;
            var maxAttempts = interiorTarget * 50 + 100;
            var lockedCount = sites.length;
            while (sites.length - lockedCount < interiorTarget && attempts < maxAttempts) {
                var sx = rbbox.minX + R.random_dec() * (rbbox.maxX - rbbox.minX);
                var sy = rbbox.minY + R.random_dec() * (rbbox.maxY - rbbox.minY);
                if (pointInConvexPolygon({x: sx, y: sy}, effRegion)) {
                    sites.push({x: sx, y: sy});
                }
                attempts++;
            }
            if (sites.length < 3) continue;

            // Lloyd's relaxation on interior sites only — anchors stay pinned.
            for (var iter = 0; iter < relaxIters; iter++) {
                var relaxed = [];
                for (var i = 0; i < sites.length; i++) {
                    if (sites[i].locked) { relaxed.push(sites[i]); continue; }
                    var vc = computeVoronoiCell(i, sites, effRegion);
                    if (!vc) { relaxed.push(sites[i]); continue; }
                    var cc = polygonCentroid(vc);
                    if (!cc) { relaxed.push(sites[i]); continue; }
                    relaxed.push({
                        x: sites[i].x + (cc.x - sites[i].x) * blend,
                        y: sites[i].y + (cc.y - sites[i].y) * blend
                    });
                }
                sites = relaxed;
            }

            var triangles = delaunayTriangulate(sites);

            for (var ti = 0; ti < triangles.length; ti++) {
                var tri = triangles[ti];
                var p1 = sites[tri[0]], p2 = sites[tri[1]], p3 = sites[tri[2]];

                var signedArea = (p2.x - p1.x) * (p3.y - p1.y) - (p3.x - p1.x) * (p2.y - p1.y);
                var triPoly = signedArea >= 0 ? [p1, p2, p3] : [p1, p3, p2];

                // Reject triangles whose centroid falls outside the region — can
                // happen along a non-axis-aligned region edge if the convex hull
                // of sites overshoots. Then clip to the region for safety.
                var centroidX0 = (triPoly[0].x + triPoly[1].x + triPoly[2].x) / 3;
                var centroidY0 = (triPoly[0].y + triPoly[1].y + triPoly[2].y) / 3;
                if (!pointInConvexPolygon({x: centroidX0, y: centroidY0}, region)) continue;

                var polygon = clipPolygonToConvex(triPoly, region);
                if (!polygon || polygon.length < 3) continue;

                // Inradius via 2*area/perimeter (exact for triangles, reasonable
                // scale for any clipped convex polygon).
                var area = polygonArea(polygon);
                var perim = 0;
                for (var pi2 = 0; pi2 < polygon.length; pi2++) {
                    var pa = polygon[pi2], pb = polygon[(pi2+1) % polygon.length];
                    perim += Math.hypot(pb.x - pa.x, pb.y - pa.y);
                }
                var inradius = Math.max(1, perim > 1e-6 ? 2 * area / perim : 1);

                // Per-cell depth from spatially coherent Perlin noise.
                var centroid = polygonCentroid(polygon) || {x: centroidX0, y: centroidY0};
                var depthNoise = noise.get(centroid.x * prange * 0.6, centroid.y * prange * 0.6);
                if (depthNoise < 0) depthNoise = 0;
                if (depthNoise > 1) depthNoise = 1;
                var depth = minDepth + Math.floor(depthNoise * (maxDepth - minDepth + 1));
                if (depth > fullMaxDepth) depth = fullMaxDepth;
                if (depth < 1) depth = 1;

                var endLayer = firstVoronoiLayer - (depth - 1);
                if (endLayer < 1) endLayer = 1;

                cells.push({
                    polygon: polygon,
                    inradius: inradius,
                    endLayer: endLayer
                });
            }
        }
        console.log('Delaunay triangles: ' + cells.length);



var features = {};
var renderTime;

paper.view.autoUpdate = false;

(async () => {

//---- Draw the Layers

// Warm-up: force paper.js to yield/render once before the first real Clipper
// boolean op, so the first op (the bottom layer's frame) isn't the cold one
// that silently returns empty (which dropped a layer, e.g. 11 instead of 12).
paper.view.update();
await new Promise(resolve => setTimeout(resolve, 0));

for (z = 0; z < stacks; z++) {
    pz=z*prange;
    
    drawFrame(z); // Draw the initial frame
    solid(z);

         //-----Draw each layer
        if(z<stacks-1 && z!=0 ){
            if (z==stacks-2){oset = minOffset}else{oset = ~~(minOffset*(stacks-z-1))}
            var li = R.random_int(12, 12);
            for (l=0;l<li;l++){
                //somelines(z); 
            }
            

        }


        
{
    for (var i = 0; i < cells.length; i++) {
        var cell = cells[i];
        if (z < cell.endLayer) continue; // this cell terminates above z — keep solid here (shows color)

        // Shrink ratio: 0 on the top triangulation layer, 1 on the cell's deepest cut layer.
        var distFromTop = firstVoronoiLayer - z;
        var depthSpan = firstVoronoiLayer - cell.endLayer;
        var shrinkRatio = depthSpan > 0 ? (distFromTop / depthSpan) : 0;

        // Scale top-layer gap down for small cells so every cell still gets cut.
        var topInset = Math.min(cellGap, cell.inradius * 0.4);
        var maxInset = cell.inradius * 0.9;
        if (maxInset <= topInset) { maxInset = topInset + 0.5; }

        // Baseline gap between cells on the top layer, then grow inward as z goes down.
        var inset = topInset + shrinkRatio * (maxInset - topInset) * 0.95;

        var insetPoly = offsetPolygonClipper(cell.polygon, -inset);
        if (!insetPoly || insetPoly.length < 3) continue;

        var segs = new Array(insetPoly.length);
        for (var k = 0; k < insetPoly.length; k++) {
            segs[k] = new Point(insetPoly[k].x, insetPoly[k].y);
        }
        var cellPath = new Path({segments: segs, closed: true});
        cut(z, cellPath);
    }
}

    frameIt(z);// finish the layer with a final frame cleanup 

    cutMarks(z);
    hanger(z);// add hanger holes
    if (z == stacks-1) {signature(z);}// sign the top layer
    sheet[z].scale(2.2);
    sheet[z].position = new Point(paper.view.viewSize.width/2, paper.view.viewSize.height/2);
   
    var group = new Group(sheet[z]);
    
    console.log(z)//Show layer completed in console

    paper.view.update();
    await new Promise(resolve => setTimeout(resolve, 0));

}//end z loop

//--------- Finish up the preview ----------------------- 

    // Build the features and trigger an fxhash preview
    features = {};
    features.Size =  ~~(wide/100/ratio)+" x "+~~(high/100/ratio)+" inches";
    features.Width = ~~(wide/100/ratio);
    features.Height = ~~(high/100/ratio);
    features.Depth = stacks*0.0625;
    features.Layers = stacks;
    for (l=stacks;l>0;l--){
    var key = "layer: "+(stacks-l+1)
    features[key] = colors[l-1].Name
    }
    console.log(features);
    $fx.features(features);
    //$fx.preview();

//Begin send to studio.shawnkemp.art **************************************************************
     studioAPI.setApiBase('https://studio-shawnkemp-art.vercel.app');
     if(new URLSearchParams(window.location.search).get('skart')){sendAllExports()};
//End send to studio.shawnkemp.art **************************************************************

      var finalTime = new Date().getTime();
    renderTime = (finalTime - initialTime)/1000
    console.log ('Render took : ' +  renderTime.toFixed(2) + ' seconds' );

    paper.view.autoUpdate = true;
    paper.view.update();

})();

async function sendAllExports() {

        paper.view.update();
        // Send canvas as PNG
        await studioAPI.sendCanvas(myCanvas, $fx.hash, $fx.hash+".png");

        // Send SVG
        await studioAPI.sendSVG(project.exportSVG({asString: true}), $fx.hash, $fx.hash+".svg");

        // send colors
        var content = JSON.stringify(features,null,2);

        // Send text/JSON
        await studioAPI.sendText(JSON.stringify(colors), $fx.hash, "Colors-"+$fx.hash+".json");

        // 2. Add frame
        floatingframe();
        paper.view.update();
        // 3. Framed PNGs (Black, White, Walnut, Maple)
        var frameOptions = [
            { name: "Black", hex: "#1f1f1f" },
            { name: "White", hex: "#f9f9f9" },
            { name: "Walnut", hex: "#60513D" },
            { name: "Maple", hex: "#ebd9c0" }
        ];
        for (var i = 0; i < frameOptions.length; i++) {
            woodframe.style = { fillColor: frameOptions[i].hex };
            var fileName = "Framed" + frameOptions[i].name + "-" + $fx.hash;
            paper.view.update();

            await studioAPI.sendCanvas(myCanvas,  $fx.hash, fileName+".png");
        }
        // 4. Remove frame
        floatingframe();
        // 5. Blueprint SVG
        for (var z = 0; z < stacks; z++) {
            sheet[z].style = {
                fillColor: null,
                strokeWidth: 0.1,
                strokeColor: lightburn[stacks - z - 1].Hex,
                shadowColor: null,
                shadowBlur: null,
                shadowOffset: null
            };
            sheet[z].selected = true;
        }
        paper.view.update();

        // Send SVG
        await studioAPI.sendSVG(project.exportSVG({asString: true}), $fx.hash, "Blueprint-" + $fx.hash+".svg");
        // 6. Plotting SVG
        for (var z = 0; z < stacks; z++) {
            sheet[z].style = {
                fillColor: null,
                strokeWidth: 0.1,
                strokeColor: plottingColors[stacks - z - 1].Hex,
                shadowColor: null,
                shadowBlur: null,
                shadowOffset: null
            };
            sheet[z].selected = true;
        }
        for (var z = 0; z < stacks; z++) {
            if (z < stacks - 1) {
                for (var zs = z + 1; zs < stacks; zs++) {
                    var old = sheet[z];
                    sheet[z] = clipSubtract(sheet[z], sheet[zs]);
                    old.remove();
                }
            }
        }
        paper.view.update();
        // Send SVG
        await studioAPI.sendSVG(project.exportSVG({asString: true}), $fx.hash, "Plotting-" + $fx.hash+".svg");

        // Send features
        await studioAPI.sendFeatures($fx.hash, features);

        console.log("All exports sent!");
        studioAPI.signalComplete();
    }


      

//vvvvvvvvvvvvvvv PROJECT FUNCTIONS vvvvvvvvvvvvvvv 
 
function somelines(z){
        p = []
        y = R.random_int(0, high);
        p[0]=new Point(0,y)
        y2 = R.random_int(0, high);
        p[1]=new Point(wide,y2)
        lines = new Path.Line (p[0],p[1]); 
        mesh = PaperOffset.offsetStroke(lines, minOffset,{ cap: 'butt' });
        mesh.flatten(4);
        mesh.smooth();
        lines.remove();
        join(z,mesh); 
        mesh.remove();

    
}




//^^^^^^^^^^^^^ END PROJECT FUNCTIONS ^^^^^^^^^^^^^ 




//--------- Helper functions ----------------------- 

function floatingframe(){
    var frameWide=~~(34*ratio);var frameReveal = ~~(12*ratio);
  if (framegap.isEmpty()){
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(~~(wide+frameReveal*2), ~~(high+frameReveal*2)), framradius)
        var insideframe = new Path.Rectangle(new Point(frameReveal, frameReveal),new Size(wide, high)) 
        framegap = clipSubtract(outsideframe, insideframe);
        outsideframe.remove();insideframe.remove();
        framegap.scale(2.2);
        framegap.position = new Point(paper.view.viewSize.width/2, paper.view.viewSize.height/2);
        framegap.style = {fillColor: '#1A1A1A', strokeColor: "#1A1A1A", strokeWidth: 1*ratio};
    } else {framegap.removeChildren()} 
    
    if (woodframe.isEmpty()){
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide+frameWide*2+frameReveal*2, high+frameWide*2+frameReveal*2), framradius)
        var insideframe = new Path.Rectangle(new Point(frameWide, frameWide),new Size(wide+frameReveal*2, high+frameReveal*2)) 
        woodframe = clipSubtract(outsideframe, insideframe);
        outsideframe.remove();insideframe.remove();
        woodframe.scale(2.2);
        woodframe.position = new Point(paper.view.viewSize.width/2, paper.view.viewSize.height/2);
        var framegroup = new Group(woodframe);
        woodframe.style = {fillColor: frameColor, strokeColor: "#60513D", strokeWidth: 2*ratio,shadowColor: new Color(0,0,0,[0.5]),shadowBlur: 20,shadowOffset: new Point(10*2.2, 10*2.2)};
    } else {woodframe.removeChildren()} 
    //fileName = "Framed-"+$fx.hash;
}

function rangeInt(range,x,y,z){
    var v = ~~(range-(noise.get(x,y,z)*range*2));
    return (v);
}

// Add shape s to sheet z
function join(z,s){
    var old = sheet[z];
    sheet[z] = clipUnite(s, sheet[z]);
    old.remove();
    s.remove();
}

// Subtract shape s from sheet z
function cut(z,s){
    var old = sheet[z];
    sheet[z] = clipSubtract(sheet[z], s);
    old.remove();
    s.remove();
}

function drawFrame(z){
    var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide, high), framradius)
    var insideframe = new Path.Rectangle(new Point(framewidth, framewidth),new Size(wide-framewidth*2, high-framewidth*2)) 
    //var outsideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2);
    //var insideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2-framewidth);


    sheet[z] = clipSubtract(outsideframe, insideframe);
    outsideframe.remove();insideframe.remove();
}


function solid(z){
    outsideframe = new Path.Rectangle(new Point(1,1),new Size(wide-1, high-1), framradius)
    //outsideframe = new Path.Circle(new Point(wide/2),wide/2)
    var old = sheet[z];
    sheet[z] = clipUnite(sheet[z], outsideframe);
    old.remove();
    outsideframe.remove();
}



function frameIt(z){
        //Trim to size
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide, high), framradius)
        //var outsideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2);
        var old = sheet[z];
        sheet[z] = clipIntersect(outsideframe, sheet[z]);
        old.remove();
        outsideframe.remove();

        //Make sure there is still a solid frame
        var outsideframe = new Path.Rectangle(new Point(0, 0),new Size(wide, high), framradius)
        var insideframe = new Path.Rectangle(new Point(framewidth, framewidth),new Size(wide-framewidth*2, high-framewidth*2))
        //var outsideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2);
        //var insideframe = new Path.Circle(new Point(wide/2, wide/2),wide/2-framewidth);

        var frame = clipSubtract(outsideframe, insideframe);
        outsideframe.remove();insideframe.remove();
        var old = sheet[z];
        sheet[z] = clipUnite(sheet[z], frame);
        old.remove();
        frame.remove();
         
        
        sheet[z].style = {fillColor: colors[z].Hex, strokeColor: linecolor.Hex, strokeWidth: 1*ratio,shadowColor: new Color(0,0,0,[0.3]),shadowBlur: 20,shadowOffset: new Point((stacks-z)*2.3, (stacks-z)*2.3)};
}

function cutMarks(z){
    if (z<stacks-1 && z!=0) {
          for (etch=0;etch<stacks-z;etch++){
                var layerEtch = new Path.Circle(new Point(50+etch*10,25),2)
                cut(z,layerEtch)
            } 
        }
}

function signature(z){
    shawn = new CompoundPath(sig);
    shawn.strokeColor = 'green';
    shawn.fillColor = 'green';
    shawn.strokeWidth = 1;
    shawn.scale(ratio*.9)
    shawn.position = new Point(wide-framewidth-~~(shawn.bounds.width/2), high-framewidth+~~(shawn.bounds.height));
    cut(z,shawn)
}

function hanger (z){
    // Mounting holes, counted from the back layer (z = 0).
    // Sizes are physical diameters in mm and stay the same at every print size.
    var smallHoleMM = 7, smallHoleLayers = 3;  // back layers: small holes
    var largeHoleMM = 12, largeHoleLayers = 1; // next layers: large holes, then none
    if (scale <= 0 || z >= stacks-1 || z >= smallHoleLayers + largeHoleLayers) return;
    var unitsPerMM = 100/25.4*ratio; // 100 units = 1 inch at 8x10
    var r = (z < smallHoleLayers ? smallHoleMM : largeHoleMM)/2*unitsPerMM;

    // Side holes: circles
    layerEtch = new Path.Circle(new Point(framewidth/2, framewidth), r)
    cut(z,layerEtch)

    layerEtch = new Path.Circle(new Point(wide-framewidth/2, framewidth), r)
    cut(z,layerEtch)

    // Center hole: rounded slot, twice as wide as it is tall
    layerEtch = new Path.Rectangle(new Point(wide/2, framewidth/2),new Size(r*4, r*2), r)
    layerEtch.position = new Point(wide/2,framewidth/2);   
    cut(z,layerEtch)
}




//--------- Interaction functions -----------------------
var interactiontext = "Interactions\nB = Blueprint mode\nV = Export SVG\nP = Export PNG\nC = Export colors as TXT\nE = Show layers\nF = Add floating frame\nL = Format for plotting"

view.onDoubleClick = function(event) {
    alert(interactiontext);
    console.log(project.exportJSON());
    //canvas.toBlob(function(blob) {saveAs(blob, tokenData.hash+'.png');});
};

document.addEventListener('keypress', (event) => {

       //Save as SVG 
       if(event.key == "v") {
            var url = "data:image/svg+xml;utf8," + encodeURIComponent(paper.project.exportSVG({asString:true}));
            var key = [];for (l=stacks;l>0;l--){key[stacks-l] = colors[l-1].Name;}; 
            var svg1 = "<!--"+key+"-->" + paper.project.exportSVG({asString:true})
            var url = "data:image/svg+xml;utf8," + encodeURIComponent(svg1);
            var link = document.createElement("a");
            link.download = fileName;
            link.href = url;
            link.click();
            }


        if(event.key == "f") {
            floatingframe();
            
        }
        
        if(event.key == "1") {
            frameColor = {"Hex":"#4C46380", "Name":"Black"};
            fileName = "FramedBlack-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
        if(event.key == "2") {
            frameColor = {"Hex":"#f9f9f9","Name":"White"};
            fileName = "FramedWhite-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
        if(event.key == "3") {
            frameColor = {"Hex":"#60513D","Name":"Walnut"};
            fileName = "FramedWalnut-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
        if(event.key == "4") {
            frameColor = {"Hex":"#ebd9c0","Name":"Maple"};
            fileName = "FramedMaple-"+$fx.hash;
            woodframe.style = {fillColor: frameColor.Hex}
        }
            
        if(event.key == "V") {
            fileName = "Vector-"+$fx.hash;
        }  


       //Format for Lightburn
       if(event.key == "b") {
        fileName = "blueprint-"+$fx.hash;
            for (z=0;z<stacks;z++){
                sheet[z].style = {fillColor: null,strokeWidth: .1,strokeColor: lightburn[stacks-z-1].Hex,shadowColor: null,shadowBlur: null,shadowOffset: null}
                sheet[z].selected = true;}
            }

       //Format for plotting
       if(event.key == "l") {
            fileName = "Plotting-"+$fx.hash;

            for (z=0;z<stacks;z++){
            sheet[z].style = {fillColor: null,strokeWidth: .1,strokeColor: plottingColors[stacks-z-1].Hex,shadowColor: null,shadowBlur: null,shadowOffset: null}
            sheet[z].selected = true;
            }
        
            for (z=0;z<stacks;z++){
                if (z<stacks-1){
                    for (zs=z+1;zs<stacks;zs++){
                        var old = sheet[z];
                        sheet[z] = clipSubtract(sheet[z], sheet[zs]);
                        old.remove();
                    }
                }
                console.log("optimizing")
            }
        }

        //new hash
        if(event.key == " ") {
            setquery("fxhash",null);
            location.reload();
            }

        //help
       if(event.key == "h" || event.key == "/") {
            alert(interactiontext);
            }
             
        //Save as PNG
        if(event.key == "p") {
            canvas.toBlob(function(blob) {saveAs(blob, fileName+'.png');});
            }

        //Export colors as txt
        if(event.key == "c") {
            content = JSON.stringify(features,null,2);
            console.log(content);
            var filename = "Colors-"+$fx.hash + ".txt";
            var blob = new Blob([content], {type: "text/plain;charset=utf-8"});
            saveAs(blob, filename);
            }

        //send to studio.shawnkemp.art
        if(event.key == "s") {
            sendAllExports()
            }  

       //Explode the layers     
       if(event.key == "e") {   
            //floatingframe();  
            h=0;t=0;maxwidth=3000;
               for (z=0; z<sheet.length; z++) { 
               sheet[z].scale(1000/2300)   
               sheet[z].position = new Point(wide/2,high/2);        
                    sheet[z].position.x += wide*h;
                    sheet[z].position.y += high*t;
                    sheet[z].selected = true;
                    if (wide*(h+2) > panelWide) {maxwidth=wide*(h+1);h=0;t++;} else{h++};
                    }  
            paper.view.viewSize.width = maxwidth;
            paper.view.viewSize.height = high*(t+1);
           }
 
}, false); 
}