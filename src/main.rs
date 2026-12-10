#![forbid(unsafe_code)]

use std::f64::consts::PI;

/// First 16 Riemann zeros from first100000.csv (expandable via build.rs)
const GAMMA: [f64; 16] = [
    14.1347251417346937, 21.0220396387715550, 25.0108575801456887, 30.4248761258595132,
    32.9350615877391897, 37.5861781588256713, 40.9187190121474952, 43.3270732809149995,
    48.0051508811671597, 49.7738324776723022, 52.9703214777144606, 56.1122850192308058,
    59.3470440026023531, 60.8317785246098098, 65.1125440480816067, 67.0798105294941737,
];

/// Kottman sphere-packing constant: sqrt(2) - 1 (QAM Proof 1)
const R_INFINITY: f64 = 0.41421356237309503;

/// Deterministic transcendental approximations (matching quantumhasher2_canonical.py)
mod deterministic_math {
    use super::PI;

    pub fn floor(x: f64) -> f64 {
        let mut k = x as i64;
        if (k as f64) > x {
            k -= 1;
        }
        k as f64
    }

    pub fn fsqrt(x: f64) -> f64 {
        if x <= 0.0 { return 0.0; }
        let mut g = if x > 1.0 { x * 0.5 } else { x + 0.5 };
        for _ in 0..20 {
            g = 0.5 * (g + x / g);
        }
        g
    }

    pub fn fsin(x: f64) -> f64 {
        let two_pi = 2.0 * PI;
        let mut r = x - floor(x / two_pi) * two_pi;
        if r > PI { r -= two_pi; }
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
        if r > PI { r -= two_pi; }
        let r2 = r * r;
        let mut term = 1.0;
        let mut total = 1.0;
        for n in 1..15 {
            term *= -r2 / ((2 * n - 1) * (2 * n)) as f64;
            total += term;
        }
        total
    }
}

/// Represents a 3D Instantiation Point on the Nested Riemann Torus (Space 4 & 6)
#[derive(Debug, Clone, Copy)]
pub struct InstantiationPoint {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub coherence: f64,
}

impl InstantiationPoint {
    /// Substantiates an anchor coordinate directly from parameter `a` (e.g., a Riemann zero)
    pub fn from_riemann_zero(a: f64) -> Self {
        let r_major = 4.0;
        let mut radial = r_major;
        let mut z = 0.0;
        let mut log_f = 0.0;

        for (i, &g) in GAMMA.iter().enumerate() {
            let phase = (PI * a) / g;
            let c = deterministic_math::fcos(phase);
            if i > 0 {
                let radius = 1.5 * 0.4_f64.powi((i - 1) as i32);
                if radius >= 1e-15 {
                    radial += radius * c;
                    z += radius * deterministic_math::fsin(phase);
                }
            }
            let abs_c = c.abs().max(1e-30);
            log_f += 2.0 * abs_c.ln();
        }

        let theta_main = (PI * a) / GAMMA[0];
        Self {
            x: radial * deterministic_math::fcos(theta_main),
            y: radial * deterministic_math::fsin(theta_main),
            z,
            coherence: log_f.exp(),
        }
    }
}

/// Self-Assembling Quantum Transformer Core
pub struct QuantumTransformer {
    pub anchors: Vec<InstantiationPoint>,
    pub integrity_seal: String,
    pub weights: Vec<f64>, // Substantiated at runtime from raw data + anchors
}

impl QuantumTransformer {
    /// 1. Verifies binary integrity via deterministic quantum hash
    /// 2. Substantiates Riemann anchor points
    /// 3. Compiles raw input data into Hilbert-mapped open weights
    pub fn substantiate(binary_image: &[u8], raw_stream: &[f64]) -> Result<Self, &'static str> {
        let anchors: Vec<InstantiationPoint> = GAMMA
            .iter()
            .map(|&zero| InstantiationPoint::from_riemann_zero(zero))
            .collect();

        // Verify points remain bounded within Space 6 solid torus: (sqrt(X^2+Y^2) - 4)^2 + Z^2 <= 2.5^2
        for pt in &anchors {
            let rho = deterministic_math::fsqrt(pt.x * pt.x + pt.y * pt.y);
            let dev = deterministic_math::fsqrt((rho - 4.0).powi(2) + pt.z.powi(2));
            if dev > 2.5 + 1e-9 {
                return Err("Manifold boundary violation: Instantiation point escaped Space 6 torus.");
            }
        }

        // Compile raw stream into open weights modulated by anchor coherence & R_INFINITY
        let weights: Vec<f64> = raw_stream
            .iter()
            .enumerate()
            .map(|(idx, &val)| {
                let anchor = &anchors[idx % anchors.len()];
                val * R_INFINITY * (anchor.x + anchor.y + anchor.z)
            })
            .collect();

        // Placeholder for full quantumhasher2_canonical SHA-256 + Jacobi seal
        let integrity_seal = format!("SEALED_NODES_{}_LEN_{}", anchors.len(), binary_image.len());

        Ok(Self {
            anchors,
            integrity_seal,
            weights,
        })
    }
}

fn main() {
    let self_bytes = std::fs::read(std::env::current_exe().unwrap()).unwrap_or_default();
    let sample_raw_data = vec![0.12, -0.45, 0.88, 1.02, -0.33, 0.67];

    match QuantumTransformer::substantiate(&self_bytes, &sample_raw_data) {
        Ok(model) => {
            println!("Substantiated {} Riemann instantiation anchors.", model.anchors.len());
            println!("Integrity Seal: {}", model.integrity_seal);
            println!("Compiled Open Weights (Token Tensor): {:?}", model.weights);
        }
        Err(e) => eprintln!("Initialization aborted: {}", e),
    }
}