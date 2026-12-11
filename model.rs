#![forbid(unsafe_code)]
//! SelfMaker — Self-Assembling Quantum Transformer Build File (model.rs)
//!
//! Zero-dependency pure Rust implementation combining:
//! 1. Canonical Quantum Hasher (deterministic fixed-series math + 8x8 Jacobi inverse + SHA-256)
//! 2. Space 4 & Space 6 Nested Riemann Torus Instantiation Anchors (R=4.0, r_i=1.5*0.4^(i-1), r=2.5)
//!    with log-space normalized coherence filter F(a) = exp(log_F - max_log_F)
//! 3. Space 5 Bounded RK4 Lorenz-63 Chaotic Continuation (sigma=10, rho=28, beta=8/3, dt=0.002)
//!    calibrated with transient discard, 10% padded reference bounds, and affine to_lorenz/to_data
//! 4. Structure Type A/B Hilbert Token Compiler & Quantum Overlap Self-Attention
//!
//! Compile standalone:
//!   rustc --edition 2021 -O model.rs -o selfmaker
//!   ./selfmaker

use std::env;
use std::fs;

const PI: f64 = 3.141592653589793;
const LN2: f64 = 0.6931471805599453;
const R_INFINITY: f64 = 0.41421356237309503;
const TORUS_MAJOR_R: f64 = 4.0;
const TORUS_MINOR_R: f64 = 2.5;
const LORENZ_DT: f64 = 0.002;
const PASSKEY: &[u8] = b"SecureQuantumPasskey_2026_Alpha";
const N_PARTICLES: usize = 8;
const D_ACC: usize = 4;

/// First 16 Riemann zeta zeros from first100000.csv
const GAMMA: [f64; 16] = [
    14.1347251417346937, 21.0220396387715550, 25.0108575801456887, 30.4248761258595132,
    32.9350615877391897, 37.5861781588256713, 40.9187190121474952, 43.3270732809149995,
    48.0051508811671597, 49.7738324776723022, 52.9703214777144606, 56.1122850192308058,
    59.3470440026023531, 60.8317785246098098, 65.1125440480816067, 67.0798105294941737,
];

/// Pure-Rust FIPS 180-4 SHA-256 (zero external crate dependencies)
mod sha256 {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];

    pub fn digest(input: &[u8]) -> [u8; 32] {
        let mut h: [u32; 8] = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
        ];

        let bit_len = (input.len() as u64) * 8;
        let mut padded = input.to_vec();
        padded.push(0x80);
        while (padded.len() % 64) != 56 {
            padded.push(0x00);
        }
        padded.extend_from_slice(&bit_len.to_be_bytes());

        for chunk in padded.chunks_exact(64) {
            let mut w = [0u32; 64];
            for i in 0..16 {
                w[i] = u32::from_be_bytes([
                    chunk[i * 4],
                    chunk[i * 4 + 1],
                    chunk[i * 4 + 2],
                    chunk[i * 4 + 3],
                ]);
            }
            for i in 16..64 {
                let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
                let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
                w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
            }

            let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
            for i in 0..64 {
                let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
                let ch = (e & f) ^ ((!e) & g);
                let temp1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
                let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
                let maj = (a & b) ^ (a & c) ^ (b & c);
                let temp2 = s0.wrapping_add(maj);

                hh = g;
                g = f;
                f = e;
                e = d.wrapping_add(temp1);
                d = c;
                c = b;
                b = a;
                a = temp1.wrapping_add(temp2);
            }

            h[0] = h[0].wrapping_add(a);
            h[1] = h[1].wrapping_add(b);
            h[2] = h[2].wrapping_add(c);
            h[3] = h[3].wrapping_add(d);
            h[4] = h[4].wrapping_add(e);
            h[5] = h[5].wrapping_add(f);
            h[6] = h[6].wrapping_add(g);
            h[7] = h[7].wrapping_add(hh);
        }

        let mut out = [0u8; 32];
        for (i, word) in h.iter().enumerate() {
            out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
        }
        out
    }

    pub fn hex_encode(bytes: &[u8; 32]) -> String {
        const HEX: &[u8; 16] = b"0123456789abcdef";
        let mut s = String::with_capacity(64);
        for &b in bytes {
            s.push(HEX[(b >> 4) as usize] as char);
            s.push(HEX[(b & 0x0f) as usize] as char);
        }
        s
    }
}

/// Deterministic transcendental approximations (bit-identical across architectures)
mod deterministic_math {
    use super::{LN2, PI};

    pub fn floor(x: f64) -> f64 {
        let mut k = x as i64;
        if (k as f64) > x {
            k -= 1;
        }
        k as f64
    }

    pub fn fsqrt(x: f64) -> f64 {
        if x <= 0.0 {
            return 0.0;
        }
        let mut g = if x > 1.0 { x * 0.5 } else { x + 0.5 };
        for _ in 0..20 {
            g = 0.5 * (g + x / g);
        }
        g
    }

    pub fn fexp(x: f64) -> f64 {
        if x > 60.0 {
            return f64::INFINITY;
        }
        if x < -60.0 {
            return 0.0;
        }
        let k = (x / LN2) as i64;
        let r = x - (k as f64) * LN2;
        let mut term = 1.0;
        let mut total = 1.0;
        for n in 1..24 {
            term *= r / (n as f64);
            total += term;
        }
        let mut scale = 1.0;
        if k >= 0 {
            for _ in 0..k {
                scale *= 2.0;
            }
        } else {
            for _ in 0..(-k) {
                scale *= 0.5;
            }
        }
        total * scale
    }

    pub fn fsin(x: f64) -> f64 {
        let two_pi = 2.0 * PI;
        let mut r = x - floor(x / two_pi) * two_pi;
        if r > PI {
            r -= two_pi;
        }
        let r2 = r * r;
        let mut term = r;
        let mut total = r;
        for n in 1..15 {
            term *= -r2 / ((2 * n) * (2 * n + 1)) as f64;
            total += term;
        }
        total
    }

    pub fn fcos(x: f64) -> f64 {
        let two_pi = 2.0 * PI;
        let mut r = x - floor(x / two_pi) * two_pi;
        if r > PI {
            r -= two_pi;
        }
        let r2 = r * r;
        let mut term = 1.0;
        let mut total = 1.0;
        for n in 1..15 {
            term *= -r2 / ((2 * n - 1) * (2 * n)) as f64;
            total += term;
        }
        total
    }

    pub fn fatan(x: f64) -> f64 {
        if x > 1.0 {
            return 2.0 * fatan(x / (1.0 + fsqrt(1.0 + x * x)));
        }
        if x < -1.0 {
            return -2.0 * fatan(-x / (1.0 + fsqrt(1.0 + x * x)));
        }
        let mut term = x;
        let mut total = x;
        let x2 = x * x;
        for n in 1..20 {
            term *= -x2;
            total += term / ((2 * n + 1) as f64);
        }
        total
    }

    pub fn fatan2(y: f64, x: f64) -> f64 {
        if x > 0.0 {
            return fatan(y / x);
        }
        if x < 0.0 {
            if y >= 0.0 {
                return fatan(y / x) + PI;
            }
            return fatan(y / x) - PI;
        }
        if y > 0.0 {
            return PI * 0.5;
        }
        if y < 0.0 {
            return -PI * 0.5;
        }
        0.0
    }

    pub fn mod_2pi(x: f64) -> f64 {
        x - floor(x / (2.0 * PI)) * (2.0 * PI)
    }

    pub fn fsinh(x: f64) -> f64 {
        (fexp(x) - fexp(-x)) * 0.5
    }
}

/// Canonical Quantum Hasher (matching quantumhasher2_canonical.py bit-for-bit)
mod quantum_hash {
    use super::deterministic_math::*;
    use super::{sha256, D_ACC, GAMMA, N_PARTICLES, PI};

    fn le_u32(data: &[u8; 32], i: usize) -> u32 {
        let off = i * 4;
        u32::from_le_bytes([data[off], data[off + 1], data[off + 2], data[off + 3]])
    }

    fn derive(passkey: &[u8]) -> ([f64; N_PARTICLES], [f64; N_PARTICLES], [f64; N_PARTICLES], [[f64; 3]; N_PARTICLES]) {
        let seed = sha256::digest(passkey);
        let mut f_in = Vec::with_capacity(37);
        f_in.extend_from_slice(&seed);
        f_in.extend_from_slice(b":freq");
        let fraw = sha256::digest(&f_in);

        let mut a_in = Vec::with_capacity(36);
        a_in.extend_from_slice(&seed);
        a_in.extend_from_slice(b":amp");
        let araw = sha256::digest(&a_in);

        let mut p_in = Vec::with_capacity(38);
        p_in.extend_from_slice(&seed);
        p_in.extend_from_slice(b":phase");
        let praw = sha256::digest(&p_in);

        let mut c_in = Vec::with_capacity(38);
        c_in.extend_from_slice(&seed);
        c_in.extend_from_slice(b":color");
        let craw = sha256::digest(&c_in);

        let max_u32 = 4294967295.0_f64;
        let mut freqs = [0.0; N_PARTICLES];
        let mut amps = [0.0; N_PARTICLES];
        let mut phases = [0.0; N_PARTICLES];
        let mut colors = [[0.0; 3]; N_PARTICLES];

        for j in 0..N_PARTICLES {
            freqs[j] = 1.0 + (le_u32(&fraw, j) as f64 / max_u32) * 99.0;
            amps[j] = 0.1 + (le_u32(&araw, j) as f64 / max_u32) * 1.9;
            phases[j] = (le_u32(&praw, j) as f64 / max_u32) * 2.0 * PI;
            for k in 0..3 {
                colors[j][k] = craw[(j * 3 + k) % 32] as f64 / 255.0;
            }
        }
        (freqs, amps, phases, colors)
    }

    fn jacobi_inverse(m: &[[f64; N_PARTICLES]; N_PARTICLES]) -> [[f64; N_PARTICLES]; N_PARTICLES] {
        let mut a = *m;
        let mut v = [[0.0; N_PARTICLES]; N_PARTICLES];
        for i in 0..N_PARTICLES {
            v[i][i] = 1.0;
        }

        for _ in 0..100 {
            let mut off = 0.0;
            for i in 0..N_PARTICLES {
                for j in (i + 1)..N_PARTICLES {
                    off += a[i][j] * a[i][j];
                }
            }
            if off < 1e-30 {
                break;
            }
            for p in 0..(N_PARTICLES - 1) {
                for q in (p + 1)..N_PARTICLES {
                    if a[p][q].abs() < 1e-18 {
                        continue;
                    }
                    let theta = (a[q][q] - a[p][p]) / (2.0 * a[p][q]);
                    let sign = if theta >= 0.0 { 1.0 } else { -1.0 };
                    let t = sign / (theta.abs() + fsqrt(1.0 + theta * theta));
                    let c = 1.0 / fsqrt(1.0 + t * t);
                    let s = t * c;

                    for k in 0..N_PARTICLES {
                        let akp = a[k][p];
                        let akq = a[k][q];
                        a[k][p] = c * akp - s * akq;
                        a[k][q] = s * akp + c * akq;
                    }
                    for k in 0..N_PARTICLES {
                        let apk = a[p][k];
                        let aqk = a[q][k];
                        a[p][k] = c * apk - s * aqk;
                        a[q][k] = s * apk + c * aqk;
                    }
                    for k in 0..N_PARTICLES {
                        let vkp = v[k][p];
                        let vkq = v[k][q];
                        v[k][p] = c * vkp - s * vkq;
                        v[k][q] = s * vkp + c * vkq;
                    }
                }
            }
        }

        let mut invd = [0.0; N_PARTICLES];
        for i in 0..N_PARTICLES {
            invd[i] = if a[i][i] > 1e-15 { 1.0 / a[i][i] } else { 0.0 };
        }

        let mut out = [[0.0; N_PARTICLES]; N_PARTICLES];
        for i in 0..N_PARTICLES {
            for j in 0..N_PARTICLES {
                let mut sum = 0.0;
                for k in 0..N_PARTICLES {
                    sum += v[i][k] * invd[k] * v[j][k];
                }
                out[i][j] = sum;
            }
        }
        out
    }

    pub fn hash_bytes(app_binary: &[u8], passkey: &[u8]) -> String {
        let (freqs, amps, phases, colors) = derive(passkey);
        let r_inf = 1.0 / (1.0 + fsqrt(2.0));
        let mut pos = [[0.0_f64; 4]; N_PARTICLES];
        for j in 0..N_PARTICLES {
            pos[j][0] = fcos(phases[j]) * amps[j];
            pos[j][1] = fsin(phases[j]) * amps[j];
            pos[j][2] = colors[j][0] * r_inf;
            pos[j][3] = freqs[j] / 100.0;
        }

        let block_count = if app_binary.is_empty() {
            1
        } else {
            (app_binary.len() + 63) / 64
        };
        let mut acc_re = [0.0_f64; D_ACC];
        let mut acc_im = [0.0_f64; D_ACC];

        for b_idx in 0..block_count {
            let mut block = [0u8; 64];
            let start = b_idx * 64;
            if start < app_binary.len() {
                let end = (start + 64).min(app_binary.len());
                block[..(end - start)].copy_from_slice(&app_binary[start..end]);
            }

            let mut dx = [0.0_f64; 4];
            for i in 0..4 {
                let mut s = 0u32;
                for k in (i * 16)..((i + 1) * 16) {
                    s += block[k] as u32;
                }
                dx[i] = (s as f64) / (255.0 * 16.0);
            }

            for j in 0..N_PARTICLES {
                for n in 0..D_ACC {
                    let theta = PI * pos[j][n] / GAMMA[n];
                    let scale = fsqrt((1u32 << (n + 1)) as f64);
                    let h_re = fcos(theta) / scale;
                    let h_im = fsin(theta) / scale;
                    let shift = PI * dx[n] / GAMMA[n];
                    let c_s = fcos(shift);
                    let s_s = fsin(shift);
                    let tr_re = h_re * c_s - h_im * s_s;
                    let tr_im = h_re * s_s + h_im * c_s;

                    acc_re[n] += tr_re * amps[j];
                    acc_im[n] += tr_im * amps[j];

                    let angle = mod_2pi(fatan2(tr_im, tr_re));
                    pos[j][n] = (angle * GAMMA[n]) / PI;
                }
            }

            let mut m = [[0.0_f64; N_PARTICLES]; N_PARTICLES];
            for i in 0..N_PARTICLES {
                for j in 0..N_PARTICLES {
                    let mut dist = 0.0;
                    for k in 0..3 {
                        let diff = pos[i][k] - pos[j][k];
                        dist += diff * diff;
                    }
                    m[i][j] = fexp(-0.5 * dist);
                }
                m[i][i] += 1e-12;
            }

            let minv = jacobi_inverse(&m);
            let mut forces = [[0.0_f64; 4]; N_PARTICLES];
            for a in 0..N_PARTICLES {
                for b in 0..N_PARTICLES {
                    if a == b {
                        continue;
                    }
                    let fm = 2.0 * minv[a][b] * m[a][b];
                    for k in 0..3 {
                        forces[a][k] += fm * (pos[b][k] - pos[a][k]);
                    }
                }
            }

            for i in 0..N_PARTICLES {
                for k in 0..4 {
                    pos[i][k] += 0.01 * forces[i][k];
                }
            }

            let e: f64 = amps.iter().sum::<f64>() / (N_PARTICLES as f64);
            let v0 = e + 0.5;
            let a_eff = fsqrt(dx.iter().map(|x| x * x).sum::<f64>()) + 0.1;
            let mut filt = 1.0;
            for &g in &GAMMA {
                let cg = fcos(PI * a_eff / g);
                filt *= cg * cg;
            }
            let kappa = fsqrt(2.0 * (v0 - e));
            let sarg = (kappa * a_eff * filt).clamp(-50.0, 50.0);
            let sh = fsinh(sarg);
            let t = 1.0 / (1.0 + (v0 * v0) / (4.0 * e * (v0 - e)) * sh * sh);
            for n in 0..D_ACC {
                acc_re[n] *= t;
                acc_im[n] *= t;
            }
        }

        let mut out_buf = Vec::with_capacity((D_ACC * 2 + N_PARTICLES * 4) * 8);
        for n in 0..D_ACC {
            out_buf.extend_from_slice(&acc_re[n].to_be_bytes());
            out_buf.extend_from_slice(&acc_im[n].to_be_bytes());
        }
        for row in &pos {
            for &p in row {
                out_buf.extend_from_slice(&p.to_be_bytes());
            }
        }
        let digest = sha256::digest(&out_buf);
        sha256::hex_encode(&digest)
    }
}

/// Space 4 & 6 Nested Riemann Torus + Space 5 RK4 Lorenz-63 Manifold (matching space4/5/6.py)
mod manifold {
    use super::deterministic_math::{fcos, fsin};
    use super::{GAMMA, LORENZ_DT, PI, TORUS_MAJOR_R, TORUS_MINOR_R};

    #[derive(Debug, Clone, Copy)]
    pub struct InstantiationPoint {
        pub x: f64,
        pub y: f64,
        pub z: f64,
        pub log_f: f64,
        pub coherence: f64,
    }

    pub fn evaluate_space4(a: f64) -> InstantiationPoint {
        let mut radial = TORUS_MAJOR_R;
        let mut z = 0.0;
        let mut log_f = 0.0;

        for (i, &g) in GAMMA.iter().enumerate() {
            let phase = (PI * a) / g;
            let c = fcos(phase);
            if i > 0 {
                let radius = 1.5 * 0.4_f64.powi((i - 1) as i32);
                if radius >= 1e-15 {
                    radial += radius * c;
                    z += radius * fsin(phase);
                }
            }
            let abs_c = c.abs().max(1e-30);
            log_f += 2.0 * abs_c.ln();
        }

        let theta_main = (PI * a) / GAMMA[0];
        InstantiationPoint {
            x: radial * fcos(theta_main),
            y: radial * fsin(theta_main),
            z,
            log_f,
            coherence: 1.0,
        }
    }

    pub fn instantiate_anchors(zeros: &[f64]) -> Vec<InstantiationPoint> {
        let mut pts: Vec<InstantiationPoint> = zeros.iter().map(|&z| evaluate_space4(z)).collect();
        let max_log_f = pts.iter().map(|p| p.log_f).fold(f64::NEG_INFINITY, f64::max);
        for p in &mut pts {
            p.coherence = (p.log_f - max_log_f).exp();
        }
        pts
    }

    #[derive(Debug, Clone, Copy)]
    pub struct LorenzState {
        pub x: f64,
        pub y: f64,
        pub z: f64,
    }

    fn lorenz_step(x: f64, y: f64, z: f64, dt: f64) -> (f64, f64, f64) {
        let sigma = 10.0;
        let rho = 28.0;
        let beta = 8.0 / 3.0;

        let k1x = sigma * (y - x);
        let k1y = x * (rho - z) - y;
        let k1z = x * y - beta * z;

        let (x2, y2, z2) = (x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z);
        let k2x = sigma * (y2 - x2);
        let k2y = x2 * (rho - z2) - y2;
        let k2z = x2 * y2 - beta * z2;

        let (x3, y3, z3) = (x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z);
        let k3x = sigma * (y3 - x3);
        let k3y = x3 * (rho - z3) - y3;
        let k3z = x3 * y3 - beta * z3;

        let (x4, y4, z4) = (x + dt * k3x, y + dt * k3y, z + dt * k3z);
        let k4x = sigma * (y4 - x4);
        let k4y = x4 * (rho - z4) - y4;
        let k4z = x4 * y4 - beta * z4;

        (
            x + (dt / 6.0) * (k1x + 2.0 * k2x + 2.0 * k3x + k4x),
            y + (dt / 6.0) * (k1y + 2.0 * k2y + 2.0 * k3y + k4y),
            z + (dt / 6.0) * (k1z + 2.0 * k2z + 2.0 * k3z + k4z),
        )
    }

    pub fn integrate_space5_lorenz(seed: InstantiationPoint, steps: usize) -> Vec<LorenzState> {
        let mut rx = 1.0;
        let mut ry = 1.0;
        let mut rz = 1.0;
        for _ in 0..10000 {
            let next = lorenz_step(rx, ry, rz, LORENZ_DT);
            rx = next.0;
            ry = next.1;
            rz = next.2;
        }
        let mut rmin = [f64::INFINITY; 3];
        let mut rmax = [f64::NEG_INFINITY; 3];
        for _ in 0..20000 {
            let next = lorenz_step(rx, ry, rz, LORENZ_DT);
            rx = next.0;
            ry = next.1;
            rz = next.2;
            rmin[0] = rmin[0].min(rx);
            rmin[1] = rmin[1].min(ry);
            rmin[2] = rmin[2].min(rz);
            rmax[0] = rmax[0].max(rx);
            rmax[1] = rmax[1].max(ry);
            rmax[2] = rmax[2].max(rz);
        }
        let mut ref_lo = [0.0; 3];
        let mut ref_hi = [0.0; 3];
        for i in 0..3 {
            let pad = 0.10 * (rmax[i] - rmin[i]);
            ref_lo[i] = rmin[i] - pad;
            ref_hi[i] = rmax[i] + pad;
        }

        let data_lo = [-(TORUS_MAJOR_R + TORUS_MINOR_R), -(TORUS_MAJOR_R + TORUS_MINOR_R), -TORUS_MINOR_R];
        let data_hi = [TORUS_MAJOR_R + TORUS_MINOR_R, TORUS_MAJOR_R + TORUS_MINOR_R, TORUS_MINOR_R];

        let mut lx = (ref_lo[0] + ((seed.x - data_lo[0]) / (data_hi[0] - data_lo[0])) * (ref_hi[0] - ref_lo[0])).clamp(ref_lo[0], ref_hi[0]);
        let mut ly = (ref_lo[1] + ((seed.y - data_lo[1]) / (data_hi[1] - data_lo[1])) * (ref_hi[1] - ref_lo[1])).clamp(ref_lo[1], ref_hi[1]);
        let mut lz = (ref_lo[2] + ((seed.z - data_lo[2]) / (data_hi[2] - data_lo[2])) * (ref_hi[2] - ref_lo[2])).clamp(ref_lo[2], ref_hi[2]);

        let mut out = Vec::with_capacity(steps);
        for _ in 0..steps {
            out.push(LorenzState {
                x: data_lo[0] + ((lx - ref_lo[0]) / (ref_hi[0] - ref_lo[0])) * (data_hi[0] - data_lo[0]),
                y: data_lo[1] + ((ly - ref_lo[1]) / (ref_hi[1] - ref_lo[1])) * (data_hi[1] - data_lo[1]),
                z: data_lo[2] + ((lz - ref_lo[2]) / (ref_hi[2] - ref_lo[2])) * (data_hi[2] - data_lo[2]),
            });
            let next = lorenz_step(lx, ly, lz, LORENZ_DT);
            lx = next.0;
            ly = next.1;
            lz = next.2;
        }
        out
    }
}

/// Raw-Data-to-Token Compiler & Quantum Overlap Self-Attention
mod tokenizer {
    use super::deterministic_math::{fcos, fexp, fsin, fsqrt};
    use super::PI;

    fn normalize4(v: [f64; 4]) -> [f64; 4] {
        let norm = fsqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + v[3] * v[3]);
        if norm < 1e-15 {
            [1.0, 0.0, 0.0, 0.0]
        } else {
            [v[0] / norm, v[1] / norm, v[2] / norm, v[3] / norm]
        }
    }

    pub fn compile_scalar_tokens(stream: &[f64]) -> Vec<[f64; 4]> {
        stream
            .iter()
            .map(|&val| {
                let theta = (PI * 0.5) * val.tanh();
                normalize4([
                    fcos(theta),
                    fsin(theta),
                    fcos(theta * 0.5) * 0.5,
                    fsin(theta * 0.5) * 0.5,
                ])
            })
            .collect()
    }

    pub fn quantum_overlap_attention(states: &[[f64; 4]]) -> Vec<[f64; 4]> {
        let m = states.len();
        if m == 0 {
            return Vec::new();
        }
        let gamma_scale = 1.0 / fsqrt(2.0);

        let rotate = |st: [f64; 4], angle: f64| -> [f64; 4] {
            let c = fcos(angle);
            let s = fsin(angle);
            normalize4([
                c * st[0] - s * st[1],
                s * st[0] + c * st[1],
                c * st[2] - s * st[3],
                s * st[2] + c * st[3],
            ])
        };

        let queries: Vec<[f64; 4]> = states.iter().map(|&s| rotate(s, 0.31)).collect();
        let keys: Vec<[f64; 4]> = states.iter().map(|&s| rotate(s, -0.27)).collect();
        let values: Vec<[f64; 4]> = states.iter().map(|&s| rotate(s, 0.19)).collect();

        let mut outputs = Vec::with_capacity(m);
        for i in 0..m {
            let mut weights = Vec::with_capacity(m);
            let mut denom = 0.0;
            for j in 0..m {
                let mut inner = 0.0;
                for d in 0..4 {
                    inner += queries[i][d] * keys[j][d];
                }
                let w = fexp((gamma_scale * inner * inner).min(50.0));
                weights.push(w);
                denom += w;
            }
            let mut out = [0.0; 4];
            for j in 0..m {
                let a_ij = weights[j] / denom.max(1e-15);
                for d in 0..4 {
                    out[d] += a_ij * values[j][d];
                }
            }
            outputs.push(normalize4(out));
        }
        outputs
    }
}

/// Reversible Riemann Space 4/5/6 File Projection & Quantum Hash Decoder
pub mod spatial_codec {
    use super::deterministic_math::fsqrt;
    use super::manifold::{evaluate_space4, integrate_space5_lorenz, LorenzState};
    use super::{quantum_hash, sha256, GAMMA, PASSKEY, TORUS_MAJOR_R, TORUS_MINOR_R};

    const QUANT_SCALE: f64 = 16384.0;

    #[derive(Debug, Clone, Copy)]
    pub struct SpatialPoint {
        pub index: usize,
        pub x: f64,
        pub y: f64,
        pub z: f64,
        pub i: f64,
    }

    fn derive_chunk_mask(start_hash: &str, passkey: &[u8], index: usize) -> (f64, [u8; 3], u8) {
        let mut msg = Vec::new();
        msg.extend_from_slice(start_hash.as_bytes());
        msg.push(b':');
        msg.extend_from_slice(passkey);
        msg.push(b':');
        msg.extend_from_slice(index.to_string().as_bytes());
        let d = sha256::digest(&msg);
        let u32_val = u32::from_le_bytes([d[0], d[1], d[2], d[3]]);
        let a_param = GAMMA[index % GAMMA.len()] + ((u32_val as f64) / 4294967295.0) * 120.0;
        (a_param, [d[4], d[5], d[6]], d[7])
    }

    fn seed_lorenz(start_hash: &str) -> Vec<LorenzState> {
        let mut msg = Vec::with_capacity(start_hash.len() + 5);
        msg.extend_from_slice(start_hash.as_bytes());
        msg.extend_from_slice(b":seed");
        let d = sha256::digest(&msg);
        let u32_val = u32::from_le_bytes([d[0], d[1], d[2], d[3]]);
        let seed_a = GAMMA[0] + ((u32_val as f64) / 4294967295.0) * 80.0;
        let seed_pt = evaluate_space4(seed_a);
        integrate_space5_lorenz(seed_pt, 64)
    }

    fn base_coordinate(
        start_hash: &str,
        passkey: &[u8],
        index: usize,
        lorenz: &[LorenzState],
    ) -> (f64, f64, f64, f64, [u8; 3], u8) {
        let (a_param, key_bytes, parity_salt) = derive_chunk_mask(start_hash, passkey, index);
        let s4 = evaluate_space4(a_param);
        let s5 = lorenz[index % lorenz.len()];

        let bx = 0.92 * s4.x + 0.08 * s5.x;
        let by = 0.92 * s4.y + 0.08 * s5.y;
        let bz = 0.92 * s4.z + 0.08 * s5.z;
        let rho = fsqrt(bx * bx + by * by);
        let scale_rho = if rho > 1e-12 {
            (TORUS_MAJOR_R + 0.92 * (rho - TORUS_MAJOR_R)) / rho
        } else {
            1.0
        };
        (
            bx * scale_rho,
            by * scale_rho,
            0.92 * bz,
            a_param + 0.01 * s4.log_f,
            key_bytes,
            parity_salt,
        )
    }

    pub fn encode_bytes(data: &[u8], passkey: &[u8]) -> (String, Vec<SpatialPoint>) {
        let key = if passkey.is_empty() { PASSKEY } else { passkey };
        let file_digest = sha256::digest(data);
        let start_hash = quantum_hash::hash_bytes(&file_digest, key);
        let lorenz = seed_lorenz(&start_hash);
        let chunk_count = if data.is_empty() { 1 } else { (data.len() + 2) / 3 };
        let mut points = Vec::with_capacity(chunk_count);

        for index in 0..chunk_count {
            let start = index * 3;
            let end = (start + 3).min(data.len());
            let chunk_len = end - start;
            let b0 = if chunk_len > 0 { data[start] } else { 0 };
            let b1 = if chunk_len > 1 { data[start + 1] } else { 0 };
            let b2 = if chunk_len > 2 { data[start + 2] } else { 0 };

            let (bx, by, bz, bi, key_bytes, parity_salt) =
                base_coordinate(&start_hash, key, index, &lorenz);
            let m0 = b0 ^ key_bytes[0];
            let m1 = b1 ^ key_bytes[1];
            let m2 = b2 ^ key_bytes[2];
            let parity = m0 ^ m1 ^ m2 ^ parity_salt;

            points.push(SpatialPoint {
                index,
                x: bx + (m0 as f64) / QUANT_SCALE,
                y: by + (m1 as f64) / QUANT_SCALE,
                z: bz + (m2 as f64) / QUANT_SCALE,
                i: bi + (((chunk_len << 8) | (parity as usize)) as f64) / QUANT_SCALE,
            });
        }
        (start_hash, points)
    }

    pub fn decode_points(
        start_hash: &str,
        points: &[SpatialPoint],
        passkey: &[u8],
    ) -> Result<(Vec<u8>, bool), &'static str> {
        let key = if passkey.is_empty() { PASSKEY } else { passkey };
        let lorenz = seed_lorenz(start_hash);
        let mut out = Vec::with_capacity(points.len() * 3);

        for (expected_idx, pt) in points.iter().enumerate() {
            if pt.index != expected_idx {
                return Err("Out-of-sequence point index.");
            }
            let (bx, by, bz, bi, key_bytes, parity_salt) =
                base_coordinate(start_hash, key, pt.index, &lorenz);

            let m0 = ((pt.x - bx) * QUANT_SCALE).round() as i64;
            let m1 = ((pt.y - by) * QUANT_SCALE).round() as i64;
            let m2 = ((pt.z - bz) * QUANT_SCALE).round() as i64;
            let i_enc = ((pt.i - bi) * QUANT_SCALE).round() as i64;
            let chunk_len = (i_enc >> 8) & 0x03;
            let parity = (i_enc & 0xff) as u8;

            if !(0..=255).contains(&m0)
                || !(0..=255).contains(&m1)
                || !(0..=255).contains(&m2)
                || chunk_len > 3
            {
                return Err("Coordinate out of Space 6 lattice bounds.");
            }

            let expected_parity = (m0 as u8) ^ (m1 as u8) ^ (m2 as u8) ^ parity_salt;
            if parity != expected_parity {
                return Err("Point parity mismatch.");
            }

            if chunk_len >= 1 {
                out.push((m0 as u8) ^ key_bytes[0]);
            }
            if chunk_len >= 2 {
                out.push((m1 as u8) ^ key_bytes[1]);
            }
            if chunk_len >= 3 {
                out.push((m2 as u8) ^ key_bytes[2]);
            }
        }

        let out_digest = sha256::digest(&out);
        let verified = quantum_hash::hash_bytes(&out_digest, key) == start_hash;
        Ok((out, verified))
    }

    pub fn verify_space6(pt: &SpatialPoint) -> bool {
        let rho = fsqrt(pt.x * pt.x + pt.y * pt.y);
        let dev = fsqrt((rho - TORUS_MAJOR_R) * (rho - TORUS_MAJOR_R) + pt.z * pt.z);
        dev <= TORUS_MINOR_R + 1e-9
    }
}

pub struct QuantumTransformer {
    pub anchors: Vec<manifold::InstantiationPoint>,
    pub lorenz: Vec<manifold::LorenzState>,
    pub integrity_seal: String,
    pub weights: Vec<f64>,
}

impl QuantumTransformer {
    pub fn substantiate(binary_image: &[u8], raw_stream: &[f64]) -> Result<Self, &'static str> {
        let anchors = manifold::instantiate_anchors(&GAMMA);

        for pt in &anchors {
            let rho = deterministic_math::fsqrt(pt.x * pt.x + pt.y * pt.y);
            let dev = deterministic_math::fsqrt((rho - TORUS_MAJOR_R) * (rho - TORUS_MAJOR_R) + pt.z * pt.z);
            if dev > TORUS_MINOR_R + 1e-9 {
                return Err("Manifold boundary violation: Instantiation point escaped Space 6 torus.");
            }
        }

        let space4_end = manifold::evaluate_space4(4.0 * (GAMMA[GAMMA.len() - 1] + 10.0));
        let lorenz = manifold::integrate_space5_lorenz(space4_end, 24);
        let tokens = tokenizer::compile_scalar_tokens(raw_stream);
        let attn_out = tokenizer::quantum_overlap_attention(&tokens);

        let weights: Vec<f64> = raw_stream
            .iter()
            .enumerate()
            .map(|(idx, &val)| {
                let anchor = &anchors[idx % anchors.len()];
                let lor = &lorenz[idx % lorenz.len()];
                let attn = attn_out[idx % attn_out.len()][0];
                val * R_INFINITY * (anchor.x + anchor.y + anchor.z) + 0.001 * lor.x * attn
            })
            .collect();

        let qhash = quantum_hash::hash_bytes(binary_image, PASSKEY);
        let integrity_seal = format!("SEALED_NODES_{}_LEN_{}_{}", anchors.len(), binary_image.len(), &qhash[..16]);

        Ok(Self {
            anchors,
            lorenz,
            integrity_seal,
            weights,
        })
    }
}

fn main() {
    let self_bytes = env::current_exe()
        .ok()
        .and_then(|p| fs::read(p).ok())
        .unwrap_or_else(|| b"selfmaker_source_fallback".to_vec());
    let sample_raw_data = [0.12, -0.45, 0.88, 1.02, -0.33, 0.67];

    match QuantumTransformer::substantiate(&self_bytes, &sample_raw_data) {
        Ok(model) => {
            println!("Substantiated {} Riemann instantiation anchors.", model.anchors.len());
            println!("Generated {} Space 5 Lorenz-63 continuation states.", model.lorenz.len());
            println!("Integrity Seal: {}", model.integrity_seal);
            println!("Compiled Open Weights (Token Tensor): {:?}", model.weights);
        }
        Err(e) => eprintln!("Initialization aborted: {}", e),
    }

    let sample_file = b"SelfMaker Riemann Space 4/5/6 projection payload";
    let (start_hash, points) = spatial_codec::encode_bytes(sample_file, PASSKEY);
    let all_in_space6 = points.iter().all(spatial_codec::verify_space6);
    if let Ok((decoded, verified)) = spatial_codec::decode_points(&start_hash, &points, PASSKEY) {
        println!(
            "Spatial Codec: start_hash={}, points={}, space6={}, verified={}, exact_match={}",
            start_hash,
            points.len(),
            all_in_space6,
            verified,
            decoded == sample_file
        );
    }
}
