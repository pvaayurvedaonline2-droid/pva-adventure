"""Builds assets/people/*.glb from the MakeHuman base mesh (CC0).
Usage: python3 tools/make_people.py <path to makehuman/makehuman/data> [name ...]
Needs numpy and a clone of github.com/makehumancommunity/makehuman."""
import json, os, struct, sys, zlib
import numpy as np
D = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'people'); os.makedirs(OUT, exist_ok=True)
V0, F, g = [], {}, None
for l in open(D + '/3dobjs/base.obj'):
    if l.startswith('v '): V0.append([float(t) for t in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): F.setdefault(g, []).append([int(t.split('/')[0]) - 1 for t in l.split()[1:]])
V0 = np.array(V0); F = {k: np.array(v) for k, v in F.items() if 'joint' not in k}
RIG = json.load(open(D + '/rigs/default.mhskel')); BN = list(RIG['bones']); BI = {b: i for i, b in enumerate(BN)}
W = np.zeros((len(V0), len(BN)))
for b, l in json.load(open(D + '/rigs/default_weights.mhw'))['weights'].items():
    for i, x in l: W[i, BI[b]] = x
W /= W.sum(1, keepdims=True)
_tc = {}
def target(n):
    if n not in _tc:
        d = np.zeros_like(V0)
        for l in open(f'{D}/targets/{n}.target'):
            p = l.split()
            if len(p) == 4 and p[0].isdigit(): d[int(p[0])] = [float(t) for t in p[1:]]
        _tc[n] = d
    return _tc[n]
# engine skeleton
B16 = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'legL', 'shinL', 'footL', 'armR', 'foreR', 'handR', 'legR', 'shinR', 'footR']
PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 0, 8, 9, 2, 11, 12, 0, 14, 15]; HEAD = ['root', 'spine04', 'spine02', 'neck01', 'head', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'upperarm01.R', 'lowerarm01.R', 'wrist.R', 'upperleg01.R', 'lowerleg01.R', 'foot.R']
def to16(b):
    s = b[-1] if b[-2] == '.' else ''; n = b[:-2] if s else b
    if n.startswith(('upperarm', 'shoulder')): return 'arm' + s
    if n.startswith('lowerarm'): return 'fore' + s
    if n.startswith(('wrist', 'finger', 'metacarpal')): return 'hand' + s
    if n.startswith('upperleg'): return 'leg' + s
    if n.startswith('lowerleg'): return 'shin' + s
    if n.startswith(('foot', 'toe')): return 'foot' + s
    if n in ('root', 'spine05') or n.startswith('pelvis'): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n in ('spine02', 'spine01') or n.startswith(('clavicle', 'breast')): return 'chest'
    if n.startswith('neck'): return 'neck'
    return 'head'
W16 = np.zeros((len(V0), 17))
for b in BN: W16[:, B16.index(to16(b))] += W[:, BI[b]]
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def rotpow(R, t):
    an = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if an < 1e-6: return np.eye(3)
    ax = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (2 * np.sin(an)); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(an * t) * K + (1 - np.cos(an * t)) * K @ K

def shape(s):
    G = s['sex']; V = V0.copy(); mu, we = s.get('muscle', 0), s.get('weight', 0); old = s.get('old', 0)
    for r, k in zip(('caucasian', 'asian', 'african'), s.get('race', (.5, .25, .25))):
        V += k * (1 - old) * target(f'macrodetails/{r}-{G}-young') + k * old * target(f'macrodetails/{r}-{G}-old')
    M = {'maxmuscle': max(mu, 0), 'minmuscle': max(-mu, 0), 'averagemuscle': 1 - abs(mu)}; Q = {'maxweight': max(we, 0), 'minweight': max(-we, 0), 'averageweight': 1 - abs(we)}; h = s.get('height', 0)
    for m, a in M.items():
        for w, b in Q.items():
            if a * b:
                V += a * b * (1 - old) * target(f'macrodetails/universal-{G}-young-{m}-{w}') + a * b * old * target(f'macrodetails/universal-{G}-old-{m}-{w}')
                if h: V += a * b * abs(h) * target(f'macrodetails/height/{G}-young-{m}-{w}-' + ('maxheight' if h > 0 else 'minheight'))
    f = {'mouth/mouth-angles-up': .55, 'mouth/mouth-laugh-lines-in': .1}; f.update(s.get('face', {}))
    for n, k in f.items():
        for q in ([n] if not n.startswith(('eyes/', 'cheek/', 'ears/')) else [n.replace('/', '/l-'), n.replace('/', '/r-')]): V += k * target(q)
    return V
def joints(V): return {b: V[RIG['joints'][RIG['bones'][b]['head']]].mean(0) for b in BN}
def pose(V):
    J = joints(V); R = {b: np.eye(3) for b in BN}; P = {}
    def chain(n): return [b for b in BN if b.startswith(n)]
    G = {}
    for s, q in (('L', 1), ('R', -1)):
        up = J['lowerarm01.' + s] - J['upperarm01.' + s]; A = rot(up, np.array([q * .115, -1, .0])); fo = J['wrist.' + s] - J['lowerarm01.' + s]; A2 = rot(A @ fo, np.array([q * .06, -1, .09])) @ A
        # palm should face the thigh
        G['clavicle.' + s] = rotpow(A, .08); G['shoulder01.' + s] = rotpow(A, .5); G['upperarm01.' + s] = rotpow(A, .93); G['upperarm02.' + s] = A; G['lowerarm01.' + s] = A2; G['lowerarm02.' + s] = A2; G['wrist.' + s] = A2
        leg = J['foot.' + s] - J['upperleg01.' + s]; L = rot(leg, np.array([q * -.012, -1, leg[2] / np.linalg.norm(leg)])); G['upperleg01.' + s] = G['upperleg02.' + s] = G['lowerleg01.' + s] = G['lowerleg02.' + s] = L; G['foot.' + s] = rotpow(L, .15)
        kn = J['finger2-1.' + s] - J['finger5-1.' + s]; kn = kn / np.linalg.norm(kn)
        for f in '12345':
            for i in '123':
                an = (.16 if f == '1' else .3) * int(i); ax = A2 @ kn * (-q); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); G[f'finger{f}-{i}.{s}'] = (np.eye(3) + np.sin(an) * K + (1 - np.cos(an)) * K @ K) @ A2
    done = {}
    def go(b):
        if b in done: return done[b]
        p = RIG['bones'][b]['parent']
        if not p: done[b] = (np.eye(3), J[b]); return done[b]
        Rp, Pp = go(p); done[b] = (G.get(b, Rp), Pp + Rp @ (J[b] - J[p])); return done[b]
    out = np.zeros_like(V)
    for b in BN:
        Rb, Pb = go(b); w = W[:, BI[b]]; m = w > 0; out[m] += w[m, None] * ((V[m] - J[b]) @ Rb.T + Pb)
    return out, np.array([done[h][1] for h in HEAD])

class Mesh:  # classes: 0 skin 1 hair 2 top 3 bottom 4 trim 5 shoe 6 eye/teeth (own colour) 7 metal
    def __init__(s): s.v, s.n, s.c, s.k, s.w, s.uv, s.f, s.o = [], [], [], [], [], [], [], 0
    def add(s, v, f, cls, col=(1, 1, 1), w=None, uv=None, n=None):
        v = np.asarray(v, float); f = np.asarray(f, int)
        if not len(f): return
        t = f if f.shape[1] == 3 else np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
        used, inv = np.unique(t, return_inverse=True); t = inv.reshape(-1, 3); v = v[used]
        if n is None: n = normals(v, t)
        else: n = n[used]
        c = np.broadcast_to(np.asarray(col, float), (len(used) if np.ndim(col) == 1 else len(col), 3)); c = c if np.ndim(col) == 1 else c[used]
        w = w[used] if w.ndim == 2 else np.broadcast_to(w, (len(used), 17)); uv = v[:, [0, 1]] if uv is None else uv[used]
        s.v.append(v); s.n.append(n); s.c.append(c); s.k.append(np.full(len(used), cls)); s.w.append(w); s.uv.append(uv); s.f.append(t + s.o); s.o += len(used)
def normals(v, t):
    n = np.zeros_like(v); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def tri(f): return np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
def bw(**k): w = np.zeros(17); [w.__setitem__(B16.index(b), x) for b, x in k.items()]; return w
def smooth(v, f, it, lock=None, k=.5):
    e = np.vstack([f[:, [i, (i + 1) % f.shape[1]]] for i in range(f.shape[1])]); v = v.copy()
    for _ in range(it):
        a = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(a, e[:, 0], v[e[:, 1]]); np.add.at(a, e[:, 1], v[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1); m = c > 0
        if lock is not None: m &= ~lock
        v[m] += k * (a[m] / c[m, None] - v[m])
    return v
def lip(f):  # boundary edges, oriented
    e = np.vstack([f[:, [i, (i + 1) % f.shape[1]]] for i in range(f.shape[1])]); s = {tuple(x) for x in e.tolist()}; return np.array([x for x in e.tolist() if (x[1], x[0]) not in s])
def cloth(m, v, f, cls, w, trim=None, thick=.007, inner=True):
    m.add(v, f, cls, w=w)
    b = lip(f)
    if len(b): # a folded edge so cloth has visible thickness
        n = np.zeros_like(v); t = tri(f) if f.shape[1] == 4 else f; n = normals(v, t); k = len(v); V2 = np.vstack([v, v - n * thick]); q = np.stack([b[:, 1], b[:, 0], b[:, 0] + k, b[:, 1] + k], 1); m.add(V2, q, trim if trim is not None else cls, w=np.vstack([w, w]))
def clip(v, f, fields, *att):  # cut a mesh cleanly where any field drops below zero
    t = tri(f) if f.shape[1] == 4 else f; A = [v] + list(att) + list(fields); nf = len(fields)
    for k in range(nf):
        s = A[len(att) + 1 + k]; out = []; new = {}; base = len(A[0]); add = []
        def mid(a, b):
            q = (min(a, b), max(a, b))
            if q not in new: new[q] = base + len(add); u = s[q[0]] / (s[q[0]] - s[q[1]]); add.append((q[0], q[1], u))
            return new[q]
        for a, b, c in t.tolist():
            i = [x for x in (a, b, c)]; pos = [s[x] >= 0 for x in i]
            if all(pos): out.append(i)
            elif any(pos):
                P_ = []
                for e in range(3):
                    x, y = i[e], i[(e + 1) % 3]
                    if pos[e]: P_.append(x)
                    if pos[e] != pos[(e + 1) % 3]: P_.append(mid(x, y))
                for e in range(1, len(P_) - 1): out.append([P_[0], P_[e], P_[e + 1]])
        if add:
            q = np.array([[x, y] for x, y, _ in add]); u = np.array([z for *_, z in add]); A = [np.concatenate([a, a[q[:, 0]] * (1 - (u if a.ndim == 1 else u[:, None])) + a[q[:, 1]] * (u if a.ndim == 1 else u[:, None])]) for a in A]
        t = np.array(out)
    return (t, *A[:1 + len(att)])
def sphere(c, r, nu=14, nv=10, sc=(1, 1, 1)):
    u, t = np.meshgrid(np.arange(nu + 1) / nu * 2 * np.pi, np.arange(nv + 1) / nv * np.pi); v = np.stack([np.cos(u) * np.sin(t), np.cos(t), np.sin(u) * np.sin(t)], -1).reshape(-1, 3); q = [[i * (nu + 1) + j, i * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j] for i in range(nv) for j in range(nu)]; return v * r * np.array(sc) + c, np.array(q)
def tube(path, rad, seg=10, flat=1.0):
    P = np.array(path, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); v, uv = [], []; up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); L = 0
    for i, (p, t) in enumerate(zip(P, T)):
        a = np.cross(t, up); a /= np.linalg.norm(a); b = np.cross(t, a); up = -np.cross(t, a) if False else up; r = rad[i] if np.ndim(rad) else rad; L += np.linalg.norm(P[i] - P[i - 1]) if i else 0
        for j in range(seg): an = j / seg * 2 * np.pi; v.append(p + r * (np.cos(an) * a + np.sin(an) * b * flat)); uv.append([j / seg * .2, L])
    q = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(len(P) - 1) for j in range(seg)]; return np.array(v), np.array(q), np.array(uv)

def build(name, s):
    V, J = pose(shape(s)); y0 = V[F['body'].ravel()][:, 1].min(); V = (V - [0, y0, 0]) / 10; J = (J - [0, y0, 0]) / 10; bf = F['body']; T = F['helper-tights']; SK = F['helper-skirt']; m = Mesh(); rng = np.random.default_rng(zlib.crc32(name.encode()))
    nb = np.zeros_like(V); n1 = normals(V, tri(bf)); nb = n1; nt = normals(V, tri(T)); j = dict(zip(B16, J)); H = j['head']; fem = s['sex'] == 'female'
    dom = W16.argmax(1); arm = np.isin(dom, [5, 6, 7, 11, 12, 13]); Y = V[:, 1]
    top, bot = s['top'], s['bottom']; hipy, waist, neck = j['hips'][1], j['spine'][1], j['neck'][1]; sideL = V[:, 0] > 0
    # position along the arm: 0 shoulder, 1 elbow, 2 wrist
    al = np.zeros(len(V)) - 1
    for q in 'LR':
        a, e, h = j['arm' + q], j['fore' + q], j['hand' + q]; i = arm & (sideL == (q == 'L')); u = ((V[i] - a) @ (e - a)) / ((e - a) @ (e - a)); l = ((V[i] - e) @ (h - e)) / ((h - e) @ (h - e)); al[i] = np.where(dom[i] == B16.index('arm' + q), np.clip(u, -.5, 1), 1 + np.clip(l, 0, 1.6))
    crotch = hipy - .085; torso = ~arm & (Y < neck + .2)
    # ── clothes from the body-suit helper
    vt = V.copy(); fit = top.get('fit', .5); slv = top.get('sleeve', .6); hem = top.get('hem', hipy - .06); shy = j['armL'][1]
    off = .006 + .010 * fit; vt[T.ravel()] = (V + nt * off)[T.ravel()]
    c = np.array([0, 0, .0]); zc = np.interp(Y, [hipy, waist, j['chest'][1], neck], [j['hips'][2] + .05, j['spine'][2] + .035, j['chest'][2] + .01, j['neck'][2]])
    k = fit * .17 * ss(j['chest'][1] + .06, waist, Y) * (~arm); tv = np.unique(T); vt[tv, 0] *= 1 + k[tv]; vt[tv, 2] = zc[tv] + (vt[tv, 2] - zc[tv]) * (1 + k[tv])
    for q in 'LR':  # sleeves hang a little loose
        a, h = j['arm' + q], j['fore' + q]; i = tv[(al[tv] > .1) & (sideL[tv] == (q == 'L'))]; p = a + np.clip(((vt[i] - a) @ (h - a)) / ((h - a) @ (h - a)), 0, 1)[:, None] * (h - a); lw = np.where(al[i] > 1, 0, 1)[:, None]; vt[i] += (vt[i] - p) * lw * (.10 + .30 * fit) * ss(.1, .8, al[i])[:, None]
    neckline = top.get('neck', neck - .006); fr = top.get('vneck', .022)
    lim = neckline - fr * ss(.075, 0, np.abs(V[:, 0])) * (V[:, 2] > j['neck'][2]); fields = [np.where(arm, 1, Y - hem), np.where(arm, 1, lim - Y), np.where(arm, slv - al, 1)]; near = np.where(arm, al < slv + .5, (Y > hem - .15) & (Y < lim + .12)); tf = T[near[T].all(1)]
    if s.get('bare_mid'): pass
    vt = smooth(vt, T, 2, lock=~np.isin(np.arange(len(V)), T)); W2 = W16.copy()
    # ── bottoms
    vb = V.copy(); lo = bot.get('loose', .25); vb[tv] = (V + nt * .008)[tv]
    if bot['kind'] in ('trousers', 'shorts', 'leggings'):
        for q in 'LR':
            a, kn, ft = j['leg' + q], j['shin' + q], j['foot' + q]; i = tv[(~arm[tv]) & (Y[tv] < crotch) & (sideL[tv] == (q == 'L'))]; y = Y[i]; ax = np.stack([np.interp(y, [ft[1], kn[1], a[1]], [ft[n], kn[n], a[n]]) for n in (0, 2)], 1); r = vb[i][:, [0, 2]] - ax; R = np.linalg.norm(r, axis=1); want = np.interp(y, [ft[1], kn[1], crotch], [.058 + .03 * lo, .068 + .026 * lo, .07]); sc = 1 + lo * .12 + np.maximum(0, want / np.maximum(R, .01) - 1) * min(1, lo * 2.5); r *= sc[:, None]; vb[i, 0] = ax[:, 0] + r[:, 0]; vb[i, 2] = ax[:, 1] + r[:, 1]
        end = bot.get('end', .075 if bot['kind'] != 'shorts' else j['shinL'][1] - .02); okb = ~arm & (Y < waist + .0) & (Y > end - .2); bfc = T[okb[T].all(1)]; vb = smooth(vb, T, 2, lock=~np.isin(np.arange(len(V)), T)); t_, v_, w_ = clip(vb, bfc, [Y - end], W16); cloth(m, v_, t_, 3, w_)
    skirts = []
    def skirt(y1, wide, cls, trimh=0, inn=0, gap=0, push=.0, top_y=None):
        sv = V.copy(); i = np.unique(SK); y = Y[i]; ymn, ymx = y.min(), y.max(); t = (ymx - y) / (ymx - ymn); ty = top_y or waist + .02; y2 = ty - t * (ty - y1); r = sv[i][:, [0, 2]] - [0, j['hips'][2] + .055]; an = np.arctan2(r[:, 0], r[:, 1])
        # follow the body, never inside it
        body = np.concatenate([vt[np.unique(T[(torso & (Y < shy))[T].all(1)])], vb[np.unique(T[(~arm)[T].all(1)])]]); bo = body[:, [0, 2]] - [0, j['hips'][2] + .055]; ba = np.arctan2(bo[:, 0], bo[:, 1]); br = np.linalg.norm(bo, axis=1); R = np.zeros(len(i))
        for n_, (yy, a_) in enumerate(zip(y2, an)):
            q = (np.abs(body[:, 1] - yy) < .045) & (np.abs((ba - a_ + np.pi) % (2 * np.pi) - np.pi) < .42); R[n_] = br[q].max() if q.any() else 0
        R = np.maximum(R + .012 + push, .1 + .03 * t); R *= 1 + wide * t; sv[i, 0] = np.sin(an) * R; sv[i, 2] = np.cos(an) * R + j['hips'][2] + .055; sv[i, 1] = y2; sv = smooth(sv, SK, 3); sv[i, 1] = y2
        # soft folds
        a2 = np.arctan2(sv[i, 0], sv[i, 2] - j['hips'][2]); fo = 1 + .045 * np.sin(a2 * 11 + 1) * t * min(1, wide * 3); sv[i, 0] *= fo; w = np.zeros((len(V), 17)); x = sv[i, 0]; L = ss(-.09, .09, x); d = ss(hipy + .02, hipy - .32, y2) * .85; sh = ss(j['shinL'][1] + .1, j['shinL'][1] - .25, y2) * .8
        w[i, 0] = 1 - d; w[i, 8] = d * L * (1 - sh); w[i, 14] = d * (1 - L) * (1 - sh); w[i, 9] = d * L * sh; w[i, 15] = d * (1 - L) * sh; up = ss(hipy, waist, y2)[:, None]; w[i] = w[i] * (1 - up * .8); w[i, 1] += up[:, 0] * .8
        f = SK
        if gap: f = f[~((np.abs(sv[f][:, :, 0].mean(1)) < gap) & (sv[f][:, :, 2].mean(1) > j['hips'][2] + .03))]
        cloth(m, sv, f, cls, w); return sv
    if bot['kind'] == 'skirt': skirt(bot.get('end', .05), bot.get('wide', .5), 3)
    body_top = tf
    if top.get('skirt'): skirt(top['skirt'], top.get('wide', .28), 2, push=.004)
    t_, v_, w_ = clip(vt, body_top, fields, W16); cloth(m, v_, t_, 2, w_)
    if s.get('coat'):  # open white coat over the shirt
        vc = V.copy(); vc[tv] = (vt + nt * .012)[tv]; k = .1 * (~arm); vc[tv, 0] *= 1 + k[tv] * ss(shy, waist, Y[tv]); okc = np.where(arm, al < 2.3, (Y > hipy - .2) & (Y < neck + .14)); fc = T[okc[T].all(1)]; gapx = .02 + .055 * ss(waist, neck, Y); t_, v_, w_ = clip(vc, fc, [np.where(arm, 1, Y - hipy + .05), np.where(arm, 1, neck + .014 - Y), np.where(arm, 1.84 - al, 1), np.where(vc[:, 2] > j['chest'][2] + .0, np.abs(vc[:, 0]) - gapx, .05)], W16); cloth(m, v_, t_, 4, w_, thick=.01); vt2 = vt.copy(); vt[tv] = vc[tv]; skirt(j['shinL'][1] + .07, .16, 4, gap=.05, push=.008); vt = vt2
    # ── hide skin that clothes cover
    legc = {'trousers': bot.get('end', .075), 'leggings': .075, 'shorts': j['shinL'][1] - .02, 'skirt': bot.get('end', .05)}[bot['kind']]
    if bot['kind'] == 'skirt': legc = max(legc + .1, .16)
    vis = np.where(arm, al > min(slv, 1.86 if s.get('coat') else slv) - .14 if not s.get('coat') else al > 1.8, (Y > lim - .035) | (Y < legc + .03)); head = np.isin(dom, [3, 4]); vis |= head & (Y > neck + .0)
    shoes = s.get('shoe', 1); ank = .072 if shoes else 0; footv = np.isin(dom, [10, 16]) | (Y < ank)
    sk = bf[vis[bf].any(1)]
    if shoes: sk = sk[~(Y[sk] < ank + .004).any(1)] if not s['bottom']['kind'] == 'shorts' and bot['kind'] != 'skirt' else sk[~(Y[sk] < ank - .004).all(1)]
    # skin tint: lips, cheeks, knuckles
    def mask(names):
        d = sum(np.linalg.norm(target(n), axis=1) for n in names); return np.clip(d / (d.max() + 1e-9), 0, 1)
    lips = ss(.14, .5, mask(['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'])); ck = mask(['cheek/l-cheek-volume-incr', 'cheek/r-cheek-volume-incr']); col = np.ones((len(V), 3)); lc = np.array(s.get('lip', (.78, .45, .42) if fem else (.82, .58, .54))); col *= 1 - lips[:, None] * (1 - lc); col *= 1 - (.10 * ck)[:, None] * np.array([0, 1, .9])
    eye_c = {q: V[np.unique(F[f'helper-{q}-eye'])].mean(0) for q in 'lr'}
    for q in 'lr': d = np.linalg.norm((V - eye_c[q]) * [1, 1.25, .6], axis=1); col *= 1 - (.30 if fem else .2) * ss(.021, .013, d)[:, None]
    beard = s.get('beard')
    if beard:  # stubble or full beard painted and slightly raised
        mc = V[np.where(lips > .5)[0]].mean(0); p = V - mc; jaw = ss(.028, -.004, p[:, 1]) * ss(-.075, -.035, p[:, 2]) * ss(.0, .16, 1.0) if False else ss(.022, -.002, p[:, 1]) * ss(-.092, -.066, p[:, 2]); jaw *= 1 - ss(-.052, -.072, p[:, 1] - .15 * np.minimum(0, p[:, 2])); st = ss(.003, .009, p[:, 1]) * ss(.027, .020, p[:, 1]) * ss(.034, .024, np.abs(p[:, 0])) * (p[:, 2] > -.03); a = np.maximum(jaw, st)
        if beard == 'goatee': a = np.maximum(st, jaw * ss(.032, .02, np.abs(p[:, 0])))
        if beard == 'moustache': a = st
        a *= 1 - ss(.15, .5, lips); a *= head; col *= 1 - a[:, None] * (np.array([.62, .66, .66]) if beard == 'stubble' else np.array([.86, .88, .88])); V = V + nb * (a * (.0008 if beard == 'stubble' else .0035))[:, None]
    m.add(V, sk, 0, col, W16)
    # ── eyes, teeth, lashes, brows
    hw = bw(head=1)
    for q in 'lr':
        i = np.unique(F[f'helper-{q}-eye']); c = V[i].mean(0); r = np.linalg.norm(V[i] - c, axis=1).max() * .985; ang = np.array([0, .13, .1301, .2, .34, .44, .4401, .56, .8, 1.15, 1.6, 2.2, np.pi]); cols = [(.01,) * 3, (.01,) * 3, (.028, .012, .006), (.055, .024, .011), (.032, .014, .007), (.03, .015, .01), (.62, .6, .57), (.8, .79, .77), (.82, .8, .78), (.8, .74, .72), (.8, .7, .68), (.7, .6, .6), (.7, .6, .6)]; nu = 22; v, cc = [], []
        for a, co in zip(ang, cols):
            for u in range(nu): t = u / nu * 2 * np.pi; v.append(c + r * np.array([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), np.cos(a)])); cc.append(co)
        f = np.array([[a * nu + u, (a + 1) * nu + u, (a + 1) * nu + (u + 1) % nu, a * nu + (u + 1) % nu] for a in range(len(ang) - 1) for u in range(nu)]); m.add(np.array(v), f, 6, np.array(cc), hw)
        v, f = sphere(c + r * np.array([.17, .2, .965]), r * .085, 8, 6); m.add(v, f, 6, (3, 3, 3), hw)
        lf = F[f'helper-{q}-eyelashes-2']; ed = V.copy(); m.add(ed, lf, 1, (.25, .25, .25), hw) if fem else None
    # brows follow the face surface
    ff = V[(dom == 4) & (np.arange(len(V)) < 13380) & (V[:, 2] > H[2] + .03)]
    def surf(x, y): d = (ff[:, 0] - x) ** 2 + (ff[:, 1] - y) ** 2; i = np.argsort(d)[:6]; w = 1 / (d[i] + 1e-7); return (ff[i, 2] * w).sum() / w.sum()
    for q, sg in (('l', 1), ('r', -1)):
        c = eye_c[q]; v = []; n = 12; bt = s.get('brow', .0036 if fem else .0052)
        for u in range(n + 1):
            t = u / n; x = c[0] + sg * (-.0175 + .041 * t); y = c[1] + .0205 + .0065 * np.sin(np.pi * min(1, t * .8 + .1)) - .007 * ss(.62, 1, t); h = bt * (1 - .75 * ss(.5, 1, t)) * (.75 + .25 * ss(0, .2, t)); z = surf(x, y); v += [[x, y - h, z + .0004], [x, y, z + .0022], [x, y + h, surf(x, y + h) + .0004]]
        f = np.array([[u * 3 + k, u * 3 + 3 + k, u * 3 + 4 + k, u * 3 + 1 + k] for u in range(n) for k in (0, 1)]); f = f if sg > 0 else f[:, ::-1]; m.add(np.array(v), f, 1, (.75, .75, .75), hw)
    for n in ('helper-upper-teeth',): m.add(V, F[n], 6, (.75, .72, .66), hw)
    # ── shoes
    if shoes:
        for q, sg in (('L', 1), ('R', -1)):
            i = np.where((np.arange(len(V)) < 13380) & (sideL == (q == 'L')) & (Y < .085))[0]; p = V[i]; z0, z1 = p[:, 2].min() - .008, p[:, 2].max() + .012; nz, nk = 22, 20; v, cc = [], []; so, sc_ = np.array(s.get('sole', (.85, .83, .78))), np.array(s.get('shoec'))
            za = j['foot' + q][2]
            for a_ in range(nz + 1):
                t = a_ / nz; z = z0 + (z1 - z0) * (.5 - .5 * np.cos(np.pi * t)); e = p[np.abs(p[:, 2] - z) < .02]; e = e if len(e) else p[np.argsort(np.abs(p[:, 2] - z))[:12]]; x0, x1 = e[:, 0].min(), e[:, 0].max(); rd = np.sqrt(max(0, 1 - (2 * t - 1) ** 8)); c_, hw_ = (x0 + x1) / 2, ((x1 - x0) / 2 + .007) * max(rd, .02); h = max(.036, min(.085, e[:, 1].max() + .008)) * (.55 + .45 * rd); h = h if z < za + .045 else min(h, .085 - (z - za - .045) * .42); h = max(h, .034 * (.5 + .5 * rd))
                for k_ in range(nk):
                    an = k_ / nk * 2 * np.pi; cx, sy = np.cos(an), np.sin(an); yy = (h * abs(sy) ** .75 if sy > 0 else -.001) if abs(sy) > 1e-6 else .012; yy = max(yy, 0) if sy > 0 else 0; xx = np.sign(cx) * abs(cx) ** .7 * hw_; v.append([c_ + xx, yy, z]); cc.append(so if (yy < .017) else sc_)
            f = np.array([[a_ * nk + k_, a_ * nk + (k_ + 1) % nk, (a_ + 1) * nk + (k_ + 1) % nk, (a_ + 1) * nk + k_] for a_ in range(nz) for k_ in range(nk)]); v = np.array(v); m.add(v, f, 5, np.array(cc), np.array([bw(**{'foot' + q: 1})] * len(v)))
    # ── hair
    hair(m, s, V, nb, bf, H, eye_c, j, vt, T, T[(torso & (Y < neck + .03))[T].all(1)], rng, dom, W16)
    extras(m, s, V, vt, j, T, torso, Y, waist, hipy, shy, neck, H, eye_c, surf)
    write(name, m, J)

def support(P, cx, cz, y, a, dy=.03, da=.22):
    q = (np.abs(P[:, 1] - y) < dy); p = P[q]; o = p[:, [0, 2]] - [cx, cz]; an = np.arctan2(o[:, 0], o[:, 1]); k = np.abs((an - a + np.pi) % (2 * np.pi) - np.pi) < da; return np.linalg.norm(o[k], axis=1).max() if k.any() else 0
def hair(m, s, V, nb, bf, H, eye, j, vt, T, tors, rng, dom, W16):
    st = s['hair']; vol = s.get('vol', .012); ey = (eye['l'][1] + eye['r'][1]) / 2; ez = eye['l'][2]; hw = bw(head=1); p = V - [0, ey, 0]; x, y, z = np.abs(p[:, 0]), p[:, 1], V[:, 2]; crown = V[dom == 4][:, 1].max(); cz = H[2] + .01
    fore = (.060 if s['sex'] == 'female' else .063) + .006 * np.cos(x * 40) - (.75 if s['sex'] == 'female' else .4) * np.maximum(0, x - .036); d_front = (y - fore) / .02; ear = ez - .068; side = np.where(z > ear, d_front, 9); back = (y + .062 + .02 * (z < cz - .05)) / .02; low = np.where(z < ear, np.where(z > ear - .036, (y - .012) / .015, back), 9); burn = np.where((z > ear - .002) & (z < ear + .014), (y + .012) / .012, -9); k = np.minimum(np.where(z > ear, np.maximum(side, burn), 9), low); k = np.where(dom == 4, k, -9)
    if st in ('fade',): k = np.minimum(k, np.where(z < ear, (y - .0) / .03, 9))
    t = np.clip(k, 0, 1); nn = nb.copy(); up = ss(.02, .12, y); dive = ss(-.7, .25, k); vv = V + nb * (-.005 + .0068 * dive + (vol * (.45 + .75 * up)) * ss(-.2, 1.2, k))[:, None]
    f = bf[(k[bf] > -2.2).all(1)]; dive = ss(-.9, .15, k)
    ang = np.arctan2(V[:, 0], V[:, 2] - cz); part = s.get('part', .025); fr = ss(ez - .06, ez, z) * ss(.04, .09, y)
    if st in ('short', 'side', 'fade', 'medium'): q = s.get('quiff', .014); vv += nb * (fr * q * (.7 + .3 * np.sin(ang * 9)))[:, None]; vv[:, 1] += fr * q * .5; vv += nb * (.0022 * np.sin(ang * 23 + y * 60) * t)[:, None]
    if fem_part(s): g = np.abs(V[:, 0] - part); vv -= nb * (.006 * ss(.012, 0, g) * (y > .06))[:, None]
    vv = smooth(vv, f, 2, k=.4, lock=k < .3); uv = np.stack([ang * .1 + V[:, 1] * .02, (crown - V[:, 1]) + np.maximum(0, z)], 1); m.add(vv, f, 1, (1, 1, 1), hw, uv)
    ey_ = ey; P = np.concatenate([vt[np.unique(tors)], V[np.isin(dom, [3, 4])]]); nzy = j['neck'][1]
    def curtain(L, a0, wave=0, th=.016, front=False):
        na, nl = 44, 26; ys = np.linspace(crown - .004, crown - L, nl); v, uv, w = [], [], []; prev = np.zeros(na + 1)
        for r_, yy in enumerate(ys):
            tt = r_ / (nl - 1)
            for i in range(na + 1):
                a = np.pi + (i / na * 2 - 1) * (np.pi - (a0 + (1.62 - a0) * ss(.16, .0, tt) * .0 - .12 * ss(.0, .25, tt))); a = (a + np.pi) % (2 * np.pi) - np.pi; R = support(P, 0, cz - .01, yy, a, .035, .3); h = R + th * (.35 + .65 * ss(.05, .35, tt)) if yy < crown - .03 else np.sqrt(max(0, 1 - ((yy - crown + .075) / .075) ** 2)) * .098 + .004; h = min(h, .100 + .022 * ss(ey_ + .02, nzy + .04, yy)) if yy > nzy + .03 else h; R = max(h, prev[i] * (.965 if yy > nzy - .02 else .985)); prev[i] = R; R2 = R + wave * np.sin(yy * 34 + i * .35) * ss(.2, .6, tt) + .0035 * np.sin(i * 2.1) - .01 * ss(.85, 1, tt)
                v.append([np.sin(a) * R2, yy - .02 * np.cos(i * 1.7) * (tt > .97), cz - .01 + np.cos(a) * R2]); uv.append([i / na * .9, crown - yy]); q = ss(nzy + .08, nzy - .1, yy); w.append(bw(head=1 - q, chest=q))
        f = np.array([[r * (na + 1) + i, r * (na + 1) + i + 1, (r + 1) * (na + 1) + i + 1, (r + 1) * (na + 1) + i] for r in range(nl - 1) for i in range(na)]); v = np.array(v); f = f[:, ::-1] if False else f; w = np.array(w); uv = np.array(uv); m.add(v, f, 1, (.95,) * 3, w, uv); m.add(v * [.965, 1, 1] + [0, 0, .006], f[:, ::-1], 1, (.55,) * 3, w, uv)
    if st == 'long': curtain(s.get('len', .5), .98, s.get('wave', 0))
    if st == 'bob': curtain(s.get('len', .27), .95, .002, .016)
    B = np.array([0, crown - .075, V[(dom == 4) & (y > .02)][:, 2].min()])
    if st == 'bun':
        v, f = sphere(B + [0, -.01, -.022], .046, 20, 14, (1.1, 1, .85)); v += .0025 * np.sin(np.arctan2(v[:, 0], v[:, 1] - B[1]) * 9 + v[:, 2] * 90)[:, None]; m.add(v, f, 1, (.95,) * 3, hw, np.stack([v[:, 0], v[:, 1]], 1))
        if s.get('jasmine'):
            for i in range(26): a = -.5 + i / 25 * 4.14; v, f = sphere(B + [np.cos(a) * .049, -.01 + np.sin(a) * .045, -.006 - .005 * (i % 2)], .0085, 6, 5); m.add(v, f, 6, (.95, .93, .82), hw)
    if st == 'pony':
        L = s.get('len', .36); pa = [B + [0, .02 - L * t_ * 1.0 + .03 * np.sin(t_ * 3), .012 - .075 * np.sin(min(1, t_ * 1.7) * 1.9)] for t_ in np.linspace(0, 1, 14)]; r = [.016 + .024 * np.sin(np.pi * min(1, .15 + t_ * .85)) for t_ in np.linspace(0, 1, 14)]; r[-1] = .004; v, f, uv = tube(pa, r, 14); v += (.0025 * np.sin(np.arange(len(v)) % 14 * 2.7))[:, None]; w = np.array([bw(head=1 - q, chest=q) for q in ss(.25, 1, (B[1] - v[:, 1]) / L) * .75]); m.add(v, f[:, ::-1], 1, (1,) * 3, w, uv); m.add(v, f, 1, (1,) * 3, w, uv); v, f = sphere(np.array(pa[0]) + [0, 0, -.006], .02, 12, 8, (1, .7, 1)); m.add(v, f, 4, w=hw)
    if st == 'braid':
        curtain(.18, 1.25, 0, .010); L = s.get('len', .42); N = 21; y1 = nzy + .05
        for i in range(N):
            t_ = i / (N - 1); yy = y1 - L * t_; a = -np.pi * (.92 - .62 * ss(0, .35, t_)); R = support(P, 0, cz - .01, yy, a, .04, .35) + .022; c = np.array([np.sin(a) * R, yy, cz - .01 + np.cos(a) * R]); q = ss(nzy + .08, nzy - .08, yy); w = bw(head=1 - q, chest=q); r = .024 * (1 - .4 * t_)
            for sg in (-1, 1): v, f = sphere([0, 0, 0], r, 10, 7, (.8, 1.05, .75)); an = sg * .55; v = v @ np.array([[np.cos(an), -np.sin(an), 0], [np.sin(an), np.cos(an), 0], [0, 0, 1]]) + c + [sg * r * .42, 0, 0]; m.add(v, f, 1, (.95,) * 3, w, np.stack([v[:, 0] + v[:, 1] * sg, v[:, 1]], 1))
        v, f = sphere(c + [0, -.03, 0], .012, 10, 8); m.add(v, f, 4, w=w)
    if st == 'curly':
        i = np.where((k > .25) & (np.arange(len(V)) < 13380))[0]; pts = V[i]; pick = [];
        for q in rng.permutation(len(pts)):
            if all(np.sum((pts[q] - r) ** 2) > .018 ** 2 for r in pick): pick.append(pts[q])
        ctr = np.array([0, ey + .03, cz])
        for q in pick: d = (q - ctr) / np.linalg.norm(q - ctr); v, f = sphere(q + d * (.010 + .012 * ss(.03, .1, q[1] - ey)), rng.uniform(.0135, .02), 8, 6); m.add(v, f, 1, (rng.uniform(.75, 1.1),) * 3, hw, v[:, [0, 1]] * 1.7)
def fem_part(s): return s['hair'] in ('long', 'bun', 'braid', 'bob', 'pony')
def extras(m, s, V, vt, j, T, torso, Y, waist, hipy, shy, neck, H, eye, surf):
    hw = bw(head=1); P = vt[np.unique(T[(torso & (Y < neck + .02))[T].all(1)])]; cz = j['spine'][2] + .03
    def band(path, width, cls, off=.012, folds=0):  # cloth strip laid over the body: path of (angle, height)
        v = []; n = len(path); K = 7
        for i, (a, y, wd, dr) in enumerate(path):
            for k in range(K): u = k / (K - 1) - .5; yy = y + u * wd * (1 - dr); aa = a + u * wd * dr * 5; R = support(P, 0, cz, min(yy, neck - .005), aa, .035, .3); v.append([np.sin(aa) * (R + off), yy, cz + np.cos(aa) * (R + off) + .0]);
        v = np.array(v); f = np.array([[i * K + k, i * K + k + 1, (i + 1) * K + k + 1, (i + 1) * K + k] for i in range(n - 1) for k in range(K - 1)]); v = smooth(v, f, 3); w = np.array([bw(hips=ss(waist, hipy, y) , spine=(1 - ss(waist, hipy, y)) * (1 - ss(waist, waist + .16, y)), chest=ss(waist, waist + .16, y)) for y in v[:, 1]]); return v, f, w
    if s.get('sari'):
        sh = shy + .045; pa = [(-1.75, waist - .03, .10, 0), (-1.2, waist + .0, .13, 0), (-.7, waist + .06, .17, 0), (-.25, waist + .15, .19, 0), (.12, waist + .24, .18, .15), (.42, shy - .1, .16, .45), (.72, shy - .02, .15, .8), (1.0, sh, .14, 1), (1.55, sh + .012, .13, 1), (2.1, sh, .14, 1), (2.45, shy - .05, .16, 1), (2.6, shy - .18, .17, 1), (2.65, waist + .1, .18, 1), (2.66, waist - .05, .19, 1), (2.66, hipy - .08, .2, 1), (2.66, hipy - .2, .2, 1)]
        v, f, w = band(pa, 0, 3, .024); cloth(m, v, f, 3, w); m.add(v, f[:, ::-1], 3, w=w)
        e = np.array([[i * 7 + 6, (i + 1) * 7 + 6] for i in range(len(pa) - 1)])
        for col in (0, 6): vv = v[np.arange(len(pa)) * 7 + col]; vi = v[np.arange(len(pa)) * 7 + (1 if col == 0 else 5)]; a = vv + (vv - vi) * .02; b = vv * .55 + vi * .45; n = np.array([.0, .0, .0]); q = np.vstack([a, b]); o = q - [0, 0, cz]; o[:, 1] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); q = q + o * .003 + [0, .001, 0]; L = len(pa); f2 = np.array([[i, i + 1, L + i + 1, L + i] for i in range(L - 1)]); ww = np.vstack([w[np.arange(L) * 7 + col]] * 2); m.add(q, f2, 4, w=ww); m.add(q, f2[:, ::-1], 4, w=ww)
    if s.get('dupatta'):
        sh = shy + .035
        for sg in (1, -1): pa = [(sg * 2.7, neck - .0, .05, .0), (sg * 1.9, sh + .03, .07, .7), (sg * 1.2, sh + .015, .08, 1), (sg * .75, shy - .02, .085, 1), (sg * .6, shy - .12, .09, 1), (sg * .55, shy - .24, .095, 1), (sg * .55, waist + .02, .1, 1), (sg * .56, waist - .1, .1, 1), (sg * .56, hipy - .08, .1, 1)]; v, f, w = band(pa, 0, 4, .026); m.add(v, f, 4, w=w); m.add(v, f[:, ::-1], 4, w=w)
    if s.get('glasses'):
        for q, sg in (('l', 1), ('r', -1)):
            c = eye[q] + [0, -.002, .021]; t = np.linspace(0, 2 * np.pi, 25); rx, ry = .0245, .0195; pa = np.stack([c[0] + np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .8 * rx, c[1] + np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .8 * ry, c[2] - .10 * np.abs(np.cos(t) * rx + sg * .012) ** 1.2], 1); v, f, _ = tube(pa, .0015, 6); m.add(v, f[:, ::-1], 6, (.03, .03, .035), hw); m.add(v, f, 6, (.03, .03, .035), hw)
            v, f, _ = tube([c + [sg * .024, .006, -.004], c + [sg * .034, .006, -.03], c + [sg * .036, .005, -.09], c + [sg * .034, -.01, -.115]], .0016, 6); m.add(v, f, 6, (.03, .03, .035), hw); m.add(v, f[:, ::-1], 6, (.03, .03, .035), hw)
        a, b = eye['r'] + [.0, 0, 0], eye['l']; v, f, _ = tube([[a[0] + .0235, a[1], a[2] + .021], [0, a[1] + .003, a[2] + .0245], [b[0] - .0235, b[1], b[2] + .021]], .0016, 6); m.add(v, f, 6, (.03, .03, .035), hw); m.add(v, f[:, ::-1], 6, (.03, .03, .035), hw)
    if s.get('steth'):
        pa = [[.03 * np.sign(q) * 2.0 if abs(q) > .55 else q * .12, 0, 0] for q in np.linspace(-1, 1, 3)]; pts = []
        for a, y in [(.35, shy - .16), (.42, shy - .08), (.62, shy + .0), (1.0, shy + .05), (1.9, neck - .012), (3.14, neck - .0), (-1.9, neck - .012), (-1.0, shy + .05), (-.62, shy + .0), (-.42, shy - .08), (-.3, shy - .17)]: R = support(P, 0, cz, min(y, neck - .01), a, .03, .3) + .034; pts.append([np.sin(a) * R, y, cz + np.cos(a) * R])
        v, f, _ = tube(pts, .0045, 7); w = bw(chest=1); m.add(v, f, 6, (.03, .05, .07), w); m.add(v, f[:, ::-1], 6, (.03, .05, .07), w); v, f = sphere(pts[0], .017, 12, 8, (1, 1, .4)); m.add(v, f, 7, w=w)
    if s.get('pack'):
        zb = P[(np.abs(P[:, 1] - (shy - .15)) < .06)][:, 2].min(); w = bw(chest=.75, spine=.25); q = lambda e: np.sign(e) * np.abs(e) ** .5
        for c, r, cls in (((0, shy - .17, zb - .055), (.135, .19, .062), 5), ((0, shy - .235, zb - .115), (.095, .085, .022), 5)): v, f = sphere([0, 0, 0], 1, 26, 18); v = q(v) * r + np.array(c); m.add(v, f, cls, s.get('packc', (.5, .16, .08)), w)
        for sg in (1, -1):
            pts = []
            for a, y, o in [(2.6, shy - .02, .012), (2.05, shy + .038, .014), (1.35, shy + .045, .013), (.85, shy + .005, .013), (.68, shy - .08, .013), (.75, shy - .17, .012), (1.2, shy - .235, .012), (2.1, shy - .28, .012)]: R = support(P, 0, cz, min(y, neck - .01), sg * a, .03, .25) + o; pts.append([np.sin(sg * a) * R, y, cz + np.cos(a) * R])
            v, f, _ = tube(pts, .016, 8, .4); m.add(v, f, 5, np.array(s.get('packc', (.5, .16, .08))) * .7, w); m.add(v, f[:, ::-1], 5, np.array(s.get('packc', (.5, .16, .08))) * .7, w)
    if s['sex'] == 'female':
        ears = np.where((np.abs(V[:, 0]) > np.abs(V[:, 0][:13380]).max() * 0) & (np.arange(len(V)) < 13380) & (Y > neck + .06))[0]; lob = target('ears/l-ear-lobe-incr') if os.path.exists(D + '/targets/ears/l-ear-lobe-incr.target') else None
        if lob is not None:
            i = np.argmax(np.linalg.norm(lob, axis=1)); 
            for sg in (1, -1): v, f = sphere(V[i] * [sg, 1, 1] + [sg * .003, -.006, .002], .0048, 8, 6, (1, 1.3, 1)); m.add(v, f, 7, w=hw)
        if s.get('bindi'): y = (eye['l'][1] + eye['r'][1]) / 2 + .026; v, f = sphere([0, y, surf(0, y) + .0005], .0034, 8, 6, (1, 1, .4)); m.add(v, f, 6, (.45, .02, .03), hw)

def write(name, m, J):
    v = np.vstack(m.v).astype('<f4'); n = np.vstack(m.n); c = np.vstack(m.c); k = np.concatenate(m.k); w = np.vstack(m.w); uv = np.vstack(m.uv).astype('<f4'); f = np.vstack(m.f)
    a = v[f]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-10; f = f[ok]
    ji = np.argsort(-w, 1)[:, :4]; wt = np.take_along_axis(w, ji, 1); wt = wt / wt.sum(1, keepdims=True); wi = np.floor(wt * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
    nq = np.zeros((len(v), 4), 'i1'); nq[:, :3] = np.clip(np.round(n * 127), -127, 127); cq = np.zeros((len(v), 4), 'u1'); cq[:, :3] = np.clip(np.sqrt(np.clip(c / 4, 0, 1)) * 255, 0, 255); cq[:, 3] = np.round(k * 32 + 8)
    parts = [(v, 34962, 5126, 'VEC3', 12, False), (nq, 34962, 5120, 'VEC3', 4, True), (cq, 34962, 5121, 'VEC4', 4, True), (uv, 34962, 5126, 'VEC2', 8, False), (ji.astype('u1'), 34962, 5121, 'VEC4', 4, False), (wi.astype('u1'), 34962, 5121, 'VEC4', 4, True), (f.astype('<u2' if len(v) < 65536 else '<u4').ravel(), 34963, 5123 if len(v) < 65536 else 5125, 'SCALAR', 0, False)]
    ib = np.zeros((17, 4, 4), '<f4'); ib[:] = np.eye(4); ib[:, 3, :3] = -J; parts.append((ib, None, 5126, 'MAT4', 0, False)); blob = b''; bv, ac = [], []
    for d, tg, ct, ty, st, nm in parts:
        while len(blob) % 4: blob += b'\0'
        e = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': d.nbytes}; 
        if tg: e['target'] = tg
        if st: e['byteStride'] = st
        q = {'bufferView': len(bv), 'componentType': ct, 'type': ty, 'count': d.size if ty == 'SCALAR' else len(d)}
        if nm: q['normalized'] = True
        if len(bv) == 0: q['min'] = v.min(0).tolist(); q['max'] = v.max(0).tolist()
        bv.append(e); ac.append(q); blob += d.tobytes()
    while len(blob) % 4: blob += b'\0'
    nodes = [{'name': b, 'translation': (J[i] - (J[PAR[i]] if PAR[i] >= 0 else 0)).tolist(), **({'children': [q for q in range(17) if PAR[q] == i]} if i in PAR else {})} for i, b in enumerate(B16)] + [{'name': name, 'mesh': 0, 'skin': 0}]
    g = {'asset': {'version': '2.0', 'generator': 'PVA make_people.py, MakeHuman CC0 base'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0, 17]}], 'nodes': nodes, 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2, 'TEXCOORD_0': 3, 'JOINTS_0': 4, 'WEIGHTS_0': 5}, 'indices': 6}]}], 'skins': [{'joints': list(range(17)), 'inverseBindMatrices': 7}], 'accessors': ac, 'bufferViews': bv, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(f'{OUT}/{name}.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob); print(name, len(v), 'verts', len(f), 'tris', (28 + len(js) + len(blob)) // 1024, 'KB', 'height', round(float(v[:, 1].max()), 2))

fz = lambda **k: {n.replace('__', '/').replace('_', '-'): v for n, v in k.items()}
P = {
 'hero_m': dict(sex='male', race=(.6, .2, .2), muscle=.15, top=dict(sleeve=.62, fit=.45), bottom=dict(kind='trousers', loose=.3), hair='short', vol=.013, quiff=.02, pack=1, shoec=(.75, .72, .66), face=fz(nose__nose_scale_horiz_decr=.3, chin__chin_width_incr=.3)),
 'hero_f': dict(sex='female', race=(.6, .3, .1), top=dict(sleeve=.55, fit=.3), bottom=dict(kind='trousers', loose=.2), hair='pony', pack=1, packc=(.06, .2, .3), shoec=(.75, .72, .66), face=fz(eyes__eye_scale_incr=.25)),
 'suhana': dict(sex='female', race=(.7, .15, .15), top=dict(sleeve=1.15, fit=.35, skirt=.62, wide=.3, vneck=.05), bottom=dict(kind='leggings', loose=.12), hair='long', wave=.006, len=.52, dupatta=1, bindi=1, shoec=(.6, .4, .12), face=fz(eyes__eye_scale_incr=.35, head__head_oval=.5, mouth__mouth_angles_up=.9, mouth__mouth_scale_horiz_incr=.25)),
 'sandra': dict(sex='female', race=(.75, .15, .1), height=.2, weight=-.2, top=dict(sleeve=.4, fit=.3, vneck=.03), bottom=dict(kind='trousers', loose=.1), hair='pony', len=.42, shoec=(.85, .3, .35), face=fz(nose__nose_scale_vert_decr=.3, head__head_triangular=.4, cheek__cheek_bones_incr=.5, mouth__mouth_angles_up=1.0)),
 'aneesa': dict(sex='female', race=(.5, .3, .2), height=0, top=dict(sleeve=1.8, fit=.4, skirt=.5, wide=.32), bottom=dict(kind='trousers', loose=.35), hair='braid', glasses=1, dupatta=1, shoec=(.3, .16, .1), face=fz(head__head_round=.6, eyes__eye_scale_incr=.4, chin__chin_width_decr=.2)),
 'midhuna': dict(sex='female', race=(.45, .2, .35), muscle=.3, top=dict(sleeve=1.7, fit=.8), bottom=dict(kind='leggings', loose=.08), hair='bob', shoec=(.9, .9, .9), face=fz(head__head_square=.35, chin__chin_prominent_incr=.4, eyebrows__eyebrows_angle_up=.6, mouth__mouth_upperlip_volume_incr=.4)),
 'anju': dict(sex='female', race=(.6, .1, .3), weight=.25, top=dict(sleeve=.75, fit=.2), bottom=dict(kind='skirt', wide=.55), hair='bun', jasmine=1, bindi=1, shoec=(.4, .25, .1), face=fz(head__head_oval=.7, nose__nose_width1_decr=.2, mouth__mouth_lowerlip_volume_incr=.3)),
 'safwan': dict(sex='male', race=(.75, .1, .15), height=.05, muscle=.3, top=dict(sleeve=1.35, fit=.45, vneck=.06), bottom=dict(kind='trousers', loose=.25), hair='side', vol=.014, quiff=.026, beard='full', shoec=(.32, .17, .08), face=fz(chin__chin_width_incr=.4, nose__nose_hump_incr=.3, head__head_rectangular=.4)),
 'musaamil': dict(sex='male', race=(.4, .2, .4), weight=.62, muscle=-.1, height=-.1, top=dict(sleeve=.7, fit=.9), bottom=dict(kind='shorts', loose=.6), hair='curly', beard='stubble', shoec=(.95, .55, .1), face=fz(head__head_round=.8, cheek__cheek_volume_incr=.6, mouth__mouth_angles_up=1.0, nose__nose_width2_incr=.4)),
 'athif': dict(sex='male', race=(.4, .2, .4), muscle=.65, height=.1, top=dict(sleeve=.38, fit=.12), bottom=dict(kind='trousers', loose=.4), hair='fade', vol=.007, quiff=.004, shoec=(.1, .5, .75), face=fz(head__head_square=.5, cheek__cheek_bones_incr=.7, chin__chin_prominent_incr=.5, eyebrows__eyebrows_trans_down=.4)),
 'fargan': dict(sex='male', race=(.65, .3, .05), weight=-.45, height=.1, top=dict(sleeve=1.8, fit=.35, skirt=.62, wide=.22, vneck=.05), bottom=dict(kind='trousers', loose=.35), hair='medium', vol=.024, quiff=.012, beard='goatee', glasses=1, shoec=(.08, .07, .08), face=fz(head__head_invertedtriangular=.5, nose__nose_scale_vert_incr=.4, eyebrows__eyebrows_angle_up=.8, eyes__eye_height2_decr=.3)),
 'sari': dict(sex='female', race=(.65, .15, .2), top=dict(sleeve=.55, fit=.05, vneck=.03), bottom=dict(kind='skirt', wide=.35), sari=1, hair='bun', jasmine=1, bindi=1, shoec=(.5, .32, .1), face=fz(head__head_oval=.4, eyes__eye_scale_incr=.3)),
 'doctor': dict(sex='male', race=(.6, .1, .3), old=.38, weight=.2, top=dict(sleeve=1.8, fit=.3), bottom=dict(kind='trousers', loose=.35), coat=1, hair='side', vol=.010, quiff=.01, beard='moustache', glasses=1, steth=1, shoec=(.1, .07, .05), face=fz(nose__nose_scale_horiz_incr=.3)),
 'staff_m': dict(sex='male', race=(.4, .1, .5), top=dict(sleeve=.66, fit=.8, vneck=.07), bottom=dict(kind='trousers', loose=.55), hair='short', vol=.011, quiff=.01, beard='moustache', shoec=(.9, .9, .88), face=fz(nose__nose_width2_incr=.3)),
 'pharmacist': dict(sex='female', race=(.7, .15, .15), top=dict(sleeve=1.8, fit=.3), bottom=dict(kind='trousers', loose=.3), coat=1, hair='pony', len=.3, glasses=1, shoec=(.9, .9, .88), face=fz(head__head_oval=.5, mouth__mouth_angles_up=.9)),
 'manager': dict(sex='male', race=(.7, .2, .1), old=.2, weight=.35, top=dict(sleeve=1.8, fit=.35, vneck=.05), bottom=dict(kind='trousers', loose=.35), hair='side', vol=.013, quiff=.018, beard='stubble', shoec=(.2, .1, .05), face=fz(head__head_rectangular=.4, nose__nose_scale_horiz_incr=.2)),
 'staff_f': dict(sex='female', race=(.5, .3, .2), top=dict(sleeve=.66, fit=.8, vneck=.07), bottom=dict(kind='trousers', loose=.55), hair='bun', shoec=(.9, .9, .88), face=fz(head__head_oval=.3)),
}
for n in (sys.argv[2:] or P): build(n, P[n])
