"""Canonical reference implementation matching clasp_kernel/src/quantum.rs.

This is intentionally NOT bit-identical to the original quantumhasher2.py:
the original relies on NumPy's OpenBLAS SVD for np.linalg.pinv. This version
uses a fixed Jacobi inverse and fixed series for all transcendental functions,
so it is deterministic and reproducible in pure Rust, WASI, and embedded builds.
"""
import hashlib
import struct
import sys

PI = 3.141592653589793
LN2 = 0.6931471805599453
GAMMA = [
    14.1347251417346937, 21.0220396387715550, 25.0108575801456887, 30.4248761258595132,
    32.9350615877391897, 37.5861781588256713, 40.9187190121474952, 43.3270732809149995,
    48.0051508811671597, 49.7738324776723022, 52.9703214777144606, 56.1122850192308058,
    59.3470440026023531, 60.8317785246098098, 65.1125440480816067, 67.0798105294941737,
]
N = 8
D = 4
PASSKEY = b"SecureQuantumPasskey_2026_Alpha"


def floor(x):
    k = int(x)
    if float(k) > x:
        k -= 1
    return float(k)


def fsqrt(x):
    if x <= 0.0:
        return 0.0
    g = x * 0.5 if x > 1.0 else x + 0.5
    for _ in range(20):
        g = 0.5 * (g + x / g)
    return g


def fexp(x):
    if x > 60.0:
        return float('inf')
    if x < -60.0:
        return 0.0
    k = int(x / LN2)
    r = x - float(k) * LN2
    term = 1.0
    total = 1.0
    for n in range(1, 24):
        term *= r / float(n)
        total += term
    scale = 1.0
    if k >= 0:
        for _ in range(k):
            scale *= 2.0
    else:
        for _ in range(-k):
            scale *= 0.5
    return total * scale


def fsin(x):
    two_pi = 2.0 * PI
    r = x - floor(x / two_pi) * two_pi
    if r > PI:
        r -= two_pi
    r2 = r * r
    term = r
    total = r
    for n in range(1, 15):
        term *= -r2 / float((2 * n) * (2 * n + 1))
        total += term
    return total


def fcos(x):
    two_pi = 2.0 * PI
    r = x - floor(x / two_pi) * two_pi
    if r > PI:
        r -= two_pi
    r2 = r * r
    term = 1.0
    total = 1.0
    for n in range(1, 15):
        term *= -r2 / float((2 * n - 1) * (2 * n))
        total += term
    return total


def fatan(x):
    if x > 1.0:
        return 2.0 * fatan(x / (1.0 + fsqrt(1.0 + x * x)))
    if x < -1.0:
        return -2.0 * fatan(-x / (1.0 + fsqrt(1.0 + x * x)))
    term = x
    total = x
    x2 = x * x
    for n in range(1, 20):
        term *= -x2
        total += term / float(2 * n + 1)
    return total


def fatan2(y, x):
    if x > 0.0:
        return fatan(y / x)
    if x < 0.0:
        if y >= 0.0:
            return fatan(y / x) + PI
        return fatan(y / x) - PI
    if y > 0.0:
        return PI * 0.5
    if y < 0.0:
        return -PI * 0.5
    return 0.0


def mod_2pi(x):
    return x - floor(x / (2.0 * PI)) * (2.0 * PI)


def fsinh(x):
    return (fexp(x) - fexp(-x)) * 0.5


def le_u32(data, i):
    return struct.unpack_from('<I', data, i * 4)[0]


def derive(passkey):
    seed = hashlib.sha256(passkey).digest()
    fraw = hashlib.sha256(seed + b':freq').digest()
    araw = hashlib.sha256(seed + b':amp').digest()
    praw = hashlib.sha256(seed + b':phase').digest()
    craw = hashlib.sha256(seed + b':color').digest()
    freqs = [1.0 + (le_u32(fraw, j) / (2**32 - 1)) * 99.0 for j in range(N)]
    amps = [0.1 + (le_u32(araw, j) / (2**32 - 1)) * 1.9 for j in range(N)]
    phases = [(le_u32(praw, j) / (2**32 - 1)) * 2.0 * PI for j in range(N)]
    colors = [[craw[(j * 3 + k) % 32] / 255.0 for k in range(3)] for j in range(N)]
    return freqs, amps, phases, colors


def jacobi_inverse(m):
    a = [list(row) for row in m]
    v = [[1.0 if i == j else 0.0 for j in range(N)] for i in range(N)]
    for _ in range(100):
        off = 0.0
        for i in range(N):
            for j in range(i + 1, N):
                off += a[i][j] * a[i][j]
        if off < 1e-30:
            break
        for p in range(N - 1):
            for q in range(p + 1, N):
                if abs(a[p][q]) < 1e-18:
                    continue
                theta = (a[q][q] - a[p][p]) / (2.0 * a[p][q])
                sign = 1.0 if theta >= 0.0 else -1.0
                t = sign / (abs(theta) + fsqrt(1.0 + theta * theta))
                c = 1.0 / fsqrt(1.0 + t * t)
                s = t * c
                for k in range(N):
                    akp, akq = a[k][p], a[k][q]
                    a[k][p] = c * akp - s * akq
                    a[k][q] = s * akp + c * akq
                for k in range(N):
                    apk, aqk = a[p][k], a[q][k]
                    a[p][k] = c * apk - s * aqk
                    a[q][k] = s * apk + c * aqk
                for k in range(N):
                    vkp, vkq = v[k][p], v[k][q]
                    v[k][p] = c * vkp - s * vkq
                    v[k][q] = s * vkp + c * vkq
    invd = [1.0 / a[i][i] if a[i][i] > 1e-15 else 0.0 for i in range(N)]
    return [[sum(v[i][k] * invd[k] * v[j][k] for k in range(N)) for j in range(N)] for i in range(N)]


def quantum_hash(app_binary, passkey=PASSKEY):
    freqs, amps, phases, colors = derive(passkey)
    r_infinity = 1.0 / (1.0 + fsqrt(2.0))
    pos = [[0.0] * 4 for _ in range(N)]
    for j in range(N):
        pos[j][0] = fcos(phases[j]) * amps[j]
        pos[j][1] = fsin(phases[j]) * amps[j]
        pos[j][2] = colors[j][0] * r_infinity
        pos[j][3] = freqs[j] / 100.0

    size = 64
    blocks = [app_binary[i * size:(i + 1) * size].ljust(size, b'\x00')
              for i in range((len(app_binary) + size - 1) // size)] or [b'\x00' * size]
    acc = [0j] * D
    for block in blocks:
        sums = [sum(block[i * 16:(i + 1) * 16]) for i in range(4)]
        dx = [s / (255.0 * 16.0) for s in sums]
        for j in range(N):
            translated = [0j] * D
            for n in range(D):
                theta = PI * pos[j][n] / GAMMA[n]
                h = complex(fcos(theta), fsin(theta))
                h = complex(h.real / fsqrt(float(2 ** (n + 1))), h.imag / fsqrt(float(2 ** (n + 1))))
                shift = PI * dx[n] / GAMMA[n]
                translated[n] = h * complex(fcos(shift), fsin(shift))
                acc[n] += translated[n] * amps[j]
                angle = mod_2pi(fatan2(translated[n].imag, translated[n].real))
                pos[j][n] = (angle * GAMMA[n]) / PI
        m = [[0.0] * N for _ in range(N)]
        for i in range(N):
            for j in range(N):
                dist = sum((pos[i][k] - pos[j][k]) ** 2 for k in range(3))
                m[i][j] = fexp(-0.5 * dist)
        for i in range(N):
            m[i][i] += 1e-12
        minv = jacobi_inverse(m)
        forces = [[0.0] * 4 for _ in range(N)]
        for a in range(N):
            for b in range(N):
                if a == b:
                    continue
                fm = 2.0 * minv[a][b] * m[a][b]
                for k in range(3):
                    forces[a][k] += fm * (pos[b][k] - pos[a][k])
        for i in range(N):
            for k in range(4):
                pos[i][k] += 0.01 * forces[i][k]
        e = sum(amps) / N
        v0 = e + 0.5
        a_eff = fsqrt(sum(x * x for x in dx)) + 0.1
        filt = 1.0
        for g in GAMMA:
            cg = fcos(PI * a_eff / g)
            filt *= cg * cg
        kappa = fsqrt(2.0 * (v0 - e))
        sarg = max(-50.0, min(50.0, kappa * a_eff * filt))
        sh = fsinh(sarg)
        t = 1.0 / (1.0 + (v0 * v0) / (4.0 * e * (v0 - e)) * sh * sh)
        for n in range(D):
            acc[n] *= t
    buf = bytearray()
    for c in acc:
        buf.extend(struct.pack('>d', c.real))
        buf.extend(struct.pack('>d', c.imag))
    for row in pos:
        for p in row:
            buf.extend(struct.pack('>d', p))
    return hashlib.sha256(buf).hexdigest()


if __name__ == '__main__':
    print('Hash output:', quantum_hash(sys.argv[1].encode('utf-8')))
