import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import { validateNaming } from '../utils/namingValidator';
import { normalizeVariant } from '../data/seed2026';
import StatusBadge from './StatusBadge';

export default function LineageGraphView({ yearDesigns, families, selectedFamily, onSelectFamily, variantFilter, isArchived, isDark, ui, onAddVersion, onEdit, onDelete }) {
  const innerRef = useRef(null);
  const [svgLines, setSvgLines] = useState({ width: 0, height: 0, paths: [] });

  const filtered = useMemo(() => {
    let list = yearDesigns;
    if (selectedFamily !== 'ALL') list = list.filter(d => d.family === selectedFamily);
    if (variantFilter !== 'ALL') list = list.filter(d => normalizeVariant(d.variant) === normalizeVariant(variantFilter));
    return [...list].sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [yearDesigns, selectedFamily, variantFilter]);

  const { cols, byId } = useMemo(() => {
    const map = {};
    filtered.forEach(d => { map[d.id] = d; });
    const depthMap = {};
    const getDepth = (d, seen = new Set()) => {
      if (depthMap[d.id] !== undefined) return depthMap[d.id];
      if (!d.parentId || !map[d.parentId] || seen.has(d.id)) { depthMap[d.id] = 0; return 0; }
      seen.add(d.id);
      depthMap[d.id] = getDepth(map[d.parentId], seen) + 1;
      return depthMap[d.id];
    };
    filtered.forEach(d => getDepth(d));
    const maxD = filtered.length ? Math.max(0, ...Object.values(depthMap)) : 0;
    const columns = Array.from({ length: maxD + 1 }, () => []);
    filtered.forEach(d => columns[depthMap[d.id]].push(d));
    return { cols: columns, byId: map };
  }, [filtered]);

  const recomputeLines = useCallback(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const baseRect = inner.getBoundingClientRect();
    const paths = [];
    const cards = inner.querySelectorAll('[data-lcard-id]');
    cards.forEach(card => {
      const pid = card.getAttribute('data-parent-id');
      if (!pid) return;
      const pCard = inner.querySelector(`[data-lcard-id="${pid}"]`);
      if (!pCard) return;
      const isK = normalizeVariant(card.getAttribute('data-variant')) === 'KEEPER';
      const pR = pCard.getBoundingClientRect();
      const cR = card.getBoundingClientRect();
      const x1 = pR.right - baseRect.left;
      const y1 = pR.top + pR.height / 2 - baseRect.top;
      const x2 = cR.left - baseRect.left;
      const y2 = cR.top + cR.height / 2 - baseRect.top;
      const dx = Math.max(36, Math.abs(x2 - x1) * 0.48);
      paths.push({
        id: `${pid}-${card.getAttribute('data-lcard-id')}`,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 4} ${y2}`,
        x1, y1, isK
      });
    });
    setSvgLines({ width: inner.scrollWidth, height: inner.scrollHeight, paths });
  }, []);

  useEffect(() => {
    const t = setTimeout(recomputeLines, 40);
    window.addEventListener('resize', recomputeLines);
    return () => { clearTimeout(t); window.removeEventListener('resize', recomputeLines); };
  }, [filtered, isDark, recomputeLines]);

  const cAccent = isDark ? '#3B82F6' : '#1D4ED8';
  const cKeeper = isDark ? '#F59E0B' : '#B45309';

  return (
    <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
      <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2.5 flex-wrap ${ui.subtle} ${ui.border}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[11px] font-semibold ${ui.textSec}`}>Keluarga Part / Assembly:</span>
          <select
            value={selectedFamily}
            onChange={(e) => onSelectFamily(e.target.value)}
            className={`px-2 py-1 font-mono text-[12px] rounded-[4px] border min-w-[220px] outline-none ${ui.input}`}
          >
            <option value="ALL">Semua Rantai ({yearDesigns.length} item)</option>
            {families.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
          <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] ${ui.surface} ${ui.border} ${ui.textSec}`}>
            {filtered[0] ? `R-SCUAD-BASE-DESIGN/${filtered[0].folderPath}` : '-'}
          </span>
        </div>
        <div className="flex items-center gap-3 flex-wrap text-[11px]">
          <span className={`inline-flex items-center gap-1.5 ${ui.textSec}`}>
            <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: cAccent }} /> BASE-ROBOT
          </span>
          <span className={`inline-flex items-center gap-1.5 ${ui.textSec}`}>
            <span className="w-4 h-0.5 inline-block" style={{ backgroundColor: cKeeper }} /> KEEPER
          </span>
          {!isArchived && (
            <button
              onClick={() => onAddVersion({ family: selectedFamily !== 'ALL' ? selectedFamily : '' })}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
            >
              + Tambah Versi
            </button>
          )}
        </div>
      </div>

      <div
        className="relative overflow-x-auto p-6 min-h-[460px]"
        style={{
          backgroundImage: `linear-gradient(to right, ${isDark ? 'rgba(236,238,242,0.05)' : 'rgba(17,20,24,0.06)'} 1px, transparent 1px), linear-gradient(to bottom, ${isDark ? 'rgba(236,238,242,0.05)' : 'rgba(17,20,24,0.06)'} 1px, transparent 1px)`,
          backgroundSize: '24px 24px'
        }}
      >
        {filtered.length === 0 ? (
          <div className={`p-6 text-center ${ui.textMuted}`}>Tidak ada data revisi untuk filter ini.</div>
        ) : (
          <div ref={innerRef} className="relative inline-flex items-start gap-14 min-w-full pb-3">
            <svg width={svgLines.width} height={svgLines.height} className="absolute top-0 left-0 pointer-events-none z-[1]">
              <defs>
                <marker id="arr-acc" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill={cAccent} />
                </marker>
                <marker id="arr-kpr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill={cKeeper} />
                </marker>
              </defs>
              {svgLines.paths.map(p => (
                <g key={p.id}>
                  <path d={p.d} fill="none" stroke={p.isK ? cKeeper : cAccent} strokeWidth="1.75" markerEnd={p.isK ? 'url(#arr-kpr)' : 'url(#arr-acc)'} />
                  <circle cx={p.x1} cy={p.y1} r="3" fill={p.isK ? cKeeper : cAccent} stroke={isDark ? '#15181D' : '#FFFFFF'} strokeWidth="1.5" />
                </g>
              ))}
            </svg>

            <div className="relative z-[2] flex items-start gap-14">
              {cols.map((nodes, idx) => (
                <div key={idx} className="flex flex-col gap-4 shrink-0">
                  <div className={`self-start font-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-[2px] border ${ui.surface} ${ui.border} ${ui.textMuted}`}>
                    Generasi {idx + 1}
                  </div>
                  {nodes.map(d => {
                    const parent = d.parentId ? byId[d.parentId] : null;
                    const isK = normalizeVariant(d.variant) === 'KEEPER';
                    const val = validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial);
                    return (
                      <div
                        key={d.id}
                        data-lcard-id={d.id}
                        data-parent-id={d.parentId || ''}
                        data-variant={d.variant}
                        className={`w-[268px] rounded-[4px] border border-t-2 p-3 flex flex-col gap-2 ${ui.surface} ${
                          !val.valid ? 'border-red-600' : ui.border
                        }`}
                        style={{ borderTopColor: isK ? cKeeper : cAccent }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
                            isK ? (isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-800')
                                : (isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800')
                          }`}>{d.versionFolder}/</span>
                          <StatusBadge status={d.status} isDark={isDark} />
                        </div>
                        <div className="font-mono text-[12px] font-semibold break-all">{d.fileName}</div>
                        <div className={`text-[11px] ${ui.textMuted}`}>
                          {parent ? <>Tali dari <span className="font-mono font-semibold">{parent.versionFolder}/</span> ({parent.designer})</> : 'Versi Awal (Induk)'}
                        </div>
                        <div className={`flex items-center justify-between text-[11px] px-2 py-1 rounded-[2px] border ${ui.subtle} ${ui.border}`}>
                          <span className="font-semibold">{d.designer}</span>
                          <span className={`font-mono ${ui.textSec}`}>{d.date}</span>
                        </div>
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${val.valid ? (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800') : (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')}`}>
                            {val.valid ? 'VALID' : 'ERR NAMA'}
                          </span>
                          {d.hasStep && <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] ${ui.subtle} ${ui.border}`}>.STEP</span>}
                          {d.hasDxf && <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] ${ui.subtle} ${ui.border}`}>.DXF</span>}
                        </div>
                        <div className={`p-1.5 rounded-[4px] border border-l-[3px] border-l-amber-500 text-[11px] leading-snug ${isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-amber-50/80 border-amber-300 text-amber-950'}`}>
                          <span className="font-semibold">Masalah Sebelumnya:</span> {d.reason || '—'}
                        </div>
                        <div className={`text-[11.5px] leading-snug ${ui.textSec}`}>
                          <span className="font-semibold">Solusi:</span> {d.notes || '—'}
                        </div>
                        {!isArchived && (
                          <div className={`flex items-center gap-1.5 pt-2 border-t ${ui.border}`}>
                            <button
                              onClick={() => onAddVersion({ family: d.family, parentId: d.id, folderPath: d.folderPath, fileType: d.fileType, variant: d.variant })}
                              className={`flex-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
                            >
                              + Lanjutkan
                            </button>
                            <button onClick={() => onEdit(d.id)} className={`px-2 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>
                              <Edit3 size={11} />
                            </button>
                            <button onClick={() => onDelete(d.id)} className={`px-2 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btnDanger}`}>
                              <Trash2 size={11} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

