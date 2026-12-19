"""
build_great_helm.py — reproducible headless build of the c. 1250 Great Helm (eq_great_helm).

Run (from repo root):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python assets/great-helm/build_great_helm.py

Pipeline
  1. Procedural geometry (pure numpy + mathutils CDT, no booleans):
       * barrel shell = analytic parametric surface S(theta, z); eye slits and breaths are
         real holes cut in the (theta, z) parameter domain with a constrained Delaunay
         triangulation, then given chamfered walls -> clean topology, no boolean tears.
       * every face corner gets an explicit custom normal (analytic surface normal on plates,
         dedicated normals on chamfers / walls / rims) -> crisp edges, no blobby smoothing.
       * crown plate with down-turned riveted flange, cruciform reinforcing bands,
         overlapping seam strips, dome-headed rivets (+ peened tails inside), leather lining.
  2. Smart-UV atlas, Cycles bake of procedural PBR shaders -> BaseColor / ORM / Normal maps.
  3. Rewire to plain image-based Principled BSDF materials and export great_helm.glb
     (+Y up, front = +Z, origin at centre of mass, all transforms applied).

Coordinates while building: Blender native, Z up, front of the helm faces -Y, 1 unit = 1 m.
The glTF exporter converts this to +Y up / front +Z.
"""

import bpy
import math
import os
import sys
import json
import time
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
GLB_PATH = os.path.join(HERE, "great_helm.glb")
CACHE_DIR = os.path.join(HERE, ".cache")          # baked PNG intermediates (git-ignored)
TEX_SIZE = int(os.environ.get("HELM_TEX_SIZE", "2048"))
BAKE_SAMPLES = int(os.environ.get("HELM_BAKE_SAMPLES", "64"))
JPEG_QUALITY = int(os.environ.get("HELM_JPEG_QUALITY", "90"))
SKIP_BAKE = os.environ.get("HELM_SKIP_BAKE") == "1"   # fast geometry-only iteration

def log(*a):
    print("[helm %6.1fs]" % (time.time() - T0), *a, flush=True)

# ----------------------------------------------------------------------------------------
# Dimensions (metres)
# ----------------------------------------------------------------------------------------
A0, B0 = 0.1075, 0.1175        # half width (ear-ear) / half depth (front-back) of barrel
PROW, PROW_W = 0.006, 0.42     # forward centre-line contour: amount (m) / angular width (rad)
ZT = 0.292                     # crown seam datum (top of barrel plan)
BARREL_TOP = ZT + 0.0009       # actual top edge of barrel plates (hidden under crown flange)
DIP, ARCH, BACKLIFT = 0.008, 0.012, 0.004   # lower edge: chin dip / shoulder arch / nape lift
T = 0.003                      # plate thickness
C_OUT, C_IN = 0.0006, 0.0004   # chamfer on outer / inner edge of cut openings
SINK = 0.0005                  # raised parts sink this far into the parent plate (no gaps)

# crown plate
FL, TC, GAP = 0.014, 0.0025, 0.0003   # flange drop, crown plate thickness, flange gap
D_OUT = GAP + TC
RT, DOME = 0.005, 0.006               # flange->top turn radius, crown dome rise
N_CR = 80

# eye slits (ocularia) & breaths
SLIT_Z0, SLIT_Z1 = 0.186, 0.198
SLIT_S0, SLIT_S1 = 0.0155, 0.090      # arc length from front centre line
BREATH_R = 0.0026
BREATH_COLS = [0.026, 0.039, 0.052, 0.065]
BREATH_ROWS = [0.066, 0.080, 0.094, 0.108, 0.122, 0.136]

# reinforcing bands
STRIP_HW, STRIP_H = 0.012, 0.0030     # vertical centre strip: half width, height proud
BROW_Z0, BROW_Z1, BROW_H = 0.1995, 0.2255, 0.0024
SEAM_HW, SEAM_H = 0.008, 0.0012       # overlapping seam strips (sides + rear)

# interior lining
LIN_Z0, LIN_Z1, LT = 0.203, 0.247, 0.003

MAT_STEEL, MAT_RIVET, MAT_INTERIOR, MAT_LEATHER = 0, 1, 2, 3
MAT_NAMES = ["mat_forged_steel", "mat_rivets_iron", "mat_interior_dark_iron", "mat_leather_lining"]

# ----------------------------------------------------------------------------------------
# Analytic surface of the barrel
# ----------------------------------------------------------------------------------------
def wrap(th):
    return (th + np.pi) % (2 * np.pi) - np.pi

def plan(th, z):
    th = np.asarray(th, float); z = np.asarray(z, float)
    zn = z / ZT
    swell = 1.0 + 0.012 * np.sin(np.pi * np.clip(zn, 0.0, 1.0))   # gentle forged belly
    a = A0 * (swell - 0.045 * zn ** 2)                               # slight taper to crown
    b = B0 * (swell - 0.035 * zn ** 2)
    x = a * np.sin(th)
    y = -b * np.cos(th) - PROW * np.exp(-(wrap(th) / PROW_W) ** 2)
    return x, y

def surf(th, z):
    th, z = np.broadcast_arrays(np.asarray(th, float), np.asarray(z, float))
    x, y = plan(th, z)
    return np.stack([x, y, z], axis=-1)

def normal(th, z, e=1e-5):
    th, z = np.broadcast_arrays(np.asarray(th, float), np.asarray(z, float))
    t = surf(th + e, z) - surf(th - e, z)
    v = surf(th, z + e) - surf(th, z - e)
    n = np.cross(t, v)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)

def zb(th):
    th = np.asarray(th, float)
    c = np.cos(th)
    return ARCH * np.sin(th) ** 2 - DIP * ((1 + c) / 2) ** 3 + BACKLIFT * ((1 - c) / 2) ** 3

def hnormal(th, z, e=1e-5):
    """horizontal outward normal of the plan curve"""
    x1, y1 = plan(th + e, z); x0, y0 = plan(th - e, z)
    nx, ny = (y1 - y0), -(x1 - x0)
    l = np.hypot(nx, ny)
    return np.stack([nx / l, ny / l, np.zeros_like(nx)], axis=-1)

_tab = {}
def arc_table(z):
    key = round(float(z), 5)
    if key not in _tab:
        th = np.linspace(-1.5 * np.pi, 1.5 * np.pi, 6001)
        P = surf(th, key)
        s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        s -= s[3000]
        _tab[key] = (th, s)
    return _tab[key]

def theta_of_s(s, z):
    th, S = arc_table(z); return float(np.interp(s, S, th))

def s_of_theta(t, z):
    th, S = arc_table(z); return float(np.interp(t, th, S))

def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)

# ----------------------------------------------------------------------------------------
# Mesh builder: triangles only, explicit per-corner normals, per-face material
# ----------------------------------------------------------------------------------------
class MB:
    def __init__(self):
        self.V, self.F, self.FN, self.FM = [], [], [], []
        self.degenerate = 0

    def add(self, p):
        self.V.append((float(p[0]), float(p[1]), float(p[2])))
        return len(self.V) - 1

    def addn(self, P):
        s = len(self.V)
        self.V.extend(tuple(map(float, p)) for p in np.asarray(P, float).reshape(-1, 3))
        return list(range(s, len(self.V)))

    def tri(self, a, b, c, na, nb, nc, mat):
        pa, pb, pc = (np.array(self.V[i]) for i in (a, b, c))
        fn = np.cross(pb - pa, pc - pa)
        if np.linalg.norm(fn) < 1e-13 or len({a, b, c}) < 3:
            self.degenerate += 1
            return
        if np.dot(fn, np.asarray(na) + np.asarray(nb) + np.asarray(nc)) < 0:
            b, c, nb, nc = c, b, nc, nb
        self.F.append((a, b, c))
        self.FN.append((tuple(map(float, na)), tuple(map(float, nb)), tuple(map(float, nc))))
        self.FM.append(mat)

    def quad(self, a, b, c, d, na, nb, nc, nd, mat):
        V = self.V
        dac = sum((V[a][i] - V[c][i]) ** 2 for i in range(3))
        dbd = sum((V[b][i] - V[d][i]) ** 2 for i in range(3))
        if dac <= dbd:
            self.tri(a, b, c, na, nb, nc, mat); self.tri(a, c, d, na, nc, nd, mat)
        else:
            self.tri(a, b, d, na, nb, nd, mat); self.tri(b, c, d, nb, nc, nd, mat)

    def strip(self, A, B, NA, NB, mat, closed=True):
        n = len(A)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            self.quad(A[i], A[j], B[j], B[i], NA[i], NA[j], NB[j], NB[i], mat)

    def strip_flat(self, A, B, hint, mat, closed=True):
        n = len(A)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            pa, pb, pc, pd = (np.array(self.V[k]) for k in (A[i], A[j], B[j], B[i]))
            fn = np.cross(pc - pa, pd - pb)
            fn = fn / (np.linalg.norm(fn) + 1e-30)
            if np.dot(fn, hint[i]) < 0:
                fn = -fn
            self.quad(A[i], A[j], B[j], B[i], fn, fn, fn, fn, mat)

mb = MB()

# ----------------------------------------------------------------------------------------
# Helpers: 2D polygons, point-in-polygon
# ----------------------------------------------------------------------------------------
def pip(points, loops):
    pts = np.asarray(points, float)
    inside = np.zeros(len(pts), bool)
    px, py = pts[:, 0:1], pts[:, 1:2]
    for L in loops:
        x1, y1 = L[:, 0][None, :], L[:, 1][None, :]
        x2, y2 = np.roll(L[:, 0], -1)[None, :], np.roll(L[:, 1], -1)[None, :]
        with np.errstate(divide="ignore", invalid="ignore"):
            xint = (x2 - x1) * (py - y1) / (y2 - y1) + x1
        cond = ((y1 > py) != (y2 > py)) & (px < xint)
        inside ^= (cond.sum(axis=1) % 2 == 1)
    return inside

def rounded_rect(s0, s1, z0, z1, rc, ncorner=3, maxseg=0.005):
    """CCW polygon in (s, z) with rounded corners and subdivided straight edges"""
    pts = []
    corners = [((s1 - rc, z0 + rc), -90), ((s1 - rc, z1 - rc), 0),
               ((s0 + rc, z1 - rc), 90), ((s0 + rc, z0 + rc), 180)]
    arcs = []
    for (cx, cz), a0 in corners:
        arcs.append([(cx + rc * math.cos(math.radians(a0 + 90 * k / ncorner)),
                      cz + rc * math.sin(math.radians(a0 + 90 * k / ncorner)))
                     for k in range(ncorner + 1)])
    for i in range(4):
        pts.extend(arcs[i])
        a = np.array(arcs[i][-1]); b = np.array(arcs[(i + 1) % 4][0])
        nseg = max(1, int(math.ceil(np.linalg.norm(b - a) / maxseg)))
        for k in range(1, nseg):
            pts.append(tuple(a + (b - a) * k / nseg))
    return np.array(pts)

def circle(sc, zc, r, k=10):
    return np.array([(sc + r * math.cos(2 * math.pi * i / k), zc + r * math.sin(2 * math.pi * i / k))
                     for i in range(k)])

def offset_normals(poly):
    """outward (away from enclosed area) mitred vertex normals of a CCW polygon"""
    prev, nxt = np.roll(poly, 1, 0), np.roll(poly, -1, 0)
    e1, e2 = poly - prev, nxt - poly
    n1 = np.c_[e1[:, 1], -e1[:, 0]]; n1 /= np.linalg.norm(n1, axis=1, keepdims=True)
    n2 = np.c_[e2[:, 1], -e2[:, 0]]; n2 /= np.linalg.norm(n2, axis=1, keepdims=True)
    o = n1 + n2; o /= np.linalg.norm(o, axis=1, keepdims=True)
    miter = 1.0 / np.clip((o * n1).sum(1), 0.6, 1.0)
    return o * miter[:, None]

# ----------------------------------------------------------------------------------------
# Openings (eye slits, breaths): chamfered rims, return CDT boundary loops
# ----------------------------------------------------------------------------------------
def front_param(pts):
    return np.array([(theta_of_s(s, z), z) for s, z in pts])

def hole_rim(poly):
    o = offset_normals(poly)
    p0 = front_param(poly)
    pc = front_param(poly + o * C_OUT)
    pi_ = front_param(poly + o * C_IN)
    S0, n0 = surf(p0[:, 0], p0[:, 1]), normal(p0[:, 0], p0[:, 1])
    Sc = surf(pc[:, 0], pc[:, 1])
    Si, ni = surf(pi_[:, 0], pi_[:, 1]), normal(pi_[:, 0], pi_[:, 1])
    o3 = Sc - S0
    o3 -= (o3 * n0).sum(1)[:, None] * n0
    o3 = unit(o3)
    L0 = mb.addn(Sc)
    L1 = mb.addn(S0 - n0 * C_OUT)
    L2 = mb.addn(S0 - n0 * (T - C_IN))
    L3 = mb.addn(Si - ni * T)
    ch_o, wall, ch_i = unit(n0 - o3), -o3, unit(-n0 - o3)
    mb.strip(L0, L1, ch_o, ch_o, MAT_STEEL)
    mb.strip(L1, L2, wall, wall, MAT_STEEL)
    mb.strip(L2, L3, ch_i, ch_i, MAT_STEEL)
    return (L0, pc), (L3, pi_)

# ----------------------------------------------------------------------------------------
# Barrel shell
# ----------------------------------------------------------------------------------------
N_AR = 76
DTH = 2 * np.pi / N_AR
RM = 0.113          # metric scale for the CDT parameter domain U = theta * RM
DZ = 0.012

def build_barrel():
    holes = []
    for side in (-1, 1):
        s0, s1 = (SLIT_S0, SLIT_S1) if side > 0 else (-SLIT_S1, -SLIT_S0)
        holes.append(rounded_rect(s0, s1, SLIT_Z0, SLIT_Z1, 0.0015))
        for r, zc in enumerate(BREATH_ROWS):
            for sc in BREATH_COLS:
                sc2 = sc + (0.0065 if r % 2 else 0.0)
                holes.append(circle(side * sc2, zc, BREATH_R))
    outer_holes, inner_holes = [], []
    for poly in holes:
        a, b = hole_rim(poly)
        outer_holes.append(a); inner_holes.append(b)
    log("openings:", len(holes))

    # lower edge: rolled (semicircular) rim
    thb = -np.pi + DTH * np.arange(N_AR)
    zbb = zb(thb)
    Pb, nb = surf(thb, zbb), normal(thb, zbb)
    ob = mb.addn(Pb); ib = mb.addn(Pb - nb * T)
    e = 1e-4
    tan = surf(thb + e, zb(thb + e)) - surf(thb - e, zb(thb - e))
    m = unit(np.cross(tan, nb))
    m[m[:, 2] > 0] *= -1
    rings, rN = [ob], [nb]
    for j in range(1, 6):
        phi = j * math.pi / 6
        N = nb * math.cos(phi) + m * math.sin(phi)
        rings.append(mb.addn(Pb - nb * T / 2 + N * T / 2)); rN.append(N)
    rings.append(ib); rN.append(-nb)
    for j in range(6):
        mb.strip(rings[j], rings[j + 1], rN[j], rN[j + 1], MAT_STEEL)

    # top edge (hidden under crown flange)
    ztop = np.full_like(thb, BARREL_TOP)
    Pt, nt = surf(thb, ztop), normal(thb, ztop)
    ot = mb.addn(Pt); it = mb.addn(Pt - nt * T)
    mb.strip_flat(ot, it, np.tile([0, 0, 1.0], (N_AR, 1)), MAT_STEEL)

    # rear seam column (theta = +-pi), merged
    ns = int(round((BARREL_TOP - zb(np.pi)) / DZ))
    zs = np.linspace(float(zb(np.pi)), BARREL_TOP, ns + 1)[1:-1]
    Ps, nsn = surf(-np.pi, zs), normal(-np.pi, zs)
    os_ = mb.addn(Ps); is_ = mb.addn(Ps - nsn * T)

    def outer_boundary(o_b, o_t, o_s):
        par, idx = [], []
        for k in range(N_AR + 1):
            th = -np.pi + k * DTH; par.append((th, float(zb(th)))); idx.append(o_b[k % N_AR])
        for j in range(len(zs)):
            par.append((np.pi, zs[j])); idx.append(o_s[j])
        for k in range(N_AR, -1, -1):
            th = -np.pi + k * DTH; par.append((th, BARREL_TOP)); idx.append(o_t[k % N_AR])
        for j in range(len(zs) - 1, -1, -1):
            par.append((-np.pi, zs[j])); idx.append(o_s[j])
        return (idx, np.array(par))

    hole_uv = [np.c_[p[:, 0] * RM, p[:, 1]] for _, p in outer_holes]
    steiner = steiner_points(hole_uv)
    log("steiner points:", len(steiner))
    surface_cdt([outer_boundary(ob, ot, os_)] + outer_holes, steiner, inner=False)
    surface_cdt([outer_boundary(ib, it, is_)] + inner_holes, steiner, inner=True)

def steiner_points(hole_loops):
    pts = []
    z, j = -0.012, 0
    while z < BARREL_TOP:
        off = 0.5 * DTH if j % 2 else 0.0
        for k in range(N_AR):
            pts.append((-np.pi + off + k * DTH, z))
        z += DZ; j += 1
    P = np.array(pts)
    keep = (P[:, 1] > zb(P[:, 0]) + 0.45 * DZ) & (P[:, 1] < BARREL_TOP - 0.45 * DZ) \
        & (np.abs(P[:, 0]) < np.pi - 0.4 * DTH)
    UZ = np.c_[P[:, 0] * RM, P[:, 1]]
    allh = np.concatenate(hole_loops)
    d = np.min(np.linalg.norm(UZ[:, None, :] - allh[None, :, :], axis=2), axis=1)
    keep &= d > 0.5 * DTH * RM
    keep &= ~pip(UZ, hole_loops)
    return P[keep]

def surface_cdt(loops, steiner, inner):
    pts, idx, edges, loops2d = [], [], [], []
    for lidx, lpar in loops:
        base, K = len(pts), len(lidx)
        for (th, z), vi in zip(lpar, lidx):
            pts.append(Vector((th * RM, z))); idx.append(vi)
        edges += [(base + i, base + (i + 1) % K) for i in range(K)]
        loops2d.append(np.c_[lpar[:, 0] * RM, lpar[:, 1]])
    for th, z in steiner:
        pts.append(Vector((th * RM, z))); idx.append(None)
    overts, _, ofaces, orig_v, _, _ = delaunay_2d_cdt(pts, edges, [], 0, 1e-9, True)
    params = np.array([(v.x / RM, v.y) for v in overts])
    N = normal(params[:, 0], params[:, 1])
    if inner:
        N = -N
    vmap, fresh = [], 0
    for i, ov in enumerate(overts):
        mi = next((idx[o] for o in orig_v[i] if idx[o] is not None), None)
        if mi is None:
            th, z = params[i]
            P = surf(th, z) + (N[i] * T if inner else 0.0)
            mi = mb.add(P)
            if not orig_v[i]:
                fresh += 1
        vmap.append(mi)
    F = np.array(ofaces)
    cent = np.array([[(overts[a].x + overts[b].x + overts[c].x) / 3, (overts[a].y + overts[b].y + overts[c].y) / 3]
                     for a, b, c in F])
    ok = pip(cent, loops2d)
    mat = MAT_INTERIOR if inner else MAT_STEEL
    for (a, b, c), good in zip(F, ok):
        if good:
            mb.tri(vmap[a], vmap[b], vmap[c], N[a], N[b], N[c], mat)
    log("CDT", "inner" if inner else "outer", "tris:", int(ok.sum()), "unexpected new verts:", fresh)

# ----------------------------------------------------------------------------------------
# Raised plates (bands, seam strips)
# ----------------------------------------------------------------------------------------
def raised_patch(mapfn, u0, u1, w0, w1, h, mat=MAT_STEEL, c=0.0006, du=0.008, dw=0.009):
    nu = max(1, int(math.ceil((u1 - u0 - 2 * c) / du)))
    nw = max(2, int(math.ceil((w1 - w0 - 2 * c) / dw)))
    ui, wi = np.linspace(u0 + c, u1 - c, nu + 1), np.linspace(w0 + c, w1 - c, nw + 1)
    uo, wo = np.linspace(u0, u1, nu + 1), np.linspace(w0, w1, nw + 1)

    def on(u, w, off):
        th, z = mapfn(u, w)
        n = normal(th, z)
        return surf(th, z) + n * off, n

    G, GN = {}, {}
    for i in range(nu + 1):
        for j in range(nw + 1):
            P, n = on(ui[i], wi[j], h)
            G[i, j] = mb.add(P); GN[i, j] = n
    for i in range(nu):
        for j in range(nw):
            mb.quad(G[i, j], G[i + 1, j], G[i + 1, j + 1], G[i, j + 1],
                    GN[i, j], GN[i + 1, j], GN[i + 1, j + 1], GN[i, j + 1], mat)
    per = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nw)] + \
          [(i, nw) for i in range(nu, 0, -1)] + [(0, j) for j in range(nw, 0, -1)]
    CB, WB = {}, {}
    for key in per:
        i, j = key
        CB[key] = mb.add(on(uo[i], wo[j], h - c)[0])
        WB[key] = mb.add(on(uo[i], wo[j], -SINK)[0])
    eps = 1e-4
    for k in range(len(per)):
        a, b = per[k], per[(k + 1) % len(per)]
        if a[1] == 0 and b[1] == 0: o2 = (0, -1)
        elif a[0] == nu and b[0] == nu: o2 = (1, 0)
        elif a[1] == nw and b[1] == nw: o2 = (0, 1)
        else: o2 = (-1, 0)
        nrm = {}
        for key in (a, b):
            u, w = uo[key[0]], wo[key[1]]
            P0, n0 = on(u, w, 0.0)
            P1, _ = on(u + o2[0] * eps, w + o2[1] * eps, 0.0)
            o3 = P1 - P0; o3 -= np.dot(o3, n0) * n0; o3 /= np.linalg.norm(o3)
            nrm[key] = (unit(GN[key] + o3), o3)
        mb.quad(G[a], G[b], CB[b], CB[a], nrm[a][0], nrm[b][0], nrm[b][0], nrm[a][0], mat)
        mb.quad(CB[a], CB[b], WB[b], WB[a], nrm[a][1], nrm[b][1], nrm[b][1], nrm[a][1], mat)

# ----------------------------------------------------------------------------------------
# Rivets
# ----------------------------------------------------------------------------------------
def rivet(P, n, r, hgt, segs=10, alphas=(0, 30, 60), sink=0.0004, mat=MAT_RIVET):
    n = unit(n)
    t1 = unit(np.cross(n, [0, 0, 1.0]) if abs(n[2]) < 0.9 else np.cross(n, [1.0, 0, 0]))
    t2 = np.cross(n, t1)
    rings, rN = [], []
    for a in alphas:
        a = math.radians(a)
        pts, nrm = [], []
        for k in range(segs):
            phi = 2 * math.pi * k / segs
            d = math.cos(phi) * t1 + math.sin(phi) * t2
            pts.append(P + d * r * math.cos(a) + n * (hgt * math.sin(a) - sink))
            nrm.append(unit(d * math.cos(a) / r + n * math.sin(a) / hgt))
        rings.append(mb.addn(pts)); rN.append(nrm)
    for j in range(len(rings) - 1):
        mb.strip(rings[j], rings[j + 1], rN[j], rN[j + 1], mat)
    pole = mb.add(P + n * (hgt - sink))
    last = rings[-1]
    for k in range(segs):
        k2 = (k + 1) % segs
        mb.tri(last[k], last[k2], pole, rN[-1][k], rN[-1][k2], n, mat)

RIVET_LOG = []

def peen(th, z):
    """peened rivet tail on the inside (on the leather lining where it covers the wall)"""
    P, n = surf(th, z), normal(th, z)
    if LIN_Z0 + LT + 0.0022 <= z <= LIN_Z1 - LT - 0.0022:
        off = T + LT
    elif z < LIN_Z0 - 0.0025 or z > LIN_Z1 + 0.0025:
        off = T
    else:
        raise ValueError("rivet tail collides with lining edge at z=%.4f" % z)
    rivet(P - n * off, -n, 0.0020, 0.0007, segs=6, alphas=(0, 45), sink=0.00025)

def shell_rivet(th, z, h_surface, r=0.0032, hgt=0.0018, where=""):
    P, n = surf(th, z), normal(th, z)
    rivet(P + n * h_surface, n, r, hgt)
    peen(th, z)
    RIVET_LOG.append(where)

# ----------------------------------------------------------------------------------------
# Crown plate with riveted flange
# ----------------------------------------------------------------------------------------
def build_crown():
    th = 2 * np.pi * np.arange(N_CR) / N_CR
    up = np.array([0, 0, 1.0])

    def ring_flange(d, z):
        zz = np.full_like(th, z)
        x, y = plan(th, zz)
        nh = hnormal(th, zz)
        return np.stack([x, y, zz], -1) + nh * d, nh

    xT, yT = plan(th, np.full_like(th, ZT))
    baseT = np.stack([xT, yT, np.full_like(th, ZT)], -1)
    nhT = hnormal(th, np.full_like(th, ZT))
    R = np.hypot(xT, yT)[:, None]

    def turn(d0, rad, a):
        a = math.radians(a)
        P = baseT + nhT * (d0 + rad * math.cos(a)) + up * rad * math.sin(a)
        return P, unit(nhT * math.cos(a) + up * math.sin(a))

    def dome(rho, dz):
        P = (baseT + nhT * (D_OUT - RT)) * np.array([rho, rho, 1.0])
        P[:, 2] = ZT + RT + DOME * (1 - rho ** 2) ** 2 - dz
        slope = 4 * DOME * rho * (1 - rho ** 2) / R
        return P, unit(up + nhT * slope)

    outer = []
    for z in (ZT - FL, ZT - FL / 2, ZT):
        outer.append(ring_flange(D_OUT, z))
    for a in (30, 60, 90):
        outer.append(turn(D_OUT - RT, RT, a))
    for rho in (0.85, 0.65, 0.42, 0.2):
        outer.append(dome(rho, 0.0))
    inner = []
    for z in (ZT - FL, ZT - FL / 2, ZT):
        P, nh = ring_flange(GAP, z); inner.append((P, -nh))
    for a in (30, 60, 90):
        P, N = turn(D_OUT - RT, RT - TC, a); inner.append((P, -N))
    for rho in (0.85, 0.65, 0.42, 0.2):
        P, N = dome(rho, TC); inner.append((P, -N))
    # flange lower rim, rounded
    rim = []
    for phi in (135, 90, 45):          # from inner flange face round to outer flange face
        p = math.radians(phi)
        zz = np.full_like(th, ZT - FL)
        x, y = plan(th, zz); nh = hnormal(th, zz)
        dc, r = (D_OUT + GAP) / 2, TC / 2
        P = np.stack([x, y, zz], -1) + nh * (dc + r * math.cos(p)) - up * r * math.sin(p)
        rim.append((P, unit(nh * math.cos(p) - up * math.sin(p))))
    profile = list(reversed(inner)) + rim + outer   # inner pole side ... outer pole side
    ids = [mb.addn(P) for P, _ in profile]
    for k in range(len(profile) - 1):
        mat = MAT_INTERIOR if k < len(inner) - 1 else MAT_STEEL
        mb.strip(ids[k], ids[k + 1], profile[k][1], profile[k + 1][1], mat)
    for ring, (P, N), z, nn, mat in (
            (ids[0], profile[0], ZT + RT + DOME - TC, -up, MAT_INTERIOR),
            (ids[-1], profile[-1], ZT + RT + DOME, up, MAT_STEEL)):
        pole = mb.add((0, 0, z))
        for k in range(N_CR):
            k2 = (k + 1) % N_CR
            mb.tri(ring[k], ring[k2], pole, N[k], N[k2], nn, mat)
    # flange rivets
    zr = ZT - FL / 2
    for k in range(24):
        t = 2 * np.pi * k / 24
        x, y = plan(t, zr); nh = hnormal(t, zr)
        P = np.array([x, y, zr]) + nh * D_OUT
        rivet(P, nh, 0.0028, 0.0016)
        peen(t, zr)
        RIVET_LOG.append("crown")

# ----------------------------------------------------------------------------------------
# Leather lining band (interior suspension)
# ----------------------------------------------------------------------------------------
def build_lining():
    NL = 64
    th = -np.pi + 2 * np.pi * np.arange(NL) / NL
    up = np.array([0, 0, 1.0])
    r = LT
    rings = []
    def at(z):
        zz = np.full_like(th, z)
        return surf(th, zz), normal(th, zz)
    S, n = at(LIN_Z0 + r)
    for phi in (90, 60, 30):
        p = math.radians(phi)
        C = S - n * T
        P = C - n * r * math.cos(p) - up * r * math.sin(p)
        if phi == 90: P = P + n * 0.0004
        rings.append((P, unit(-n * math.cos(p) - up * math.sin(p))))
    for z in (LIN_Z0 + r, (LIN_Z0 + LIN_Z1) / 2, LIN_Z1 - r):
        S, n = at(z); rings.append((S - n * (T + r), -n))
    S, n = at(LIN_Z1 - r)
    for phi in (30, 60, 90):
        p = math.radians(phi)
        P = S - n * T - n * r * math.cos(p) + up * r * math.sin(p)
        if phi == 90: P = P + n * 0.0004
        rings.append((P, unit(-n * math.cos(p) + up * math.sin(p))))
    ids = [mb.addn(P) for P, _ in rings]
    for k in range(len(rings) - 1):
        mb.strip(ids[k], ids[k + 1], rings[k][1], rings[k + 1][1], MAT_LEATHER)

# ----------------------------------------------------------------------------------------
# Assemble
# ----------------------------------------------------------------------------------------
def build_geometry():
    build_barrel()
    build_crown()
    build_lining()

    front = lambda s, z: (theta_of_s(s, z), z)
    # vertical centre strip (continuous, on top), brow band halves tuck under it
    z_strip0, z_strip1 = float(zb(0.0)) + 0.0025, ZT - FL - 0.002
    raised_patch(lambda u, w: (theta_of_s(w, u), u), z_strip0, z_strip1, -STRIP_HW, STRIP_HW, STRIP_H)
    zmid = (BROW_Z0 + BROW_Z1) / 2
    s90 = s_of_theta(np.pi / 2, zmid)
    s_end = s90 + SEAM_HW + 0.011          # brow band laps just over the side seam strips
    raised_patch(front, -s_end, -STRIP_HW + 0.002, BROW_Z0, BROW_Z1, BROW_H)
    raised_patch(front, STRIP_HW - 0.002, s_end, BROW_Z0, BROW_Z1, BROW_H)

    # seam strips: sides (split by brow band) + rear (continuous)
    def strap_map(thc):
        return lambda u, w: (theta_of_s(s_of_theta(thc, u) + w, u), u)
    for thc in (-np.pi / 2, np.pi / 2):
        z0 = float(zb(thc)) + 0.0025
        raised_patch(strap_map(thc), z0, BROW_Z0 + 0.0015, -SEAM_HW, SEAM_HW, SEAM_H)
        raised_patch(strap_map(thc), BROW_Z1 - 0.0015, ZT - FL - 0.002, -SEAM_HW, SEAM_HW, SEAM_H)
    raised_patch(strap_map(np.pi), float(zb(np.pi)) + 0.0025, ZT - FL - 0.002, -SEAM_HW, SEAM_HW, SEAM_H)

    # rivets ------------------------------------------------------------------------
    for z in (0.008, 0.048, 0.088, 0.128, 0.168, zmid, 0.258):
        shell_rivet(0.0, z, STRIP_H, where="centre strip")
    for side in (-1, 1):
        for s in (0.030, 0.060, 0.090, 0.120, 0.150, s90):
            shell_rivet(theta_of_s(side * s, zmid), zmid, BROW_H, where="brow band")
        thc = side * np.pi / 2
        for z in (0.030, 0.072, 0.114, 0.156, 0.255):
            shell_rivet(thc, z, SEAM_H, r=0.0028, hgt=0.0016, where="side seam")
    for z in (0.030, 0.080, 0.130, 0.180, 0.225, 0.262):
        shell_rivet(np.pi, z, SEAM_H, r=0.0028, hgt=0.0016, where="rear seam")

def make_object():
    V = np.array(mb.V)
    F = np.array(mb.F)
    M = np.array(mb.FM)
    # centre of mass: area-weighted centroid of metal faces (uniform plate thickness)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    w = area * (M != MAT_LEATHER)
    com = ((a + b + c) / 3 * w[:, None]).sum(0) / w.sum()
    V = V - com
    log("verts:", len(V), "tris:", len(F), "degenerate skipped:", mb.degenerate,
        "COM shift:", np.round(com, 4))

    me = bpy.data.meshes.new("eq_great_helm")
    me.from_pydata(V.tolist(), [], F.tolist())
    me.update()
    assert len(me.polygons) == len(F), "face count changed"
    me.polygons.foreach_set("material_index", M.tolist())
    try:
        me.polygons.foreach_set("use_smooth", [True] * len(F))
    except Exception:
        me.shade_smooth()
    loop_normals = [n for fn in mb.FN for n in fn]
    me.normals_split_custom_set(loop_normals)
    me.update()
    obj = bpy.data.objects.new("eq_great_helm", me)
    bpy.context.scene.collection.objects.link(obj)
    for name in MAT_NAMES:
        mat = bpy.data.materials.new(name)
        try:
            mat.use_nodes = True
        except Exception:
            pass
        me.materials.append(mat)
    return obj, com

# ----------------------------------------------------------------------------------------
# UVs
# ----------------------------------------------------------------------------------------
def unwrap(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004,
                             area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    log("UV islands packed; uv layers:", [u.name for u in obj.data.uv_layers])

# ----------------------------------------------------------------------------------------
# Procedural PBR shaders (bake sources)
# ----------------------------------------------------------------------------------------
class NB:
    def __init__(self, mat):
        self.nt = mat.node_tree
        self.nt.nodes.clear()

    def node(self, t, **props):
        n = self.nt.nodes.new(t)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.link(v, sock)
        else:
            if isinstance(v, tuple) and len(v) == 3 and len(sock.default_value) == 4:
                v = (*v, 1.0)
            sock.default_value = v

    def math(self, op, a, b=None, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        return n.outputs[0]

    def madd(self, a, mul, add, clamp=False):
        n = self.node("ShaderNodeMath", operation="MULTIPLY_ADD", use_clamp=clamp)
        self.put(n.inputs[0], a); self.put(n.inputs[1], mul); self.put(n.inputs[2], add)
        return n.outputs[0]

    def mix(self, fac, a, b):
        n = self.node("ShaderNodeMix", data_type="RGBA", clamp_factor=True)
        f = next(s for s in n.inputs if s.identifier == "Factor_Float")
        ia = next(s for s in n.inputs if s.identifier == "A_Color")
        ib = next(s for s in n.inputs if s.identifier == "B_Color")
        self.put(f, fac); self.put(ia, a); self.put(ib, b)
        return next(s for s in n.outputs if s.identifier == "Result_Color")

    def noise(self, co, scale, detail, rough, distortion=0.0):
        n = self.node("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        n.inputs["Distortion"].default_value = distortion
        self.link(co, n.inputs["Vector"])
        return n.outputs[0]

    def ramp(self, fac, stops):
        n = self.node("ShaderNodeValToRGB")
        el = n.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for e, (pos, col) in zip(el, stops):
            e.position = pos; e.color = (*col, 1.0)
        self.link(fac, n.inputs[0])
        return n.outputs["Color"]


def metal_shader(mat, P):
    nb = NB(mat)
    co = nb.node("ShaderNodeTexCoord").outputs["Object"]
    big = nb.noise(co, 5.0, 3, 0.5)
    mid = nb.noise(co, P["mid_scale"], 8, 0.62, 0.15)
    fine = nb.noise(co, 160.0, 4, 0.6)
    grain = nb.noise(co, 1400.0, 2, 0.5)
    vor = nb.node("ShaderNodeTexVoronoi", feature="SMOOTH_F1")
    vor.inputs["Scale"].default_value = P["hammer_scale"]
    vor.inputs["Smoothness"].default_value = 1.0
    vor.inputs["Randomness"].default_value = 0.85
    nb.link(co, vor.inputs["Vector"])
    dimple = vor.outputs["Distance"]
    ao = nb.node("ShaderNodeAmbientOcclusion", samples=16, only_local=True)
    ao.inputs["Distance"].default_value = 0.012
    aof = ao.outputs["AO"]
    bev = nb.node("ShaderNodeBevel", samples=8)
    bev.inputs["Radius"].default_value = 0.0009
    geo = nb.node("ShaderNodeNewGeometry")
    dot = nb.node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    nb.link(bev.outputs["Normal"], dot.inputs[0]); nb.link(geo.outputs["Normal"], dot.inputs[1])
    edge = nb.madd(nb.math("SUBTRACT", 1.0, dot.outputs["Value"]), 14.0, -0.02, clamp=True)
    crev = nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, aof), 1.7, clamp=True)
    crev = nb.math("MULTIPLY", crev, nb.madd(mid, 0.6, 0.55), clamp=True)

    mott = nb.madd(mid, 0.65, 0.0)
    mott = nb.math("ADD", mott, nb.math("MULTIPLY", big, 0.35))
    col = nb.ramp(mott, [(0.32, P["dark"]), (0.52, P["mid"]), (0.80, P["light"])])
    col = nb.mix(nb.math("MULTIPLY", fine, 0.18), col, P["dark"])
    col = nb.mix(nb.math("MULTIPLY", edge, P["edge_amt"]), col, P["edge"])
    col = nb.mix(nb.math("MULTIPLY", crev, P["rust_amt"]), col, P["rust"])

    rough = nb.madd(mid, P["rough_var"], P["rough"] - P["rough_var"] * 0.5)
    rough = nb.math("ADD", rough, nb.madd(big, 0.12, -0.06))
    rough = nb.math("ADD", rough, nb.math("MULTIPLY", crev, 0.18))
    rough = nb.math("SUBTRACT", rough, nb.math("MULTIPLY", edge, 0.06))
    rough = nb.math("ADD", rough, nb.madd(fine, 0.05, -0.025))
    rough = nb.math("MAXIMUM", nb.math("MINIMUM", rough, P["rough_max"]), P["rough_min"])
    metal = nb.math("SUBTRACT", P["metal"], nb.math("MULTIPLY", crev, P["metal_crev"]), clamp=True)

    height = nb.math("ADD", dimple, nb.math("MULTIPLY", big, P["undulate"]))
    height = nb.math("ADD", height, nb.math("MULTIPLY", grain, P["grain"]))
    bump = nb.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = P["bump_dist"]
    nb.link(height, bump.inputs["Height"])
    return finish_shader(nb, col, rough, metal, aof, bump.outputs["Normal"])


def leather_shader(mat):
    nb = NB(mat)
    co = nb.node("ShaderNodeTexCoord").outputs["Object"]
    mid = nb.noise(co, 30.0, 6, 0.6)
    fine = nb.noise(co, 380.0, 3, 0.6)
    ao = nb.node("ShaderNodeAmbientOcclusion", samples=16, only_local=True)
    ao.inputs["Distance"].default_value = 0.012
    col = nb.ramp(mid, [(0.3, (0.030, 0.016, 0.009)), (0.7, (0.075, 0.042, 0.022))])
    col = nb.mix(nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, ao.outputs["AO"]), 0.7), col, (0.012, 0.008, 0.005))
    rough = nb.madd(mid, 0.12, 0.70)
    rough = nb.math("ADD", rough, nb.madd(fine, 0.06, -0.03))
    height = nb.math("ADD", nb.math("MULTIPLY", mid, 0.6), fine)
    bump = nb.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 0.00025
    nb.link(height, bump.inputs["Height"])
    return finish_shader(nb, col, rough, 0.0, ao.outputs["AO"], bump.outputs["Normal"])


def finish_shader(nb, col, rough, metal, ao, nrm):
    bsdf = nb.node("ShaderNodeBsdfPrincipled")
    nb.put(bsdf.inputs["Base Color"], col)
    nb.put(bsdf.inputs["Roughness"], rough)
    nb.put(bsdf.inputs["Metallic"], metal)
    nb.link(nrm, bsdf.inputs["Normal"])
    orm = nb.node("ShaderNodeCombineColor")
    # glTF occlusion: soften so cavities stay readable without crushing the HDRI fill
    nb.put(orm.inputs["Red"], nb.madd(ao, 0.85, 0.15))
    nb.put(orm.inputs["Green"], rough)
    nb.put(orm.inputs["Blue"], metal)
    emit = nb.node("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0
    out = nb.node("ShaderNodeOutputMaterial")
    target = nb.node("ShaderNodeTexImage")
    nb.nt.nodes.active = target
    return dict(nb=nb, col=col, orm=orm.outputs["Color"], bsdf=bsdf, emit=emit, out=out, target=target)


PALETTES = {
    MAT_STEEL: dict(dark=(0.105, 0.099, 0.092), mid=(0.165, 0.158, 0.148), light=(0.235, 0.226, 0.212),
                    edge=(0.44, 0.43, 0.41), edge_amt=0.6, rust=(0.060, 0.036, 0.022), rust_amt=0.8,
                    rough=0.42, rough_var=0.18, rough_min=0.30, rough_max=0.56,
                    metal=0.92, metal_crev=0.20, mid_scale=30.0, hammer_scale=45.0,
                    undulate=0.5, grain=0.03, bump_dist=0.0016),
    MAT_RIVET: dict(dark=(0.12, 0.112, 0.104), mid=(0.19, 0.182, 0.170), light=(0.27, 0.26, 0.245),
                    edge=(0.48, 0.47, 0.45), edge_amt=0.45, rust=(0.055, 0.034, 0.021), rust_amt=0.85,
                    rough=0.40, rough_var=0.16, rough_min=0.30, rough_max=0.58,
                    metal=0.92, metal_crev=0.2, mid_scale=60.0, hammer_scale=180.0,
                    undulate=0.2, grain=0.03, bump_dist=0.0003),
    MAT_INTERIOR: dict(dark=(0.030, 0.026, 0.023), mid=(0.055, 0.044, 0.036), light=(0.085, 0.060, 0.042),
                       edge=(0.12, 0.11, 0.10), edge_amt=0.3, rust=(0.035, 0.020, 0.012), rust_amt=0.6,
                       rough=0.76, rough_var=0.14, rough_min=0.65, rough_max=0.86,
                       metal=0.65, metal_crev=0.25, mid_scale=14.0, hammer_scale=48.0,
                       undulate=0.8, grain=0.05, bump_dist=0.0009),
}

# ----------------------------------------------------------------------------------------
# Bake
# ----------------------------------------------------------------------------------------
def colorspace(img, want):
    names = [e.identifier for e in img.colorspace_settings.bl_rna.properties["name"].enum_items]
    for cand in ([want] + (["sRGB", "srgb"] if want == "sRGB" else ["Non-Color", "Raw", "Generic Data"])):
        if cand in names:
            img.colorspace_settings.name = cand
            return cand
    raise RuntimeError("colorspace %s not found in %s" % (want, names))

def setup_cycles(samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
        log("Cycles device: GPU (Metal)")
    except Exception as e:
        log("GPU unavailable, using CPU:", e)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False

def bake_textures(obj):
    setup_cycles(BAKE_SAMPLES)
    scene = bpy.context.scene
    os.makedirs(CACHE_DIR, exist_ok=True)
    rigs = {}
    for i, mat in enumerate(obj.data.materials):
        rigs[i] = leather_shader(mat) if i == MAT_LEATHER else metal_shader(mat, PALETTES[i])

    def new_img(name, cs):
        img = bpy.data.images.new(name, TEX_SIZE, TEX_SIZE, alpha=False, float_buffer=False)
        colorspace(img, cs)
        return img

    imgs = {"base": new_img("T_great_helm_BaseColor", "sRGB"),
            "orm": new_img("T_great_helm_ORM", "Non-Color"),
            "normal": new_img("T_great_helm_Normal", "Non-Color")}
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for key, btype in (("base", "EMIT"), ("orm", "EMIT"), ("normal", "NORMAL")):
        for r in rigs.values():
            nb, links = r["nb"], r["nb"].nt.links
            for l in list(r["out"].inputs["Surface"].links):
                links.remove(l)
            if key == "base":
                nb.link(r["col"], r["emit"].inputs["Color"]); nb.link(r["emit"].outputs[0], r["out"].inputs["Surface"])
            elif key == "orm":
                nb.link(r["orm"], r["emit"].inputs["Color"]); nb.link(r["emit"].outputs[0], r["out"].inputs["Surface"])
            else:
                nb.link(r["bsdf"].outputs[0], r["out"].inputs["Surface"])
            r["target"].image = imgs[key]
            nb.nt.nodes.active = r["target"]
            r["target"].select = True
        scene.cycles.samples = BAKE_SAMPLES if btype == "EMIT" else 8
        t = time.time()
        kw = dict(type=btype, margin=16, margin_type="EXTEND", use_clear=True, target="IMAGE_TEXTURES")
        if btype == "NORMAL":
            kw["normal_space"] = "TANGENT"
        bpy.ops.object.bake(**kw)
        path = os.path.join(CACHE_DIR, imgs[key].name + ".png")
        imgs[key].filepath_raw = path
        imgs[key].file_format = "PNG"
        imgs[key].save()
        log("baked", key, "in %.1fs ->" % (time.time() - t), path)
    return imgs

def gltf_output_group():
    g = bpy.data.node_groups.get("glTF Material Output")
    if g is None:
        g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        g.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return g

def final_materials(obj, imgs):
    uv = obj.data.uv_layers.active.name
    for mat in obj.data.materials:
        nt = mat.node_tree
        nt.nodes.clear()
        N = nt.nodes.new
        out = N("ShaderNodeOutputMaterial")
        bsdf = N("ShaderNodeBsdfPrincipled")
        tb = N("ShaderNodeTexImage"); tb.image = imgs["base"]
        to = N("ShaderNodeTexImage"); to.image = imgs["orm"]
        tn = N("ShaderNodeTexImage"); tn.image = imgs["normal"]
        sep = N("ShaderNodeSeparateColor")
        nm = N("ShaderNodeNormalMap"); nm.space = "TANGENT"; nm.uv_map = uv
        grp = N("ShaderNodeGroup"); grp.node_tree = gltf_output_group()
        L = nt.links.new
        L(tb.outputs["Color"], bsdf.inputs["Base Color"])
        L(to.outputs["Color"], sep.inputs["Color"])
        L(sep.outputs["Green"], bsdf.inputs["Roughness"])
        L(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        L(sep.outputs["Red"], grp.inputs["Occlusion"])
        L(tn.outputs["Color"], nm.inputs["Color"])
        L(nm.outputs["Normal"], bsdf.inputs["Normal"])
        L(bsdf.outputs[0], out.inputs["Surface"])

def preview_materials(obj):
    """flat materials for geometry-only iterations (HELM_SKIP_BAKE=1)"""
    cols = {MAT_STEEL: (0.3, 0.3, 0.3), MAT_RIVET: (0.35, 0.33, 0.3),
            MAT_INTERIOR: (0.05, 0.045, 0.04), MAT_LEATHER: (0.06, 0.035, 0.02)}
    for i, mat in enumerate(obj.data.materials):
        bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*cols[i], 1)
        bsdf.inputs["Metallic"].default_value = 0.0 if i == MAT_LEATHER else 0.9
        bsdf.inputs["Roughness"].default_value = 0.4 if i != MAT_INTERIOR else 0.75

# ----------------------------------------------------------------------------------------
def export(obj):
    for o in bpy.context.scene.objects:
        o.select_set(o == obj)
    bpy.context.view_layer.objects.active = obj
    kw = dict(filepath=GLB_PATH, export_format="GLB", use_selection=True, export_apply=True,
              export_yup=True, export_normals=True, export_tangents=True, export_materials="EXPORT",
              export_image_format="JPEG", export_jpeg_quality=JPEG_QUALITY)
    props = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    if "export_image_quality" in props:
        kw["export_image_quality"] = JPEG_QUALITY
    for k, v in (("export_animations", False), ("export_cameras", False), ("export_lights", False),
                 ("export_extras", False)):
        if k in props:
            kw[k] = v
    bpy.ops.export_scene.gltf(**kw)
    log("exported", GLB_PATH, os.path.getsize(GLB_PATH), "bytes")


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    log("Blender", bpy.app.version_string)
    build_geometry()
    log("rivets:", len(RIVET_LOG))
    obj, com = make_object()
    unwrap(obj)
    if SKIP_BAKE:
        preview_materials(obj)
    else:
        imgs = bake_textures(obj)
        final_materials(obj, imgs)
    # transforms are identity by construction (geometry already centred at COM)
    assert tuple(obj.location) == (0, 0, 0) and tuple(obj.scale) == (1, 1, 1)
    export(obj)
    os.makedirs(CACHE_DIR, exist_ok=True)
    with open(os.path.join(CACHE_DIR, "build_info.json"), "w") as f:
        json.dump({"blender": bpy.app.version_string, "tex_size": TEX_SIZE, "bake_samples": BAKE_SAMPLES,
                   "jpeg_quality": JPEG_QUALITY, "rivet_heads": len(RIVET_LOG),
                   "com_offset_blender_m": [round(float(c), 5) for c in com],
                   "build_seconds": round(time.time() - T0, 1)}, f, indent=2)
    log("done")


if __name__ == "__main__":
    main()
