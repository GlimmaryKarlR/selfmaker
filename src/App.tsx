const GITHUB_REPO_URL = 'https://github.com/GlimmaryKarlR/selfmaker';
const GITHUB_BUILD_DOWNLOAD_URL =
  'https://github.com/GlimmaryKarlR/selfmaker/archive/refs/heads/main.zip';

export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-slate-100">
      <div className="w-full max-w-2xl rounded-xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
          SelfMaker
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          Self-Assembling Quantum Transformer
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-slate-300">
          SelfMaker starts as a standalone Rust source build file rather than a
          pre-trained weight checkpoint. On startup, it seals its own bytes via a
          deterministic Jacobi + SHA-256 quantum hash, builds instantiation anchors on
          the Space 4 nested Riemann torus (<span className="font-mono">R = 4.0</span>,
          normalized coherence filter <span className="font-mono">F(a)</span>) bounded
          within the Space 6 solid torus (<span className="font-mono">r = 2.5</span>),
          extends trajectories through a calibrated Space 5 RK4 Lorenz-63 attractor,
          and compiles raw inputs via quantum overlap self-attention into open weights.
        </p>

        <div className="mt-6 rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs leading-relaxed text-slate-400">
          <p className="font-medium text-slate-200">Build file only — no pre-trained weights</p>
          <p className="mt-1">
            The GitHub download provides the source build file, not an open-weight model
            checkpoint. Open weights are substantiated locally at runtime from raw data,
            and any single-bit tamper to the build alters the phase trajectory and breaks
            the integrity seal.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={GITHUB_BUILD_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md bg-sky-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-sky-400"
          >
            Download Build File (GitHub)
          </a>
          <a
            href="/api/download/model.rs"
            download="model.rs"
            className="inline-flex items-center rounded-md border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            Download model.rs
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md border border-slate-800 px-4 py-2.5 text-sm font-medium text-slate-400 transition hover:text-slate-200"
          >
            View Repository
          </a>
        </div>
      </div>
    </main>
  );
}
