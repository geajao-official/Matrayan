import React, { useState } from 'react';
import { LabExperimentId } from './labExperiments';
import { Check, Download, Trash2, Plus, AlignLeft, AlignCenter, AlignRight, SpellCheck } from 'lucide-react';

interface IctInteractiveLabProps {
  activeId: LabExperimentId;
}

export const IctInteractiveLab: React.FC<IctInteractiveLabProps> = ({ activeId }) => {
  if (activeId === 'ict-os') return <OsSoftwareLab />;
  if (activeId === 'ict-word') return <WordLab />;
  if (activeId === 'ict-excel') return <ExcelLab />;
  return <PowerPointLab />;
};

/** 1. OS & Software Installation / Driver Manager */
const OsSoftwareLab: React.FC = () => {
  const [packages, setPackages] = useState([
    { id: 'pdf', name: 'PDF Reader', type: 'Application', version: '4.2', installed: true },
    { id: 'office', name: 'Office Suite', type: 'Application', version: '2026', installed: false },
    { id: 'gpu', name: 'Display Graphics Driver', type: 'Driver', version: '31.0.1', installed: true },
    { id: 'printer', name: 'USB Printer Driver', type: 'Driver', version: '2.8.4', installed: false },
    { id: 'av', name: 'Offline Antivirus', type: 'Security', version: '9.1', installed: false },
  ]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const toggleInstall = (id: string, targetInstalled: boolean) => {
    if (busyId) return;
    setBusyId(id);
    setProgress(0);
    let p = 0;
    const timer = window.setInterval(() => {
      p += 20;
      setProgress(Math.min(100, p));
      if (p >= 100) {
        window.clearInterval(timer);
        setPackages((prev) => prev.map((pkg) => (pkg.id === id ? { ...pkg, installed: targetInstalled } : pkg)));
        setBusyId(null);
      }
    }, 120);
  };

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Operating System &amp; Driver Manager</h2>
            <p className="text-xs text-neutral-500">Practice installing and uninstalling basic software and hardware drivers safely.</p>
          </div>
          <span className="text-xs font-mono bg-neutral-100 border border-neutral-200 rounded-md px-2.5 py-1">
            {packages.filter((p) => p.installed).length}/{packages.length} Installed
          </span>
        </div>

        <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 overflow-hidden">
          {packages.map((pkg) => (
            <div key={pkg.id} className="p-3.5 flex items-center justify-between gap-4 bg-white hover:bg-neutral-50">
              <div>
                <p className="text-sm font-semibold text-neutral-900">{pkg.name}</p>
                <p className="text-xs text-neutral-500">{pkg.type} · v{pkg.version}</p>
              </div>
              <div className="flex items-center gap-3">
                {busyId === pkg.id ? (
                  <div className="w-32">
                    <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
                      <div className="h-full bg-neutral-900 transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                ) : pkg.installed ? (
                  <>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Check className="w-3.5 h-3.5" /> Installed
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleInstall(pkg.id, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium border border-neutral-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Uninstall
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleInstall(pkg.id, true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Install
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** 2. Word Processing (MS Word) */
const TYPO_DICT: Record<string, string> = {
  teh: 'the',
  sciene: 'science',
  compuer: 'computer',
  educaton: 'education',
  documnt: 'document',
  recieve: 'receive',
  experment: 'experiment',
  bngla: 'Bangla',
};

const WordLab: React.FC = () => {
  const [text, setText] = useState(
    'This is a simple MS Word documnt for Class 9-10 compuer sciene students. Click Spell Check to fix teh typos automatically.'
  );
  const [font, setFont] = useState<'sans' | 'serif' | 'mono'>('sans');
  const [size, setSize] = useState(16);
  const [color, setColor] = useState('#171717');
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');
  const [fixedCount, setFixedCount] = useState<number | null>(null);

  const runSpellCheck = () => {
    let count = 0;
    const corrected = text.replace(/\b[A-Za-z]+\b/g, (word) => {
      const fix = TYPO_DICT[word.toLowerCase()];
      if (fix) {
        count++;
        return fix;
      }
      return word;
    });
    setText(corrected);
    setFixedCount(count);
  };

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-3">
        <div className="flex flex-wrap items-center gap-2 bg-neutral-50 border border-neutral-200 rounded-xl p-2 text-xs">
          <select value={font} onChange={(e) => setFont(e.target.value as 'sans' | 'serif' | 'mono')} className="bg-white border border-neutral-200 rounded px-2 py-1">
            <option value="sans">Sans Serif</option>
            <option value="serif">Serif</option>
            <option value="mono">Monospace</option>
          </select>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="bg-white border border-neutral-200 rounded px-2 py-1 font-mono">
            {[12, 14, 16, 20, 24, 28].map((s) => (
              <option key={s} value={s}>{s}px</option>
            ))}
          </select>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-7 border border-neutral-200 rounded cursor-pointer" title="Text color" />
          <div className="inline-flex border border-neutral-200 rounded overflow-hidden bg-white">
            <button type="button" onClick={() => setAlign('left')} className={`p-1.5 cursor-pointer ${align === 'left' ? 'bg-neutral-900 text-white' : ''}`}><AlignLeft className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setAlign('center')} className={`p-1.5 cursor-pointer ${align === 'center' ? 'bg-neutral-900 text-white' : ''}`}><AlignCenter className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setAlign('right')} className={`p-1.5 cursor-pointer ${align === 'right' ? 'bg-neutral-900 text-white' : ''}`}><AlignRight className="w-3.5 h-3.5" /></button>
          </div>
          <button
            type="button"
            onClick={runSpellCheck}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer font-medium"
          >
            <SpellCheck className="w-3.5 h-3.5" /> Spell Check
          </button>
        </div>

        {fixedCount !== null && (
          <p className="text-xs text-emerald-700 font-medium">
            {fixedCount === 0 ? 'No spelling mistakes found.' : `Corrected ${fixedCount} spelling mistake${fixedCount === 1 ? '' : 's'}.`}
          </p>
        )}

        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFixedCount(null);
          }}
          rows={9}
          className={`w-full border border-neutral-200 rounded-xl p-6 focus:outline-none focus:border-neutral-400 bg-white shadow-sm ${
            font === 'serif' ? 'font-serif' : font === 'mono' ? 'font-mono' : 'font-sans'
          }`}
          style={{ fontSize: `${size}px`, color, textAlign: align }}
        />
      </div>
    </div>
  );
};

/** 3. Spreadsheets (MS Excel) */
const ExcelLab: React.FC = () => {
  const [rows, setRows] = useState([
    { item: 'Physics Book', qty: 2, price: 180, discountPct: 10 },
    { item: 'Chemistry Book', qty: 3, price: 165, discountPct: 5 },
    { item: 'Biology Book', qty: 1, price: 210, discountPct: 0 },
    { item: 'Higher Math', qty: 2, price: 195, discountPct: 15 },
  ]);

  const updateCell = (idx: number, field: 'qty' | 'price' | 'discountPct', val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: num } : r)));
  };

  const totals = rows.map((r) => r.qty * r.price * (1 - r.discountPct / 100));
  const grandTotal = totals.reduce((a, b) => a + b, 0);
  const avgPrice = rows.length ? grandTotal / rows.length : 0;

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Spreadsheet Formula Calculator</h2>
            <p className="text-xs text-neutral-500">Formula: <code className="font-mono bg-neutral-100 px-1 rounded">= Qty × Price × (1 − Discount/100)</code></p>
          </div>
          <button
            type="button"
            onClick={() => setRows((p) => [...p, { item: `Item ${p.length + 1}`, qty: 1, price: 100, discountPct: 0 }])}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-neutral-900 text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>

        <div className="border border-neutral-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-semibold">
              <tr>
                <th className="p-2.5 text-left">A · Item</th>
                <th className="p-2.5 text-right w-24">B · Qty</th>
                <th className="p-2.5 text-right w-28">C · Unit Price</th>
                <th className="p-2.5 text-right w-28">D · Discount (%)</th>
                <th className="p-2.5 text-right w-32">E · Net Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-mono">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="p-2.5 font-sans font-medium text-neutral-900">{r.item}</td>
                  <td className="p-1.5"><input type="number" value={r.qty} onChange={(e) => updateCell(i, 'qty', e.target.value)} className="w-full text-right border border-neutral-200 rounded px-2 py-1" /></td>
                  <td className="p-1.5"><input type="number" value={r.price} onChange={(e) => updateCell(i, 'price', e.target.value)} className="w-full text-right border border-neutral-200 rounded px-2 py-1" /></td>
                  <td className="p-1.5"><input type="number" value={r.discountPct} onChange={(e) => updateCell(i, 'discountPct', e.target.value)} className="w-full text-right border border-neutral-200 rounded px-2 py-1" /></td>
                  <td className="p-2.5 text-right font-semibold text-neutral-900">{totals[i].toFixed(2)}</td>
                </tr>
              ))}
              <tr className="bg-neutral-50 font-semibold border-t border-neutral-200">
                <td className="p-2.5 font-sans" colSpan={4}>SUM(E2:E{rows.length + 1})</td>
                <td className="p-2.5 text-right text-emerald-700">{grandTotal.toFixed(2)}</td>
              </tr>
              <tr className="bg-neutral-50 font-semibold">
                <td className="p-2.5 font-sans" colSpan={4}>AVERAGE(E2:E{rows.length + 1})</td>
                <td className="p-2.5 text-right text-blue-700">{avgPrice.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/** 4. Presentations (MS PowerPoint) */
const PowerPointLab: React.FC = () => {
  const [slides, setSlides] = useState([
    { title: 'Digital Classroom', bullets: 'Interactive learning\nOffline quizzes & labs', theme: '#0f172a' },
    { title: 'ICT Practical', bullets: 'Create clear slides\nUse concise bullet points', theme: '#1d4ed8' },
  ]);
  const [idx, setIdx] = useState(0);
  const current = slides[idx] || slides[0];

  const updateSlide = (patch: Partial<typeof current>) => {
    setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  return (
    <div className="w-full h-full bg-white overflow-y-auto pt-36 pb-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="space-y-2">
          {slides.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIdx(i)}
              className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                i === idx ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
              }`}
            >
              <span className="font-mono text-[10px] opacity-70">Slide {i + 1}</span>
              <p className="font-semibold truncate">{s.title}</p>
            </button>
          ))}
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSlides((p) => [...p, { title: 'New Slide', bullets: 'Point one\nPoint two', theme: '#15803d' }]);
                setIdx(slides.length);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-md bg-neutral-900 text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
            {slides.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setSlides((p) => p.filter((_, i) => i !== idx));
                  setIdx(Math.max(0, idx - 1));
                }}
                className="px-2.5 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <div
            className="aspect-video rounded-xl p-8 flex flex-col justify-center text-white shadow-md"
            style={{ backgroundColor: current.theme }}
          >
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">{current.title}</h2>
            <ul className="space-y-2 text-sm sm:text-base opacity-95 list-disc pl-6">
              {current.bullets.split('\n').filter(Boolean).map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              value={current.title}
              onChange={(e) => updateSlide({ title: e.target.value })}
              className="border border-neutral-200 rounded-lg px-3 py-2"
              placeholder="Slide title"
            />
            <div className="flex items-center gap-2">
              <span className="text-neutral-600 font-medium">Theme</span>
              {['#0f172a', '#1d4ed8', '#15803d', '#b45309', '#7e22ce'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => updateSlide({ theme: c })}
                  className={`w-6 h-6 rounded-full cursor-pointer border-2 ${current.theme === c ? 'border-neutral-900 scale-110' : 'border-white'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <textarea
            value={current.bullets}
            onChange={(e) => updateSlide({ bullets: e.target.value })}
            rows={3}
            className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-xs"
            placeholder="One bullet per line"
          />
        </div>
      </div>
    </div>
  );
};
