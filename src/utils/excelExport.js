import { validateNaming, computeAutoFix } from './namingValidator';

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
};

const STATUS_STYLE = {
  Manufaktur: { bg: 'FFDCFCE7', fg: 'FF166534' },
  Approved: { bg: 'FFDBEAFE', fg: 'FF1E40AF' },
  Review: { bg: 'FFFEF3C7', fg: 'FF92400E' },
  Revisi: { bg: 'FFFEE2E2', fg: 'FF991B1B' },
  Draft: { bg: 'FFF1F5F9', fg: 'FF334155' }
};

function applyHeaderRow(row, height = 26) {
  row.height = height;
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function applyTitleBanner(ws, range, text, height = 30) {
  ws.mergeCells(range);
  const startCell = range.split(':')[0];
  const cell = ws.getCell(startCell);
  cell.value = text;
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  cell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(Number(startCell.replace(/^\D+/, ''))).height = height;
}

export async function exportTrackerToExcel({
  activeYear,
  yearDesigns,
  dashboardMetrics,
  violations,
  variantFilter = 'ALL'
}) {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'R-SCUAD CAD Progress Tracker';
  workbook.created = new Date();

  const now = new Date();
  const dateIso = now.toISOString().split('T')[0];
  const exportTimestamp = now.toLocaleString('id-ID', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit'
  });

  const byId = {};
  yearDesigns.forEach(d => { byId[d.id] = d; });
  const sortedDesigns = [...yearDesigns].sort((a, b) => new Date(b.date) - new Date(a.date));

  // =========================================================================
  // SHEET 1: Tracker Perkembangan
  // =========================================================================
  const ws1 = workbook.addWorksheet('Tracker Perkembangan', {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  ws1.columns = [
    { key: 'no', width: 6 },
    { key: 'fileName', width: 28 },
    { key: 'folderPath', width: 42 },
    { key: 'versionFolder', width: 10 },
    { key: 'parent', width: 22 },
    { key: 'assembly', width: 15 },
    { key: 'fileType', width: 10 },
    { key: 'variant', width: 20 },
    { key: 'designer', width: 18 },
    { key: 'date', width: 13 },
    { key: 'material', width: 20 },
    { key: 'status', width: 14 },
    { key: 'compliance', width: 16 },
    { key: 'output', width: 16 },
    { key: 'reason', width: 36 },
    { key: 'notes', width: 40 }
  ];

  // Row 1: Title
  applyTitleBanner(
    ws1,
    'A1:P1',
    `TRACKER PERKEMBANGAN DESAIN CAD — TIM ROBOT HUMANOID R-SCUAD (${activeYear})`,
    30
  );

  // Row 2: Metadata
  ws1.mergeCells('A2:P2');
  const metaCell = ws1.getCell('A2');
  metaCell.value = `Diekspor pada: ${exportTimestamp} | Total Item: ${sortedDesigns.length} | Kepatuhan Penamaan: ${dashboardMetrics.compliance}% | Varian Filter: ${variantFilter}`;
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  metaCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF334155' } };
  metaCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws1.getRow(2).height = 20;

  // Row 3: Separator
  ws1.getRow(3).height = 8;

  // Row 4: Table Header
  const headerRow1 = ws1.getRow(4);
  headerRow1.values = [
    'No',
    'Nama File',
    'Path Folder',
    'Versi',
    'Induk (Tali Dari)',
    'Assembly',
    'Tipe',
    'Varian Robot',
    'Desainer',
    'Tanggal',
    'Material',
    'Status',
    'Kepatuhan Nama',
    'Output (.STEP/.DXF)',
    'Masalah Sebelumnya',
    'Catatan Revisi / Solusi'
  ];
  applyHeaderRow(headerRow1, 26);
  ws1.autoFilter = 'A4:P4';

  const centerCols = new Set([1, 4, 6, 7, 8, 10, 12, 13, 14]);
  const monoCols = new Set([2, 3, 4, 10]);
  const wrapCols = new Set([2, 3, 5, 11, 15, 16]);

  sortedDesigns.forEach((d, idx) => {
    const parent = d.parentId ? byId[d.parentId] : null;
    const val = validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial);
    const outParts = [];
    if (d.hasStep) outParts.push('.STEP');
    if (d.hasDxf) outParts.push('.DXF');

    const row = ws1.addRow([
      idx + 1,
      d.fileName || '',
      d.folderPath || '',
      d.versionFolder ? `${d.versionFolder}/` : '—',
      parent ? `${parent.versionFolder}/ (${parent.designer})` : '—',
      d.assembly || 'ROOT',
      d.fileType || 'SLDPRT',
      d.variant || 'BASE-ROBOT',
      d.designer || '',
      d.date || '',
      d.material || '',
      d.status || 'Draft',
      val.valid ? 'VALID' : 'PELANGGARAN',
      outParts.length ? outParts.join(' & ') : '—',
      d.reason || '—',
      d.notes || '—'
    ]);

    const isEven = (idx + 1) % 2 === 0;
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.alignment = {
        horizontal: centerCols.has(colNumber) ? 'center' : 'left',
        vertical: 'top',
        wrapText: wrapCols.has(colNumber)
      };
      cell.font = {
        name: monoCols.has(colNumber) ? 'Consolas' : 'Calibri',
        size: monoCols.has(colNumber) ? 9.5 : 10,
        bold: colNumber === 2,
        color: { argb: 'FF0F172A' }
      };

      if (colNumber === 12) {
        const st = STATUS_STYLE[d.status] || STATUS_STYLE.Draft;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: st.fg } };
      } else if (colNumber === 13) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: val.valid ? 'FFDCFCE7' : 'FFFEE2E2' }
        };
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: val.valid ? 'FF166534' : 'FF991B1B' }
        };
      } else if (isEven) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
    });
  });

  // =========================================================================
  // SHEET 2: Ringkasan Dashboard
  // =========================================================================
  const ws2 = workbook.addWorksheet('Ringkasan Dashboard', {
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });
  ws2.columns = [
    { width: 32 },
    { width: 18 },
    { width: 16 },
    { width: 20 },
    { width: 14 },
    { width: 14 }
  ];

  applyTitleBanner(ws2, 'A1:F1', `RINGKASAN DASHBOARD PLM — R-SCUAD (${activeYear})`, 28);
  ws2.getRow(2).height = 10;

  // Section 1: KPI
  const kpiTitle = ws2.getRow(3);
  kpiTitle.getCell(1).value = '1. RINGKASAN KPI UTAMA';
  kpiTitle.getCell(1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };
  kpiTitle.height = 20;

  const kpiHead = ws2.getRow(4);
  kpiHead.values = ['Metrik KPI', 'Nilai', 'Keterangan'];
  ws2.mergeCells('C4:F4');
  applyHeaderRow(kpiHead, 24);

  const approvedPct = dashboardMetrics.total
    ? `${Math.round((dashboardMetrics.approved / dashboardMetrics.total) * 100)}%`
    : '0%';
  const mfgPct = dashboardMetrics.total
    ? `${Math.round((dashboardMetrics.mfg / dashboardMetrics.total) * 100)}%`
    : '0%';

  const kpiRows = [
    ['Total Desain & Revisi', dashboardMetrics.total, `Seluruh item tercatat pada tahun ${activeYear}`],
    ['Tingkat Persetujuan (Approved)', approvedPct, `${dashboardMetrics.approved} item berstatus Approved / Manufaktur`],
    ['Kepatuhan Penamaan Global', `${dashboardMetrics.compliance}%`, `${violations.length} pelanggaran ditemukan`],
    ['Kesiapan Manufaktur (.STEP/.DXF)', mfgPct, `${dashboardMetrics.mfg} item memiliki file .STEP atau .DXF`]
  ];

  kpiRows.forEach((vals, i) => {
    const r = ws2.addRow([vals[0], vals[1], vals[2]]);
    ws2.mergeCells(`C${r.number}:F${r.number}`);
    r.height = 20;
    for (let c = 1; c <= 6; c++) {
      const cell = r.getCell(c);
      cell.border = THIN_BORDER;
      cell.alignment = { horizontal: c === 2 ? 'center' : 'left', vertical: 'middle' };
      cell.font = { name: c === 2 ? 'Consolas' : 'Calibri', size: 10, bold: c <= 2, color: { argb: 'FF0F172A' } };
      if ((i + 1) % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    }
  });

  ws2.addRow([]);

  // Section 2: Progress per Assembly
  const asmSectionRow = ws2.addRow(['2. PROGRESS DESAIN PER ASSEMBLY']);
  asmSectionRow.getCell(1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };
  asmSectionRow.height = 20;

  const asmHead = ws2.addRow(['Assembly', 'Final / Approved', 'Review', 'In Progress / Revisi', 'Draft', 'Total']);
  applyHeaderRow(asmHead, 24);

  dashboardMetrics.asmData.forEach((a, i) => {
    const tot = a.final + a.review + a.progress + a.draft;
    const r = ws2.addRow([a.name, a.final, a.review, a.progress, a.draft, tot]);
    r.height = 20;
    r.eachCell((cell, c) => {
      cell.border = THIN_BORDER;
      cell.alignment = { horizontal: c === 1 ? 'left' : 'center', vertical: 'middle' };
      cell.font = { name: c === 1 ? 'Consolas' : 'Calibri', size: 10, bold: c === 1 || c === 6, color: { argb: 'FF0F172A' } };
      if ((i + 1) % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    });
  });

  ws2.addRow([]);

  // Section 3: Kontribusi per Desainer
  const desSectionRow = ws2.addRow(['3. KONTRIBUSI PER DESAINER']);
  desSectionRow.getCell(1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };
  desSectionRow.height = 20;

  const desHead = ws2.addRow(['Nama Desainer', 'Jumlah Revisi']);
  applyHeaderRow(desHead, 24);

  dashboardMetrics.designerData.forEach((d, i) => {
    const r = ws2.addRow([d.name, d.count]);
    r.height = 20;
    r.eachCell((cell, c) => {
      cell.border = THIN_BORDER;
      cell.alignment = { horizontal: c === 2 ? 'center' : 'left', vertical: 'middle' };
      cell.font = { name: c === 2 ? 'Consolas' : 'Calibri', size: 10, bold: c === 2, color: { argb: 'FF0F172A' } };
      if ((i + 1) % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    });
  });

  // =========================================================================
  // SHEET 3: Audit Penamaan
  // =========================================================================
  const ws3 = workbook.addWorksheet('Audit Penamaan', {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  ws3.columns = [
    { width: 6 },
    { width: 28 },
    { width: 40 },
    { width: 42 },
    { width: 28 },
    { width: 40 },
    { width: 12 }
  ];

  applyTitleBanner(ws3, 'A1:G1', `AUDIT KEPATUHAN PENAMAAN GLOBAL R-SCUAD (${activeYear})`, 28);
  ws3.mergeCells('A2:G2');
  const auditMeta = ws3.getCell('A2');
  auditMeta.value = `Total Pelanggaran: ${violations.length} | Diekspor pada: ${exportTimestamp}`;
  auditMeta.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  auditMeta.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF334155' } };
  auditMeta.alignment = { horizontal: 'center', vertical: 'middle' };
  ws3.getRow(2).height = 20;
  ws3.getRow(3).height = 8;

  const auditHead = ws3.getRow(4);
  auditHead.values = [
    'No',
    'Nama File (Sekarang)',
    'Path Folder (Sekarang)',
    'Detail Pelanggaran',
    'Rekomendasi Nama File',
    'Rekomendasi Path Folder',
    'Folder Versi'
  ];
  applyHeaderRow(auditHead, 26);

  if (violations.length === 0) {
    const okRow = ws3.addRow(['0 Pelanggaran — Semua file mematuhi Aturan Penamaan Global R-SCUAD.']);
    ws3.mergeCells(`A${okRow.number}:G${okRow.number}`);
    okRow.height = 26;
    const cell = okRow.getCell(1);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF166534' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= 7; c++) okRow.getCell(c).border = THIN_BORDER;
  } else {
    violations.forEach(({ d, val }, idx) => {
      const fix = computeAutoFix(d);
      const r = ws3.addRow([
        idx + 1,
        fix.oldFileName,
        fix.oldFolderPath,
        val.errors.join(' '),
        fix.newFileName,
        fix.newFolderPath,
        `${fix.newVersionFolder}/`
      ]);
      const isEven = (idx + 1) % 2 === 0;
      r.eachCell((cell, c) => {
        cell.border = THIN_BORDER;
        cell.alignment = {
          horizontal: c === 1 || c === 7 ? 'center' : 'left',
          vertical: 'top',
          wrapText: true
        };
        cell.font = {
          name: c === 2 || c === 3 || c === 5 || c === 6 || c === 7 ? 'Consolas' : 'Calibri',
          size: 10,
          bold: c === 2 || c === 5,
          color: { argb: c === 2 ? 'FF991B1B' : c === 5 ? 'FF166534' : 'FF0F172A' }
        };
        if (c === 2) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        } else if (c === 5) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        } else if (isEven) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
      });
    });
  }

  // Write Buffer & Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const fileName = `R-SCUAD_CAD_Tracker_${activeYear}_${dateIso}.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}
