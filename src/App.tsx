import { useState } from 'react';

const GITHUB_REPO_URL = 'https://github.com/GlimmaryKarlR/selfmaker';
const GITHUB_BUILD_DOWNLOAD_URL =
  'https://github.com/GlimmaryKarlR/selfmaker/archive/refs/heads/main.zip';
const COMPILE_COMMAND = 'rustc --edition 2021 -O model.rs -o selfmaker && ./selfmaker';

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

const RUNTIME_STAGES = [
  {
    step: 'Step 1',
    label: 'Verify build integrity',
    detail: 'Checks that model.rs has not been edited before execution begins.',
  },
  {
    step: 'Step 2',
    label: 'Ingest raw data',
    detail: 'Reads incoming data streams and maps them onto bounded coordinates.',
  },
  {
    step: 'Step 3',
    label: 'Assemble open weights',
    detail: 'Compiles deterministic model weights in memory ready for inference.',
  },
];

export default function App() {
  const [copied, setCopied] = useState(false);

  async function handleCopyCommand() {
    try {
      await navigator.clipboard.writeText(COMPILE_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#07090E] bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.06),_transparent_55%)] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#07090E]/80 backdrop-blur-sm">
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
              href="#capabilities"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Workflow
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
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 ring-1 ring-inset ring-white/25 transition-all hover:bg-cyan-300 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              Download Build
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16 md:py-24">
        <section id="overview" className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-cyan-400">
            <span>Self-Assembling Quantum Transformer</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">Rust Source Build Only</span>
          </div>

          <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.12] [text-wrap:balance]">
            A self constructing model
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            An LLM that builds itself, including weights, when it runs.
          </p>

          <div id="download" className="mt-8 flex flex-wrap items-center gap-3.5">
            <a
              href={GITHUB_BUILD_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-md shadow-cyan-500/20 ring-1 ring-inset ring-white/30 transition-all hover:bg-cyan-300 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
              >
                <path d="M8 2.5v7.5m0 0-3-3m3 3 3-3M3 13.5h10" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Download Build File (GitHub)
            </a>
            <a
              href="/api/download/model.rs"
              download="model.rs"
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-600 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm ring-1 ring-inset ring-white/10 transition-all hover:border-slate-500 hover:bg-slate-700 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
              >
                <path d="M8 2.5v7.5m0 0-3-3m3 3 3-3M3 13.5h10" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Download model.rs
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#0B0F17] px-4 py-3">
            <code className="overflow-x-auto font-mono text-xs text-slate-300 sm:text-sm">
              {COMPILE_COMMAND}
            </code>
            <button
              type="button"
              onClick={handleCopyCommand}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-all active:translate-y-px ${
                copied
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-600 bg-slate-800 text-slate-100 ring-1 ring-inset ring-white/10 hover:border-slate-500 hover:bg-slate-700'
              }`}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            Includes the build source only — no pre-trained weights are stored or shipped.
          </p>
        </section>

        <section id="capabilities" className="mt-20 border-t border-slate-800/80 pt-14">
          <div className="grid gap-6 md:grid-cols-3">
            {CAPABILITIES.map((item) => (
              <div
                key={item.index}
                className="rounded-lg border border-slate-800/80 bg-[#0B0F17] p-6 transition-colors hover:border-slate-700"
              >
                <p className="font-mono text-xs tabular-nums text-cyan-400">
                  {item.index}.
                </p>
                <h2 className="mt-3 text-base font-semibold text-white">
                  {item.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="workflow" className="mt-16 border-t border-slate-800/80 pt-12">
          <h2 className="text-sm font-semibold text-slate-200">
            What happens when you run the build file
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {RUNTIME_STAGES.map((stage) => (
              <div key={stage.step} className="space-y-1.5">
                <p className="font-mono text-xs text-slate-500">{stage.step}</p>
                <p className="text-sm font-medium text-slate-200">{stage.label}</p>
                <p className="text-sm leading-relaxed text-slate-400">{stage.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500">
          <span>SelfMaker · Build-only distribution</span>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-slate-300"
          >
            github.com/GlimmaryKarlR/selfmaker
          </a>
        </div>
      </footer>
    </div>
  );
}
