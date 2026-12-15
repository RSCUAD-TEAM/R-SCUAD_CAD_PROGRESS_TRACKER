import React, { useMemo } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { validateNaming } from '../utils/namingValidator';
import { normalizeVariant } from '../data/seed2026';
import StatusBadge from './StatusBadge';

const getVariantBadgeClass = (normVar, isDark) => {
  if (normVar === 'KEEPER') return isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-800';
  if (normVar === 'BALANCE') return isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-100 text-emerald-800';
  if (normVar === 'URDF') return isDark ? 'bg-purple-500/15 text-purple-400' : 'bg-purple-100 text-purple-800';
  return isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800';
};

const isMissingFromGithub = (d, ghLivePaths) => {
  if (!ghLivePaths) return false;
  const rawFolder = String(d.folderPath || '').replace(/^\/+|\/+$/g, '');
  const fileName = String(d.fileName || '').trim();
  const fullPath = /\.(SLDASM|SLDPRT)$/i.test(rawFolder)
    ? rawFolder
    : (rawFolder ? `${rawFolder}/${fileName}` : fileName);
  return !ghLivePaths.has(fullPath.toUpperCase());
};

export default function TrackerTableView({ yearDesigns, variantFilter, fltAssembly, fltType, fltStatus, fltDesigner, fltMissingGithub, fltReadyToPush, pendingPushIds, ghLivePaths, quickSearch, isArchived, isDark, ui, onContinue, onEdit, onDelete, onJumpLineage, downloadingKey, onDownloadCad }) {
  const byId = useMemo(() => {
    const m = {};
    yearDesigns.forEach(d => { m[d.id] = d; });
    return m;
  }, [yearDesigns]);

  const rows = useMemo(() => {
    return yearDesigns.filter(d => {
      if (variantFilter !== 'ALL' && normalizeVariant(d.variant) !== normalizeVariant(variantFilter)) return false;
      if (fltAssembly !== 'ALL' && d.assembly !== fltAssembly) return false;
      if (fltType !== 'ALL' && d.fileType !== fltType) return false;
      if (fltStatus !== 'ALL' && d.status !== fltStatus) return false;
      if (fltDesigner !== 'ALL' && d.designer !== fltDesigner) return false;
      if (fltMissingGithub && ghLivePaths && !isMissingFromGithub(d, ghLivePaths)) return false;
      if (fltReadyToPush && !(pendingPushIds?.has(d.id) && !isMissingFromGithub(d, ghLivePaths))) return false;
      if (quickSearch && !`${d.fileName} ${d.folderPath} ${d.family} ${d.designer} ${d.reason || ''} ${d.notes || ''}`.toLowerCase().includes(quickSearch)) return false;
      return true;
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [yearDesigns, variantFilter, fltAssembly, fltType, fltStatus, fltDesigner, fltMissingGithub, fltReadyToPush, pendingPushIds, ghLivePaths, quickSearch]);

  if (!rows.length) {
    return <div className={`p-8 text-center ${ui.textMuted}`}>Tidak ada data desain yang cocok dengan filter saat ini.</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[11.5px] text-left">
        <thead className={ui.subtle}>
          <tr className={`border-b ${ui.border}`}>
            {['Nama File & Path', 'Versi', 'Induk', 'Masalah Sebelumnya', 'Tipe', 'Varian', 'Desainer', 'Tanggal', 'Status', 'Validasi', 'Output', 'Aksi'].map((h, i) => (
              <th
                key={h}
                className={`px-2 py-2 text-[10.5px] font-semibold uppercase tracking-wide whitespace-nowrap ${ui.textSec} ${
                  i === 11 ? `text-right sticky right-0 z-10 border-l ${ui.subtle} ${ui.border}` : ''
                }`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={`divide-y ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
          {rows.map(d => {
            const p = d.parentId ? byId[d.parentId] : null;
            const val = validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial);
            return (
              <tr key={d.id} className={`align-top ${ui.hover}`}>
                <td className="px-2 py-2 max-w-[200px]">
                  <div className="font-mono font-semibold truncate" title={d.fileName}>{d.fileName}</div>
                  <div className={`font-mono text-[10px] truncate ${ui.textMuted}`} title={d.folderPath}>{d.folderPath}</div>
                  {isMissingFromGithub(d, ghLivePaths) ? (
                    <span
                      title="File CAD fisik belum ditemukan pada path ini di repo GitHub R-SCUAD-BASE-DESIGN"
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-[2px] font-mono text-[9.5px] font-semibold ${
                        isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      BELUM DI GITHUB
                    </span>
                  ) : pendingPushIds?.has(d.id) ? (
                    <span
                      title="Nama & struktur folder sudah sesuai repo GitHub — siap di-Push ke tracker_data.json"
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-[2px] font-mono text-[9.5px] font-semibold ${
                        isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800'
                      }`}
                    >
                      SIAP PUSH
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 font-mono whitespace-nowrap">{d.versionFolder}/</td>
                <td className={`px-2 py-2 font-mono whitespace-nowrap ${ui.textSec}`}>{p ? `${p.versionFolder}/ (${p.designer})` : '—'}</td>
                <td className={`px-2 py-2 text-[11px] min-w-[170px] max-w-[220px] leading-snug ${d.reason ? ui.textSec : ui.textMuted}`} title={d.reason || ''}>
                  <div className="line-clamp-3">{d.reason || '—'}</div>
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${d.fileType === 'SLDASM' ? (isDark ? 'bg-indigo-500/15 text-indigo-300' : 'bg-indigo-100 text-indigo-800') : `${ui.subtle} ${ui.textSec}`}`}>
                    {d.fileType}
                  </span>
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  {(() => {
                    const normVar = normalizeVariant(d.variant);
                    return (
                      <span
                        title={d.variant}
                        className={`inline-block whitespace-nowrap px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${getVariantBadgeClass(normVar, isDark)}`}
                      >
                        {normVar}
                      </span>
                    );
                  })()}
                </td>
                <td className="px-2 py-2 max-w-[110px] truncate whitespace-nowrap" title={d.designer}>{d.designer}</td>
                <td className="px-2 py-2 font-mono whitespace-nowrap">{d.date}</td>
                <td className="px-2 py-2 whitespace-nowrap"><StatusBadge status={d.status} isDark={isDark} /></td>
                <td className="px-2 py-2 whitespace-nowrap">
                  <span title={val.errors.join(' ')} className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
                    val.valid ? (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800')
                              : (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')
                  }`}>
                    {val.valid ? 'VALID' : 'PELANGGARAN'}
                  </span>
                </td>
                <td className="px-2 py-2 font-mono whitespace-nowrap">
                  {d.hasStep ? 'STEP ' : ''}{d.hasDxf ? 'DXF' : ''}{!d.hasStep && !d.hasDxf ? '—' : ''}
                </td>
                <td className={`px-2 py-2 text-right whitespace-nowrap sticky right-0 z-10 border-l ${ui.surface} ${ui.border}`}>
                  <div className="inline-flex items-center justify-end gap-1">
                    <button
                      onClick={() => onDownloadCad(d, null)}
                      disabled={downloadingKey === `${d.id}:CAD`}
                      title={`Unduh ${d.fileName}`}
                      aria-label={`Unduh ${d.fileName}`}
                      className={`inline-flex items-center justify-center p-1 rounded-[4px] border disabled:opacity-55 ${ui.btn}`}
                    >
                      {downloadingKey === `${d.id}:CAD` ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                    </button>
                    {!isArchived ? (
                      <>
                        <button onClick={() => onContinue(d)} className={`px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[4px] border ${ui.btn}`}>+ Lanjut</button>
                        <button onClick={() => onEdit(d.id)} className={`px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[4px] border ${ui.btn}`}>Edit</button>
                        <button onClick={() => onDelete(d.id)} className={`px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[4px] border ${ui.btnDanger}`}>Hapus</button>
                      </>
                    ) : (
                      <button onClick={() => onJumpLineage(d.family)} className={`px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[4px] border ${ui.btn}`}>Alur</button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

