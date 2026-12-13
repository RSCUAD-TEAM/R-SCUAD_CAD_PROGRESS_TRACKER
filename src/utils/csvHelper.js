import { normalizeVariant } from '../data/seed2026';
import { isCommercialWhitelist } from './namingValidator';

const CSV_HEADERS = [
  'Tahun',
  'Nama File',
  'Tipe',
  'Assembly',
  'Folder Path',
  'Versi',
  'Varian',
  'Keluarga',
  'Status',
  'Desainer',
  'Material',
  'Tanggal',
  'Komersial',
  'STEP',
  'DXF',
  'Masalah Sebelumnya',
  'Catatan'
];

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function designsToCsv(designs) {
  const rows = [CSV_HEADERS.join(',')];
  designs.forEach(d => {
    const line = [
      d.year || '2026',
      d.fileName || '',
      d.fileType || 'SLDPRT',
      d.assembly || 'ROOT',
      d.folderPath || '',
      d.versionFolder || 'V1',
      d.variant || 'BASE-ROBOT',
      d.family || '',
      d.status || 'Draft',
      d.designer || '',
      d.material || '',
      d.date || '',
      d.isCommercial ? 'YA' : 'TIDAK',
      d.hasStep ? 'YA' : 'TIDAK',
      d.hasDxf ? 'YA' : 'TIDAK',
      d.reason || '',
      d.notes || ''
    ].map(escapeCsvCell).join(',');
    rows.push(line);
  });
  return `\uFEFF${rows.join('\r\n')}`;
}

function splitCsvLines(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  const clean = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

function parseBool(val) {
  const v = String(val || '').trim().toUpperCase();
  return v === 'YA' || v === 'YES' || v === 'TRUE' || v === '1' || v === '✓';
}

const VALID_ASSEMBLIES = new Set(['BODY', 'HAND', 'HEAD', 'LEG', 'URDF', 'ARCHIVE', 'ROOT']);
const STATUS_MAP = {
  draft: 'Draft',
  'in progress': 'In Progress',
  in_progress: 'In Progress',
  inprogress: 'In Progress',
  review: 'Review',
  revisi: 'Revisi',
  approved: 'Approved',
  manufaktur: 'Manufaktur'
};

function normalizeStatus(raw) {
  const key = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return STATUS_MAP[key] || 'Draft';
}

function normalizeAssembly(rawAsm, folderPath) {
  const upper = String(rawAsm || '').trim().toUpperCase();
  if (VALID_ASSEMBLIES.has(upper)) return upper;
  const segs = String(folderPath || '').split('/');
  if (segs[1]?.toUpperCase() === 'COMPONENT' && segs[2]) return segs[2].toUpperCase();
  if (segs[1]?.toUpperCase() === 'URDF') return 'URDF';
  if (segs[1]?.toUpperCase() === 'ARCHIVE') return 'ARCHIVE';
  return 'ROOT';
}

function normalizeDate(raw) {
  const val = String(raw || '').trim();
  const ymd = val.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }
  const dmy = val.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return new Date().toISOString().split('T')[0];
}

export function parseCsvToDesigns(csvText, { activeYear, defaultDesigner, defaultMaterial }) {
  const cleanCsv = String(csvText || '').replace(/^\uFEFF/, '');
  const firstLine = cleanCsv.split(/\r?\n/)[0] || '';
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = splitCsvLines(cleanCsv, delimiter);
  if (rows.length < 2) throw new Error('File CSV kosong atau tidak memiliki baris data.');

  const headers = rows[0].map(h => h.trim().toLowerCase());
  const idx = (...keys) => headers.findIndex(h => keys.includes(h));

  const iYear = idx('tahun', 'year');
  const iFileName = idx('nama file', 'filename', 'file_name');
  const iType = idx('tipe', 'filetype', 'file_type');
  const iAsm = idx('assembly');
  const iFolder = idx('folder path', 'folderpath', 'folder_path');
  const iVer = idx('versi', 'version', 'versionfolder');
  const iVar = idx('varian', 'variant');
  const iFam = idx('keluarga', 'family');
  const iStatus = idx('status');
  const iDes = idx('desainer', 'designer');
  const iMat = idx('material');
  const iDate = idx('tanggal', 'date');
  const iComm = idx('komersial', 'iscommercial');
  const iStep = idx('step', '.step', 'hasstep');
  const iDxf = idx('dxf', '.dxf', 'hasdxf');
  const iReason = idx('masalah sebelumnya', 'alasan / masalah', 'alasan', 'masalah', 'reason');
  const iNotes = idx('catatan', 'notes', 'changelog');

  if (iFileName === -1) {
    throw new Error('Kolom "Nama File" tidak ditemukan pada header CSV.');
  }

  const now = Date.now();
  return rows.slice(1).map((r, n) => {
    const fileName = (r[iFileName] || '').trim();
    const fileTypeRaw = (iType >= 0 ? r[iType] : '').trim().toUpperCase();
    const fileType = fileTypeRaw.includes('ASM') || fileName.toUpperCase().endsWith('.SLDASM') ? 'SLDASM' : 'SLDPRT';
    const year = (iYear >= 0 && r[iYear]?.trim()) ? r[iYear].trim() : String(activeYear || '2026');
    const baseFam = fileName.replace(/\.(SLDPRT|SLDASM)$/i, '').toUpperCase() || `ITEM_${n + 1}`;
    const folderPath = (iFolder >= 0 && r[iFolder]?.trim())
      ? r[iFolder].trim().replace(/^\/+|\/+$/g, '')
      : `${year}/COMPONENT/BODY/PART`;
    const isCommercial = (iComm >= 0 ? parseBool(r[iComm]) : false) || isCommercialWhitelist(fileName, false);

    return {
      id: `d-csv-${now}-${n}`,
      year,
      folderPath,
      versionFolder: (iVer >= 0 && r[iVer]?.trim()) ? r[iVer].trim().toUpperCase() : 'V1',
      fileType,
      variant: normalizeVariant(iVar >= 0 ? r[iVar] : 'BASE-ROBOT'),
      assembly: normalizeAssembly(iAsm >= 0 ? r[iAsm] : '', folderPath),
      family: (iFam >= 0 && r[iFam]?.trim()) ? r[iFam].trim().toUpperCase() : baseFam,
      fileName,
      parentId: null,
      designer: (iDes >= 0 && r[iDes]?.trim()) ? r[iDes].trim() : (defaultDesigner || ''),
      date: normalizeDate(iDate >= 0 ? r[iDate] : ''),
      material: (iMat >= 0 && r[iMat]?.trim()) ? r[iMat].trim() : (defaultMaterial || ''),
      status: normalizeStatus(iStatus >= 0 ? r[iStatus] : ''),
      isCommercial,
      hasStep: iStep >= 0 ? parseBool(r[iStep]) : false,
      hasDxf: iDxf >= 0 ? parseBool(r[iDxf]) : false,
      reason: (iReason >= 0 && r[iReason]) ? r[iReason].trim() : '',
      notes: (iNotes >= 0 && r[iNotes]) ? r[iNotes].trim() : ''
    };
  }).filter(d => d.fileName);
}
