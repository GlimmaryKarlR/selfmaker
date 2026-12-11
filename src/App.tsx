import { useState, type ChangeEvent } from 'react';
import modelRsSource from '../model.rs?raw';

const GITHUB_REPO_URL = 'https://github.com/GlimmaryKarlR/selfmaker';
const GITHUB_BUILD_DOWNLOAD_URL =
  'https://github.com/GlimmaryKarlR/selfmaker/archive/refs/heads/main.zip';
const COMPILE_COMMAND = 'cd ~/Downloads && rustc --edition 2021 -O model.rs -o selfmaker && ./selfmaker';

interface SpatialPoint {
  index: number;
  x: number;
  y: number;
  z: number;
  i: number;
}

type CompactSpatialTuple = [number, number, number, number, number];
type AnySpatialPoint = SpatialPoint | CompactSpatialTuple;

interface ProjectionResult {
  filename: string;
  startHash: string;
  byteLength: number;
  pointCount: number;
  space6Verified: boolean;
  maxDeviation: number;
  elapsedMs?: number;
  points: SpatialPoint[];
}

interface DecodeResponse {
  byteLength: number;
  computedHash: string;
  verified: boolean;
  detectedMime: string;
  isText: boolean;
  elapsedMs?: number;
  base64Data: string;
  utf8Preview: string;
  hexPreview?: string;
}

const CAPABILITIES = [
  {
    index: '01',
    title: 'Quantum Space',
    body: 'Locks any file with your Quantum Passkey, derives a unique 64-character start hash, and projects every 3 bytes onto bounded (index, X, Y, Z, i) coordinates.',
  },
  {
    index: '02',
    title: 'Decrypts back bit-for-bit',
    body: 'Using the start hash and matching passkey, the decoder inverts the coordinates, verifies per-point parity, and restores the exact original file — rejecting wrong keys or edits.',
  },
  {
    index: '03',
    title: 'Constructs models on demand',
    body: 'The exact same bounded manifold and cryptographic seal compile deterministic model weights directly from raw data at runtime instead of shipping static weights.',
  },
];

const RUNTIME_STAGES = [
  {
    step: 'Step 1',
    label: 'Anchor with a start hash',
    detail: 'Binds your file or source build with a Quantum Passkey to establish a unique manifold origin.',
  },
  {
    step: 'Step 2',
    label: 'Project onto Quantum Space',
    detail: 'Maps file bytes or raw token streams onto deterministic coordinates inside the bounded torus.',
  },
  {
    step: 'Step 3',
    label: 'Decrypt or compile weights',
    detail: 'Inverts verified coordinates back into exact original bytes, or assembles open weights in memory.',
  },
];

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mime = 'application/octet-stream'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function guessMimeFromFilename(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

export default function App() {
  const [copied, setCopied] = useState(false);

  // Encoder state
  const [encodeText, setEncodeText] = useState(
    'SelfMaker locks files into Space 4/5/6 coordinates and builds deterministic models from the same engine.',
  );
  const [encodeFilename, setEncodeFilename] = useState('sample.txt');
  const [encodeBase64, setEncodeBase64] = useState<string | null>(null);
  const [encodeMime, setEncodeMime] = useState<string>('text/plain');
  const [encodePasskey, setEncodePasskey] = useState('SecureQuantumPasskey_2026_Alpha');
  const [showEncodePasskey, setShowEncodePasskey] = useState(true);
  const [projection, setProjection] = useState<ProjectionResult | null>(null);
  const [encodeError, setEncodeError] = useState<string | null>(null);
  const [encodingBusy, setEncodingBusy] = useState(false);

  // Decoder state
  const [decodeStartHash, setDecodeStartHash] = useState('');
  const [decodePasskey, setDecodePasskey] = useState('SecureQuantumPasskey_2026_Alpha');
  const [showDecodePasskey, setShowDecodePasskey] = useState(true);
  const [decodePointsJson, setDecodePointsJson] = useState('');
  const [decodePointsLoaded, setDecodePointsLoaded] = useState<AnySpatialPoint[] | null>(null);
  const [decodeFilename, setDecodeFilename] = useState('decoded.bin');
  const [decoded, setDecoded] = useState<DecodeResponse | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [decodingBusy, setDecodingBusy] = useState(false);

  function handleGeneratePasskey() {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    setEncodePasskey(`qkey_${hex}`);
    setShowEncodePasskey(true);
  }

  async function handleCopyCommand() {
    try {
      await navigator.clipboard.writeText(COMPILE_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleDownloadModelRs() {
    let source = modelRsSource;
    try {
      const res = await fetch('/api/download/model.rs');
      if (res.ok) {
        const text = await res.text();
        if (text && !text.trimStart().startsWith('<')) {
          source = text;
        }
      }
    } catch {
      // Fallback to bundled model.rs source
    }
    const blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'model.rs';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSourceFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const mime = file.type || guessMimeFromFilename(file.name);
    setEncodeFilename(file.name);
    setEncodeMime(mime);
    setEncodeBase64(arrayBufferToBase64(buf));
    setEncodeText(`[Loaded binary file: ${file.name} (${file.size.toLocaleString()} bytes)]`);
    setProjection(null);
    setEncodeError(null);
  }

  async function handleProjectFile() {
    setEncodingBusy(true);
    setEncodeError(null);
    try {
      const payload =
        encodeBase64 !== null
          ? { base64Data: encodeBase64, filename: encodeFilename, passkey: encodePasskey }
          : { textData: encodeText, filename: encodeFilename || 'message.txt', passkey: encodePasskey };

      const res = await fetch('/api/space/encode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Projection failed');
      setProjection(data);
    } catch (err) {
      setEncodeError(err instanceof Error ? err.message : 'Projection failed');
    } finally {
      setEncodingBusy(false);
    }
  }

  function handleDownloadCoordinateFile() {
    if (!projection) return;
    const compactPoints: CompactSpatialTuple[] = projection.points.map((pt) => [
      pt.index,
      pt.x,
      pt.y,
      pt.z,
      pt.i,
    ]);
    const bundle = {
      format: 'selfmaker-riemann-space-v1',
      filename: projection.filename,
      startHash: projection.startHash,
      byteLength: projection.byteLength,
      points: compactPoints,
    };
    const jsonText =
      projection.points.length > 500
        ? JSON.stringify(bundle)
        : JSON.stringify(bundle, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projection.filename}.qspace.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function loadPointsIntoDecoder(
    points: AnySpatialPoint[],
    startHash?: string,
    filename?: string,
    passkey?: string,
  ) {
    if (typeof startHash === 'string') setDecodeStartHash(startHash);
    if (typeof passkey === 'string') setDecodePasskey(passkey);
    if (typeof filename === 'string') setDecodeFilename(filename);

    if (points.length <= 200) {
      setDecodePointsLoaded(null);
      setDecodePointsJson(JSON.stringify(points, null, 2));
    } else {
      setDecodePointsLoaded(points);
      setDecodePointsJson('');
    }
    setDecoded(null);
    setDecodeError(null);
  }

  function handleSendToDecoder() {
    if (!projection) return;
    loadPointsIntoDecoder(
      projection.points,
      projection.startHash,
      projection.filename,
      encodePasskey,
    );
  }

  async function handleCoordinateFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.points)) {
        throw new Error('Missing points array');
      }
      loadPointsIntoDecoder(
        parsed.points as AnySpatialPoint[],
        typeof parsed.startHash === 'string' ? parsed.startHash : undefined,
        typeof parsed.filename === 'string' ? parsed.filename : undefined,
      );
    } catch {
      setDecodeError('Could not parse .qspace.json coordinate file.');
    }
  }

  async function handleDecodeFile() {
    setDecodingBusy(true);
    setDecodeError(null);
    try {
      const points =
        decodePointsLoaded !== null ? decodePointsLoaded : JSON.parse(decodePointsJson);
      if (!Array.isArray(points)) {
        throw new Error('Points must be a JSON array of (index, X, Y, Z, i) coordinates.');
      }
      const res = await fetch('/api/space/decode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startHash: decodeStartHash,
          passkey: decodePasskey,
          points,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Decoding failed');
      setDecoded(data);
    } catch (err) {
      setDecodeError(err instanceof Error ? err.message : 'Decoding failed');
    } finally {
      setDecodingBusy(false);
    }
  }

  function handleDownloadDecodedFile() {
    if (!decoded) return;
    const blob = base64ToBlob(
      decoded.base64Data,
      decoded.detectedMime || 'application/octet-stream',
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = decodeFilename || 'decoded.bin';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#07090E] bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.06),_transparent_55%)] text-slate-100">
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
              href="#tool"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Encrypt &amp; Decrypt
            </a>
            <a
              href="#architecture"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              How It Works
            </a>
            <a
              href="#downloads"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Downloads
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
              href="#tool"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 ring-1 ring-inset ring-white/25 transition-all hover:bg-cyan-300 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              Launch Tool
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12 md:py-16">
        <section id="overview" className="max-w-3xl">
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.12] [text-wrap:balance]">
            Quantum Encryption
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Quantum state storage and reconstruction for open source.
          </p>
        </section>

        <section id="tool" className="mt-10 border-t border-slate-800/80 pt-10">
          <div className="max-w-3xl">
            <p className="text-sm leading-relaxed text-slate-400">
              Encrypt any file or text with your passkey and decrypt it back into an exact copy —
              only the matching passkey unlocks the original file.
            </p>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            {/* Encoder */}
            <div className="rounded-lg border border-slate-800/90 bg-[#0B0F17] p-6">
              <h3 className="text-base font-semibold text-white">
                1. Encrypt &amp; Project File
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Upload any file or enter text, choose a Quantum Passkey, and generate an encrypted{' '}
                <span className="font-mono text-slate-300">.qspace.json</span> coordinate bundle.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Load File (optional)
                  </label>
                  <input
                    type="file"
                    onChange={handleSourceFileUpload}
                    className="block w-full cursor-pointer text-xs text-slate-400 file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-slate-600 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-100 hover:file:bg-slate-700"
                  />
                </div>

                {encodeBase64 !== null && encodeMime.startsWith('image/') && (
                  <div className="overflow-hidden rounded-md border border-slate-800 bg-[#07090E] p-2">
                    <img
                      src={`data:${encodeMime};base64,${encodeBase64}`}
                      alt={encodeFilename}
                      className="max-h-40 w-full rounded object-contain"
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      {encodeBase64 !== null ? 'Loaded Binary File' : 'Text Payload'}
                    </label>
                    {encodeBase64 !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setEncodeBase64(null);
                          setEncodeMime('text/plain');
                          setEncodeText('');
                          setEncodeFilename('message.txt');
                        }}
                        className="cursor-pointer text-xs text-cyan-400 hover:underline"
                      >
                        Switch to text mode
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={encodeText}
                    disabled={encodeBase64 !== null}
                    onChange={(e) => setEncodeText(e.target.value)}
                    className="w-full rounded-md border border-slate-700 bg-[#07090E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-300">
                      Quantum Passkey (Encryption Key)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowEncodePasskey((v) => !v)}
                        className="cursor-pointer text-[11px] text-slate-400 hover:text-slate-200"
                      >
                        {showEncodePasskey ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={handleGeneratePasskey}
                        className="cursor-pointer rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-slate-700"
                      >
                        Generate Key
                      </button>
                    </div>
                  </div>
                  <input
                    type={showEncodePasskey ? 'text' : 'password'}
                    value={encodePasskey}
                    onChange={(e) => setEncodePasskey(e.target.value)}
                    className="w-full rounded-md border border-slate-700 bg-[#07090E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleProjectFile}
                    disabled={encodingBusy}
                    className="inline-flex cursor-pointer items-center whitespace-nowrap rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 ring-1 ring-inset ring-white/25 transition-all hover:bg-cyan-300 active:translate-y-px disabled:opacity-50"
                  >
                    {encodingBusy ? 'Encrypting...' : 'Encrypt'}
                  </button>
                  {projection && (
                    <>
                      <button
                        type="button"
                        onClick={handleDownloadCoordinateFile}
                        className="inline-flex cursor-pointer items-center whitespace-nowrap rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-sm ring-1 ring-inset ring-white/10 transition-all hover:bg-slate-700 active:translate-y-px"
                      >
                        Download .qspace.json
                      </button>
                      <button
                        type="button"
                        onClick={handleSendToDecoder}
                        className="inline-flex cursor-pointer items-center whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-cyan-300 transition-all hover:border-cyan-400/50 hover:bg-slate-800 active:translate-y-px"
                      >
                        Send to Decryptor
                      </button>
                    </>
                  )}
                </div>

                {projection && (
                  <p className="text-[11px] text-slate-500">
                    The exported <span className="font-mono text-slate-400">.qspace.json</span> file
                    contains only the start hash and coordinates — keep your passkey separate to decrypt it.
                  </p>
                )}

                {encodeError && (
                  <p className="text-xs text-rose-400">{encodeError}</p>
                )}

                {projection && (
                  <div className="space-y-3 border-t border-slate-800/80 pt-4">
                    <div>
                      <p className="text-xs text-slate-400">Unique Start Hash</p>
                      <p className="mt-1 break-all font-mono text-xs text-emerald-400">
                        {projection.startHash}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums text-slate-400">
                      <span>{projection.byteLength.toLocaleString()} bytes</span>
                      <span aria-hidden="true">·</span>
                      <span>{projection.pointCount.toLocaleString()} points</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Space 6 bound: {projection.space6Verified ? 'Valid' : 'Exceeded'} (max {projection.maxDeviation.toFixed(4)})
                      </span>
                      {typeof projection.elapsedMs === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{projection.elapsedMs} ms</span>
                        </>
                      )}
                    </div>

                    <div className="max-h-48 overflow-auto rounded border border-slate-800 bg-[#07090E]">
                      <table className="w-full text-left font-mono text-[11px] tabular-nums">
                        <thead className="sticky top-0 border-b border-slate-800 bg-[#0B0F17] text-slate-400">
                          <tr>
                            <th className="px-2.5 py-1.5">idx</th>
                            <th className="px-2.5 py-1.5">X</th>
                            <th className="px-2.5 py-1.5">Y</th>
                            <th className="px-2.5 py-1.5">Z</th>
                            <th className="px-2.5 py-1.5">i</th>
                          </tr>
                        </thead>
                        <tbody>
                          {projection.points.slice(0, 50).map((pt) => (
                            <tr key={pt.index} className="border-b border-slate-800/50 text-slate-300">
                              <td className="px-2.5 py-1 text-slate-500">{pt.index}</td>
                              <td className="px-2.5 py-1">{pt.x.toFixed(6)}</td>
                              <td className="px-2.5 py-1">{pt.y.toFixed(6)}</td>
                              <td className="px-2.5 py-1">{pt.z.toFixed(6)}</td>
                              <td className="px-2.5 py-1 text-cyan-300">{pt.i.toFixed(6)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Decoder */}
            <div className="rounded-lg border border-slate-800/90 bg-[#0B0F17] p-6">
              <h3 className="text-base font-semibold text-white">
                2. Decrypt &amp; Decode File
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Load a <span className="font-mono text-slate-300">.qspace.json</span> coordinate file
                and enter the matching Quantum Passkey to reconstruct and verify the original file.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Load .qspace.json Coordinate File
                  </label>
                  <input
                    type="file"
                    accept=".json,.qspace.json"
                    onChange={handleCoordinateFileUpload}
                    className="block w-full cursor-pointer text-xs text-slate-400 file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-slate-600 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-100 hover:file:bg-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Start Hash
                  </label>
                  <input
                    type="text"
                    value={decodeStartHash}
                    onChange={(e) => setDecodeStartHash(e.target.value)}
                    placeholder="64-character hex start hash"
                    className="w-full rounded-md border border-slate-700 bg-[#07090E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Quantum Passkey (Decryption Key)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowDecodePasskey((v) => !v)}
                      className="cursor-pointer text-[11px] text-slate-400 hover:text-slate-200"
                    >
                      {showDecodePasskey ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    type={showDecodePasskey ? 'text' : 'password'}
                    value={decodePasskey}
                    onChange={(e) => setDecodePasskey(e.target.value)}
                    className="w-full rounded-md border border-slate-700 bg-[#07090E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Projected Coordinates (index, x, y, z, i)
                    </label>
                    {decodePointsLoaded !== null && (
                      <button
                        type="button"
                        onClick={() => setDecodePointsLoaded(null)}
                        className="cursor-pointer text-xs text-cyan-400 hover:underline"
                      >
                        Clear loaded points
                      </button>
                    )}
                  </div>
                  {decodePointsLoaded !== null ? (
                    <div className="rounded-md border border-slate-700 bg-[#07090E] px-3 py-3 font-mono text-xs text-slate-300">
                      <p className="text-cyan-300">
                        {decodePointsLoaded.length.toLocaleString()} coordinates buffered in memory
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Large binary coordinate sets bypass raw JSON textarea rendering to keep the UI responsive.
                      </p>
                    </div>
                  ) : (
                    <textarea
                      rows={4}
                      value={decodePointsJson}
                      onChange={(e) => setDecodePointsJson(e.target.value)}
                      placeholder='[{"index":0,"x":...,"y":...,"z":...,"i":...}]'
                      className="w-full rounded-md border border-slate-700 bg-[#07090E] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                    />
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleDecodeFile}
                    disabled={decodingBusy}
                    className="inline-flex cursor-pointer items-center whitespace-nowrap rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm shadow-cyan-500/20 ring-1 ring-inset ring-white/25 transition-all hover:bg-cyan-300 active:translate-y-px disabled:opacity-50"
                  >
                    {decodingBusy ? 'Decrypting...' : 'Decrypt'}
                  </button>
                  {decoded && (
                    <button
                      type="button"
                      onClick={handleDownloadDecodedFile}
                      className="inline-flex cursor-pointer items-center whitespace-nowrap rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-sm ring-1 ring-inset ring-white/10 transition-all hover:bg-slate-700 active:translate-y-px"
                    >
                      Download Reconstructed File
                    </button>
                  )}
                </div>

                {decodeError && (
                  <p className="text-xs text-rose-400">{decodeError}</p>
                )}

                {decoded && (
                  <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
                    <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
                      <span className={decoded.verified ? 'text-emerald-400' : 'text-rose-400'}>
                        {decoded.verified ? 'Hash Verified Exact Match' : 'Hash Mismatch'}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{decoded.byteLength.toLocaleString()} bytes</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{decoded.detectedMime}</span>
                      {typeof decoded.elapsedMs === 'number' && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-400">{decoded.elapsedMs} ms</span>
                        </>
                      )}
                    </div>
                    {decoded.detectedMime.startsWith('image/') ? (
                      <div className="overflow-hidden rounded border border-slate-800 bg-[#07090E] p-2">
                        <img
                          src={`data:${decoded.detectedMime};base64,${decoded.base64Data}`}
                          alt={`Reconstructed ${decodeFilename}`}
                          className="max-h-64 w-full rounded object-contain"
                        />
                      </div>
                    ) : decoded.isText ? (
                      <pre className="max-h-36 overflow-auto rounded border border-slate-800 bg-[#07090E] p-3 font-mono text-xs text-slate-200 whitespace-pre-wrap break-words">
                        {decoded.utf8Preview}
                      </pre>
                    ) : (
                      <div className="rounded border border-slate-800 bg-[#07090E] p-3 font-mono text-xs text-slate-300">
                        <p className="text-slate-400">Binary payload (first 32 bytes hex):</p>
                        <p className="mt-1 break-all text-cyan-300">{decoded.hexPreview}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="capabilities" className="mt-16 border-t border-slate-800/80 pt-12">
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

        <section id="architecture" className="mt-16 border-t border-slate-800/80 pt-12">
          <h2 className="text-sm font-semibold text-slate-200">
            One engine for encrypted files and self-constructing models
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

        <section id="downloads" className="mt-16 border-t border-slate-800/80 pt-12">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-cyan-400">
              Offline Build &amp; Terminal Runner
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">
              Download the standalone Rust source build
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Ships as a zero-dependency source file (<span className="font-mono text-slate-300">model.rs</span>)
              containing both the quantum encryptor/decryptor codec and the self-assembling model
              runtime. No static weights are stored or distributed.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={handleDownloadModelRs}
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
              Download model.rs
            </button>
            <a
              href={GITHUB_BUILD_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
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
              Download Build File (GitHub)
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
            Click <span className="font-medium text-slate-400">Download model.rs</span> first (saves to{' '}
            <span className="font-mono text-slate-400">~/Downloads</span>), then run the command above
            with <span className="font-mono text-slate-400">rustc</span> — zero external crates required.
          </p>
        </section>
      </main>

      <footer className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500">
          <span>SelfMaker · Quantum Encryptor &amp; Model Engine</span>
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
