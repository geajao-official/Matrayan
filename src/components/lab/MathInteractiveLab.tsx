import React, { useMemo, useRef, useState } from 'react';
import { LabExperimentId } from './labExperiments';

interface MathInteractiveLabProps {
  activeId: LabExperimentId;
}

export const MathInteractiveLab: React.FC<MathInteractiveLabProps> = ({ activeId }) => {
  if (activeId === 'math-graphs') return <GraphsLab />;
  if (activeId === 'math-conics') return <ConicsLab />;
  if (activeId === 'math-construction') return <ConstructionLab />;
  return <CoordsLab />;
};

/** 1. Algebraic & Exponential Graphs: 3x+1, 3x²+3x+1, e^x */
const GraphsLab: React.FC = () => {
  const [fnType, setFnType] = useState<'linear' | 'quadratic' | 'exp'>('quadratic');
  const [hoverX, setHoverX] = useState<number>(1);

  const f = (x: number) => {
    if (fnType === 'linear') return 3 * x + 1;
    if (fnType === 'quadratic') return 3 * x * x + 3 * x + 1;
    return Math.exp(x);
  };

  const w = 520;
  const h = 320;
  const xMin = -3.5;
  const xMax = 3.5;
  const yMin = fnType === 'linear' ? -10 : -2;
  const yMax = fnType === 'linear' ? 12 : fnType === 'quadratic' ? 28 : 24;

  const toSvgX = (x: number) => ((x - xMin) / (xMax - xMin)) * w;
  const toSvgY = (y: number) => h - ((y - yMin) / (yMax - yMin)) * h;

  const pathD = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 140; i++) {
      const x = xMin + (i / 140) * (xMax - xMin);
      const y = f(x);
      if (y >= yMin - 10 && y <= yMax + 10) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${toSvgX(x).toFixed(1)} ${toSvgY(y).toFixed(1)}`);
      }
    }
    return pts.join(' ');
  }, [fnType]);

  const sampleXs = [-2, -1, 0, 1, 2];
  const color = fnType === 'linear' ? '#2563eb' : fnType === 'quadratic' ? '#16a34a' : '#dc2626';

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex bg-white border border-neutral-200 p-0.5 rounded-lg">
              {[
                { id: 'linear', label: 'y = 3x + 1' },
                { id: 'quadratic', label: 'y = 3x² + 3x + 1' },
                { id: 'exp', label: 'f(x) = eˣ' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFnType(t.id as 'linear' | 'quadratic' | 'exp')}
                  className={`px-3 py-1 rounded-md text-xs font-mono font-medium cursor-pointer transition ${
                    fnType === t.id ? 'bg-neutral-900 text-white' : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono bg-white border border-neutral-200 rounded-md px-2.5 py-1 text-neutral-900">
              ({hoverX.toFixed(1)}, {f(hoverX).toFixed(2)})
            </span>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto bg-white border border-neutral-200 rounded-lg">
            {/* Grid */}
            {[-3, -2, -1, 0, 1, 2, 3].map((gx) => (
              <line key={gx} x1={toSvgX(gx)} y1={0} x2={toSvgX(gx)} y2={h} stroke={gx === 0 ? '#171717' : '#e5e5e5'} strokeWidth={gx === 0 ? 1.5 : 1} />
            ))}
            <line x1={0} y1={toSvgY(0)} x2={w} y2={toSvgY(0)} stroke="#171717" strokeWidth="1.5" />
            <path d={pathD} fill="none" stroke={color} strokeWidth="2.8" />
            <circle cx={toSvgX(hoverX)} cy={toSvgY(f(hoverX))} r="5" fill={color} stroke="#fff" strokeWidth="2" />
          </svg>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-medium text-neutral-700">Trace x =</span>
            <input
              type="range"
              min={-3}
              max={3}
              step={0.1}
              value={hoverX}
              onChange={(e) => setHoverX(parseFloat(e.target.value))}
              className="flex-1 accent-neutral-900"
            />
            <span className="font-mono w-10 text-right">{hoverX.toFixed(1)}</span>
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 h-fit">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-600">Table of Values</h3>
          <table className="w-full text-xs font-mono border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500">
                <th className="py-1.5 text-left">x</th>
                <th className="py-1.5 text-right">y</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {sampleXs.map((x) => (
                <tr key={x}>
                  <td className="py-1.5 text-neutral-700">{x}</td>
                  <td className="py-1.5 text-right font-semibold text-neutral-900">{f(x).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-neutral-500 leading-relaxed">
            {fnType === 'linear' && 'Straight line with slope m = 3 and y-intercept c = 1.'}
            {fnType === 'quadratic' && 'Upward parabola with vertex at (−0.5, 0.25).'}
            {fnType === 'exp' && 'Always positive curve passing through (0, 1); grows exponentially.'}
          </p>
        </div>
      </div>
    </div>
  );
};

/** 2. Conics: Circle x²+y²−6x−8y−75=0 and Ellipse x²+9y²=144 */
const ConicsLab: React.FC = () => {
  const [conic, setConic] = useState<'circle' | 'ellipse'>('circle');
  const w = 500;
  const h = 360;
  const cx = w / 2;
  const cy = h / 2;
  const unit = conic === 'circle' ? 9.5 : 14;

  const sx = (x: number) => cx + x * unit;
  const sy = (y: number) => cy - y * unit;

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
          <div className="inline-flex bg-white border border-neutral-200 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setConic('circle')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                conic === 'circle' ? 'bg-neutral-900 text-white' : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              Circle: x²+y²−6x−8y−75=0
            </button>
            <button
              type="button"
              onClick={() => setConic('ellipse')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                conic === 'ellipse' ? 'bg-neutral-900 text-white' : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              Ellipse: x²+9y²=144
            </button>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto bg-white border border-neutral-200 rounded-lg">
            {Array.from({ length: 30 }, (_, i) => i - 15).map((g) => (
              <React.Fragment key={g}>
                <line x1={sx(g)} y1={0} x2={sx(g)} y2={h} stroke={g === 0 ? '#171717' : '#f1f5f9'} strokeWidth={g === 0 ? 1.5 : 1} />
                <line x1={0} y1={sy(g)} x2={w} y2={sy(g)} stroke={g === 0 ? '#171717' : '#f1f5f9'} strokeWidth={g === 0 ? 1.5 : 1} />
              </React.Fragment>
            ))}

            {conic === 'circle' ? (
              <>
                <circle cx={sx(3)} cy={sy(4)} r={10 * unit} fill="#dbeafe" fillOpacity="0.35" stroke="#2563eb" strokeWidth="2.5" />
                <line x1={sx(3)} y1={sy(4)} x2={sx(13)} y2={sy(4)} stroke="#dc2626" strokeWidth="1.8" strokeDasharray="4 3" />
                <circle cx={sx(3)} cy={sy(4)} r="4" fill="#dc2626" />
                <text x={sx(3.4)} y={sy(4.6)} fontSize="11" fill="#0f172a" fontFamily="monospace">C(3, 4)</text>
                <text x={sx(7)} y={sy(4.7)} fontSize="11" fill="#dc2626" fontFamily="monospace">r = 10</text>
              </>
            ) : (
              <>
                <ellipse cx={sx(0)} cy={sy(0)} rx={12 * unit} ry={4 * unit} fill="#dcfce7" fillOpacity="0.4" stroke="#16a34a" strokeWidth="2.5" />
                <circle cx={sx(Math.sqrt(128))} cy={sy(0)} r="4" fill="#dc2626" />
                <circle cx={sx(-Math.sqrt(128))} cy={sy(0)} r="4" fill="#dc2626" />
                <text x={sx(0.4)} y={sy(4.5)} fontSize="11" fill="#0f172a" fontFamily="monospace">b = 4</text>
                <text x={sx(10.2)} y={sy(-1.1)} fontSize="11" fill="#0f172a" fontFamily="monospace">a = 12</text>
              </>
            )}
          </svg>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5 text-xs h-fit">
          <h3 className="font-semibold uppercase tracking-wide text-neutral-600">Standard Form</h3>
          {conic === 'circle' ? (
            <>
              <p className="font-mono text-neutral-900">(x − 3)² + (y − 4)² = 10²</p>
              <p className="text-neutral-600">Center: <strong className="font-mono text-neutral-900">(3, 4)</strong></p>
              <p className="text-neutral-600">Radius: <strong className="font-mono text-neutral-900">r = √(9 + 16 + 75) = 10</strong></p>
              <p className="text-neutral-600">Area: <strong className="font-mono text-neutral-900">100π ≈ 314.16 u²</strong></p>
            </>
          ) : (
            <>
              <p className="font-mono text-neutral-900">x²/144 + y²/16 = 1</p>
              <p className="text-neutral-600">Semi-major axis: <strong className="font-mono text-neutral-900">a = 12</strong></p>
              <p className="text-neutral-600">Semi-minor axis: <strong className="font-mono text-neutral-900">b = 4</strong></p>
              <p className="text-neutral-600">Foci: <strong className="font-mono text-neutral-900">(±√128, 0) ≈ (±11.31, 0)</strong></p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/** 3. Geometry Construction: Isosceles triangle + circumcircle */
const ConstructionLab: React.FC = () => {
  const [base, setBase] = useState(6);
  const [side, setSide] = useState(5);
  const [step, setStep] = useState(4);

  const valid = side * 2 > base;
  const hTri = valid ? Math.sqrt(Math.max(0.01, side * side - (base / 2) * (base / 2))) : 1;
  const circumR = valid ? (side * side) / (2 * hTri) : 0;

  const scale = 28;
  const cx = 260;
  const baseY = 250;
  const ax = cx;
  const ay = baseY - hTri * scale;
  const bx = cx - (base / 2) * scale;
  const cxPt = cx + (base / 2) * scale;
  const centerY = ay + circumR * scale;

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
          <svg viewBox="0 0 520 340" className="w-full h-auto bg-white border border-neutral-200 rounded-lg">
            {/* Step 1: Base BC */}
            <line x1={bx} y1={baseY} x2={cxPt} y2={baseY} stroke="#171717" strokeWidth="2.5" />
            <text x={bx - 16} y={baseY + 5} fontSize="12" fontWeight="bold">B</text>
            <text x={cxPt + 8} y={baseY + 5} fontSize="12" fontWeight="bold">C</text>

            {/* Step 2: Equal sides AB & AC */}
            {step >= 2 && valid && (
              <>
                <line x1={bx} y1={baseY} x2={ax} y2={ay} stroke="#2563eb" strokeWidth="2.2" />
                <line x1={cxPt} y1={baseY} x2={ax} y2={ay} stroke="#2563eb" strokeWidth="2.2" />
                <text x={ax - 4} y={ay - 10} fontSize="12" fontWeight="bold">A</text>
              </>
            )}

            {/* Step 3: Perpendicular bisector & circumcenter */}
            {step >= 3 && valid && (
              <>
                <line x1={cx} y1={ay - 20} x2={cx} y2={320} stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="5 4" />
                <circle cx={cx} cy={centerY} r="4.5" fill="#dc2626" />
                <text x={cx + 8} y={centerY + 4} fontSize="11" fill="#dc2626" fontWeight="bold">O</text>
              </>
            )}

            {/* Step 4: Circumcircle */}
            {step >= 4 && valid && (
              <>
                <circle cx={cx} cy={centerY} r={circumR * scale} fill="#fef2f2" fillOpacity="0.22" stroke="#dc2626" strokeWidth="2" />
                <line x1={cx} y1={centerY} x2={ax} y2={ay} stroke="#16a34a" strokeWidth="1.6" strokeDasharray="4 3" />
              </>
            )}
          </svg>

          <div className="flex flex-wrap gap-2 text-xs">
            {[1, 2, 3, 4].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStep(s)}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                  step === s ? 'bg-neutral-900 text-white' : 'bg-white border border-neutral-200 text-neutral-700'
                }`}
              >
                Step {s}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 text-xs h-fit">
          <div>
            <label className="flex justify-between font-medium text-neutral-700 mb-1">
              <span>Base b</span>
              <span className="font-mono">{base} cm</span>
            </label>
            <input type="range" min={3} max={9} step={0.5} value={base} onChange={(e) => setBase(parseFloat(e.target.value))} className="w-full accent-neutral-900" />
          </div>
          <div>
            <label className="flex justify-between font-medium text-neutral-700 mb-1">
              <span>Equal Side a</span>
              <span className="font-mono">{side} cm</span>
            </label>
            <input type="range" min={3} max={8} step={0.5} value={side} onChange={(e) => setSide(parseFloat(e.target.value))} className="w-full accent-neutral-900" />
          </div>
          <div className="pt-2 border-t border-neutral-200 space-y-1">
            {valid ? (
              <>
                <p>Height h: <strong className="font-mono">{hTri.toFixed(2)} cm</strong></p>
                <p>Circumradius R: <strong className="font-mono text-red-600">{circumR.toFixed(2)} cm</strong></p>
              </>
            ) : (
              <p className="text-red-600 font-medium">Triangle inequality violated (need 2a &gt; b).</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/** 4. Coordinate Geometry: draggable triangle/quadrilateral vertices */
const CoordsLab: React.FC = () => {
  const [pts, setPts] = useState<{ x: number; y: number }[]>([
    { x: -4, y: -2 },
    { x: 4, y: -2 },
    { x: 2, y: 4 },
    { x: -3, y: 3 },
  ]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const w = 500;
  const h = 340;
  const cx = w / 2;
  const cy = h / 2;
  const unit = 26;
  const sx = (x: number) => cx + x * unit;
  const sy = (y: number) => cy - y * unit;

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * w;
    const py = ((e.clientY - rect.top) / rect.height) * h;
    const gx = Math.round(Math.max(-8, Math.min(8, (px - cx) / unit)));
    const gy = Math.round(Math.max(-5, Math.min(5, (cy - py) / unit)));
    setPts((prev) => prev.map((p, i) => (i === dragIdx ? { x: gx, y: gy } : p)));
  };

  let shoelace = 0;
  let perim = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    shoelace += a.x * b.y - b.x * a.y;
    perim += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const area = Math.abs(shoelace) / 2;

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-600">Drag any vertex to recalculate Area &amp; Perimeter</span>
            <button
              type="button"
              onClick={() =>
                setPts((prev) =>
                  prev.length === 4 ? prev.slice(0, 3) : [...prev, { x: -3, y: 3 }]
                )
              }
              className="px-2.5 py-1 rounded bg-white border border-neutral-200 font-medium cursor-pointer"
            >
              {pts.length === 4 ? 'Switch to Triangle' : 'Switch to Quadrilateral'}
            </button>
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-auto bg-white border border-neutral-200 rounded-lg touch-none"
            onPointerMove={handleMove}
            onPointerUp={() => setDragIdx(null)}
            onPointerLeave={() => setDragIdx(null)}
          >
            {Array.from({ length: 19 }, (_, i) => i - 9).map((gx) => (
              <line key={gx} x1={sx(gx)} y1={0} x2={sx(gx)} y2={h} stroke={gx === 0 ? '#171717' : '#f1f5f9'} strokeWidth={gx === 0 ? 1.5 : 1} />
            ))}
            {Array.from({ length: 13 }, (_, i) => i - 6).map((gy) => (
              <line key={gy} x1={0} y1={sy(gy)} x2={w} y2={sy(gy)} stroke={gy === 0 ? '#171717' : '#f1f5f9'} strokeWidth={gy === 0 ? 1.5 : 1} />
            ))}
            <polygon
              points={pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
              fill="#dbeafe"
              fillOpacity="0.45"
              stroke="#2563eb"
              strokeWidth="2.2"
            />
            {pts.map((p, i) => (
              <g key={i} className="cursor-grab" onPointerDown={() => setDragIdx(i)}>
                <circle cx={sx(p.x)} cy={sy(p.y)} r="8" fill="#171717" stroke="#fff" strokeWidth="2" />
                <text x={sx(p.x) + 10} y={sy(p.y) - 8} fontSize="11" fontFamily="monospace" fill="#0f172a">
                  {String.fromCharCode(65 + i)}({p.x},{p.y})
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5 text-xs h-fit">
          <h3 className="font-semibold uppercase tracking-wide text-neutral-600">Live Calculation</h3>
          <p className="text-neutral-700">Area: <strong className="font-mono text-base text-neutral-900">{area.toFixed(2)} u²</strong></p>
          <p className="text-neutral-700">Perimeter: <strong className="font-mono text-base text-neutral-900">{perim.toFixed(2)} u</strong></p>
          <div className="pt-2 border-t border-neutral-200 space-y-1 font-mono text-[11px] text-neutral-600">
            {pts.map((p, i) => (
              <p key={i}>{String.fromCharCode(65 + i)} = ({p.x}, {p.y})</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
