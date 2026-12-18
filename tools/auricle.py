"""Paired pinnae for portrait.py. Y is up and +Z points behind the face."""
from math import cos, exp, pi, sin
from couture import strip


# Profile in millimetres (posterior, superior), starting at the rear rim.
# The broader upper arc rolls into a narrow, attached lobule below the notch.
_OUTLINE = (
    (20, 0), (22, 9), (21, 17), (17, 24), (10, 28.5), (2, 29.5),
    (-5, 27), (-10, 21), (-11.4, 14), (-11.6, 7), (-15.4, 2),
    (-17.5, -3), (-15.8, -9), (-18, -15), (-18.6, -21), (-15, -27),
    (-8.2, -29), (-.6, -27), (6.6, -22), (12.6, -15), (17, -8),
)


def _contour(u):
    i = int(u * len(_OUTLINE))
    t = u * len(_OUTLINE) - i
    p, a, b, q = (_OUTLINE[j % len(_OUTLINE)] for j in range(i-1, i+3))
    return tuple(x + .5*t*((y-w) + t*((2*w-5*x+4*y-z) + t*(3*(x-y)+z-w)))
                 for w, x, y, z in zip(p, a, b, q))


def _fade(x, a, b):
    u = min(1., max(0., (x-a)/(b-a)))
    return u*u*(3-2*u)


def _spot(a, b):
    return exp(-a*a-b*b)


def _weld(mesh, start, first_face, n, rows):
    # strip duplicates the last meridian and both poles for UV seams. The
    # neckline uses projected UVs, so share those vertices and their normals.
    keep = [start]
    for j in range(1, rows):
        ring = start+j*(n+1)
        keep.extend(range(ring, ring+n))
    keep.append(start+rows*(n+1))

    def index(v):
        j, i = divmod(v-start, n+1)
        if j == 0:
            return start
        if j == rows:
            return start+len(keep)-1
        return start+1+(j-1)*n+i % n

    for i in range(first_face, len(mesh.tris)):
        mesh.tris[i] = tuple(dict.fromkeys(index(v) for v in mesh.tris[i]))
    for data in (mesh.v, mesh.colors, mesh.weights):
        data[start:] = [data[v] for v in keep]


def add_ears(g, neck, base, female):
    """Append both ears to the existing Surface before finish(Neckline)."""
    flush = g['rgb'](0xe68062 if female else 0xd86e50)
    n, rows = 52, 36
    contour = [_contour(i/n) for i in range(n)]

    def pinna(u, t):
        az, ay = contour[round(u*n) % n]
        r, front = sin(pi*t), -cos(pi*t)
        z, y = az*r, ay*r
        # Pull the attachment into the temple above the tragus and follow
        # the receding cheek at the lobe. The outer edge flares backwards.
        root = _fade(-z, 7, 17)
        low = _fade(-y, 11, 29)
        plane = 72.5 + .385*z + .126*y - 4.9*root - 4.6*low
        plane += 1.25 if female else 0
        if front < 0:
            x = plane + (17.8+4.3*low)*front
            shade, blush = .87 + .08*front, .14
        else:
            # The helix fades at the lobe. Its anterior crus disappears
            # into the concha above the tragus instead of forming a ring.
            arc = _fade(y+.37*z, -20, -6)*_fade(z+.62*y, -9, 3)
            helix = _spot((r-.857)/.143, 0)*arc
            scapha = _spot((r-.655)/.11, 0)*arc
            crus = _spot((y-8.6+.32*(z+6))/2.75, (z+5.6)/5.5)
            # Y-shaped antihelix, with a shallow triangular fossa between limbs.
            stem = _spot((z-7.2+.038*(y+2)**2)/3.4, (y+2.5)/11.2)
            upper = _spot((z-6.9+.022*(y-8)**2)/3.1, (y-11.5)/8.3)
            fork = _spot((y-6.9+.46*z)/2.7, (z-3.3)/5.4)
            fold = max(stem, upper, fork) + .18*min(stem, upper)
            bowl = _spot((z+1.4)/9.7, (y+2.2)/9.7)
            canal = _spot((z+7.1)/3.85, (y+5.8)/4.1)
            tragus = _spot((z+11.8)/3.7, (y+1.8)/5)
            antitragus = _spot((z+.5)/4.2, (y+12)/3.1)
            notch = _spot((z+8.4)/3.5, (y+10.8)/2.8)
            lobe = _spot((z+7.8)/8.6, (y+20.1)/6.7)
            relief = (8.6*helix - 2.6*scapha + 3.9*crus + 4.7*fold
                      + 6.5*tragus + 3.3*antitragus - 2.3*notch
                      - 10.6*bowl - 2.6*canal + 4.2*lobe)
            x = plane + 10.5*front + relief*_fade(front, 0, .43)
            shade = .97 + .06*front + .13*helix + .045*fold + .19*lobe
            shade -= .13*scapha + .24*bowl + .42*canal + .14*notch
            blush = .13 + .22*scapha + .35*bowl + .22*canal + .08*lobe
        tone = tuple((a+(b-a)*blush)*shade for a, b in zip(base, flush))
        # The previous profile pivot was +8 mm. Retain its height and move
        # it another 8 mm posteriorly, with a slightly shorter female pinna.
        return (side*x*.001, 1.594+y*(.000959 if female else .001),
                .016+z*(.00096 if female else .001)), tone, 'Skull'

    for side in (-1, 1):
        start, first_face = len(neck.v), len(neck.tris)
        strip(neck, n, rows, pinna, flip=side > 0)
        _weld(neck, start, first_face, n, rows)
