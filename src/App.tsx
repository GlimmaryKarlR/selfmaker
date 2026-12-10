const GITHUB_REPO_URL = 'https://github.com/GlimmaryKarlR/selfmaker';
const GITHUB_BUILD_DOWNLOAD_URL =
  'https://github.com/GlimmaryKarlR/selfmaker/archive/refs/heads/main.zip';

const CAPABILITIES = [
  {
    index: '01',
    title: 'Assembles open weights on demand',
    body: 'Instead of shipping static, pre-trained checkpoints, the build file ingests your raw data stream at runtime and constructs the model weights directly in memory.',
  },
  {
    index: '02',
    title: 'Detects any unauthorized edit',
    body: 'The build file binds its own instructions into a cryptographic seal. Modifying even a single bit of the source breaks alignment and invalidates the generated weights.',
  },
  {
    index: '03',
    title: 'Identical across machines',
    body: 'Every compiled weight stays strictly bounded and deterministic, producing the exact same model state regardless of CPU architecture or hardware floating-point quirks.',
  },
];

export default function App() {
  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100">
      <header className="border-b border-slate-800/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="/"
            className="shrink-0 whitespace-nowrap text-base font-semibold tracking-tight text-white"
          >
            SelfMaker
          </a>

          <nav className="hidden items-center gap-6 text-sm text-slate-400 sm:flex">
            <a
              href="#overview"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Overview
            </a>
            <a
              href="#download"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Build File
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              GitHub
            </a>
          </nav>

          <div className="shrink-0">
            <a
              href={GITHUB_BUILD_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 whitespace-nowrap rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
            >
              Download Build
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16 md:py-20">
        <section
          id="overview"
          className="grid items-center gap-12 lg:grid-cols-[1.35fr_0.65fr]"
        >
          <div>
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              Self-Assembling Quantum Transformer · Rust Build Source
            </p>
            <h1 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
              An open-weight model that builds itself from raw data.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              SelfMaker does not distribute frozen neural network weights. You download
              a single, tamper-evident Rust build file that validates its own integrity,
              structures incoming data, and compiles its open weights locally when it
              runs.
            </p>

            <div id="download" className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={GITHUB_BUILD_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                Download Build File (GitHub)
              </a>
              <a
                href="/api/download/model.rs"
                download="model.rs"
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
              >
                Download model.rs
              </a>
            </div>

            <p className="mt-4 text-xs text-slate-400">
              Build source only — no pre-trained weights included. Compile directly with{' '}
              <code className="text-slate-200">rustc --edition 2021 -O model.rs</code>.
            </p>
          </div>

          <div className="hidden justify-center lg:flex" aria-hidden="true">
            <svg
              viewBox="0 0 260 260"
              className="h-60 w-60 text-slate-700"
              fill="none"
            >
              <circle cx="130" cy="130" r="108" stroke="currentColor" strokeWidth="1" strokeDasharray="3 5" />
              <circle cx="130" cy="130" r="72" stroke="#1e293b" strokeWidth="1" />
              <circle cx="130" cy="130" r="36" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" />
              <ellipse cx="130" cy="130" rx="108" ry="42" stroke="#334155" strokeWidth="1" />
              <ellipse cx="130" cy="130" rx="42" ry="108" stroke="#334155" strokeWidth="1" />
              <circle cx="130" cy="58" r="3.5" fill="#22d3ee" />
              <circle cx="195" cy="156" r="3.5" fill="#22d3ee" />
              <circle cx="72" cy="172" r="3.5" fill="#22d3ee" />
              <circle cx="92" cy="72" r="2.5" fill="#94a3b8" />
              <circle cx="176" cy="96" r="2.5" fill="#94a3b8" />
            </svg>
          </div>
        </section>

        <section className="mt-16 border-t border-slate-800/80 pt-12">
          <div className="grid gap-10 md:grid-cols-3">
            {CAPABILITIES.map((item) => (
              <div key={item.index} className="space-y-2.5">
                <p className="font-mono text-xs tabular-nums text-cyan-400">
                  {item.index}.
                </p>
                <h2 className="text-base font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-400">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
