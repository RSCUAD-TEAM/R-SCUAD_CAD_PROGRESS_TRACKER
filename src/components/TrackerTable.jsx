import React, { useMemo } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { validateNaming } from '../utils/namingValidator';
import StatusBadge from './StatusBadge';

export default function TrackerTableView({ yearDesigns, variantFilter, fltAssembly, fltType, fltStatus, fltDesigner, quickSearch, isArchived, isDark, ui, onContinue, onEdit, onDelete, onJumpLineage, downloadingKey, onDownloadCad }) {
  const byId = useMemo(() => {
    const m = {};
    yearDesigns.forEach(d => { m[d.id] = d; });
    return m;
  }, [yearDesigns]);

  const rows = useMemo(() => {
    return yearDesigns.filter(d => {
      if (variantFilter !== 'ALL' && d.variant !== variantFilter) return false;
      if (fltAssembly !== 'ALL' && d.assembly !== fltAssembly) return false;
      if (fltType !== 'ALL' && d.fileType !== fltType) return false;
      if (fltStatus !== 'ALL' && d.status !== fltStatus) return false;
      if (fltDesigner !== 'ALL' && d.designer !== fltDesigner) return false;
      if (quickSearch && !`${d.fileName} ${d.folderPath} ${d.family} ${d.designer} ${d.reason || ''} ${d.notes || ''}`.toLowerCase().includes(quickSearch)) return false;
      return true;
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [yearDesigns, variantFilter, fltAssembly, fltType, fltStatus, fltDesigner, quickSearch]);

  if (!rows.length) {
    return <div className={`p-8 text-center ${ui.textMuted}`}>Tidak ada data desain yang cocok dengan filter saat ini.</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[12px] text-left">
        <thead className={ui.subtle}>
          <tr className={`border-b ${ui.border}`}>
            {['Nama File & Path', 'Versi', 'Induk (Tali Dari)', 'Alasan / Masalah Sebelumnya', 'Tipe', 'Varian', 'Desainer', 'Tanggal', 'Status', 'Kepatuhan', 'Output', 'Aksi'].map((h, i) => (
              <th key={h} className={`px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap ${ui.textSec} ${i === 11 ? 'text-right' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className={`divide-y ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
          {rows.map(d => {
            const p = d.parentId ? byId[d.parentId] : null;
            const val = validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial);
            return (
              <tr key={d.id} className={ui.hover}>
                <td className="px-2.5 py-2">
                  <div className="font-mono font-semibold">{d.fileName}</div>
                  <div className={`font-mono text-[10.5px] ${ui.textMuted}`}>{d.folderPath}</div>
                </td>
                <td className="px-2.5 py-2 font-mono">{d.versionFolder}/</td>
                <td className={`px-2.5 py-2 font-mono ${ui.textSec}`}>{p ? `${p.versionFolder}/ (${p.designer})` : '—'}</td>
                <td className={`px-2.5 py-2 text-[11.5px] max-w-[240px] leading-snug ${d.reason ? ui.textSec : ui.textMuted}`}>
                  {d.reason || '—'}
                </td>
                <td className="px-2.5 py-2">
                  <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${d.fileType === 'SLDASM' ? (isDark ? 'bg-indigo-500/15 text-indigo-300' : 'bg-indigo-100 text-indigo-800') : `${ui.subtle} ${ui.textSec}`}`}>
                    {d.fileType}
                  </span>
                </td>
                <td className="px-2.5 py-2">
                  <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
                    d.variant === 'BASE-ROBOT-KEEPER'
                      ? (isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-800')
                      : (isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800')
                  }`}>
                    {d.variant}
                  </span>
                </td>
                <td className="px-2.5 py-2 whitespace-nowrap">{d.designer}</td>
                <td className="px-2.5 py-2 font-mono whitespace-nowrap">{d.date}</td>
                <td className="px-2.5 py-2"><StatusBadge status={d.status} isDark={isDark} /></td>
                <td className="px-2.5 py-2">
                  <span title={val.errors.join(' ')} className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
                    val.valid ? (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800')
                              : (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')
                  }`}>
                    {val.valid ? 'VALID' : 'PELANGGARAN'}
                  </span>
                </td>
                <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                  {d.hasStep ? 'STEP ' : ''}{d.hasDxf ? 'DXF' : ''}{!d.hasStep && !d.hasDxf ? '—' : ''}
                </td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap space-x-1">
                  <button
                    onClick={() => onDownloadCad(d, null)}
                    disabled={downloadingKey === `${d.id}:CAD`}
                    title={`Unduh ${d.fileName}`}
                    aria-label={`Unduh ${d.fileName}`}
                    className={`inline-flex items-center justify-center p-1 rounded-[4px] border align-middle disabled:opacity-55 ${ui.btn}`}
                  >
                    {downloadingKey === `${d.id}:CAD` ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                  </button>
                  {!isArchived ? (
                    <>
                      <button onClick={() => onContinue(d)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>+ Lanjutkan</button>
                      <button onClick={() => onEdit(d.id)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>Edit</button>
                      <button onClick={() => onDelete(d.id)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnDanger}`}>Hapus</button>
                    </>
                  ) : (
                    <button onClick={() => onJumpLineage(d.family)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>Alur</button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

