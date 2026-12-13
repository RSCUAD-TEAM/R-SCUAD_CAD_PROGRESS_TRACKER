import React, { useState, useMemo, useRef, useEffect } from 'react';
import { X, Lock, GitBranch, Download, Loader2, Upload, Search, ChevronDown } from 'lucide-react';
import { validateNaming, computeAutoFix } from '../utils/namingValidator';
import { LOCKED_REPO, VARIANT_OPTIONS, normalizeVariant, COTS_DESIGNER, DEFAULT_DESIGNER } from '../data/seed2026';

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  searchPlaceholder = 'Ketik untuk mencari...',
  mono = false,
  ui,
  isDark
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const selectedOption = options.find(opt => opt.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(opt =>
      String(opt.label || '').toLowerCase().includes(q) ||
      String(opt.value || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(prev => {
            const next = !prev;
            if (next) setQuery('');
            return next;
          });
        }}
        className={`w-full px-2.5 py-1.5 text-[12px] rounded-[4px] border outline-none flex items-center justify-between gap-2 text-left ${mono ? 'font-mono' : ''} ${ui.input}`}
      >
        <span className={`truncate ${selectedOption ? '' : ui.textMuted}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={13} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${ui.textMuted}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 right-0 z-40 mt-1 rounded-[4px] border shadow-xl overflow-hidden ${
            isDark ? 'bg-[#1C2026] border-[#3B424F]' : 'bg-white border-[#BFC5CE]'
          }`}
        >
          <div className={`p-1.5 border-b ${ui.border}`}>
            <div className="relative">
              <Search size={12} className={`absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textMuted}`} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className={`w-full pl-6 pr-2 py-1 text-[11.5px] rounded-[3px] border outline-none ${mono ? 'font-mono' : ''} ${ui.input}`}
              />
            </div>
          </div>
          <div className="max-h-52 overflow-y-auto py-0.5">
            {filtered.length === 0 ? (
              <div className={`px-2.5 py-2 text-[11.5px] text-center ${ui.textMuted}`}>
                Tidak ada hasil yang cocok.
              </div>
            ) : (
              filtered.map(opt => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-2.5 py-1.5 text-left text-[12px] flex items-center justify-between gap-2 transition ${mono ? 'font-mono' : ''} ${
                      active
                        ? (isDark ? 'bg-blue-500/20 text-blue-300 font-semibold' : 'bg-blue-50 text-blue-800 font-semibold')
                        : ui.hover
                    }`}
                  >
                    <span className="truncate" title={opt.label}>{opt.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ModalShell({ title, small, onClose, footer, children, ui }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className={`w-full ${small ? 'max-w-[420px]' : 'max-w-[650px]'} max-h-[92vh] flex flex-col rounded-[4px] border shadow-2xl overflow-hidden my-auto ${ui.surface} ${ui.borderStrong}`}>
        <div className={`px-3 sm:px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${ui.subtle} ${ui.border}`}>
          <span className="text-[13px] font-bold leading-snug">{title}</span>
          <button onClick={onClose} className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 sm:py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>
            <X size={12} /> Tutup
          </button>
        </div>
        <div className="p-3 sm:p-4 flex-1 overflow-y-auto flex flex-col gap-3">{children}</div>
        {footer && (
          <div className={`px-3 sm:px-4 py-2.5 border-t flex items-center justify-end gap-2 flex-wrap shrink-0 ${ui.subtle} ${ui.border}`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function DesignFormModal({ editDesign, preset, activeYear, flatNodes, nodeMap, yearDesigns, families, masterData, isDark, ui, onClose, onSave }) {
  const [form, setForm] = useState(() => {
    if (editDesign) return { reason: '', ...editDesign, variant: normalizeVariant(editDesign.variant || 'BASE-ROBOT') };
    const fam = (preset.family || '').toUpperCase();
    const count = fam ? yearDesigns.filter(x => x.family === fam).length : 0;
    const fType = preset.fileType || 'SLDPRT';
    return {
      id: '',
      year: activeYear,
      folderPath: (preset.folderPath && nodeMap[preset.folderPath]) ? preset.folderPath : (flatNodes[0]?.id || `${activeYear}`),
      versionFolder: fam ? `V${count + 1}` : 'V1',
      fileType: fType,
      variant: normalizeVariant(preset.variant || 'BASE-ROBOT'),
      family: fam,
      fileName: fam ? `${fam}.${fType}` : '',
      parentId: preset.parentId || '',
      designer: preset.designer || DEFAULT_DESIGNER,
      date: new Date().toISOString().split('T')[0],
      material: masterData.materials[0] || '',
      status: 'Draft',
      isCommercial: false,
      hasStep: false,
      hasDxf: false,
      reason: '',
      notes: ''
    };
  });

  const normalizeFileName = (rawName, fileType) => {
    const trimmed = (rawName || '').trim();
    if (!trimmed) return '';
    const ext = fileType === 'SLDASM' ? '.SLDASM' : '.SLDPRT';
    const stem = trimmed.replace(/\.(SLDPRT|SLDASM)$/i, '');
    return `${stem}${ext}`;
  };

  const normalizedFileName = useMemo(
    () => normalizeFileName(form.fileName, form.fileType),
    [form.fileName, form.fileType]
  );

  const val = useMemo(
    () => validateNaming(normalizedFileName, form.fileType, form.folderPath, form.isCommercial),
    [normalizedFileName, form.fileType, form.folderPath, form.isCommercial]
  );

  const [cadFile, setCadFile] = useState(null);
  const [stepFile, setStepFile] = useState(null);
  const [dxfFile, setDxfFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const parentOptions = useMemo(() => {
    const norm = (form.family || '').trim().toUpperCase();
    return yearDesigns.filter(d => d.family === norm && d.id !== form.id);
  }, [yearDesigns, form.family, form.id]);

  const designerOptions = useMemo(() => {
    const list = Array.isArray(masterData.designers) ? [...masterData.designers] : [];
    if (!list.includes(DEFAULT_DESIGNER)) list.unshift(DEFAULT_DESIGNER);
    if (!list.includes(COTS_DESIGNER)) list.push(COTS_DESIGNER);
    if (form.designer && !list.includes(form.designer)) list.unshift(form.designer);
    return list;
  }, [masterData.designers, form.designer]);

  const materialOptions = useMemo(() => {
    const list = Array.isArray(masterData.materials) ? [...masterData.materials] : [];
    if (form.material && !list.includes(form.material)) list.unshift(form.material);
    return list;
  }, [masterData.materials, form.material]);

  const folderOptions = useMemo(
    () => flatNodes.map(n => ({ value: n.id, label: n.id })),
    [flatNodes]
  );

  const parentSelectOptions = useMemo(() => ([
    { value: '', label: '— Desain Awal (Tanpa Induk) —' },
    ...parentOptions.map(d => ({
      value: d.id,
      label: `${d.versionFolder}/ — ${d.fileName} (${d.designer})`
    }))
  ]), [parentOptions]);

  const statusOptions = useMemo(
    () => ['Draft', 'In Progress', 'Review', 'Revisi', 'Approved', 'Manufaktur'].map(s => ({ value: s, label: s })),
    []
  );

  const variantSelectOptions = useMemo(
    () => VARIANT_OPTIONS.map(v => ({ value: v, label: v })),
    []
  );

  const handlePickCadFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setCadFile(f);
    setUploadError('');
    const upper = f.name.toUpperCase();
    const detectedType = upper.endsWith('.SLDASM') ? 'SLDASM' : upper.endsWith('.SLDPRT') ? 'SLDPRT' : form.fileType;
    setForm(prev => ({
      ...prev,
      fileType: detectedType,
      fileName: prev.fileName.trim() ? prev.fileName : f.name.replace(/\.(SLDPRT|SLDASM)$/i, '')
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');
    const node = nodeMap[form.folderPath];
    const rec = {
      ...form,
      id: form.id || `d-${Date.now()}`,
      year: activeYear,
      assembly: node ? node.assembly : 'ROOT',
      versionFolder: form.versionFolder.trim().toUpperCase(),
      family: form.family.trim().toUpperCase().replace(/\s+/g, '_'),
      fileName: normalizeFileName(form.fileName, form.fileType),
      parentId: form.parentId || null,
      hasStep: form.hasStep || !!stepFile,
      hasDxf: form.hasDxf || !!dxfFile,
      reason: (form.reason || '').trim(),
      notes: (form.notes || '').trim()
    };

    if (!cadFile && !stepFile && !dxfFile) {
      await onSave(rec, null);
      return;
    }

    setUploading(true);
    try {
      await onSave(rec, { cadFile, stepFile, dxfFile });
    } catch (err) {
      setUploadError(err.message || 'Gagal mengunggah file ke GitHub.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ModalShell
      title={editDesign ? `Edit Desain: ${editDesign.fileName}` : `Tambah Desain Baru (${activeYear})`}
      onClose={onClose}
      ui={ui}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Nama File (Tanpa _V) *</label>
            <div className="relative flex items-center">
              <input
                required
                value={form.fileName}
                onChange={(e) => setForm({ ...form, fileName: e.target.value })}
                placeholder={form.fileType === 'SLDASM' ? 'L_LEG_ASSEMBLY' : 'L_LOWER_ARM'}
                className={`w-full pl-2.5 pr-16 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
              />
              {!/\.(SLDPRT|SLDASM)$/i.test(form.fileName.trim()) && (
                <span className={`absolute right-2 font-mono text-[10.5px] font-semibold pointer-events-none ${ui.textMuted}`}>
                  .{form.fileType}
                </span>
              )}
            </div>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Tipe File *</label>
            <select
              value={form.fileType}
              onChange={(e) => {
                const nextType = e.target.value;
                const nextName = /\.(SLDPRT|SLDASM)$/i.test(form.fileName.trim())
                  ? normalizeFileName(form.fileName, nextType)
                  : form.fileName;
                setForm({ ...form, fileType: nextType, fileName: nextName });
              }}
              className={`w-full px-2.5 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
            >
              <option value="SLDPRT">.SLDPRT (Part)</option>
              <option value="SLDASM">.SLDASM (Assembly)</option>
            </select>
          </div>
        </div>

        <div className={`p-2 rounded-[4px] border text-[11.5px] ${
          val.valid
            ? (isDark ? 'bg-green-500/15 border-green-500 text-green-300' : 'bg-green-50 border-green-600 text-green-800')
            : (isDark ? 'bg-red-500/15 border-red-500 text-red-300' : 'bg-red-50 border-red-600 text-red-800')
        }`}>
          {val.valid ? 'Valid: Nama file memenuhi Aturan Penamaan Global R-SCUAD.' : <><strong>Pelanggaran Aturan Global:</strong> {val.errors.join(' ')}</>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Keluarga Part / Assembly (Untuk Tali) *</label>
            <input required list="fam-datalist" value={form.family} onChange={(e) => setForm({ ...form, family: e.target.value })} placeholder="LOWER_ARM" className={`w-full px-2.5 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
            <datalist id="fam-datalist">{families.map(f => <option key={f} value={f} />)}</datalist>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Folder Versi *</label>
            <input required value={form.versionFolder} onChange={(e) => setForm({ ...form, versionFolder: e.target.value })} placeholder="V1 / V2 / KEEPER / BALANCE" className={`w-full px-2.5 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Folder Path *</label>
            <SearchableSelect
              value={form.folderPath}
              onChange={(val) => setForm({ ...form, folderPath: val })}
              options={folderOptions}
              searchPlaceholder="Ketik path folder / nama part..."
              mono
              ui={ui}
              isDark={isDark}
            />
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Induk / Tali Dari</label>
            <SearchableSelect
              value={form.parentId || ''}
              onChange={(val) => setForm({ ...form, parentId: val })}
              options={parentSelectOptions}
              searchPlaceholder="Cari versi / nama file induk..."
              ui={ui}
              isDark={isDark}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Varian Robot *</label>
            <SearchableSelect
              value={form.variant}
              onChange={(val) => setForm({ ...form, variant: val })}
              options={variantSelectOptions}
              searchPlaceholder="Cari varian..."
              mono
              ui={ui}
              isDark={isDark}
            />
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Status *</label>
            <SearchableSelect
              value={form.status}
              onChange={(val) => setForm({ ...form, status: val })}
              options={statusOptions}
              searchPlaceholder="Cari status..."
              ui={ui}
              isDark={isDark}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Desainer *</label>
            <SearchableSelect
              value={form.designer}
              onChange={(val) => setForm({ ...form, designer: val })}
              options={designerOptions.map(d => ({ value: d, label: d }))}
              searchPlaceholder="Ketik nama desainer..."
              ui={ui}
              isDark={isDark}
            />
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Tanggal *</label>
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={`w-full px-2.5 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Material *</label>
            <SearchableSelect
              value={form.material}
              onChange={(val) => setForm({ ...form, material: val })}
              options={materialOptions.map(m => ({ value: m, label: m }))}
              searchPlaceholder="Ketik nama material..."
              ui={ui}
              isDark={isDark}
            />
          </div>
          <div className="flex flex-col justify-end gap-1.5 pb-1">
            <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
              <input
                type="checkbox"
                checked={!!form.isCommercial}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setForm(prev => ({
                    ...prev,
                    isCommercial: checked,
                    ...(checked ? {
                      designer: COTS_DESIGNER,
                      material: 'Komponen Komersial',
                      status: !editDesign && prev.status === 'Draft' ? 'Approved' : prev.status
                    } : {})
                  }));
                }}
              />
              <span>Komponen Komersial (MX-28, HN07-N101)</span>
            </label>
            <div className="flex items-center gap-4 font-mono text-[12px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={!!form.hasStep} onChange={(e) => setForm({ ...form, hasStep: e.target.checked })} /> .STEP</label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={!!form.hasDxf} onChange={(e) => setForm({ ...form, hasDxf: e.target.checked })} /> .DXF</label>
            </div>
          </div>
        </div>

        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Masalah Sebelumnya (Opsional)</label>
          <textarea
            rows={2}
            value={form.reason || ''}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Contoh: Part V1 retak saat jatuh, interference dengan servo MX-64, atau terlalu berat..."
            className={`w-full px-2.5 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}
          />
        </div>

        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Catatan Revisi / Solusi (Changelog) (Opsional)</label>
          <textarea rows={3} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Jelaskan perubahan geometri, mate, toleransi, atau bobot..." className={`w-full px-2.5 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
        </div>

        {/* Upload File Fisik ke GitHub (Opsional) */}
        <div className={`p-2.5 rounded-[4px] border flex flex-col gap-2 ${ui.subtle} ${ui.border}`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${ui.textSec}`}>Upload File Fisik ke GitHub (Opsional)</span>
            <span className={`font-mono text-[10px] ${ui.textMuted}`}>Maks. 50 MB / file</span>
          </div>
          {uploadError && (
            <div className={`p-2 rounded-[4px] border text-[11px] ${isDark ? 'bg-red-500/15 border-red-500 text-red-300' : 'bg-red-50 border-red-600 text-red-800'}`}>
              {uploadError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className={`inline-flex items-center justify-center gap-1.5 w-full px-2 py-1.5 text-[11px] font-semibold rounded-[4px] border cursor-pointer ${ui.btn}`}>
                <Upload size={11} />
                <span className="truncate">{cadFile ? cadFile.name : 'Pilih .SLDPRT / .SLDASM'}</span>
                <input type="file" accept=".sldprt,.sldasm,.SLDPRT,.SLDASM" className="hidden" onChange={handlePickCadFile} />
              </label>
              {cadFile && (
                <div className="flex items-center justify-between text-[10px] font-mono mt-0.5 px-0.5">
                  <span className={ui.textMuted}>{(cadFile.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button type="button" onClick={() => setCadFile(null)} className={ui.dangerText}>Hapus</button>
                </div>
              )}
            </div>
            <div>
              <label className={`inline-flex items-center justify-center gap-1.5 w-full px-2 py-1.5 text-[11px] font-semibold rounded-[4px] border cursor-pointer ${ui.btn}`}>
                <Upload size={11} />
                <span className="truncate">{stepFile ? stepFile.name : 'Pilih .STEP'}</span>
                <input type="file" accept=".step,.stp,.STEP,.STP" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setStepFile(f); setForm(p => ({ ...p, hasStep: true })); } }} />
              </label>
              {stepFile && (
                <div className="flex items-center justify-between text-[10px] font-mono mt-0.5 px-0.5">
                  <span className={ui.textMuted}>{(stepFile.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button type="button" onClick={() => setStepFile(null)} className={ui.dangerText}>Hapus</button>
                </div>
              )}
            </div>
            <div>
              <label className={`inline-flex items-center justify-center gap-1.5 w-full px-2 py-1.5 text-[11px] font-semibold rounded-[4px] border cursor-pointer ${ui.btn}`}>
                <Upload size={11} />
                <span className="truncate">{dxfFile ? dxfFile.name : 'Pilih .DXF'}</span>
                <input type="file" accept=".dxf,.DXF" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setDxfFile(f); setForm(p => ({ ...p, hasDxf: true })); } }} />
              </label>
              {dxfFile && (
                <div className="flex items-center justify-between text-[10px] font-mono mt-0.5 px-0.5">
                  <span className={ui.textMuted}>{(dxfFile.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button type="button" onClick={() => setDxfFile(null)} className={ui.dangerText}>Hapus</button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={`pt-3 border-t flex items-center justify-end gap-2 ${ui.border}`}>
          <button type="button" disabled={uploading} onClick={onClose} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border disabled:opacity-50 ${ui.btn}`}>Batal</button>
          <button type="submit" disabled={uploading} className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btnPrimary}`}>
            {uploading && <Loader2 size={13} className="animate-spin" />}
            <span>{uploading ? 'Mengunggah & Menyimpan...' : 'Simpan Desain'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function GithubSyncModal({
  ghConfig,
  setGhConfig,
  ghLogs,
  setGhLogs,
  addGhLog,
  ghScanRepo,
  ghPullData,
  ghPushData,
  isViewerMode,
  downloadingKey,
  onDownloadZip,
  pushToast,
  ui,
  onClose
}) {
  const [tokenDraft, setTokenDraft] = useState(ghConfig.token || '');

  return (
    <ModalShell title="GitHub Sync — Live REST API" onClose={onClose} ui={ui}>
      {/* Read-only Locked Repo Info Box */}
      <div className={`p-3 rounded-[4px] border flex flex-col gap-1.5 ${ui.subtle} ${ui.border}`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${ui.textSec}`}>
            <Lock size={12} /> Target Repository Terkunci
          </span>
          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] font-semibold ${ui.surface} ${ui.border} ${ui.textSec}`}>
            <GitBranch size={10} /> {LOCKED_REPO.branch}
          </span>
        </div>
        <div className="font-mono text-[12px] font-semibold break-all">
          {LOCKED_REPO.owner} / {LOCKED_REPO.repo}
        </div>
        <div className={`font-mono text-[11px] ${ui.textMuted}`}>
          Path JSON: {LOCKED_REPO.path}
        </div>
      </div>

      <div>
        <label htmlFor="gh_sync_pat" className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>
          Ganti Personal Access Token (Opsional)
        </label>
        <input
          id="gh_sync_pat"
          name="github_pat_token"
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          value={tokenDraft}
          onChange={(e) => setTokenDraft(e.target.value)}
          placeholder="github_pat_... atau ghp_..."
          className={`w-full px-2.5 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
        />
      </div>

      <div className="flex items-center gap-2 flex-wrap pt-1">
        <button
          onClick={() => {
            setGhConfig(prev => ({ ...prev, ...LOCKED_REPO, token: tokenDraft.trim() }));
            addGhLog(`Token PAT diperbarui untuk ${LOCKED_REPO.owner}/${LOCKED_REPO.repo}@${LOCKED_REPO.branch}`, 'ok');
            pushToast('Token PAT disimpan.', 'success');
          }}
          className={`px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}
        >
          Simpan Token
        </button>
        <button onClick={ghScanRepo} className={`px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>1. Scan Struktur Folder</button>
        <button onClick={ghPullData} className={`px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>2. Pull Data JSON</button>
        <button
          onClick={ghPushData}
          disabled={isViewerMode}
          title={isViewerMode ? 'Butuh akses Write (Tim Mekanik)' : 'Push perubahan ke GitHub'}
          className={`px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border disabled:opacity-45 disabled:pointer-events-none ${ui.btnPrimary}`}
        >
          3. Push ke GitHub
        </button>
        <button
          onClick={onDownloadZip}
          disabled={downloadingKey === 'zip'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btn}`}
        >
          {downloadingKey === 'zip' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
          <span>{downloadingKey === 'zip' ? 'Mengunduh ZIP...' : 'Unduh Repo (.ZIP)'}</span>
        </button>
      </div>
      {isViewerMode && (
        <div className={`px-2.5 py-1.5 rounded-[4px] border text-[11px] ${ui.subtle} ${ui.border} ${ui.textSec}`}>
          Tombol <strong>3. Push ke GitHub</strong> dinonaktifkan: Butuh akses Write (Tim Mekanik).
        </div>
      )}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className={`text-[11px] font-semibold ${ui.textSec}`}>Console Log API</span>
          <button onClick={() => setGhLogs([])} className={`px-2 py-0.5 text-[10px] font-semibold rounded-[4px] border ${ui.btn}`}>Bersihkan</button>
        </div>
        <div className={`font-mono text-[11px] p-2.5 rounded-[4px] border max-h-36 overflow-y-auto space-y-1 ${ui.canvas} ${ui.border}`}>
          {ghLogs.map((l, i) => (
            <div key={i} className={l.type === 'err' ? ui.dangerText : l.type === 'ok' ? ui.validText : ui.textSec}>
              [{l.time}] {l.msg}
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

export function NewYearModal({ newYearVal, setNewYearVal, onCreate, onClose, ui }) {
  return (
    <ModalShell
      title="Buat Tahun Desain Baru"
      small
      onClose={onClose}
      ui={ui}
      footer={
        <>
          <button onClick={onClose} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>Batal</button>
          <button onClick={onCreate} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}>Kloning Struktur</button>
        </>
      }
    >
      <p className={`text-[12px] ${ui.textSec}`}>Struktur folder <span className="font-mono">2026/</span> akan dikloning ke folder tahun baru sesuai Aturan Global #3.</p>
      <div>
        <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Tahun (4 Digit)</label>
        <input type="text" maxLength={4} value={newYearVal} onChange={(e) => setNewYearVal(e.target.value)} className={`w-full px-2.5 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
      </div>
    </ModalShell>
  );
}

export function ConfirmModal({ confirmState, onClose, ui }) {
  return (
    <ModalShell
      title={confirmState.title}
      small
      onClose={onClose}
      ui={ui}
      footer={
        <>
          <button onClick={onClose} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>Batal</button>
          <button
            onClick={() => {
              if (confirmState.onConfirm) confirmState.onConfirm();
              onClose();
            }}
            className="px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border bg-red-600 border-red-600 text-white hover:bg-red-700"
          >
            Ya, Lanjutkan
          </button>
        </>
      }
    >
      <p className={`text-[12px] ${ui.textSec}`}>{confirmState.msg}</p>
    </ModalShell>
  );
}

export function SingleAutoFixModal({
  design,
  autoFixModal,
  setAutoFixModal,
  onEditManual,
  onApply,
  isDark,
  ui
}) {
  if (!design) return null;
  const oldVal = validateNaming(design.fileName, design.fileType, design.folderPath, design.isCommercial);
  const fix = computeAutoFix(design);
  const newVal = validateNaming(autoFixModal.newFileName, design.fileType, fix.newFolderPath, design.isCommercial);
  const onClose = () => setAutoFixModal({ open: false, designId: null, newFileName: '', logAudit: true });

  return (
    <ModalShell
      title="Konfirmasi Perbaikan Otomatis — Audit Penamaan Global"
      onClose={onClose}
      ui={ui}
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <button onClick={() => onEditManual(design.id)} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>
            Edit Manual
          </button>
          <div className="flex items-center justify-end gap-2 flex-wrap">
            <button onClick={onClose} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>Batal</button>
            <button disabled={!newVal.valid} onClick={onApply} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border disabled:opacity-45 ${ui.btnPrimary}`}>
              Konfirmasi &amp; Terapkan Perbaikan
            </button>
          </div>
        </div>
      }
    >
      <div className={`p-2.5 rounded-[4px] border text-[11.5px] ${isDark ? 'bg-red-500/15 border-red-500 text-red-300' : 'bg-red-50 border-red-600 text-red-800'}`}>
        <strong>Pelanggaran Ditemukan:</strong> {oldVal.errors.join(' ')}
      </div>
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className={`text-[11px] font-semibold ${ui.textSec}`}>Pratinjau Perbandingan (Sebelum &rarr; Sesudah)</span>
          <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
            newVal.valid
              ? (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800')
              : (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')
          }`}>
            {newVal.valid ? 'LOLOS AUDIT GLOBAL' : 'MASIH MELANGGAR'}
          </span>
        </div>
        <div className={`overflow-x-auto rounded-[4px] border ${ui.border}`}>
          <table className="w-full min-w-[460px] border-collapse text-[12px]">
            <thead className={ui.subtle}>
              <tr className={`border-b ${ui.border}`}>
                <th className={`text-left px-2.5 py-1.5 text-[11px] uppercase ${ui.textSec}`}>Field</th>
                <th className={`text-left px-2.5 py-1.5 text-[11px] uppercase ${ui.textSec}`}>Sebelum</th>
                <th className={`text-left px-2.5 py-1.5 text-[11px] uppercase ${ui.textSec}`}>Sesudah (Rekomendasi)</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
              <tr>
                <td className={`px-2.5 py-2 ${ui.textMuted}`}>Nama File</td>
                <td className="px-2.5 py-2"><span className={`font-mono line-through px-1.5 py-0.5 rounded-[2px] ${isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800'}`}>{fix.oldFileName}</span></td>
                <td className="px-2.5 py-2">
                  <input
                    value={autoFixModal.newFileName}
                    onChange={(e) => setAutoFixModal({ ...autoFixModal, newFileName: e.target.value })}
                    className={`w-full px-2 py-1 font-mono font-semibold text-[12px] rounded-[4px] border outline-none ${ui.input} ${newVal.valid ? 'border-green-600 text-green-600' : 'border-red-600 text-red-600'}`}
                  />
                </td>
              </tr>
              <tr>
                <td className={`px-2.5 py-2 ${ui.textMuted}`}>Path Folder</td>
                <td className="px-2.5 py-2"><span className={`font-mono line-through text-[11px] px-1.5 py-0.5 rounded-[2px] break-all ${isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800'}`}>{fix.oldFolderPath}</span></td>
                <td className="px-2.5 py-2"><span className={`font-mono font-semibold text-[11px] px-1.5 py-0.5 rounded-[2px] break-all ${isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800'}`}>{fix.newFolderPath}</span></td>
              </tr>
              <tr>
                <td className={`px-2.5 py-2 ${ui.textMuted}`}>Folder Versi</td>
                <td className={`px-2.5 py-2 font-mono ${ui.textMuted}`}>{fix.oldVersionFolder ? `${fix.oldVersionFolder}/` : '(Kosong)'}</td>
                <td className="px-2.5 py-2"><span className={`font-mono font-semibold px-1.5 py-0.5 rounded-[2px] ${isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800'}`}>{fix.newVersionFolder}/</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className={`p-2.5 rounded-[4px] border text-[11.5px] leading-relaxed ${isDark ? 'bg-amber-500/15 border-amber-500 text-amber-300' : 'bg-amber-50 border-amber-600 text-amber-900'}`}>
        <strong>Peringatan Prosedur SolidWorks (Aturan Perawatan #9):</strong> Tombol ini langsung memperbaiki <strong>database tracker</strong>. Untuk file fisik <span className="font-mono">.SLDPRT/.SLDASM</span> di laptop atau repo lokal, tetap lakukan rename melalui <strong>SolidWorks (File &rarr; Save As / Pack and Go)</strong> agar referensi assembly tidak putus.
      </div>
      <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
        <input type="checkbox" checked={autoFixModal.logAudit} onChange={(e) => setAutoFixModal({ ...autoFixModal, logAudit: e.target.checked })} />
        <span>Catat otomatis di Log Audit &amp; Revisi</span>
      </label>
    </ModalShell>
  );
}

export function BatchAutoFixModal({ violations, batchFixModal, setBatchFixModal, onApply, isDark, ui }) {
  const onClose = () => setBatchFixModal({ open: false, logAudit: true });
  return (
    <ModalShell
      title="Konfirmasi Perbaikan Massal — Audit Penamaan Global"
      onClose={onClose}
      ui={ui}
      footer={
        <>
          <button onClick={onClose} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btn}`}>Batal</button>
          <button onClick={onApply} className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}>Konfirmasi &amp; Terapkan Semua</button>
        </>
      }
    >
      <p className={`text-[12px] ${ui.textSec}`}>Daftar seluruh item pelanggaran yang akan diperbaiki otomatis sesuai Aturan Penamaan Global R-SCUAD:</p>
      <div className={`max-h-60 overflow-auto rounded-[4px] border ${ui.border}`}>
        <table className="w-full min-w-[420px] border-collapse text-[12px]">
          <thead className={ui.subtle}>
            <tr className={`border-b ${ui.border}`}>
              <th className={`text-left px-2.5 py-1.5 text-[11px] uppercase ${ui.textSec}`}>Sebelum</th>
              <th className={`text-left px-2.5 py-1.5 text-[11px] uppercase ${ui.textSec}`}>Sesudah</th>
              <th className={`text-left px-2.5 py-1.5 text-[11px] uppercase ${ui.textSec}`}>Versi</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
            {violations.map(({ d }) => {
              const fix = computeAutoFix(d);
              return (
                <tr key={d.id}>
                  <td className="px-2.5 py-2"><span className={`font-mono line-through ${ui.dangerText}`}>{fix.oldFileName}</span></td>
                  <td className="px-2.5 py-2"><span className={`font-mono font-semibold ${ui.validText}`}>{fix.newFileName}</span></td>
                  <td className="px-2.5 py-2 font-mono">{fix.newVersionFolder}/</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
        <input type="checkbox" checked={batchFixModal.logAudit} onChange={(e) => setBatchFixModal({ ...batchFixModal, logAudit: e.target.checked })} />
        <span>Catat otomatis di Log Audit &amp; Revisi</span>
      </label>
    </ModalShell>
  );
}
