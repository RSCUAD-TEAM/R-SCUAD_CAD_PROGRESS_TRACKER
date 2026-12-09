import React from 'react';
import { Copy, Download, Upload, RotateCcw, FileSpreadsheet, Loader2 } from 'lucide-react';
import { ASCII_STRUCTURE_2026, getSeedData } from '../data/seed2026';
import StatusBadge from './StatusBadge';

export default function GuideView({
  gen,
  setGen,
  genOutput,
  copyText,
  appData,
  setAppData,
  setActiveYear,
  newDesignerInput,
  setNewDesignerInput,
  newMaterialInput,
  setNewMaterialInput,
  exportJSON,
  importJSON,
  exportCSV,
  importCSV,
  exportExcel,
  exportingExcel,
  isArchived,
  setConfirmState,
  isDark,
  ui,
  pushToast
}) {
  return (
    <div className="flex flex-col gap-3.5">
      {/* Generator Nama File Interaktif */}
      <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
        <div className={`px-3.5 py-2.5 border-b flex items-center justify-between ${ui.subtle} ${ui.border}`}>
          <span className="text-[12px] font-bold uppercase tracking-wider">Generator Nama File R-SCUAD Interaktif</span>
          <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${
            genOutput.valid
              ? (isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800')
              : (isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800')
          }`}>
            {genOutput.valid ? 'VALID GLOBAL' : 'CEK ATURAN'}
          </span>
        </div>
        <div className="p-3.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Tipe File</label>
            <select value={gen.type} onChange={(e) => setGen({ ...gen, type: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
              <option value="SLDPRT">Part (.SLDPRT)</option>
              <option value="SLDASM">Assembly (.SLDASM)</option>
            </select>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>1. Sisi</label>
            <select value={gen.side} onChange={(e) => setGen({ ...gen, side: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
              <option value="">-</option>
              <option value="L">L_ (Kiri)</option>
              <option value="R">R_ (Kanan)</option>
            </select>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>2. Posisi</label>
            <select value={gen.pos} onChange={(e) => setGen({ ...gen, pos: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
              <option value="">-</option>
              <option value="F">F_ (Depan)</option>
              <option value="B">B_ (Belakang)</option>
            </select>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>3. Ketinggian</label>
            <select value={gen.height} onChange={(e) => setGen({ ...gen, height: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
              <option value="">-</option>
              <option value="U">U_ (Atas)</option>
              <option value="L">L_ (Bawah)</option>
            </select>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Nama Komponen</label>
            <input type="text" value={gen.name} placeholder="COMPONENT" onChange={(e) => setGen({ ...gen, name: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
          </div>
          <div>
            {gen.type === 'SLDASM' ? (
              <>
                <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Varian Assembly</label>
                <select value={gen.asmVariant || ''} onChange={(e) => setGen({ ...gen, asmVariant: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
                  <option value="">Default (Standar)</option>
                  <option value="KEEPER">_KEEPER</option>
                  <option value="BALANCE">_BALANCE</option>
                  <option value="URDF">_URDF</option>
                </select>
              </>
            ) : (
              <>
                <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>5. Detail / Dimensi</label>
                <input type="text" value={gen.dim} placeholder="5_2MM / 28MM / 3S" onChange={(e) => setGen({ ...gen, dim: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`} />
              </>
            )}
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Folder Versi</label>
            <select value={gen.ver} onChange={(e) => setGen({ ...gen, ver: e.target.value })} className={`w-full px-2 py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
              {['V1', 'V2', 'V3', 'KEEPER', 'BALANCE', 'URDF'].map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        </div>
        <div className={`px-3.5 py-2.5 border-t flex items-center justify-between gap-3 flex-wrap ${ui.subtle} ${ui.border}`}>
          <div>
            <div className={`text-[11px] ${ui.textMuted}`}>Nama File Bersih (Tanpa _V):</div>
            <div className={`font-mono text-[14px] font-semibold ${ui.accentText}`}>{genOutput.fileName}</div>
            <div className={`font-mono text-[11px] ${ui.textSec}`}>{genOutput.path}</div>
          </div>
          <button
            onClick={() => copyText(genOutput.fileName, 'Nama file disalin ke clipboard.')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
          >
            <Copy size={13} />
            <span>Salin Nama</span>
          </button>
        </div>
      </div>

      {/* 2-Column Docs & Master Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Dokumentasi Global */}
        <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
          <div className={`px-3.5 py-2.5 border-b flex items-center justify-between ${ui.subtle} ${ui.border}`}>
            <span className="text-[12px] font-bold uppercase tracking-wider">Dokumentasi Global R-SCUAD</span>
            <button onClick={() => copyText(ASCII_STRUCTURE_2026, 'Struktur folder 2026 disalin.')} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>
              Salin Struktur 2026
            </button>
          </div>
          <div className="p-3.5 flex flex-col gap-3 text-[12px]">
            <div>
              <div className="font-semibold mb-1">1. Struktur Folder Global</div>
              <ul className={`list-disc pl-4 space-y-1 ${ui.textSec}`}>
                <li>Seluruh file desain disimpan di <span className="font-mono">R-SCUAD-BASE-DESIGN/&lt;TAHUN&gt;/</span>. Jangan simpan file CAD langsung di root repo.</li>
                <li>Arsip desain lama dipindahkan ke folder <span className="font-mono">ARCHIVE/</span>; package ROS &amp; ekspor URDF disimpan di <span className="font-mono">URDF/</span>.</li>
                <li>Setiap folder tahunan wajib memiliki <span className="font-mono">README.md</span> sendiri. Untuk tahun baru, kloning struktur <span className="font-mono">2026/</span> tanpa me-rename arsip tahun lama.</li>
              </ul>
            </div>
            <div>
              <div className="font-semibold mb-1">2. Aturan Penamaan Global</div>
              <ul className={`list-disc pl-4 space-y-1 ${ui.textSec}`}>
                <li>
                  Urutan slot token: <span className="font-mono">[SISI_] [POSISI_] [KETINGGIAN_] NAMA [_DETAIL]</span>
                  {' '}(<span className="font-mono">L_</span>/<span className="font-mono">R_</span> di slot 1 = Left/Right;{' '}
                  <span className="font-mono">F_</span>/<span className="font-mono">B_</span> di slot 2 = Front/Back;{' '}
                  <span className="font-mono">U_</span>/<span className="font-mono">L_</span> di slot 3 = Upper/Lower).
                </li>
                <li>
                  Format <span className="font-mono">UPPER_SNAKE_CASE</span> (<span className="font-mono">A-Z, 0-9, _, -</span>). Dilarang spasi, simbol ilegal, serta{' '}
                  <strong>dilarang titik desimal di dalam nama file</strong> (contoh: <span className="font-mono">5.2</span> harus ditulis <span className="font-mono">5_2</span>).
                </li>
                <li>
                  File <span className="font-mono">.SLDASM</span> wajib berakhiran <span className="font-mono">_ASSEMBLY.SLDASM</span>. Akhiran varian resmi yang diizinkan setelahnya adalah{' '}
                  <span className="font-mono">_KEEPER</span>, <span className="font-mono">_BALANCE</span>, dan <span className="font-mono">_URDF</span>{' '}
                  (misal: <span className="font-mono">ROBOT_ASSEMBLY_URDF.SLDASM</span>, <span className="font-mono">BODY_KEEPER_ASSEMBLY.SLDASM</span>, <span className="font-mono">LEG_BALANCE_ASSEMBLY.SLDASM</span>).
                </li>
                <li>
                  Versi hanya disimpan sebagai folder <span className="font-mono">V1/</span>, <span className="font-mono">V2/</span>; nama file <strong>tetap bersih tanpa _V</strong> dan{' '}
                  <strong>dilarang suffix sementara</strong> (<span className="font-mono">_OLD, _NEW, _BACKUP, _COPY</span>).
                </li>
                <li>
                  <strong>Whitelist Komponen Komersial (COTS):</strong>{' '}
                  <span className="font-mono">MX-28, MX-64, MX-106, HN07-N101, HN07-i101, HN05-i101, FR05-F101, NUC7i5BN-NUC7i7BN, Battery4S2200mAh40C, Battery3S, XT60MaleConnector</span>{' '}
                  dikecualikan dari aturan <span className="font-mono">UPPER_SNAKE_CASE</span> dan tanda hubung <span className="font-mono">-</span>.
                </li>
                <li>
                  <strong>Pengecualian Package ROS / URDF (<span className="font-mono">2026/URDF/</span>):</strong> file <span className="font-mono">.urdf, .xacro, .yaml, .launch, .stl, .dae</span>{' '}
                  mengikuti standar ROS <span className="font-mono">lowercase_snake_case</span> (bebas pemeriksaan huruf kapital).
                </li>
              </ul>
            </div>
            <div>
              <div className="font-semibold mb-1">3. Catatan Perawatan SolidWorks</div>
              <ul className={`list-disc pl-4 space-y-1 ${ui.textSec}`}>
                <li>Jangan rename/pindah file SolidWorks di luar aplikasi agar referensi assembly tidak putus.</li>
                <li>
                  <strong>External Reference:</strong> lakukan <span className="font-mono">Lock All</span> atau <span className="font-mono">Break All</span> pada External Reference part sebelum rilis agar tidak konflik lintas sub-assembly.
                </li>
                <li>
                  <strong>Performa Assembly:</strong> lakukan <span className="font-mono">Suppress</span> pada model servo <span className="font-mono">MX-28</span> atau komponen detail saat mengedit assembly besar agar rebuild lebih ringan.
                </li>
                <li>
                  <strong>Error Lisensi <span className="font-mono">(-15,10,10061)</span>:</strong> pastikan koneksi VPN/server SolidNetWork License Manager aktif lalu restart service lisensi Windows bila error muncul.
                </li>
                <li>Ekspor <span className="font-mono">.STEP</span> untuk 3D printing/tukar software; ekspor <span className="font-mono">.DXF</span> untuk cutting.</li>
              </ul>
            </div>
            <div>
              <div className="font-semibold mb-1.5">4. Panduan Penggunaan Status Desain</div>
              <ul className={`space-y-1.5 ${ui.textSec}`}>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 mt-0.5"><StatusBadge status="Draft" isDark={isDark} /></span>
                  <span>Konsep atau desain awal baru dibuat; geometri belum lengkap dan belum siap diperiksa tim.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 mt-0.5"><StatusBadge status="In Progress" isDark={isDark} /></span>
                  <span>Sedang aktif dikerjakan/dimodelkan (juga status bawaan otomatis untuk file CAD baru hasil sync dari GitHub).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 mt-0.5"><StatusBadge status="Review" isDark={isDark} /></span>
                  <span>Pemodelan selesai dan siap diperiksa tim/koordinator (<em>interference</em>, toleransi, dan kepatuhan penamaan).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 mt-0.5"><StatusBadge status="Revisi" isDark={isDark} /></span>
                  <span>Ditemukan kendala saat review/uji lapangan dan sedang diperbaiki (disarankan mengisi kolom <strong>Masalah Sebelumnya</strong>).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 mt-0.5"><StatusBadge status="Approved" isDark={isDark} /></span>
                  <span>Desain final yang sudah disetujui, termasuk komponen bawaan pabrik (<strong>Pabrikan / COTS</strong>). Masuk hitungan <strong>Tingkat Persetujuan</strong> di Dashboard.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 mt-0.5"><StatusBadge status="Manufaktur" isDark={isDark} /></span>
                  <span>Desain final yang sudah diekspor ke <span className="font-mono">.STEP</span> / <span className="font-mono">.DXF</span> dan siap atau sedang diproduksi (3D Print, CNC, Laser Cutting).</span>
                </li>
              </ul>
            </div>
            <pre className={`font-mono text-[11px] leading-relaxed p-3 rounded-[4px] border overflow-x-auto ${ui.subtle} ${ui.border}`}>
              {ASCII_STRUCTURE_2026}
            </pre>
          </div>
        </div>

        {/* Manajemen Master Data & Backup */}
        <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
          <div className={`px-3.5 py-2.5 border-b flex items-center justify-between flex-wrap gap-2 ${ui.subtle} ${ui.border}`}>
            <span className="text-[12px] font-bold uppercase tracking-wider">Manajemen Master Data &amp; Backup</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={exportExcel}
                disabled={exportingExcel}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btnPrimary}`}
              >
                {exportingExcel ? <Loader2 size={11} className="animate-spin" /> : <FileSpreadsheet size={11} />}
                <span>{exportingExcel ? 'Mengekspor...' : 'Ekspor Excel (.xlsx)'}</span>
              </button>
              <button onClick={exportCSV} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>
                <Download size={11} /> Ekspor CSV
              </button>
              <label className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${isArchived ? 'opacity-45 pointer-events-none' : 'cursor-pointer'} ${ui.btn}`}>
                <Upload size={11} /> Impor CSV
                <input type="file" accept=".csv,text/csv" disabled={isArchived} className="hidden" onChange={importCSV} />
              </label>
              <a
                href="./template_impor_cad_rscuad.csv"
                download="template_impor_cad_rscuad.csv"
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
                title="Unduh file contoh template CSV untuk diisi lalu diimpor"
              >
                <Download size={11} /> Template CSV
              </a>
              <button onClick={exportJSON} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>
                <Download size={11} /> Ekspor JSON
              </button>
              {!isArchived && (
                <>
                  <label className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border cursor-pointer ${ui.btn}`}>
                    <Upload size={11} /> Impor JSON
                    <input type="file" accept=".json" className="hidden" onChange={importJSON} />
                  </label>
                  <button
                    onClick={() => setConfirmState({
                      open: true,
                      title: 'Reset Data ke Default?',
                      msg: 'Seluruh perubahan lokal akan diganti dengan data awal R-SCUAD 2026.',
                      onConfirm: () => {
                        const seed = getSeedData();
                        setAppData(seed);
                        setActiveYear('2026');
                        pushToast('Data direset ke default.', 'info');
                      }
                    })}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnDanger}`}
                  >
                    <RotateCcw size={11} /> Reset
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="p-3.5 flex flex-col gap-4">
            {/* Desainer */}
            <div>
              <label className={`block text-[11px] font-semibold mb-1.5 ${ui.textSec}`}>Daftar Desainer Mekanik</label>
              {!isArchived && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newDesignerInput}
                    onChange={(e) => setNewDesignerInput(e.target.value)}
                    placeholder="Tambah nama desainer..."
                    className={`flex-1 px-2.5 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                  />
                  <button
                    onClick={() => {
                      const v = newDesignerInput.trim();
                      if (!v || appData.masterData.designers.includes(v)) return;
                      setAppData(prev => ({ ...prev, masterData: { ...prev.masterData, designers: [...prev.masterData.designers, v] } }));
                      setNewDesignerInput('');
                      pushToast(`"${v}" ditambahkan.`, 'success');
                    }}
                    className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
                  >
                    Tambah
                  </button>
                </div>
              )}
              <ul className={`mt-2 rounded-[4px] border max-h-44 overflow-y-auto divide-y ${ui.border} ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
                {appData.masterData.designers.map((item, idx) => (
                  <li key={item} className="px-2.5 py-1.5 flex items-center justify-between text-[12px]">
                    <span>{item}</span>
                    {!isArchived && (
                      <button
                        onClick={() => {
                          if (appData.masterData.designers.length <= 1) { pushToast('Minimal 1 desainer tersisa.', 'error'); return; }
                          setAppData(prev => ({
                            ...prev,
                            masterData: { ...prev.masterData, designers: prev.masterData.designers.filter((_, i) => i !== idx) }
                          }));
                        }}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnDanger}`}
                      >
                        Hapus
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Material */}
            <div>
              <label className={`block text-[11px] font-semibold mb-1.5 ${ui.textSec}`}>Daftar Material Manufaktur</label>
              {!isArchived && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newMaterialInput}
                    onChange={(e) => setNewMaterialInput(e.target.value)}
                    placeholder="Tambah material..."
                    className={`flex-1 px-2.5 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                  />
                  <button
                    onClick={() => {
                      const v = newMaterialInput.trim();
                      if (!v || appData.masterData.materials.includes(v)) return;
                      setAppData(prev => ({ ...prev, masterData: { ...prev.masterData, materials: [...prev.masterData.materials, v] } }));
                      setNewMaterialInput('');
                      pushToast(`"${v}" ditambahkan.`, 'success');
                    }}
                    className={`px-3 py-1.5 text-[12px] font-semibold rounded-[4px] border ${ui.btnPrimary}`}
                  >
                    Tambah
                  </button>
                </div>
              )}
              <ul className={`mt-2 rounded-[4px] border max-h-44 overflow-y-auto divide-y ${ui.border} ${isDark ? 'divide-[#2A2F38]' : 'divide-[#DCDFE4]'}`}>
                {appData.masterData.materials.map((item, idx) => (
                  <li key={item} className="px-2.5 py-1.5 flex items-center justify-between text-[12px]">
                    <span>{item}</span>
                    {!isArchived && (
                      <button
                        onClick={() => {
                          if (appData.masterData.materials.length <= 1) { pushToast('Minimal 1 material tersisa.', 'error'); return; }
                          setAppData(prev => ({
                            ...prev,
                            masterData: { ...prev.masterData, materials: prev.masterData.materials.filter((_, i) => i !== idx) }
                          }));
                        }}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btnDanger}`}
                      >
                        Hapus
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
