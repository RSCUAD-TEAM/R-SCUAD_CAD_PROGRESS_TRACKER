import React, { useCallback } from 'react';
import {
  Folder, Box, FileCode, ChevronRight, ChevronDown,
  Sliders, ExternalLink, Download, Loader2
} from 'lucide-react';
import { validateNaming } from '../utils/namingValidator';
import { normalizeVariant } from '../data/seed2026';
import StatusBadge from './StatusBadge';

const getVariantChipClass = (normVar, isDark) => {
  if (normVar === 'KEEPER') return isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-800';
  if (normVar === 'BALANCE') return isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-100 text-emerald-800';
  if (normVar === 'URDF') return isDark ? 'bg-purple-500/15 text-purple-400' : 'bg-purple-100 text-purple-800';
  return isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800';
};

export function TreeNodeView({ node, quickSearch, variantFilter, expanded, selectedNodeId, yearDesigns, onToggle, onSelect, isDark, ui }) {
  const isVisible = useCallback((n) => {
    const varOk = variantFilter === 'ALL' || n.variant === 'ALL' || normalizeVariant(n.variant) === normalizeVariant(variantFilter);
    if (!varOk) return false;
    if (!quickSearch) return true;
    if (n.name.toLowerCase().includes(quickSearch) || n.id.toLowerCase().includes(quickSearch)) return true;
    return n.children ? n.children.some(isVisible) : false;
  }, [quickSearch, variantFilter]);

  if (!isVisible(node)) return null;

  const hasKids = node.children && node.children.length > 0;
  const isExp = quickSearch ? true : !!expanded[node.id];
  const isSel = selectedNodeId === node.id;
  const designs = yearDesigns.filter(d => d.folderPath === node.id);
  const hasErr = designs.some(d => !validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial).valid);

  const nodeVar = normalizeVariant(node.variant);
  return (
    <div>
      <div
        onClick={() => onSelect(node.id)}
        className={`flex items-center justify-between gap-2 px-2 py-1 rounded-[2px] border cursor-pointer select-none mb-0.5 transition ${
          isSel
            ? (isDark ? 'bg-blue-500/15 border-blue-500' : 'bg-blue-50 border-blue-700')
            : `border-transparent ${ui.hover}`
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {hasKids ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onToggle(node.id); }}
              className={`w-4 h-4 inline-flex items-center justify-center ${ui.textMuted}`}
            >
              {isExp ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
          ) : (
            <span className="w-4 inline-block" />
          )}
          <span className={node.type === 'ASSEMBLY' ? ui.asmText : nodeVar === 'KEEPER' ? ui.keeperText : ui.textSec}>
            {node.type === 'ASSEMBLY' ? <Box size={14} /> : node.type === 'PART' ? <FileCode size={14} /> : <Folder size={14} />}
          </span>
          <span className={`font-mono text-[12px] truncate ${node.type === 'ASSEMBLY' ? `font-semibold ${ui.asmText}` : ''} ${node.type === 'ROOT_FOLDER' ? 'font-bold' : ''}`}>
            {node.name}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {designs.length > 0 && (
            <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] font-semibold ${ui.subtle} ${ui.border} ${ui.textSec}`}>{designs.length}</span>
          )}
          {hasErr && (
            <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800'}`}>ERR</span>
          )}
          {node.subtitle ? (
            <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${getVariantChipClass(nodeVar, isDark)}`}>
              {node.subtitle}
            </span>
          ) : node.type === 'ASSEMBLY' ? (
            <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${isDark ? 'bg-indigo-500/15 text-indigo-300' : 'bg-indigo-100 text-indigo-800'}`}>SLDASM</span>
          ) : null}
        </div>
      </div>

      {hasKids && isExp && (
        <div className={`ml-3.5 pl-3 border-l ${ui.border}`}>
          {node.children.map(child => (
            <TreeNodeView
              key={child.id}
              node={child}
              quickSearch={quickSearch}
              variantFilter={variantFilter}
              expanded={expanded}
              selectedNodeId={selectedNodeId}
              yearDesigns={yearDesigns}
              onToggle={onToggle}
              onSelect={onSelect}
              isDark={isDark}
              ui={ui}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function InspectorPanel({ node, yearDesigns, isArchived, ghConfig, isDark, ui, onAddHere, onEdit, onAutoFix, onJumpLineage, downloadingKey, onDownloadCad, onDownloadZip }) {
  if (!node) return null;
  const exact = yearDesigns.filter(d => d.folderPath === node.id).sort((a, b) => new Date(b.date) - new Date(a.date));
  const sub = exact.length ? exact : yearDesigns.filter(d => d.folderPath.startsWith(`${node.id}/`)).slice(0, 5);
  const defType = node.type === 'ASSEMBLY' ? 'SLDASM' : 'SLDPRT';
  const defFam = node.name.replace(/\.(SLDASM|SLDPRT)$/i, '').replace(/\/$/, '');

  return (
    <>
      <div className={`px-3.5 py-2.5 border-b flex items-center justify-between ${ui.subtle} ${ui.border}`}>
        <div className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider">
          <Sliders size={14} />
          <span>Inspector Properti CAD</span>
        </div>
        <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${isDark ? 'bg-indigo-500/15 text-indigo-300' : 'bg-indigo-100 text-indigo-800'}`}>
          {node.type}
        </span>
      </div>
      <div className="p-3.5 max-h-[calc(100vh-215px)] overflow-y-auto">
        <div className={`grid grid-cols-[100px_1fr] gap-x-2.5 gap-y-1.5 text-[12px] p-2.5 rounded-[4px] border mb-3 ${ui.subtle} ${ui.border}`}>
          <div className={ui.textMuted}>Path Lengkap</div>
          <div className="font-mono break-all">R-SCUAD-BASE-DESIGN/{node.id}</div>
          <div className={ui.textMuted}>Tipe Node</div>
          <div className="font-mono">{node.type}</div>
          <div className={ui.textMuted}>Assembly</div>
          <div className="font-mono">{node.assembly}</div>
          <div className={ui.textMuted}>Varian Robot</div>
          <div>
            <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${getVariantChipClass(normalizeVariant(node.variant), isDark)}`}>
              {normalizeVariant(node.variant)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-3.5">
          {!isArchived && (
            <button
              onClick={() => onAddHere({
                folderPath: node.id,
                fileType: defType,
                family: defFam,
                variant: normalizeVariant(node.variant) !== 'ALL' ? normalizeVariant(node.variant) : 'BASE-ROBOT'
              })}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
            >
              + Tambah Desain di Sini
            </button>
          )}
          {ghConfig.owner && ghConfig.repo && (
            <a
              href={`https://github.com/${ghConfig.owner}/${ghConfig.repo}/tree/${ghConfig.branch || 'main'}/${node.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
            >
              <ExternalLink size={11} /> Buka di GitHub
            </a>
          )}
          <button
            onClick={onDownloadZip}
            disabled={downloadingKey === 'zip'}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btn}`}
            title="Unduh seluruh struktur folder repository sebagai .ZIP"
          >
            {downloadingKey === 'zip' ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
            <span>{downloadingKey === 'zip' ? 'Mengunduh...' : 'Unduh Repo (.ZIP)'}</span>
          </button>
        </div>

        <div className={`text-[11px] font-semibold mb-2 ${ui.textSec}`}>Revisi Tercatat ({sub.length})</div>
        {sub.length === 0 ? (
          <div className={`p-4 text-center rounded-[4px] border text-[12px] ${ui.textMuted} ${ui.border}`}>
            Belum ada revisi desain di lokasi ini.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sub.map(d => {
              const v = validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial);
              return (
                <div key={d.id} className={`p-2.5 rounded-[4px] border ${!v.valid ? 'border-l-[3px] border-l-red-600' : ''} ${ui.border}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono font-semibold text-[12px] break-all">{d.fileName}</span>
                    <StatusBadge status={d.status} isDark={isDark} />
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mb-2">
                    <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800'}`}>{d.versionFolder}/</span>
                    <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${v.valid ? (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800') : (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')}`}>
                      {v.valid ? 'VALID' : 'PELANGGARAN'}
                    </span>
                    {d.hasStep && <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] ${ui.subtle} ${ui.border}`}>.STEP</span>}
                    {d.hasDxf && <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] ${ui.subtle} ${ui.border}`}>.DXF</span>}
                  </div>
                  <div className={`mb-2 p-2 rounded-[4px] border border-l-[3px] border-l-amber-500 text-[11px] leading-snug ${isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-amber-50/80 border-amber-300 text-amber-950'}`}>
                    <span className="font-semibold">Masalah Sebelumnya:</span> {d.reason || '—'}
                  </div>
                  {d.notes && (
                    <div className={`mb-2 text-[11px] leading-snug ${ui.textSec}`}>
                      <span className="font-semibold">Solusi / Revisi:</span> {d.notes}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => onDownloadCad(d, null)}
                      disabled={downloadingKey === `${d.id}:CAD`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btnPrimary}`}
                    >
                      {downloadingKey === `${d.id}:CAD` ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                      <span>Unduh CAD</span>
                    </button>
                    {d.hasStep && (
                      <button
                        onClick={() => onDownloadCad(d, '.STEP')}
                        disabled={downloadingKey === `${d.id}:.STEP`}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btn}`}
                      >
                        {downloadingKey === `${d.id}:.STEP` ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                        <span>Unduh .STEP</span>
                      </button>
                    )}
                    {d.hasDxf && (
                      <button
                        onClick={() => onDownloadCad(d, '.DXF')}
                        disabled={downloadingKey === `${d.id}:.DXF`}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btn}`}
                      >
                        {downloadingKey === `${d.id}:.DXF` ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                        <span>Unduh .DXF</span>
                      </button>
                    )}
                    <button onClick={() => onJumpLineage(d.family)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>Lihat Alur Versi</button>
                    {!isArchived && !v.valid && (
                      <button onClick={() => onAutoFix(d.id)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}>Perbaiki Otomatis</button>
                    )}
                    {!isArchived && (
                      <button onClick={() => onEdit(d.id)} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>Edit</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

