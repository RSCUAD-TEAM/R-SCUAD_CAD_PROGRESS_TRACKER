import React, { useState, useMemo } from 'react';
import { Palette, Wrench, X, Search, ExternalLink } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, AreaChart, Area
} from 'recharts';
import { ASM_PALETTES, COTS_DESIGNER, normalizeVariant } from '../data/seed2026';
import StatusBadge from './StatusBadge';

export default function DashboardView({
  activeYear,
  dashboardMetrics,
  families,
  violations,
  yearDesigns,
  appData,
  activeAsmPalette,
  paletteState,
  setPaletteState,
  showPalettePopover,
  setShowPalettePopover,
  isArchived,
  isDark,
  ui,
  openAutoFix,
  setBatchFixModal,
  onJumpToLineage,
  onFilterDesignerInTable,
  pushToast
}) {
  const [selectedDesigner, setSelectedDesigner] = useState(null);
  const [designerSearch, setDesignerSearch] = useState('');

  const { designerTotalCount, selectedDesignerItems } = useMemo(() => {
    if (!selectedDesigner) return { designerTotalCount: 0, selectedDesignerItems: [] };
    const allForDesigner = yearDesigns.filter(
      d => d.designer === selectedDesigner && !d.isCommercial && d.designer !== COTS_DESIGNER
    );
    const q = designerSearch.trim().toLowerCase();
    const filtered = q
      ? allForDesigner.filter(d =>
          `${d.fileName} ${d.folderPath} ${d.assembly} ${d.status} ${d.variant} ${d.reason || ''} ${d.notes || ''}`
            .toLowerCase()
            .includes(q)
        )
      : allForDesigner;
    const sorted = [...filtered].sort(
      (a, b) => (a.assembly || '').localeCompare(b.assembly || '') || (a.fileName || '').localeCompare(b.fileName || '')
    );
    return { designerTotalCount: allForDesigner.length, selectedDesignerItems: sorted };
  }, [selectedDesigner, yearDesigns, designerSearch]);
  return (
    <div>
      {/* 4 Flat KPI Cards */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-[4px] border mb-3.5 overflow-hidden ${ui.surface} ${ui.border}`}>
        <div className={`p-4 border-b lg:border-b-0 sm:border-r ${ui.border}`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${ui.textMuted}`}>Total Desain &amp; Revisi</div>
          <div className="font-mono text-[26px] font-semibold leading-tight">{dashboardMetrics.total}</div>
          <div className={`text-[11px] mt-1 ${ui.textSec}`}>{families.length} keluarga part/assembly</div>
        </div>
        <div className={`p-4 border-b lg:border-b-0 lg:border-r ${ui.border}`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${ui.textMuted}`}>Tingkat Persetujuan (Approved)</div>
          <div className={`font-mono text-[26px] font-semibold leading-tight ${ui.validText}`}>
            {dashboardMetrics.total ? Math.round((dashboardMetrics.approved / dashboardMetrics.total) * 100) : 0}%
          </div>
          <div className={`text-[11px] mt-1 ${ui.textSec}`}>{dashboardMetrics.approved} Approved / Manufaktur</div>
        </div>
        <div className={`p-4 border-b sm:border-b-0 sm:border-r ${ui.border}`}>
          <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${ui.textMuted}`}>Kepatuhan Penamaan Global</div>
          <div className={`font-mono text-[26px] font-semibold leading-tight ${ui.accentText}`}>{dashboardMetrics.compliance}%</div>
          <div className={`text-[11px] mt-1 ${ui.textSec}`}>{violations.length} pelanggaran ditemukan</div>
        </div>
        <div className="p-4">
          <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${ui.textMuted}`}>Kesiapan Manufaktur (.STEP/.DXF)</div>
          <div className={`font-mono text-[26px] font-semibold leading-tight ${ui.keeperText}`}>
            {dashboardMetrics.total ? Math.round((dashboardMetrics.mfg / dashboardMetrics.total) * 100) : 0}%
          </div>
          <div className={`text-[11px] mt-1 ${ui.textSec}`}>{dashboardMetrics.mfg} item memiliki .STEP / .DXF</div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 mb-3.5">
        {/* Chart 1: Progress per Assembly + Palette Switcher */}
        <div className={`rounded-[4px] border ${ui.surface} ${ui.border}`}>
          <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 flex-wrap ${ui.subtle} ${ui.border}`}>
            <span className="text-[12px] font-bold uppercase tracking-wider">Progress Desain per Assembly</span>
            <div className="relative inline-flex items-center gap-1.5 flex-wrap">
              <div className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-[2px] border ${ui.surface} ${ui.border}`}>
                {[
                  { k: 'Final / Approved', c: activeAsmPalette.final },
                  { k: 'Review', c: activeAsmPalette.review },
                  { k: 'In Progress / Revisi', c: activeAsmPalette.progress },
                  { k: 'Draft', c: activeAsmPalette.draft }
                ].map(s => (
                  <span key={s.k} className="w-2.5 h-2.5 rounded-[2px] border border-black/15" style={{ backgroundColor: s.c }} title={`${s.k}: ${s.c}`} />
                ))}
              </div>
              <select
                value={paletteState.preset}
                onChange={(e) => {
                  const val = e.target.value;
                  setPaletteState(prev => ({ ...prev, preset: val }));
                  setShowPalettePopover(val === 'custom');
                }}
                className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border outline-none ${ui.input}`}
              >
                <option value="industrial">Industrial Signal</option>
                <option value="blueprint">Blueprint CAD</option>
                <option value="okabe">Okabe-Ito (Buta Warna)</option>
                <option value="monochrome">Monokrom Grafit</option>
                <option value="custom">Kustom</option>
              </select>
              <button
                onClick={() => setShowPalettePopover(v => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
              >
                <Palette size={12} />
                <span>Kustom</span>
              </button>

              {showPalettePopover && (
                <div className={`fixed inset-x-3 top-24 sm:inset-x-auto sm:top-full sm:right-0 sm:mt-1.5 sm:absolute z-50 sm:w-64 rounded-[4px] border shadow-xl p-3 flex flex-col gap-2 ${ui.surface} ${ui.borderStrong}`}>
                  <div className={`flex items-center justify-between gap-2 pb-1.5 border-b ${ui.border}`}>
                    <span className="text-[11px] font-bold uppercase tracking-wider">Warna Kustom</span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setPaletteState({ preset: 'industrial', custom: { ...ASM_PALETTES.industrial.light } });
                          setShowPalettePopover(false);
                          pushToast('Palet dikembalikan ke Industrial Signal.', 'info');
                        }}
                        className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-[4px] border ${ui.btn}`}
                      >
                        Reset Default
                      </button>
                      <button
                        onClick={() => setShowPalettePopover(false)}
                        className={`p-0.5 rounded-[4px] border ${ui.btn}`}
                        aria-label="Tutup"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                  {[
                    { key: 'final', label: 'Final / Approved' },
                    { key: 'review', label: 'Review' },
                    { key: 'progress', label: 'In Progress / Revisi' },
                    { key: 'draft', label: 'Draft' }
                  ].map(row => (
                    <label key={row.key} className={`flex items-center justify-between text-[11.5px] ${ui.textSec}`}>
                      <span>{row.label}</span>
                      <input
                        type="color"
                        value={activeAsmPalette[row.key]}
                        onChange={(e) => {
                          const hex = e.target.value;
                          setPaletteState({
                            preset: 'custom',
                            custom: { ...activeAsmPalette, [row.key]: hex }
                          });
                        }}
                        className="w-7 h-5 cursor-pointer rounded-[2px] border border-zinc-400/50 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="h-[250px] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboardMetrics.asmData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#2A2F38' : '#E5E7EB'} />
                <XAxis dataKey="name" tick={{ fill: isDark ? '#9CA3AF' : '#4E5663', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: isDark ? '#9CA3AF' : '#4E5663', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#15181D' : '#FFFFFF',
                    borderColor: isDark ? '#3B424F' : '#BFC5CE',
                    borderRadius: 4,
                    fontSize: 12
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="final" name="Final / Approved" stackId="a" fill={activeAsmPalette.final} radius={[0, 0, 0, 0]} />
                <Bar dataKey="review" name="Review" stackId="a" fill={activeAsmPalette.review} />
                <Bar dataKey="progress" name="In Progress / Revisi" stackId="a" fill={activeAsmPalette.progress} />
                <Bar dataKey="draft" name="Draft" stackId="a" fill={activeAsmPalette.draft} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Kontribusi Desainer */}
        <div className={`rounded-[4px] border ${ui.surface} ${ui.border}`}>
          <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${ui.subtle} ${ui.border}`}>
            <span className="text-[12px] font-bold uppercase tracking-wider">Kontribusi per Desainer</span>
            <span className={`text-[11px] ${ui.textMuted}`}>Klik batang untuk lihat daftar CAD</span>
          </div>
          <div className="h-[250px] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboardMetrics.designerData}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 24, bottom: 4 }}
                style={{ cursor: 'pointer' }}
                onClick={(state) => {
                  if (state?.activeLabel) {
                    setSelectedDesigner(state.activeLabel);
                    setDesignerSearch('');
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#2A2F38' : '#E5E7EB'} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: isDark ? '#9CA3AF' : '#4E5663', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={100} tick={{ fill: isDark ? '#9CA3AF' : '#4E5663', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#15181D' : '#FFFFFF',
                    borderColor: isDark ? '#3B424F' : '#BFC5CE',
                    borderRadius: 4,
                    fontSize: 12
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Total Desain"
                  fill={isDark ? '#3B82F6' : '#1D4ED8'}
                  radius={[0, 2, 2, 0]}
                  barSize={18}
                  cursor="pointer"
                  onClick={(barData) => {
                    const name = barData?.name || barData?.payload?.name;
                    if (name) {
                      setSelectedDesigner(name);
                      setDesignerSearch('');
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Chart Row 2: Monthly Trend */}
      <div className={`rounded-[4px] border mb-3.5 ${ui.surface} ${ui.border}`}>
        <div className={`px-3.5 py-2.5 border-b ${ui.subtle} ${ui.border}`}>
          <span className="text-[12px] font-bold uppercase tracking-wider">Tren Revisi Bulanan (Januari – Desember {activeYear})</span>
        </div>
        <div className="h-[230px] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dashboardMetrics.trendData} margin={{ top: 8, right: 16, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#2A2F38' : '#E5E7EB'} />
              <XAxis dataKey="month" tick={{ fill: isDark ? '#9CA3AF' : '#4E5663', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: isDark ? '#9CA3AF' : '#4E5663', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#15181D' : '#FFFFFF',
                  borderColor: isDark ? '#3B424F' : '#BFC5CE',
                  borderRadius: 4,
                  fontSize: 12
                }}
              />
              <Area
                type="monotone"
                dataKey="revisi"
                name="Revisi"
                stroke={isDark ? '#3B82F6' : '#1D4ED8'}
                fill={isDark ? 'rgba(59,130,246,0.18)' : 'rgba(29,78,216,0.12)'}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom 2-Column: Audit & Recent Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Audit Kepatuhan */}
        <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
          <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${ui.subtle} ${ui.border}`}>
            <span className="text-[12px] font-bold uppercase tracking-wider">Audit Kepatuhan Penamaan Global</span>
            <div className="flex items-center gap-1.5">
              {violations.length > 1 && !isArchived && (
                <button
                  onClick={() => setBatchFixModal({ open: true, logAudit: true })}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
                >
                  Perbaiki Semua
                </button>
              )}
              <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
                violations.length
                  ? (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')
                  : (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800')
              }`}>
                {violations.length} Pelanggaran
              </span>
            </div>
          </div>
          <div className="p-3 max-h-[300px] overflow-y-auto flex flex-col gap-2">
            {violations.length === 0 ? (
              <div className={`text-[12px] py-2 ${ui.validText}`}>
                <strong>0 Pelanggaran</strong> — Semua file pada tahun {activeYear} mematuhi Aturan Penamaan Global R-SCUAD.
              </div>
            ) : (
              violations.map(({ d, val }) => (
                <div key={d.id} className={`p-2.5 rounded-[4px] border border-l-[3px] border-l-red-600 ${ui.border}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono font-semibold text-[12px] ${ui.dangerText}`}>{d.fileName}</span>
                    {!isArchived && (
                      <button
                        onClick={() => openAutoFix(d.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
                      >
                        <Wrench size={11} />
                        <span>Perbaiki</span>
                      </button>
                    )}
                  </div>
                  <div className={`text-[11px] mt-1 ${ui.textSec}`}>{val.errors.join(' ')}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Log Rantai Revisi & Audit */}
        <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
          <div className={`px-3.5 py-2.5 border-b ${ui.subtle} ${ui.border}`}>
            <span className="text-[12px] font-bold uppercase tracking-wider">Log Rantai Revisi &amp; Audit</span>
          </div>
          <div className="p-3 max-h-[300px] overflow-y-auto flex flex-col gap-2">
            {(() => {
              const byId = {};
              yearDesigns.forEach(d => { byId[d.id] = d; });
              const auditItems = (appData.auditLogs || [])
                .filter(l => (l.year || '2026') === activeYear)
                .map(l => ({ kind: 'audit', sortTime: l.timestamp || 0, data: l }));
              const revItems = yearDesigns.map(d => ({ kind: 'rev', sortTime: new Date(d.date).getTime() || 0, data: d }));
              const combined = [...auditItems, ...revItems].sort((a, b) => b.sortTime - a.sortTime).slice(0, 10);

              return combined.map((item, idx) => {
                if (item.kind === 'audit') {
                  const l = item.data;
                  return (
                    <div key={`aud-${l.id || idx}`} className={`p-2.5 rounded-[4px] border border-l-[3px] border-l-green-600 ${ui.border}`}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800'}`}>[AUTO-FIX]</span>
                        <span className={`font-mono ${ui.textMuted}`}>{l.dateStr}</span>
                      </div>
                      <div className="font-mono text-[11.5px] mt-1">
                        <span className={`line-through ${ui.dangerText}`}>{l.oldFileName}</span> &rarr; <span className={`font-semibold ${ui.validText}`}>{l.newFileName}</span>
                      </div>
                      <div className={`text-[11px] mt-0.5 ${ui.textSec}`}>Folder: <span className="font-mono">{l.newFolderPath}</span></div>
                    </div>
                  );
                }
                const d = item.data;
                const p = d.parentId ? byId[d.parentId] : null;
                return (
                  <div
                    key={`rev-${d.id}`}
                    onClick={() => onJumpToLineage(d.family)}
                    className={`p-2.5 rounded-[4px] border cursor-pointer transition ${ui.border} ${ui.hover}`}
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-mono font-semibold">{d.fileName}</span>
                      <span className={`font-mono text-[11px] ${ui.textMuted}`}>{d.date}</span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${ui.textSec}`}>
                      {p ? <><span className="font-mono">{p.versionFolder}/</span> &rarr; <span className="font-mono">{d.versionFolder}/</span></> : <>Awal (<span className="font-mono">{d.versionFolder}/</span>)</>} &middot; {d.designer}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </div>

      {/* Modal Daftar CAD per Desainer */}
      {selectedDesigner && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setSelectedDesigner(null)}
        >
          <div
            className={`w-full max-w-[860px] max-h-[88vh] flex flex-col rounded-[4px] border shadow-2xl overflow-hidden ${ui.surface} ${ui.borderStrong}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 flex-wrap ${ui.subtle} ${ui.border}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13px] font-bold">Daftar CAD: {selectedDesigner}</span>
                <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10.5px] font-semibold ${isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800'}`}>
                  {designerTotalCount} item ({activeYear})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {onFilterDesignerInTable && (
                  <button
                    type="button"
                    onClick={() => {
                      onFilterDesignerInTable(selectedDesigner);
                      setSelectedDesigner(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
                  >
                    <ExternalLink size={11} />
                    <span>Buka di Tabel Tracker</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedDesigner(null)}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
                >
                  <X size={12} /> Tutup
                </button>
              </div>
            </div>

            <div className={`px-3.5 py-2 border-b flex items-center gap-2 ${ui.surface} ${ui.border}`}>
              <div className="relative flex-1">
                <Search size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textMuted}`} />
                <input
                  type="text"
                  value={designerSearch}
                  onChange={(e) => setDesignerSearch(e.target.value)}
                  placeholder="Cari nama file, folder, assembly, status..."
                  className={`w-full pl-8 pr-2.5 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                />
              </div>
              <span className={`text-[11px] font-mono shrink-0 ${ui.textMuted}`}>
                {selectedDesignerItems.length} tampil
              </span>
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              {selectedDesignerItems.length === 0 ? (
                <div className={`p-6 text-center text-[12px] ${ui.textMuted}`}>
                  Tidak ada item CAD yang cocok dengan pencarian.
                </div>
              ) : (
                <table className="w-full border-collapse text-[11.5px] text-left">
                  <thead className={`sticky top-0 z-10 ${ui.subtle}`}>
                    <tr className={`border-b ${ui.border}`}>
                      {['Nama File & Path', 'Assembly', 'Varian', 'Versi', 'Status', 'Tanggal'].map(h => (
                        <th key={h} className={`px-3 py-2 text-[10.5px] font-semibold uppercase tracking-wide whitespace-nowrap ${ui.textSec}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
                    {selectedDesignerItems.map(d => (
                      <tr key={d.id} className={`align-top ${ui.hover}`}>
                        <td className="px-3 py-2 max-w-[300px]">
                          <div className="font-mono font-semibold truncate" title={d.fileName}>{d.fileName}</div>
                          <div className={`font-mono text-[10px] truncate ${ui.textMuted}`} title={d.folderPath}>{d.folderPath}</div>
                        </td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">{d.assembly}</td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">{normalizeVariant(d.variant)}</td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">{d.versionFolder}/</td>
                        <td className="px-3 py-2 whitespace-nowrap"><StatusBadge status={d.status} isDark={isDark} /></td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">{d.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
