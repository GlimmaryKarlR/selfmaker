import { useEffect, useState } from 'react';

interface InstantiationPoint {
  zeroIndex: number;
  gamma: number;
  x: number;
  y: number;
  z: number;
  coherence: number;
  torusRadiusRho: number;
  torusDeviation: number;
  withinSpace6: boolean;
}

interface QuantumTransformerModel {
  anchors: InstantiationPoint[];
  integritySeal: string;
  canonicalHash: string;
  weights: number[];
  rawStream: number[];
  binaryLength: number;
}

interface QuantumHashResult {
  hash: string;
  blockCount: number;
  byteLength: number;
  accumulator: { re: number; im: number }[];
  finalPositions: number[][];
  derived: {
    freqs: number[];
    amps: number[];
    phases: number[];
    colors: number[][];
  };
}

interface ZeroEntry {
  index: number;
  value: number;
}

type TabKey = 'transformer' | 'hasher' | 'zeros';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('transformer');

  // Transformer state
  const [rawStreamText, setRawStreamText] = useState('0.12, -0.45, 0.88, 1.02, -0.33, 0.67');
  const [binaryPayload, setBinaryPayload] = useState('selfmaker_runtime_image');
  const [transformerPasskey, setTransformerPasskey] = useState('SecureQuantumPasskey_2026_Alpha');
  const [zeroSource, setZeroSource] = useState<'canonical' | 'csv'>('canonical');
  const [csvOffset, setCsvOffset] = useState(0);
  const [csvCount, setCsvCount] = useState(16);
  const [model, setModel] = useState<QuantumTransformerModel | null>(null);
  const [transformerError, setTransformerError] = useState<string | null>(null);
  const [transformerLoading, setTransformerLoading] = useState(false);

  // Hasher state
  const [hashInput, setHashInput] = useState('hello');
  const [hashEncoding, setHashEncoding] = useState<'utf8' | 'hex'>('utf8');
  const [hashPasskey, setHashPasskey] = useState('SecureQuantumPasskey_2026_Alpha');
  const [hashResult, setHashResult] = useState<QuantumHashResult | null>(null);
  const [hashError, setHashError] = useState<string | null>(null);
  const [hashLoading, setHashLoading] = useState(false);

  // Riemann zeros browser state
  const [zerosOffset, setZerosOffset] = useState(0);
  const [zerosLimit] = useState(50);
  const [zerosTotal, setZerosTotal] = useState(0);
  const [zerosList, setZerosList] = useState<ZeroEntry[]>([]);
  const [selectedAnchor, setSelectedAnchor] = useState<InstantiationPoint | null>(null);

  async function runSubstantiate() {
    setTransformerLoading(true);
    setTransformerError(null);
    try {
      const parsedStream = rawStreamText
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
        .map((s) => Number.parseFloat(s));

      if (parsedStream.length === 0 || parsedStream.some((n) => !Number.isFinite(n))) {
        throw new Error('Enter valid comma-separated numbers for the raw token stream.');
      }

      const res = await fetch('/api/substantiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawStream: parsedStream,
          binaryPayload,
          passkey: transformerPasskey,
          zeroSource,
          csvOffset,
          csvCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Substantiation failed');
      }
      setModel(data);
    } catch (err) {
      setTransformerError(err instanceof Error ? err.message : 'Substantiation failed');
    } finally {
      setTransformerLoading(false);
    }
  }

  async function runQuantumHash() {
    setHashLoading(true);
    setHashError(null);
    try {
      const res = await fetch('/api/quantum-hash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: hashInput,
          encoding: hashEncoding,
          passkey: hashPasskey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Hash computation failed');
      }
      setHashResult(data);
    } catch (err) {
      setHashError(err instanceof Error ? err.message : 'Hash computation failed');
    } finally {
      setHashLoading(false);
    }
  }

  async function loadZerosPage(offset: number) {
    try {
      const res = await fetch(`/api/zeros?offset=${offset}&limit=${zerosLimit}`);
      const data = await res.json();
      if (res.ok) {
        setZerosTotal(data.total);
        setZerosOffset(data.offset);
        setZerosList(data.zeros);
      }
    } catch {
      // ignore network error on initial page change
    }
  }

  async function inspectZeroAnchor(entry: ZeroEntry) {
    try {
      const res = await fetch(`/api/anchor?zero=${entry.value}&index=${entry.index - 1}`);
      const data = await res.json();
      if (res.ok) {
        setSelectedAnchor(data);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    runSubstantiate();
    runQuantumHash();
    loadZerosPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              SelfMaker Quantum Transformer &amp; Canonical Hasher
            </h1>
            <p className="text-sm text-slate-400">
              Deterministic Riemann torus substantiation, Space 6 manifold verification, and Jacobi quantum hash
            </p>
          </div>
          <nav className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('transformer')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                activeTab === 'transformer'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Quantum Transformer
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('hasher')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                activeTab === 'hasher'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Canonical Hasher
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('zeros')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                activeTab === 'zeros'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Riemann Zeros ({zerosTotal.toLocaleString()})
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        {activeTab === 'transformer' && (
          <div className="space-y-6">
            <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
              <h2 className="mb-4 text-base font-semibold text-white">
                Substantiate QuantumTransformer Core
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Raw Input Stream (comma-separated f64)
                  </label>
                  <input
                    type="text"
                    value={rawStreamText}
                    onChange={(e) => setRawStreamText(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Binary Image / Payload for Integrity Seal
                  </label>
                  <input
                    type="text"
                    value={binaryPayload}
                    onChange={(e) => setBinaryPayload(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Passkey
                  </label>
                  <input
                    type="text"
                    value={transformerPasskey}
                    onChange={(e) => setTransformerPasskey(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-400">
                      Zero Basis
                    </label>
                    <select
                      value={zeroSource}
                      onChange={(e) =>
                        setZeroSource(e.target.value === 'csv' ? 'csv' : 'canonical')
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="canonical">Canonical 16 GAMMA zeros</option>
                      <option value="csv">first100000.csv slice</option>
                    </select>
                  </div>
                  {zeroSource === 'csv' && (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Offset
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, zerosTotal - 1)}
                          value={csvOffset}
                          onChange={(e) => setCsvOffset(Number(e.target.value) || 0)}
                          className="w-24 rounded border border-slate-700 bg-slate-950 px-2 py-2 font-mono text-sm text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Count
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={256}
                          value={csvCount}
                          onChange={(e) => setCsvCount(Number(e.target.value) || 16)}
                          className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-2 font-mono text-sm text-slate-100"
                        />
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={runSubstantiate}
                    disabled={transformerLoading}
                    className="rounded bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                  >
                    {transformerLoading ? 'Computing...' : 'Run Substantiate'}
                  </button>
                </div>
              </div>
              {transformerError && (
                <div className="mt-4 rounded border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-300">
                  {transformerError}
                </div>
              )}
            </section>

            {model && (
              <>
                <section className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                    <div className="text-xs font-medium text-slate-400">Integrity Seal</div>
                    <div className="mt-1 break-all font-mono text-sm text-emerald-400">
                      {model.integritySeal}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 md:col-span-2">
                    <div className="text-xs font-medium text-slate-400">
                      Canonical Quantum Hash (SHA-256 + Jacobi)
                    </div>
                    <div className="mt-1 break-all font-mono text-sm text-sky-300">
                      {model.canonicalHash}
                    </div>
                  </div>
                </section>

                <section className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
                    <h3 className="mb-3 text-sm font-semibold text-white">
                      Space 6 Torus Projection (X–Y Plane, Major R = 4.0)
                    </h3>
                    <div className="flex justify-center">
                      <svg
                        viewBox="-8 -8 16 16"
                        className="h-72 w-72 rounded border border-slate-800 bg-slate-950"
                      >
                        <circle cx="0" cy="0" r="6.5" fill="none" stroke="#1e293b" strokeWidth="0.06" />
                        <circle cx="0" cy="0" r="4.0" fill="none" stroke="#334155" strokeDasharray="0.2 0.2" strokeWidth="0.06" />
                        <circle cx="0" cy="0" r="1.5" fill="none" stroke="#1e293b" strokeWidth="0.06" />
                        <line x1="-8" y1="0" x2="8" y2="0" stroke="#1e293b" strokeWidth="0.04" />
                        <line x1="0" y1="-8" x2="0" y2="8" stroke="#1e293b" strokeWidth="0.04" />
                        {model.anchors.map((pt) => (
                          <g key={`${pt.zeroIndex}-${pt.gamma}`}>
                            <circle
                              cx={pt.x}
                              cy={-pt.y}
                              r="0.18"
                              fill={pt.withinSpace6 ? '#38bdf8' : '#ef4444'}
                            />
                          </g>
                        ))}
                      </svg>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
                    <h3 className="mb-3 text-sm font-semibold text-white">
                      Compiled Open Weights (Token Tensor, R_INFINITY = √2 − 1)
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="py-2 pr-3">Token #</th>
                            <th className="py-2 pr-3">Raw Input</th>
                            <th className="py-2 pr-3">Anchor #</th>
                            <th className="py-2">Compiled Weight</th>
                          </tr>
                        </thead>
                        <tbody>
                          {model.weights.map((w, idx) => (
                            <tr key={idx} className="border-b border-slate-800/60">
                              <td className="py-1.5 pr-3 text-slate-400">{idx}</td>
                              <td className="py-1.5 pr-3 text-slate-200">
                                {model.rawStream[idx]}
                              </td>
                              <td className="py-1.5 pr-3 text-slate-400">
                                {(idx % model.anchors.length) + 1}
                              </td>
                              <td className="py-1.5 text-sky-300">{w.toFixed(12)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>

                <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
                  <h3 className="mb-3 text-sm font-semibold text-white">
                    Substantiated Riemann Instantiation Anchors ({model.anchors.length})
                  </h3>
                  <div className="max-h-96 overflow-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="sticky top-0 bg-slate-900 text-slate-400">
                        <tr className="border-b border-slate-800">
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-3">Riemann Zero γ</th>
                          <th className="py-2 pr-3">X</th>
                          <th className="py-2 pr-3">Y</th>
                          <th className="py-2 pr-3">Z</th>
                          <th className="py-2 pr-3">Torus Dev (≤ 2.5)</th>
                          <th className="py-2">Coherence</th>
                        </tr>
                      </thead>
                      <tbody>
                        {model.anchors.map((pt) => (
                          <tr key={pt.zeroIndex} className="border-b border-slate-800/60">
                            <td className="py-1.5 pr-3 text-slate-400">{pt.zeroIndex + 1}</td>
                            <td className="py-1.5 pr-3 text-slate-200">{pt.gamma.toFixed(9)}</td>
                            <td className="py-1.5 pr-3 text-slate-300">{pt.x.toFixed(6)}</td>
                            <td className="py-1.5 pr-3 text-slate-300">{pt.y.toFixed(6)}</td>
                            <td className="py-1.5 pr-3 text-slate-300">{pt.z.toFixed(6)}</td>
                            <td className="py-1.5 pr-3 text-emerald-400">
                              {pt.torusDeviation.toFixed(6)}
                            </td>
                            <td className="py-1.5 text-sky-300">
                              {pt.coherence.toExponential(4)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {activeTab === 'hasher' && (
          <div className="space-y-6">
            <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
              <h2 className="mb-4 text-base font-semibold text-white">
                Canonical Quantum Hasher (quantumhasher2_canonical)
              </h2>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Input Binary / Text
                  </label>
                  <textarea
                    rows={3}
                    value={hashInput}
                    onChange={(e) => setHashInput(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-400">
                      Input Encoding
                    </label>
                    <select
                      value={hashEncoding}
                      onChange={(e) =>
                        setHashEncoding(e.target.value === 'hex' ? 'hex' : 'utf8')
                      }
                      className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    >
                      <option value="utf8">UTF-8 Text</option>
                      <option value="hex">Hexadecimal Bytes</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-400">
                      Passkey
                    </label>
                    <input
                      type="text"
                      value={hashPasskey}
                      onChange={(e) => setHashPasskey(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={runQuantumHash}
                  disabled={hashLoading}
                  className="rounded bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                >
                  {hashLoading ? 'Hashing...' : 'Compute Canonical Quantum Hash'}
                </button>
              </div>
              {hashError && (
                <div className="mt-4 rounded border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-300">
                  {hashError}
                </div>
              )}
            </section>

            {hashResult && (
              <div className="space-y-6">
                <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-400">
                      SHA-256 Digest Output ({hashResult.byteLength} bytes, {hashResult.blockCount}{' '}
                      64-byte block{hashResult.blockCount === 1 ? '' : 's'})
                    </span>
                  </div>
                  <div className="mt-2 break-all rounded border border-slate-800 bg-slate-950 p-3 font-mono text-sm text-emerald-400">
                    {hashResult.hash}
                  </div>
                </section>

                <section className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
                    <h3 className="mb-3 text-sm font-semibold text-white">
                      4D Complex Accumulator (acc)
                    </h3>
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-3">Dim</th>
                          <th className="py-2 pr-3">Real</th>
                          <th className="py-2">Imaginary</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hashResult.accumulator.map((c, idx) => (
                          <tr key={idx} className="border-b border-slate-800/60">
                            <td className="py-1.5 pr-3 text-slate-400">D{idx}</td>
                            <td className="py-1.5 pr-3 text-slate-200">{c.re.toFixed(12)}</td>
                            <td className="py-1.5 text-sky-300">{c.im.toFixed(12)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
                    <h3 className="mb-3 text-sm font-semibold text-white">
                      Final 8×4 Particle Positions (Jacobi Inverse Relaxed)
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="py-2 pr-2">N</th>
                            <th className="py-2 pr-2">p0</th>
                            <th className="py-2 pr-2">p1</th>
                            <th className="py-2 pr-2">p2</th>
                            <th className="py-2">p3</th>
                          </tr>
                        </thead>
                        <tbody>
                          {hashResult.finalPositions.map((row, idx) => (
                            <tr key={idx} className="border-b border-slate-800/60">
                              <td className="py-1.5 pr-2 text-slate-400">{idx}</td>
                              {row.map((val, col) => (
                                <td key={col} className="py-1.5 pr-2 text-slate-200">
                                  {val.toFixed(6)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {activeTab === 'zeros' && (
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5 lg:col-span-2">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white">
                  first100000.csv ({zerosTotal.toLocaleString()} Riemann Zeros)
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={zerosOffset === 0}
                    onClick={() => loadZerosPage(Math.max(0, zerosOffset - zerosLimit))}
                    className="rounded border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="font-mono text-xs text-slate-400">
                    {zerosOffset + 1}–{Math.min(zerosTotal, zerosOffset + zerosLimit)}
                  </span>
                  <button
                    type="button"
                    disabled={zerosOffset + zerosLimit >= zerosTotal}
                    onClick={() => loadZerosPage(zerosOffset + zerosLimit)}
                    className="rounded border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
              <div className="max-h-[32rem] overflow-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="sticky top-0 bg-slate-900 text-slate-400">
                    <tr className="border-b border-slate-800">
                      <th className="py-2 pr-4">Index</th>
                      <th className="py-2 pr-4">Imaginary Part γ</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zerosList.map((entry) => (
                      <tr key={entry.index} className="border-b border-slate-800/60">
                        <td className="py-1.5 pr-4 text-slate-400">{entry.index}</td>
                        <td className="py-1.5 pr-4 text-slate-200">{entry.value.toFixed(9)}</td>
                        <td className="py-1.5">
                          <button
                            type="button"
                            onClick={() => inspectZeroAnchor(entry)}
                            className="text-sky-400 hover:underline"
                          >
                            Compute Torus Anchor
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
              <h3 className="mb-3 text-sm font-semibold text-white">
                InstantiationPoint Inspector
              </h3>
              {selectedAnchor ? (
                <dl className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">Zero Index</dt>
                    <dd className="text-slate-200">#{selectedAnchor.zeroIndex + 1}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">γ</dt>
                    <dd className="text-slate-200">{selectedAnchor.gamma.toFixed(9)}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">X</dt>
                    <dd className="text-slate-200">{selectedAnchor.x.toFixed(9)}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">Y</dt>
                    <dd className="text-slate-200">{selectedAnchor.y.toFixed(9)}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">Z</dt>
                    <dd className="text-slate-200">{selectedAnchor.z.toFixed(9)}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">ρ = √(X²+Y²)</dt>
                    <dd className="text-slate-200">{selectedAnchor.torusRadiusRho.toFixed(9)}</dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <dt className="text-slate-400">Deviation (≤ 2.5)</dt>
                    <dd className="text-emerald-400">
                      {selectedAnchor.torusDeviation.toFixed(9)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-400">Coherence</dt>
                    <dd className="text-sky-300">{selectedAnchor.coherence.toExponential(6)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-xs text-slate-400">
                  Select any Riemann zero from the table to compute its 3D coordinate on the Space 6 nested torus.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
