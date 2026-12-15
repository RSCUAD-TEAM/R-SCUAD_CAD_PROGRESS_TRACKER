import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import {
  Plus, Search, Sun, Moon, Folder,
  Lock, Unlock, Undo2, GitBranch, Table as TableIcon, BarChart3,
  BookOpen, Layers, LogOut, FileSpreadsheet, Loader2, RefreshCw, CloudOff, CheckCircle2
} from 'lucide-react';
import {
  THEME_KEY, STORAGE_KEY, GH_KEY, PALETTE_KEY, NAV_STATE_KEY, LOCKED_REPO,
  ASM_PALETTES, VARIANT_OPTIONS, COTS_DESIGNER, DEFAULT_DESIGNER,
  buildTreeForYear, getSeedData
} from './data/seed2026';
import {
  validateNaming, computeAutoFix, addFolderNodeImmutable,
  toB64, fromB64, arrayBufferToBase64, buildTreeFromGithubEntries
} from './utils/namingValidator';
import { designsToCsv, parseCsvToDesigns } from './utils/csvHelper';
import { exportTrackerToExcel } from './utils/excelExport';
import {
  parseTrackerJson, serializeTrackerJson, syncDesignsWithGithubTree, stripLegacySeedItems
} from './utils/trackerJsonAdapter';
import { TreeNodeView, InspectorPanel } from './components/TreeExplorer';
import LineageGraphView from './components/LineageGraph';
import TrackerTableView from './components/TrackerTable';
const DashboardView = lazy(() => import('./components/DashboardView'));
const GuideView = lazy(() => import('./components/GuideView'));
import {
  DesignFormModal, GithubSyncModal, NewYearModal,
  ConfirmModal, SingleAutoFixModal, BatchAutoFixModal
} from './components/Modals';
import PrivateRepoLoginGate from './components/PrivateRepoLoginGate';
import rscuadLogo from './assets/rscuad-logo.jpg';

const Github = ({ size = 16, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

export default function App() {
  // Theme state (Light default)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem(THEME_KEY) || 'light'; } catch { return 'light'; }
  });
  const isDark = theme === 'dark';

  // Core App Data
  const [appData, setAppData] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.designs) && parsed.treesByYear) return stripLegacySeedItems(parsed);
      }
    } catch { }
    return getSeedData();
  });

  // GitHub Sync Config (target terkunci permanen ke LOCKED_REPO; PAT hanya di localStorage)
  const [ghConfig, setGhConfig] = useState(() => {
    try {
      const raw = localStorage.getItem(GH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...LOCKED_REPO, token: parsed.token || '' };
      }
    } catch {}
    return { ...LOCKED_REPO, token: '' };
  });
  const [ghSyncStatus, setGhSyncStatus] = useState('idle');
  const [hasUnpushedChanges, setHasUnpushedChanges] = useState(false);
  const [pendingPushIds, setPendingPushIds] = useState(() => new Set());
  const [ghLivePaths, setGhLivePaths] = useState(null);
  const [syncingTree, setSyncingTree] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [exportingExcel, setExportingExcel] = useState(false);
  const autoPulledRef = useRef(false);
  const latestAppDataRef = useRef(appData);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authSession, setAuthSession] = useState(null);
  const [checkingSavedToken, setCheckingSavedToken] = useState(() => !!(ghConfig.token && ghConfig.token.trim()));

  // Palette State for Assembly Progress Chart
  const [paletteState, setPaletteState] = useState(() => {
    try {
      const raw = localStorage.getItem(PALETTE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.preset) return parsed;
      }
    } catch { }
    return { preset: 'industrial', custom: { ...ASM_PALETTES.industrial.light } };
  });
  const [showPalettePopover, setShowPalettePopover] = useState(false);

  // Navigation & Filters (persisted across page refresh)
  const [savedNav] = useState(() => {
    try {
      const raw = localStorage.getItem(NAV_STATE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [activeYear, setActiveYear] = useState(() =>
    (savedNav.activeYear && appData.years.includes(savedNav.activeYear))
      ? savedNav.activeYear
      : (appData.years[0] || '2026')
  );
  const [activeMainTab, setActiveMainTab] = useState(() =>
    (['tracker', 'dashboard', 'guide'].includes(savedNav.activeMainTab) ? savedNav.activeMainTab : 'dashboard')
  );
  const [activeSubTab, setActiveSubTab] = useState(() =>
    (['tree', 'lineage', 'table'].includes(savedNav.activeSubTab) ? savedNav.activeSubTab : 'tree')
  );
  const [variantFilter, setVariantFilter] = useState(() => {
    const v = savedNav.variantFilter || 'ALL';
    return v === 'ALL' || VARIANT_OPTIONS.includes(v) ? v : 'ALL';
  });
  const [quickSearch, setQuickSearch] = useState('');
  const [treeSource, setTreeSource] = useState('Template 2026');

  // Tree & Selection State
  const [expanded, setExpanded] = useState(() => ({
    '2026': true,
    '2026/COMPONENT': true,
    '2026/COMPONENT/BODY': true,
    '2026/COMPONENT/HAND': true
  }));
  const [selectedNodeId, setSelectedNodeId] = useState(() => savedNav.selectedNodeId || '2026/COMPONENT/BODY/BODY_ASSEMBLY.SLDASM');
  const [selectedLineageFamily, setSelectedLineageFamily] = useState(() => savedNav.selectedLineageFamily || 'LOWER_ARM');

  // Table Filters
  const [fltAssembly, setFltAssembly] = useState(() => savedNav.fltAssembly || 'ALL');
  const [fltType, setFltType] = useState(() => savedNav.fltType || 'ALL');
  const [fltStatus, setFltStatus] = useState(() => savedNav.fltStatus || 'ALL');
  const [fltDesigner, setFltDesigner] = useState(() => savedNav.fltDesigner || 'ALL');
  const [fltMissingGithub, setFltMissingGithub] = useState(() => Boolean(savedNav.fltMissingGithub));
  const [fltReadyToPush, setFltReadyToPush] = useState(false);

  // Modals State
  const [designModal, setDesignModal] = useState({ open: false, editId: null, preset: {} });
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [ghLogs, setGhLogs] = useState([{ time: 'READY', msg: 'Siap terhubung ke https://api.github.com ...', type: 'muted' }]);
  const [newYearModalOpen, setNewYearModalOpen] = useState(false);
  const [newYearVal, setNewYearVal] = useState('2027');
  const [confirmState, setConfirmState] = useState({ open: false, title: '', msg: '', onConfirm: null });
  const [autoFixModal, setAutoFixModal] = useState({ open: false, designId: null, newFileName: '', logAudit: true });
  const [batchFixModal, setBatchFixModal] = useState({ open: false, logAudit: true });

  // Undo & Toasts
  const [lastUndoSnapshot, setLastUndoSnapshot] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Generator State (Tab 3)
  const [gen, setGen] = useState({
    type: 'SLDPRT', side: '', pos: '', height: '', name: '', dim: '', asmVariant: '', ver: 'V1'
  });
  const [newDesignerInput, setNewDesignerInput] = useState('');
  const [newMaterialInput, setNewMaterialInput] = useState('');

  // Persist to localStorage
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, theme); } catch { }
  }, [theme]);

  useEffect(() => {
    latestAppDataRef.current = appData;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appData)); } catch { }
  }, [appData]);

  useEffect(() => {
    try { localStorage.setItem(GH_KEY, JSON.stringify(ghConfig)); } catch { }
  }, [ghConfig]);

  useEffect(() => {
    try { localStorage.setItem(PALETTE_KEY, JSON.stringify(paletteState)); } catch { }
  }, [paletteState]);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_STATE_KEY, JSON.stringify({
        activeYear,
        activeMainTab,
        activeSubTab,
        variantFilter,
        selectedNodeId,
        selectedLineageFamily,
        fltAssembly,
        fltType,
        fltStatus,
        fltDesigner,
        fltMissingGithub
      }));
    } catch { }
  }, [
    activeYear, activeMainTab, activeSubTab, variantFilter,
    selectedNodeId, selectedLineageFamily,
    fltAssembly, fltType, fltStatus, fltDesigner, fltMissingGithub
  ]);

  // Toast helper
  const pushToast = useCallback((msg, type = 'info', withUndo = false) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, type, withUndo }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, withUndo ? 8000 : 2800);
  }, []);

  // Derived tree & node maps
  const activeTree = useMemo(
    () => appData.treesByYear[activeYear] || buildTreeForYear(activeYear),
    [appData.treesByYear, activeYear]
  );

  const { flatNodes, nodeMap } = useMemo(() => {
    const list = [];
    const map = {};
    const walk = (n) => {
      list.push(n);
      map[n.id] = n;
      if (n.children) n.children.forEach(walk);
    };
    walk(activeTree);
    return { flatNodes: list, nodeMap: map };
  }, [activeTree]);

  const isArchived = useMemo(
    () => (appData.archivedYears || []).includes(activeYear),
    [appData.archivedYears, activeYear]
  );

  const isViewerMode = authSession?.mode === 'github' && authSession?.canPush === false;
  const isReadOnly = isArchived || isViewerMode;

  useEffect(() => {
    if (!hasUnpushedChanges || isViewerMode) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnpushedChanges, isViewerMode]);

  const yearDesigns = useMemo(
    () => appData.designs.filter(d => (d.year || '2026') === activeYear),
    [appData.designs, activeYear]
  );

  const families = useMemo(
    () => [...new Set(yearDesigns.map(d => d.family))].sort(),
    [yearDesigns]
  );

  const violations = useMemo(() => {
    return yearDesigns
      .map(d => ({ d, val: validateNaming(d.fileName, d.fileType, d.folderPath, d.isCommercial) }))
      .filter(x => !x.val.valid);
  }, [yearDesigns]);

  // Active Chart Palette
  const activeAsmPalette = useMemo(() => {
    if (paletteState.preset === 'custom' && paletteState.custom) return paletteState.custom;
    const p = ASM_PALETTES[paletteState.preset] || ASM_PALETTES.industrial;
    return isDark ? p.dark : p.light;
  }, [paletteState, isDark]);

  // Theme tokens for consistent Swiss Industrial PLM styling
  const ui = useMemo(() => ({
    canvas: isDark ? 'bg-[#0E1013] text-[#ECEEF2]' : 'bg-[#F4F5F6] text-[#111418]',
    surface: isDark ? 'bg-[#15181D]' : 'bg-white',
    subtle: isDark ? 'bg-[#1C2026]' : 'bg-[#F9FAFB]',
    hover: isDark ? 'hover:bg-[#1C2026]' : 'hover:bg-[#F3F4F6]',
    border: isDark ? 'border-[#2A2F38]' : 'border-[#DCDFE4]',
    borderStrong: isDark ? 'border-[#3B424F]' : 'border-[#BFC5CE]',
    textSec: isDark ? 'text-[#9CA3AF]' : 'text-[#4E5663]',
    textMuted: isDark ? 'text-[#6B7280]' : 'text-[#7A828F]',
    input: isDark
      ? 'bg-[#15181D] border-[#2A2F38] text-[#ECEEF2] focus:border-[#3B82F6]'
      : 'bg-white border-[#DCDFE4] text-[#111418] focus:border-[#1D4ED8]',
    btn: isDark
      ? 'bg-[#15181D] border-[#2A2F38] text-[#ECEEF2] hover:bg-[#1C2026] hover:border-[#3B424F]'
      : 'bg-white border-[#DCDFE4] text-[#111418] hover:bg-[#F9FAFB] hover:border-[#BFC5CE]',
    btnPrimary: isDark
      ? 'bg-[#3B82F6] border-[#3B82F6] text-white hover:bg-[#2563EB]'
      : 'bg-[#1D4ED8] border-[#1D4ED8] text-white hover:bg-[#1E40AF]',
    btnDanger: isDark
      ? 'bg-[#15181D] border-[#2A2F38] text-[#EF4444] hover:bg-red-500/15 hover:border-[#EF4444]'
      : 'bg-white border-[#DCDFE4] text-[#B91C1C] hover:bg-red-50 hover:border-[#B91C1C]',
    accentText: isDark ? 'text-[#3B82F6]' : 'text-[#1D4ED8]',
    keeperText: isDark ? 'text-[#F59E0B]' : 'text-[#B45309]',
    validText: isDark ? 'text-[#22C55E]' : 'text-[#15803D]',
    dangerText: isDark ? 'text-[#EF4444]' : 'text-[#B91C1C]',
    asmText: isDark ? 'text-[#818CF8]' : 'text-[#4338CA]'
  }), [isDark]);

  // ===========================================================================
  // 6. ACTIONS: YEAR, ARCHIVE, CRUD, AUTO-FIX, UNDO, GITHUB
  // ===========================================================================
  const switchYear = (y) => {
    setActiveYear(y);
    setExpanded({ [y]: true, [`${y}/COMPONENT`]: true });
    setSelectedNodeId(`${y}/COMPONENT/BODY/BODY_ASSEMBLY.SLDASM`);
    pushToast(`Beralih ke tahun desain ${y}.`, 'info');
  };

  const toggleArchiveMode = () => {
    setAppData(prev => {
      const list = prev.archivedYears || [];
      const exists = list.includes(activeYear);
      const next = exists ? list.filter(y => y !== activeYear) : [...list, activeYear];
      pushToast(
        exists ? `Kunci Arsip tahun ${activeYear} dibuka.` : `Tahun ${activeYear} dikunci sebagai Arsip (Read-Only).`,
        exists ? 'success' : 'info'
      );
      return { ...prev, archivedYears: next };
    });
    setHasUnpushedChanges(true);
  };

  const createNewYear = () => {
    const y = newYearVal.trim();
    if (!/^\d{4}$/.test(y)) { pushToast('Masukkan tahun 4 digit (misal 2027).', 'error'); return; }
    if (appData.years.includes(y)) { pushToast(`Tahun ${y} sudah ada.`, 'error'); return; }
    setAppData(prev => ({
      ...prev,
      years: [...prev.years, y].sort(),
      treesByYear: { ...prev.treesByYear, [y]: buildTreeForYear(y) }
    }));
    setHasUnpushedChanges(true);
    setNewYearModalOpen(false);
    setActiveYear(y);
    setExpanded({ [y]: true, [`${y}/COMPONENT`]: true });
    setSelectedNodeId(`${y}/COMPONENT/BODY/BODY_ASSEMBLY.SLDASM`);
    pushToast(`Struktur ${y}/ berhasil dikloning dari 2026.`, 'success');
  };

  const resolveDesignRepoPath = (design, overrideExt = null) => {
    const rawFolder = (design.folderPath || '').replace(/^\/+|\/+$/g, '');
    const endsWithCad = /\.(SLDASM|SLDPRT)$/i.test(rawFolder);
    let targetFileName = (design.fileName || '').trim();

    if (overrideExt) {
      targetFileName = /\.(SLDPRT|SLDASM)$/i.test(targetFileName)
        ? targetFileName.replace(/\.(SLDPRT|SLDASM)$/i, overrideExt)
        : `${targetFileName}${overrideExt}`;
    }

    let targetPath;
    if (endsWithCad && !overrideExt) {
      targetPath = rawFolder;
      targetFileName = rawFolder.split('/').pop() || targetFileName;
    } else if (endsWithCad && overrideExt) {
      const parentDir = rawFolder.split('/').slice(0, -1).join('/');
      targetPath = parentDir ? `${parentDir}/${targetFileName}` : targetFileName;
    } else {
      targetPath = rawFolder ? `${rawFolder}/${targetFileName}` : targetFileName;
    }
    return { targetPath, targetFileName };
  };

  const uploadBinaryFileToGithub = async (targetPath, file, commitMessage) => {
    const token = (ghConfig.token || '').trim();
    if (!token) throw new Error('Token PAT tidak tersedia.');
    const MAX_BYTES = 50 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      throw new Error(`Ukuran "${file.name}" melebihi batas 50 MB di browser. Gunakan GitHub Desktop.`);
    }

    const encodedPath = targetPath.split('/').map(encodeURIComponent).join('/');
    const url = `https://api.github.com/repos/${LOCKED_REPO.owner}/${LOCKED_REPO.repo}/contents/${encodedPath}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`
    };

    let sha;
    const chk = await fetch(`${url}?ref=${encodeURIComponent(LOCKED_REPO.branch)}`, { headers });
    if (chk.ok) sha = (await chk.json()).sha;

    const buf = await file.arrayBuffer();
    const content = arrayBufferToBase64(buf);
    const body = {
      message: commitMessage,
      content,
      branch: LOCKED_REPO.branch
    };
    if (sha) body.sha = sha;

    const res = await fetch(url, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} saat mengunggah ${targetPath}`);
    addGhLog(`Upload sukses: ${targetPath}`, 'ok');
  };

  const handleSaveDesign = async (rec, pendingFiles = null) => {
    const uploads = [];
    if (pendingFiles?.cadFile) {
      const { targetPath } = resolveDesignRepoPath(rec, null);
      uploads.push({ file: pendingFiles.cadFile, targetPath });
    }
    if (pendingFiles?.stepFile) {
      const { targetPath } = resolveDesignRepoPath(rec, '.STEP');
      uploads.push({ file: pendingFiles.stepFile, targetPath });
    }
    if (pendingFiles?.dxfFile) {
      const { targetPath } = resolveDesignRepoPath(rec, '.DXF');
      uploads.push({ file: pendingFiles.dxfFile, targetPath });
    }

    if (uploads.length > 0) {
      for (const item of uploads) {
        await uploadBinaryFileToGithub(
          item.targetPath,
          item.file,
          `Upload CAD ${item.targetPath} (${rec.versionFolder})`
        );
      }
    }

    if (pendingFiles?.cadFile) {
      const { targetPath } = resolveDesignRepoPath(rec, null);
      setGhLivePaths(prev => {
        if (!prev) return prev;
        const next = new Set(prev);
        next.add(targetPath.toUpperCase());
        return next;
      });
    }

    const recRepoPath = resolveDesignRepoPath(rec, null).targetPath.toUpperCase();
    const recKey = `${String(rec.year || activeYear)}|${recRepoPath}`;
    const matchingDupes = (latestAppDataRef.current?.designs || []).filter(x => {
      if (x.id === rec.id) return false;
      const xKey = `${String(x.year || activeYear)}|${resolveDesignRepoPath(x, null).targetPath.toUpperCase()}`;
      return xKey === recKey;
    });
    const hasDuplicateTarget = matchingDupes.length > 0;
    const dupeIdsToClear = matchingDupes.map(x => x.id);

    setAppData(prev => {
      const dupes = prev.designs.filter(x => {
        if (x.id === rec.id) return false;
        const xKey = `${String(x.year || activeYear)}|${resolveDesignRepoPath(x, null).targetPath.toUpperCase()}`;
        return xKey === recKey;
      });
      const dupeIds = new Set(dupes.map(d => d.id));
      const mergedRec = dupes.reduce((acc, other) => ({
        ...acc,
        hasStep: Boolean(acc.hasStep || other.hasStep),
        hasDxf: Boolean(acc.hasDxf || other.hasDxf),
        isCommercial: Boolean(acc.isCommercial || other.isCommercial),
        parentId: acc.parentId || other.parentId || null,
        reason: acc.reason || other.reason || '',
        notes: acc.notes || other.notes || ''
      }), rec);

      const exists = prev.designs.some(x => x.id === mergedRec.id);
      const baseList = prev.designs
        .filter(x => !dupeIds.has(x.id))
        .map(x => (dupeIds.has(x.parentId) ? { ...x, parentId: mergedRec.id } : x));
      const designs = exists
        ? baseList.map(x => (x.id === mergedRec.id ? mergedRec : x))
        : [...baseList, mergedRec];
      const next = { ...prev, designs };
      latestAppDataRef.current = next;
      return next;
    });
    setHasUnpushedChanges(true);
    setPendingPushIds(prev => {
      const next = new Set(prev);
      dupeIdsToClear.forEach(did => next.delete(did));
      next.add(rec.id);
      return next;
    });
    setSelectedLineageFamily(rec.family);
    setSelectedNodeId(rec.folderPath);
    setDesignModal({ open: false, editId: null, preset: {} });
    pushToast(
      uploads.length > 0
        ? `${rec.fileName} disimpan & ${uploads.length} file di-upload ke GitHub.`
        : hasDuplicateTarget
          ? `${rec.fileName} disimpan & otomatis digabung dengan item repo pada lokasi yang sama.`
          : `${rec.fileName} berhasil disimpan.`,
      'success'
    );
  };

  const handleDeleteDesign = (id) => {
    const target = appData.designs.find(x => x.id === id);
    if (!target) return;
    setConfirmState({
      open: true,
      title: `Hapus ${target.fileName}?`,
      msg: 'Item ini akan dihapus dan tautan tali turunannya akan dilepas.',
      onConfirm: () => {
        setAppData(prev => ({
          ...prev,
          designs: prev.designs
            .filter(x => x.id !== id)
            .map(x => (x.parentId === id ? { ...x, parentId: null } : x))
        }));
        setHasUnpushedChanges(true);
        setPendingPushIds(prev => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        pushToast('Item desain dihapus.', 'info');
      }
    });
  };

  // Auto-Fix Single
  const openAutoFix = (designId) => {
    if (isArchived) { pushToast('Tahun aktif dalam Mode Arsip (Read-Only).', 'error'); return; }
    const d = appData.designs.find(x => x.id === designId);
    if (!d) return;
    const fix = computeAutoFix(d);
    setAutoFixModal({ open: true, designId: d.id, newFileName: fix.newFileName, logAudit: true });
  };

  const applySingleAutoFix = () => {
    const d = appData.designs.find(x => x.id === autoFixModal.designId);
    if (!d) return;
    const fix = computeAutoFix(d);
    const finalName = autoFixModal.newFileName.trim();

    setLastUndoSnapshot(JSON.stringify({
      designs: appData.designs,
      treesByYear: appData.treesByYear,
      auditLogs: appData.auditLogs || []
    }));

    setAppData(prev => {
      const nextDesigns = prev.designs.map(x =>
        x.id === d.id
          ? { ...x, fileName: finalName, folderPath: fix.newFolderPath, versionFolder: fix.newVersionFolder }
          : x
      );
      const nextTree = addFolderNodeImmutable(
        prev.treesByYear[activeYear] || buildTreeForYear(activeYear),
        fix.newFolderPath, d.assembly, d.variant
      );
      const nextLogs = autoFixModal.logAudit
        ? [
          ...(prev.auditLogs || []),
          {
            id: `af-${Date.now()}`,
            year: activeYear,
            timestamp: Date.now(),
            dateStr: new Date().toISOString().split('T')[0],
            oldFileName: fix.oldFileName,
            newFileName: finalName,
            newFolderPath: fix.newFolderPath
          }
        ]
        : (prev.auditLogs || []);
      return {
        ...prev,
        designs: nextDesigns,
        treesByYear: { ...prev.treesByYear, [activeYear]: nextTree },
        auditLogs: nextLogs
      };
    });

    setAutoFixModal({ open: false, designId: null, newFileName: '', logAudit: true });
    setHasUnpushedChanges(true);
    setPendingPushIds(prev => {
      const next = new Set(prev);
      next.add(d.id);
      return next;
    });
    pushToast(`${fix.oldFileName} diperbaiki menjadi ${finalName}.`, 'success', true);
  };

  const applyBatchAutoFix = () => {
    if (!violations.length) { setBatchFixModal({ open: false, logAudit: true }); return; }
    setLastUndoSnapshot(JSON.stringify({
      designs: appData.designs,
      treesByYear: appData.treesByYear,
      auditLogs: appData.auditLogs || []
    }));

    const violationMap = {};
    violations.forEach(({ d }) => { violationMap[d.id] = computeAutoFix(d); });

    setAppData(prev => {
      let nextTree = prev.treesByYear[activeYear] || buildTreeForYear(activeYear);
      const addedLogs = [];
      const nextDesigns = prev.designs.map((x, idx) => {
        const fix = violationMap[x.id];
        if (!fix) return x;
        nextTree = addFolderNodeImmutable(nextTree, fix.newFolderPath, x.assembly, x.variant);
        if (batchFixModal.logAudit) {
          addedLogs.push({
            id: `af-${Date.now()}-${idx}`,
            year: activeYear,
            timestamp: Date.now() + idx,
            dateStr: new Date().toISOString().split('T')[0],
            oldFileName: fix.oldFileName,
            newFileName: fix.newFileName,
            newFolderPath: fix.newFolderPath
          });
        }
        return { ...x, fileName: fix.newFileName, folderPath: fix.newFolderPath, versionFolder: fix.newVersionFolder };
      });
      return {
        ...prev,
        designs: nextDesigns,
        treesByYear: { ...prev.treesByYear, [activeYear]: nextTree },
        auditLogs: [...(prev.auditLogs || []), ...addedLogs]
      };
    });

    const fixedIds = violations.map(({ d }) => d.id);
    setBatchFixModal({ open: false, logAudit: true });
    setHasUnpushedChanges(true);
    setPendingPushIds(prev => {
      const next = new Set(prev);
      fixedIds.forEach(fid => next.add(fid));
      return next;
    });
    pushToast(`${violations.length} pelanggaran penamaan berhasil diperbaiki otomatis.`, 'success', true);
  };

  const handleUndoAutoFix = () => {
    if (!lastUndoSnapshot) return;
    try {
      const snap = JSON.parse(lastUndoSnapshot);
      setAppData(prev => ({
        ...prev,
        designs: snap.designs,
        treesByYear: snap.treesByYear,
        auditLogs: snap.auditLogs
      }));
      setLastUndoSnapshot(null);
      setHasUnpushedChanges(true);
      pushToast('Perbaikan otomatis berhasil dibatalkan (Undo).', 'info');
    } catch { }
  };

  // GitHub API Helpers
  const addGhLog = (msg, type = 'info') => {
    const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
    setGhLogs(prev => [{ time, msg, type }, ...prev]);
  };

  const ghHeaders = () => {
    const h = { Accept: 'application/vnd.github+json' };
    if (ghConfig.token) h.Authorization = `Bearer ${ghConfig.token}`;
    return h;
  };

  const resolveGhTarget = (cfg) => {
    const rawRepo = (cfg.repo || '').trim();
    const urlMatch = rawRepo.match(/^https?:\/\/github\.com\/([^/]+)\/([^/#?]+?)(?:\.git)?\/?$/i);
    if (urlMatch) {
      return { owner: urlMatch[1], repo: urlMatch[2] };
    }
    return { owner: (cfg.owner || '').trim(), repo: rawRepo };
  };

  const ghScanRepo = async (opts) => {
    const { silent = false, cfgOverride = null } =
      (opts && typeof opts === 'object' && !('nativeEvent' in opts)) ? opts : {};
    const activeCfg = cfgOverride || ghConfig;
    const { owner, repo } = resolveGhTarget(activeCfg);
    if (!owner || !repo) {
      if (!silent) addGhLog('Error: Owner dan Repository wajib diisi.', 'err');
      return;
    }
    const headers = { Accept: 'application/vnd.github+json' };
    if (activeCfg.token) headers.Authorization = `Bearer ${activeCfg.token}`;
    setSyncingTree(true);
    addGhLog(`GET /repos/${owner}/${repo}/git/trees/${activeCfg.branch}?recursive=1`);
    try {
      const res = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(activeCfg.branch || 'main')}?recursive=1`,
        { headers }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status} — Cek nama repo, branch, atau PAT.`);
      const data = await res.json();
      const cadFiles = (data.tree || []).filter(t => {
        if (t.type !== 'blob' || !t.path?.startsWith(`${activeYear}/`)) return false;
        const baseName = t.path.split('/').pop() || '';
        return !baseName.startsWith('~$') && !baseName.startsWith('.') && /\.(SLDPRT|SLDASM)$/i.test(baseName);
      });
      setGhLivePaths(new Set(cadFiles.map(f => f.path.toUpperCase())));
      const builtTree = buildTreeFromGithubEntries(data.tree || [], activeYear);
      const previewSync = syncDesignsWithGithubTree(latestAppDataRef.current?.designs || [], data.tree || [], activeYear);
      const { stats } = previewSync;

      if (builtTree || stats.added > 0 || stats.removed > 0 || stats.merged > 0 || stats.updatedOutputs > 0) {
        setAppData(prev => {
          const synced = syncDesignsWithGithubTree(prev.designs, data.tree || [], activeYear);
          const next = {
            ...prev,
            treesByYear: builtTree ? { ...prev.treesByYear, [activeYear]: builtTree } : prev.treesByYear,
            designs: synced.designs
          };
          latestAppDataRef.current = next;
          return next;
        });
      }

      if (builtTree) {
        const allIds = new Set();
        const walkIds = (n) => { allIds.add(n.id); if (n.children) n.children.forEach(walkIds); };
        walkIds(builtTree);
        setSelectedNodeId(prevId => (allIds.has(prevId) ? prevId : (builtTree.children?.[0]?.id || activeYear)));
        setExpanded(prev => ({
          ...prev,
          [activeYear]: true,
          ...(allIds.has(`${activeYear}/COMPONENT`) ? { [`${activeYear}/COMPONENT`]: true } : {})
        }));
      }

      addGhLog(`Scan selesai: ditemukan ${cadFiles.length} file .SLDPRT/.SLDASM di folder ${activeYear}/`, 'ok');
      const syncParts = [`+${stats.added} baru`, `-${stats.removed} usang/duplikat dibersihkan`];
      if (stats.merged > 0) syncParts.push(`${stats.merged} duplikat digabung ke path repo`);
      if (stats.updatedOutputs > 0) syncParts.push(`${stats.updatedOutputs} STEP/DXF terdeteksi`);
      addGhLog(`Sync daftar CAD: ${syncParts.join(', ')}`, 'ok');
      if (stats.keptMissing > 0) {
        addGhLog(`${stats.keptMissing} item tidak ada di repo dipertahankan karena tidak ada padanan nama file`, 'info');
      }
      cadFiles.slice(0, 8).forEach(f => addGhLog(`  • ${f.path}`, 'info'));
      setTreeSource(`GitHub: ${owner}/${repo}`);

      if (!silent || stats.added > 0 || stats.removed > 0 || stats.merged > 0 || stats.updatedOutputs > 0) {
        const extra = stats.merged > 0 ? `, ${stats.merged} digabung ke path repo` : '';
        pushToast(
          `Sinkronisasi ${activeYear}/ selesai (${cadFiles.length} file CAD: +${stats.added} baru, -${stats.removed} dibersihkan${extra}).`,
          'success'
        );
      }
    } catch (err) {
      addGhLog(`Gagal Scan: ${err.message}`, silent ? 'muted' : 'err');
      if (!silent) pushToast(`Gagal sinkronisasi folder: ${err.message}`, 'error');
    } finally {
      setSyncingTree(false);
    }
  };

  const ghPullData = async ({ silent = false, cfgOverride = null } = {}) => {
    const activeCfg = cfgOverride || ghConfig;
    const { owner, repo } = resolveGhTarget(activeCfg);
    if (!owner || !repo) {
      if (!silent) addGhLog('Error: Owner dan Repository wajib diisi.', 'err');
      return;
    }
    const cleanPath = (activeCfg.path || `${activeYear}/tracker_data.json`).replace(/^\/+/, '');
    const headers = { Accept: 'application/vnd.github+json' };
    if (activeCfg.token) headers.Authorization = `Bearer ${activeCfg.token}`;
    setGhSyncStatus('syncing');
    addGhLog(`${silent ? '[AUTO-PULL] ' : ''}GET /repos/${owner}/${repo}/contents/${cleanPath}`);
    try {
      const res = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath}?ref=${encodeURIComponent(activeCfg.branch || 'main')}`,
        { headers }
      );
      if (!res.ok) {
        if (silent && res.status === 404) {
          setGhSyncStatus('offline');
          addGhLog(`Auto-Pull dilewati: ${cleanPath} belum ada di ${owner}/${repo} (HTTP 404).`, 'muted');
          return;
        }
        throw new Error(`HTTP ${res.status} — File tidak ditemukan di repo.`);
      }
      const data = await res.json();
      const parsed = JSON.parse(fromB64(data.content));
      const result = parseTrackerJson(parsed, { activeYear, fallbackData: appData });
      latestAppDataRef.current = result.appData;
      setAppData(result.appData);
      setGhSyncStatus('synced');
      setHasUnpushedChanges(false);
      setPendingPushIds(new Set());
      setFltReadyToPush(false);
      if (result.sourceFormat === 'components') {
        addGhLog(`${silent ? 'Auto-Pull' : 'Pull'} sukses: ${result.count} komponen CAD dimuat & dikonversi dari format components.`, 'ok');
        pushToast(
          silent
            ? `${result.count} komponen CAD disinkronkan otomatis dari GitHub.`
            : `${result.count} komponen CAD berhasil di-Pull & dikonversi dari GitHub.`,
          'success'
        );
      } else {
        addGhLog(`${silent ? 'Auto-Pull' : 'Pull'} sukses: ${result.count} item desain dimuat.`, 'ok');
        pushToast(silent ? 'Data disinkronkan otomatis dari GitHub.' : 'Data berhasil di-Pull dari GitHub.', 'success');
      }
    } catch (err) {
      setGhSyncStatus(silent ? 'offline' : 'error');
      addGhLog(`Gagal ${silent ? 'Auto-Pull' : 'Pull'}: ${err.message}`, silent ? 'muted' : 'err');
    }
  };

  useEffect(() => {
    if (autoPulledRef.current) return;
    autoPulledRef.current = true;
    const savedToken = (ghConfig.token || '').trim();
    if (!savedToken) {
      return;
    }
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${savedToken}`
    };
    Promise.all([
      fetch('https://api.github.com/user', { headers }),
      fetch(`https://api.github.com/repos/${LOCKED_REPO.owner}/${LOCKED_REPO.repo}`, { headers })
    ])
      .then(async ([userRes, repoRes]) => {
        if (!userRes.ok || !repoRes.ok) throw new Error('Unauthorized');
        const [userJson, repoJson] = await Promise.all([userRes.json(), repoRes.json()]);
        setAuthSession({
          mode: 'github',
          username: userJson.login || '',
          name: userJson.name || userJson.login || '',
          avatarUrl: userJson.avatar_url || '',
          canPush: !!repoJson.permissions?.push,
          isAdmin: !!repoJson.permissions?.admin
        });
        setIsAuthenticated(true);
        setCheckingSavedToken(false);
        ghPullData({ silent: true }).finally(() => ghScanRepo({ silent: true }));
      })
      .catch(() => {
        setGhConfig(prev => ({ ...prev, token: '' }));
        setAuthSession(null);
        setIsAuthenticated(false);
        setCheckingSavedToken(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    setGhConfig(prev => {
      const next = { ...prev, token: '' };
      try { localStorage.setItem(GH_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    setAuthSession(null);
    setIsAuthenticated(false);
    setGhSyncStatus('idle');
    setHasUnpushedChanges(false);
    setPendingPushIds(new Set());
    setFltReadyToPush(false);
    setGithubModalOpen(false);
  };

  const ghPushData = async () => {
    if (isViewerMode) {
      pushToast('Mode Viewer (Read-Only): Butuh akses Write (Tim Mekanik) untuk Push ke GitHub.', 'error');
      return;
    }
    const { owner, repo } = resolveGhTarget(ghConfig);
    if (!owner || !repo || !ghConfig.token) {
      addGhLog('Error: Owner, Repo, dan PAT wajib diisi untuk Push.', 'err');
      return;
    }
    const cleanPath = (ghConfig.path || `${activeYear}/tracker_data.json`).replace(/^\/+/, '');
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath}`;
    setGhSyncStatus('syncing');
    addGhLog(`PUT ${url}`);
    try {
      let sha;
      const chk = await fetch(`${url}?ref=${encodeURIComponent(ghConfig.branch || 'main')}`, { headers: ghHeaders() });
      if (chk.ok) sha = (await chk.json()).sha;
      const payload = serializeTrackerJson(appData, activeYear);
      const body = {
        message: `Update R-SCUAD PLM Tracker (${new Date().toISOString().split('T')[0]})`,
        content: toB64(JSON.stringify(payload, null, 2)),
        branch: ghConfig.branch || 'main'
      };
      if (sha) body.sha = sha;
      const res = await fetch(url, {
        method: 'PUT',
        headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setGhSyncStatus('synced');
      setHasUnpushedChanges(false);
      setPendingPushIds(new Set());
      setFltReadyToPush(false);
      addGhLog(`Push sukses ke ${cleanPath}.`, 'ok');
      pushToast('Data berhasil di-Push ke GitHub.', 'success');
    } catch (err) {
      setGhSyncStatus('error');
      addGhLog(`Gagal Push: ${err.message}`, 'err');
    }
  };

  const downloadCadFileFromGithub = async (design, overrideExt = null) => {
    const token = (ghConfig.token || '').trim();
    if (!token) {
      pushToast('Login dengan GitHub PAT terlebih dahulu untuk mengunduh file dari repo private.', 'error');
      return;
    }

    const { targetPath, targetFileName } = resolveDesignRepoPath(design, overrideExt);

    const encodedPath = targetPath.split('/').map(encodeURIComponent).join('/');
    const key = `${design.id}:${overrideExt || 'CAD'}`;
    setDownloadingKey(key);
    addGhLog(`GET /repos/${LOCKED_REPO.owner}/${LOCKED_REPO.repo}/contents/${targetPath} (raw)`);

    try {
      const res = await fetch(
        `https://api.github.com/repos/${LOCKED_REPO.owner}/${LOCKED_REPO.repo}/contents/${encodedPath}?ref=${encodeURIComponent(LOCKED_REPO.branch)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.raw'
          }
        }
      );

      if (res.status === 404) {
        pushToast(`File "${targetFileName}" belum di-push ke "${targetPath}" di GitHub.`, 'error');
        addGhLog(`Unduh gagal (HTTP 404): ${targetPath} belum ada di repo.`, 'err');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const blob = await res.blob();
      if (blob.size < 256) {
        const headText = await blob.text();
        if (headText.startsWith('version https://git-lfs.github.com/spec/v1')) {
          pushToast(`File "${targetFileName}" disimpan via Git LFS — silakan pull melalui GitHub Desktop.`, 'info');
          addGhLog(`Git LFS pointer terdeteksi untuk ${targetPath}.`, 'muted');
          return;
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = targetFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addGhLog(`Unduh sukses: ${targetPath}`, 'ok');
      pushToast(`File "${targetFileName}" berhasil diunduh.`, 'success');
    } catch (err) {
      addGhLog(`Gagal unduh ${targetPath}: ${err.message}`, 'err');
      pushToast(`Gagal mengunduh "${targetFileName}": ${err.message}`, 'error');
    } finally {
      setDownloadingKey(null);
    }
  };

  const downloadRepoZipFromGithub = () => {
    const token = (ghConfig.token || '').trim();
    if (!token) {
      pushToast('Login dengan GitHub PAT terlebih dahulu untuk mengunduh file dari repo private.', 'error');
      return;
    }

    const zipUrl = `https://github.com/${LOCKED_REPO.owner}/${LOCKED_REPO.repo}/archive/refs/heads/${encodeURIComponent(LOCKED_REPO.branch)}.zip`;
    setDownloadingKey('zip');
    addGhLog(`Direct ZIP download: ${zipUrl}`);

    try {
      const a = document.createElement('a');
      a.href = zipUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      pushToast('Mengunduh ZIP repository dari GitHub (pastikan browser sudah login GitHub).', 'success');
    } catch (err) {
      addGhLog(`Gagal unduh ZIP: ${err.message}`, 'err');
      pushToast(`Gagal mengunduh ZIP repository: ${err.message}`, 'error');
    } finally {
      setDownloadingKey(null);
    }
  };

  // Clipboard & JSON I/O
  const copyText = (txt, msg) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => pushToast(msg, 'success')).catch(() => pushToast('Gagal menyalin.', 'error'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); pushToast(msg, 'success'); } catch { pushToast('Gagal menyalin.', 'error'); }
      document.body.removeChild(ta);
    }
  };

  const exportJSON = () => {
    const payload = serializeTrackerJson(appData, activeYear);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `RSCUAD_PLM_${activeYear}.json`; a.click();
    URL.revokeObjectURL(url);
    pushToast('Data JSON diunduh.', 'success');
  };

  const importJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        const p = JSON.parse(ev.target.result);
        const result = parseTrackerJson(p, { activeYear, fallbackData: appData });
        setAppData(result.appData);
        setActiveYear(result.appData.years[0]);
        setHasUnpushedChanges(true);
        pushToast(
          result.sourceFormat === 'components'
            ? `${result.count} komponen CAD berhasil diimpor & dikonversi.`
            : 'Data JSON berhasil diimpor.',
          'success'
        );
      } catch (err) {
        pushToast(err?.message || 'Gagal membaca JSON.', 'error');
      }
    };
    r.readAsText(file);
    e.target.value = '';
  };

  const exportCSV = () => {
    const csv = designsToCsv(yearDesigns);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RSCUAD_PLM_${activeYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Ekspor CSV (${yearDesigns.length} item) berhasil diunduh.`, 'success');
  };

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      const fileName = await exportTrackerToExcel({
        activeYear,
        yearDesigns,
        dashboardMetrics,
        violations,
        variantFilter
      });
      pushToast(`File Excel "${fileName}" berhasil diunduh.`, 'success');
    } catch (err) {
      pushToast(`Gagal mengekspor Excel: ${err.message || 'Terjadi kesalahan.'}`, 'error');
    } finally {
      setExportingExcel(false);
    }
  };

  const importCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isReadOnly) {
      pushToast(isViewerMode ? 'Mode Viewer (Read-Only): Tidak dapat mengimpor data.' : 'Tahun ini dalam Mode Arsip (Read-Only).', 'error');
      e.target.value = '';
      return;
    }
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        const imported = parseCsvToDesigns(ev.target.result, {
          activeYear,
          defaultDesigner: DEFAULT_DESIGNER,
          defaultMaterial: appData.masterData.materials[0] || ''
        });
        if (!imported.length) {
          pushToast('Tidak ada baris valid yang ditemukan di CSV.', 'error');
          return;
        }
        const canonicalKey = (item) => {
          const rawFolder = String(item.folderPath || '').replace(/^\/+|\/+$/g, '');
          const fileName = String(item.fileName || '').trim();
          const fullPath = /\.(SLDASM|SLDPRT)$/i.test(rawFolder)
            ? rawFolder
            : (rawFolder ? `${rawFolder}/${fileName}` : fileName);
          return `${String(item.year || activeYear)}|${fullPath.toUpperCase()}`;
        };

        const currentDesigns = latestAppDataRef.current?.designs || [];
        const existingIdByKey = new Map();
        currentDesigns.forEach(d => existingIdByKey.set(canonicalKey(d), d.id));
        const csvAffectedIds = [];
        let updatedCount = 0;
        let addedCount = 0;
        imported.forEach(item => {
          const key = canonicalKey(item);
          if (existingIdByKey.has(key)) {
            updatedCount += 1;
            csvAffectedIds.push(existingIdByKey.get(key));
          } else {
            existingIdByKey.set(key, item.id);
            addedCount += 1;
            csvAffectedIds.push(item.id);
          }
        });

        setAppData(prev => {
          const designers = new Set(prev.masterData.designers);
          const materials = new Set(prev.masterData.materials);
          const nextDesigns = [...prev.designs];
          const existingMap = new Map();
          nextDesigns.forEach((d, idx) => {
            existingMap.set(canonicalKey(d), idx);
          });
          const nextYears = new Set(prev.years || ['2026']);
          const nextTrees = { ...(prev.treesByYear || {}) };

          imported.forEach(item => {
            if (item.designer) designers.add(item.designer);
            if (item.material) materials.add(item.material);
            if (item.year && !nextYears.has(item.year)) {
              nextYears.add(item.year);
              if (!nextTrees[item.year]) nextTrees[item.year] = buildTreeForYear(item.year);
            }

            const key = canonicalKey(item);
            if (existingMap.has(key)) {
              const idx = existingMap.get(key);
              const existing = nextDesigns[idx];
              nextDesigns[idx] = {
                ...existing,
                ...item,
                id: existing.id,
                parentId: existing.parentId ?? null,
                folderPath: existing.folderPath || item.folderPath,
                assembly: existing.assembly || item.assembly,
                versionFolder: existing.versionFolder || item.versionFolder,
                variant: existing.variant || item.variant,
                isCommercial: Boolean(existing.isCommercial || item.isCommercial),
                hasStep: Boolean(existing.hasStep || item.hasStep),
                hasDxf: Boolean(existing.hasDxf || item.hasDxf),
                reason: item.reason || existing.reason || '',
                notes: item.notes || existing.notes || ''
              };
            } else {
              existingMap.set(key, nextDesigns.length);
              nextDesigns.push(item);
            }
          });

          const next = {
            ...prev,
            years: Array.from(nextYears).sort(),
            treesByYear: nextTrees,
            designs: nextDesigns,
            masterData: {
              designers: Array.from(designers),
              materials: Array.from(materials)
            }
          };
          latestAppDataRef.current = next;
          return next;
        });
        addGhLog(`Impor CSV: ${updatedCount} item diperbarui, ${addedCount} item baru (belum di-Push ke GitHub).`, 'info');
        setHasUnpushedChanges(true);
        setPendingPushIds(prev => {
          const next = new Set(prev);
          csvAffectedIds.forEach(cid => next.add(cid));
          return next;
        });
        pushToast(
          `Impor CSV selesai (${updatedCount} diperbarui, ${addedCount} baru). Klik "3. Push ke GitHub" agar tersimpan permanen.`,
          'success'
        );
      } catch (err) {
        pushToast(err.message || 'Gagal membaca file CSV.', 'error');
      }
    };
    r.readAsText(file);
    e.target.value = '';
  };

  // ===========================================================================
  // 7. COMPUTED DASHBOARD METRICS & CHART DATA
  // ===========================================================================
  const missingGithubCount = useMemo(() => {
    if (!ghLivePaths) return 0;
    return yearDesigns.filter(d => {
      const rawFolder = String(d.folderPath || '').replace(/^\/+|\/+$/g, '');
      const fileName = String(d.fileName || '').trim();
      const fullPath = /\.(SLDASM|SLDPRT)$/i.test(rawFolder)
        ? rawFolder
        : (rawFolder ? `${rawFolder}/${fileName}` : fileName);
      return !ghLivePaths.has(fullPath.toUpperCase());
    }).length;
  }, [yearDesigns, ghLivePaths]);

  const readyToPushCount = useMemo(() => {
    if (pendingPushIds.size === 0) return 0;
    return yearDesigns.filter(d => {
      if (!pendingPushIds.has(d.id)) return false;
      if (!ghLivePaths) return true;
      const rawFolder = String(d.folderPath || '').replace(/^\/+|\/+$/g, '');
      const fileName = String(d.fileName || '').trim();
      const fullPath = /\.(SLDASM|SLDPRT)$/i.test(rawFolder)
        ? rawFolder
        : (rawFolder ? `${rawFolder}/${fileName}` : fileName);
      return ghLivePaths.has(fullPath.toUpperCase());
    }).length;
  }, [yearDesigns, pendingPushIds, ghLivePaths]);

  const dashboardMetrics = useMemo(() => {
    const total = yearDesigns.length;
    const approved = yearDesigns.filter(d => d.status === 'Approved' || d.status === 'Manufaktur').length;
    const mfg = yearDesigns.filter(d => d.hasStep || d.hasDxf).length;
    const compliance = total ? Math.round(((total - violations.length) / total) * 100) : 100;

    const asms = ['BODY', 'HAND', 'HEAD', 'LEG', 'URDF', 'ARCHIVE', 'ROOT'];
    const asmData = asms.map(a => ({
      name: a,
      final: yearDesigns.filter(d => d.assembly === a && (d.status === 'Approved' || d.status === 'Manufaktur')).length,
      review: yearDesigns.filter(d => d.assembly === a && d.status === 'Review').length,
      progress: yearDesigns.filter(d => d.assembly === a && (d.status === 'Revisi' || d.status === 'In Progress')).length,
      draft: yearDesigns.filter(d => d.assembly === a && d.status === 'Draft').length
    }));

    const dCount = {};
    yearDesigns.forEach(d => {
      if (d.isCommercial || d.designer === COTS_DESIGNER) return;
      dCount[d.designer] = (dCount[d.designer] || 0) + 1;
    });
    const designerData = Object.entries(dCount)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));

    const mKeys = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    const mLbls = ['Nov 25', 'Des 25', 'Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'Mei 26', 'Jun 26', 'Jul 26', 'Agu 26', 'Sep 26', 'Okt 26', 'Nov 26'];
    const trendData = mKeys.map((k, idx) => ({
      month: mLbls[idx],
      revisi: yearDesigns.filter(d => d.date && d.date.startsWith(k)).length
    }));

    return { total, approved, mfg, compliance, asmData, designerData, trendData };
  }, [yearDesigns, violations]);

  // Generator computed output
  const genOutput = useMemo(() => {
    const cleanToken = (raw) =>
      String(raw || '')
        .replace(/\./g, '_')
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
    const n = cleanToken(gen.name) || 'COMPONENT';
    const d = cleanToken(gen.dim);
    const parts = [gen.side, gen.pos, gen.height, n].filter(Boolean);
    if (d && gen.type === 'SLDPRT') parts.push(d);
    if (gen.type === 'SLDASM') {
      if (!n.endsWith('ASSEMBLY')) parts.push('ASSEMBLY');
      if (gen.asmVariant) parts.push(gen.asmVariant);
    }
    const fileName = `${parts.join('_')}.${gen.type}`;
    const folderBase = gen.asmVariant === 'URDF'
      ? `${activeYear}/URDF`
      : `${activeYear}/COMPONENT/.../${gen.ver}`;
    const val = validateNaming(fileName, gen.type, folderBase, false);
    return {
      fileName,
      path: `R-SCUAD-BASE-DESIGN/${folderBase}/${fileName}`,
      valid: val.valid
    };
  }, [gen, activeYear]);

  // ===========================================================================
  // 8. RENDER
  // ===========================================================================
  if (!isAuthenticated) {
    return (
      <PrivateRepoLoginGate
        checkingSavedToken={checkingSavedToken}
        isDark={isDark}
        setTheme={setTheme}
        ui={ui}
        onAuthenticated={(verifiedCfg, session) => {
          setGhConfig(verifiedCfg);
          setAuthSession(session || null);
          setIsAuthenticated(true);
          ghPullData({ silent: true, cfgOverride: verifiedCfg }).finally(() =>
            ghScanRepo({ silent: true, cfgOverride: verifiedCfg })
          );
        }}
      />
    );
  }

  return (
    <div className={`min-h-screen flex flex-col text-[13px] leading-snug antialiased ${ui.canvas}`}>
      {/* ==================== TOP WORKBENCH HEADER ==================== */}
      <header className={`sticky top-0 z-40 border-b ${ui.surface} ${ui.border}`}>
        <div className="max-w-[1520px] mx-auto px-3 sm:px-4 min-h-[52px] flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
          {/* Left: Brand + Breadcrumb + Year + Archive */}
          <div className="flex items-center gap-2.5 flex-wrap py-1.5">
            <div className="inline-flex items-center gap-2 font-bold text-[13px] tracking-tight">
              <img
                src={rscuadLogo}
                alt="R-SCUAD"
                className={`w-[26px] h-[26px] rounded-full object-cover border ${ui.borderStrong}`}
              />
              <span>R-SCUAD CAD</span>
            </div>
            <span className={`w-px h-5 ${isDark ? 'bg-[#2A2F38]' : 'bg-[#DCDFE4]'}`} />
            <div className={`inline-flex items-center gap-1.5 font-mono text-[12px] ${ui.textSec}`}>
              <span>R-SCUAD-BASE-DESIGN /</span>
              <select
                value={activeYear}
                onChange={(e) => switchYear(e.target.value)}
                className={`font-mono text-[12px] font-semibold rounded-[4px] border px-1.5 py-0.5 cursor-pointer outline-none ${ui.input}`}
              >
                {appData.years.map(y => (
                  <option key={y} value={y}>
                    {y}{(appData.archivedYears || []).includes(y) ? ' [ARSIP]' : ''}
                  </option>
                ))}
              </select>
            </div>
            {!isViewerMode && (
              <>
                <button
                  onClick={() => {
                    const maxY = Math.max(...appData.years.map(y => parseInt(y, 10) || 2026));
                    setNewYearVal(String(maxY + 1));
                    setNewYearModalOpen(true);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-[4px] border transition ${ui.btn}`}
                >
                  + Tahun Baru
                </button>
                <button
                  onClick={toggleArchiveMode}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold rounded-[4px] border transition ${isArchived
                    ? (isDark ? 'bg-amber-500/15 border-amber-500 text-amber-400' : 'bg-amber-100 border-amber-600 text-amber-800')
                    : ui.btn
                    }`}
                >
                  {isArchived ? <Lock size={12} /> : <Unlock size={12} />}
                  <span>{isArchived ? 'Arsip (Read-Only)' : 'Kunci Arsip'}</span>
                </button>
              </>
            )}
          </div>

          {/* Center: 3-Tab Navigation */}
          <nav className="order-3 lg:order-none w-full lg:w-auto flex items-stretch h-[44px] lg:h-[52px] gap-1 overflow-x-auto scrollbar-none border-t lg:border-t-0 border-inherit" aria-label="Navigasi Utama">
            {[
              { id: 'tracker', label: 'Tracker Perkembangan', icon: Layers },
              { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
              { id: 'guide', label: 'Panduan & Data Diperlukan', icon: BookOpen }
            ].map(tab => {
              const Icon = tab.icon;
              const active = activeMainTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveMainTab(tab.id)}
                  className={`shrink-0 px-3 inline-flex items-center gap-1.5 text-[13px] border-b-2 transition whitespace-nowrap ${active
                    ? (isDark ? 'border-[#3B82F6] text-[#3B82F6] font-semibold' : 'border-[#1D4ED8] text-[#1D4ED8] font-semibold')
                    : `border-transparent ${ui.textSec} hover:text-current font-medium`
                    }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-1.5 py-1.5 flex-wrap">
            {authSession?.username && (
              <div className={`hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] border text-[11px] font-mono ${ui.subtle} ${ui.border}`}>
                <span className={ui.textSec}>@{authSession.username}</span>
                {isViewerMode && (
                  <span className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-bold tracking-wide ${isDark ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40' : 'bg-blue-100 text-blue-800 border border-blue-300'}`}>
                    VIEWER (READ-ONLY)
                  </span>
                )}
              </div>
            )}
            {!isViewerMode && (
              <button
                disabled={isReadOnly}
                onClick={() => setDesignModal({ open: true, editId: null, preset: {} })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition disabled:opacity-45 disabled:pointer-events-none ${ui.btnPrimary}`}
              >
                <Plus size={14} />
                <span>Desain Baru</span>
              </button>
            )}
            <button
              onClick={() => setGithubModalOpen(true)}
              title={
                hasUnpushedChanges && !isViewerMode ? 'Ada perubahan lokal yang belum di-Push ke GitHub!'
                  : ghSyncStatus === 'synced' ? 'Tersinkron dengan GitHub'
                    : ghSyncStatus === 'syncing' ? 'Sedang menyinkronkan dengan GitHub...'
                      : ghSyncStatus === 'error' ? 'Gagal sinkronisasi GitHub'
                        : ghSyncStatus === 'offline' ? 'Lokal (file JSON belum ada di repo / offline)'
                          : 'Konfigurasi GitHub Sync'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition ${
                hasUnpushedChanges && !isViewerMode
                  ? (isDark ? 'bg-amber-500/15 border-amber-500 text-amber-200 hover:bg-amber-500/25' : 'bg-amber-50 border-amber-500 text-amber-900 hover:bg-amber-100')
                  : ui.btn
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${
                hasUnpushedChanges && !isViewerMode ? 'bg-amber-500 animate-pulse'
                  : ghSyncStatus === 'synced' ? 'bg-green-500'
                    : ghSyncStatus === 'syncing' ? 'bg-blue-500 animate-pulse'
                      : ghSyncStatus === 'error' ? 'bg-red-500'
                        : ghSyncStatus === 'offline' ? 'bg-amber-500'
                          : 'bg-zinc-400'
                }`} />
              <Github size={14} />
              <span className="max-w-[160px] truncate">
                {ghSyncStatus === 'syncing'
                  ? 'Sinkronisasi...'
                  : (() => {
                    const t = resolveGhTarget(ghConfig);
                    return t.owner && t.repo ? `${t.owner}/${t.repo}` : 'GitHub Sync';
                  })()}
              </span>
              {hasUnpushedChanges && !isViewerMode && (
                <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-bold shrink-0 ${
                  isDark ? 'bg-amber-500/25 text-amber-300' : 'bg-amber-200 text-amber-900'
                }`}>
                  Belum di-Push
                </span>
              )}
            </button>
            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition ${ui.btn}`}
              title="Ganti Mode Terang / Gelap"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
              <span>{isDark ? 'Terang' : 'Gelap'}</span>
            </button>
            <button
              onClick={handleLogout}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition ${ui.btnDanger}`}
              title="Kunci & Keluar dari Sesi PAT"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Unpushed Changes Reminder Banner */}
      {hasUnpushedChanges && !isViewerMode && (
        <div className={`border-b px-4 py-1.5 text-[12px] ${isDark ? 'bg-amber-500/15 border-amber-500/60 text-amber-200' : 'bg-amber-50 border-amber-400 text-amber-900'}`}>
          <div className="max-w-[1520px] mx-auto flex items-center justify-between gap-3 flex-wrap">
            <span>
              <strong>Perubahan belum di-Push ke GitHub:</strong> Editan lokal akan tertimpa Auto-Pull jika halaman di-refresh sebelum Push.
            </span>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {readyToPushCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveMainTab('tracker');
                    setActiveSubTab('table');
                    setFltReadyToPush(true);
                    setFltMissingGithub(false);
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border ${
                    isDark ? 'bg-green-500/20 border-green-500 text-green-300 hover:bg-green-500/30' : 'bg-green-100 border-green-600 text-green-800 hover:bg-green-200'
                  }`}
                >
                  <CheckCircle2 size={12} />
                  <span>Lihat Siap Push ({readyToPushCount})</span>
                </button>
              )}
              <button
                type="button"
                onClick={ghPushData}
                disabled={ghSyncStatus === 'syncing'}
                className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btnPrimary}`}
              >
                {ghSyncStatus === 'syncing' ? <Loader2 size={12} className="animate-spin" /> : <Github size={12} />}
                <span>{ghSyncStatus === 'syncing' ? 'Menyimpan ke GitHub...' : 'Push ke GitHub Sekarang'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Viewer Mode Read-Only Banner */}
      {isViewerMode && (
        <div className={`border-b px-4 py-1.5 text-[12px] ${isDark ? 'bg-blue-500/15 border-blue-500/40 text-blue-200' : 'bg-blue-50 border-blue-300 text-blue-900'}`}>
          <div className="max-w-[1520px] mx-auto flex items-center justify-between gap-3 flex-wrap">
            <span>
              <strong>Mode Viewer (Read-Only):</strong> Akun Anda (<span className="font-mono font-semibold">@{authSession?.username || 'viewer'}</span>) memiliki akses Lihat &amp; Unduh saja. Hanya Tim Mekanik dengan hak akses Write di GitHub yang dapat menambah atau mengubah desain.
            </span>
          </div>
        </div>
      )}

      {/* Archive Read-Only Banner */}
      {isArchived && (
        <div className={`border-b px-4 py-1.5 text-[12px] ${isDark ? 'bg-amber-500/15 border-amber-500 text-amber-300' : 'bg-amber-100 border-amber-600 text-amber-900'}`}>
          <div className="max-w-[1520px] mx-auto flex items-center justify-between gap-3">
            <span>
              <strong>Mode Arsip (Read-Only):</strong> Folder tahun <span className="font-mono font-semibold">{activeYear}</span> dikunci sesuai Aturan Global #4 agar riwayat desain tidak berubah.
            </span>
            {!isViewerMode && (
              <button onClick={toggleArchiveMode} className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}>
                Buka Kunci
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== MAIN WORKSPACE ==================== */}
      <main className="flex-1 max-w-[1520px] w-full mx-auto p-3 sm:p-4">
        {/* ================= TAB 1: TRACKER PERKEMBANGAN ================= */}
        {activeMainTab === 'tracker' && (
          <div>
            {/* Sub-Toolbar */}
            <div className={`flex items-center justify-between gap-2.5 flex-wrap mb-3 px-2.5 sm:px-3 py-2 rounded-[4px] border ${ui.surface} ${ui.border}`}>
              <div className={`w-full lg:w-auto flex overflow-x-auto scrollbar-none rounded-[4px] border ${ui.subtle} ${ui.border}`}>
                {[
                  { id: 'tree', label: '1. Struktur Assembly', icon: Folder },
                  { id: 'lineage', label: '2. Alur Versi (Tali)', icon: GitBranch },
                  { id: 'table', label: '3. Tabel Tracker', icon: TableIcon }
                ].map((s, i) => {
                  const Icon = s.icon;
                  const active = activeSubTab === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setActiveSubTab(s.id)}
                      className={`shrink-0 px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-[12px] inline-flex items-center gap-1.5 whitespace-nowrap transition ${i > 0 ? `border-l ${ui.border}` : ''} ${active ? `${ui.surface} ${ui.accentText} font-semibold` : `${ui.textSec} font-medium`
                        }`}
                    >
                      <Icon size={13} />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="w-full lg:w-auto flex items-center gap-2 flex-wrap">
                <div className="relative w-full sm:w-56">
                  <Search size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textMuted}`} />
                  <input
                    type="text"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder="Cari part, assembly, desainer..."
                    className={`w-full pl-8 pr-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                  />
                </div>
                <div className={`w-full sm:w-auto flex overflow-x-auto scrollbar-none rounded-[4px] border ${ui.subtle} ${ui.border}`}>
                  {['ALL', ...VARIANT_OPTIONS].map((v, i) => (
                    <button
                      key={v}
                      onClick={() => setVariantFilter(v)}
                      className={`flex-1 sm:flex-initial shrink-0 px-3 sm:px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-[11px] font-mono whitespace-nowrap transition ${i > 0 ? `border-l ${ui.border}` : ''} ${variantFilter === v ? `${ui.surface} ${ui.accentText} font-semibold` : ui.textSec
                        }`}
                    >
                      {v === 'ALL' ? 'Semua' : v}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* VIEW 1A: STRUKTUR ASSEMBLY (SPLIT PANE) */}
            {activeSubTab === 'tree' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                {/* Left Pane: Tree Explorer (7 cols) */}
                <div className={`lg:col-span-7 rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
                  <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 flex-wrap ${ui.subtle} ${ui.border}`}>
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider">
                      <Folder size={14} />
                      <span>Hierarki <span className="font-mono">R-SCUAD-BASE-DESIGN/{activeYear}</span></span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] font-semibold ${ui.subtle} ${ui.border} ${ui.textSec}`}>
                        {treeSource}
                      </span>
                      <button
                        onClick={() => ghScanRepo()}
                        disabled={syncingTree}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btn}`}
                        title="Sinkronkan ulang struktur folder dari GitHub"
                      >
                        <RefreshCw size={11} className={syncingTree ? 'animate-spin' : ''} />
                        <span>{syncingTree ? 'Menyinkronkan...' : 'Sync Folder'}</span>
                      </button>
                      <button
                        onClick={() => {
                          const all = {};
                          flatNodes.forEach(n => { if (n.children?.length) all[n.id] = true; });
                          setExpanded(all);
                        }}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
                      >
                        Expand All
                      </button>
                      <button
                        onClick={() => setExpanded({ [activeYear]: true })}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-[4px] border ${ui.btn}`}
                      >
                        Collapse All
                      </button>
                    </div>
                  </div>
                  <div className="p-3 max-h-[calc(100vh-215px)] min-h-[460px] overflow-auto">
                    <TreeNodeView
                      node={activeTree}
                      quickSearch={quickSearch.trim().toLowerCase()}
                      variantFilter={variantFilter}
                      expanded={expanded}
                      selectedNodeId={selectedNodeId}
                      yearDesigns={yearDesigns}
                      onToggle={(id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }))}
                      onSelect={setSelectedNodeId}
                      isDark={isDark}
                      ui={ui}
                    />
                  </div>
                </div>

                {/* Right Pane: Inspector Properti CAD (5 cols) */}
                <div className={`lg:col-span-5 lg:sticky lg:top-[68px] rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
                  <InspectorPanel
                    node={nodeMap[selectedNodeId] || flatNodes[0]}
                    yearDesigns={yearDesigns}
                    isArchived={isReadOnly}
                    ghConfig={ghConfig}
                    isDark={isDark}
                    ui={ui}
                    onAddHere={(preset) => setDesignModal({ open: true, editId: null, preset })}
                    onEdit={(editId) => setDesignModal({ open: true, editId, preset: {} })}
                    onAutoFix={openAutoFix}
                    onJumpLineage={(fam) => { setSelectedLineageFamily(fam); setActiveSubTab('lineage'); }}
                    downloadingKey={downloadingKey}
                    onDownloadCad={downloadCadFileFromGithub}
                    onDownloadZip={downloadRepoZipFromGithub}
                  />
                </div>
              </div>
            )}

            {/* VIEW 1B: ALUR VERSI DESAIN (TALI SVG) */}
            {activeSubTab === 'lineage' && (
              <LineageGraphView
                yearDesigns={yearDesigns}
                families={families}
                selectedFamily={selectedLineageFamily}
                onSelectFamily={setSelectedLineageFamily}
                variantFilter={variantFilter}
                isArchived={isReadOnly}
                isDark={isDark}
                ui={ui}
                onAddVersion={(preset) => setDesignModal({ open: true, editId: null, preset })}
                onEdit={(editId) => setDesignModal({ open: true, editId, preset: {} })}
                onDelete={handleDeleteDesign}
              />
            )}

            {/* VIEW 1C: TABEL TRACKER */}
            {activeSubTab === 'table' && (
              <div className={`rounded-[4px] border overflow-hidden ${ui.surface} ${ui.border}`}>
                <div className={`flex items-center justify-between gap-2 flex-wrap px-3.5 py-2.5 border-b ${ui.subtle} ${ui.border}`}>
                  <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2 min-w-[260px]">
                    <select value={fltAssembly} onChange={(e) => setFltAssembly(e.target.value)} className={`px-2 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
                      <option value="ALL">Assembly: Semua</option>
                      {['ROOT', 'BODY', 'HAND', 'HEAD', 'LEG', 'URDF', 'ARCHIVE'].map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <select value={fltType} onChange={(e) => setFltType(e.target.value)} className={`px-2 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
                      <option value="ALL">Tipe: Semua</option>
                      <option value="SLDASM">.SLDASM</option>
                      <option value="SLDPRT">.SLDPRT</option>
                    </select>
                    <select value={fltStatus} onChange={(e) => setFltStatus(e.target.value)} className={`px-2 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
                      <option value="ALL">Status: Semua</option>
                      {['Draft', 'Review', 'Revisi', 'Approved', 'Manufaktur'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={fltDesigner} onChange={(e) => setFltDesigner(e.target.value)} className={`px-2 py-1.5 text-[12px] rounded-[4px] border outline-none ${ui.input}`}>
                      <option value="ALL">Desainer: Semua</option>
                      {Array.from(new Set([...appData.masterData.designers, ...yearDesigns.map(d => d.designer).filter(Boolean)])).map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        if (!ghLivePaths && !syncingTree) {
                          ghScanRepo({ silent: false });
                        }
                        setFltMissingGithub(prev => {
                          const next = !prev;
                          if (next) setFltReadyToPush(false);
                          return next;
                        });
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition ${
                        fltMissingGithub
                          ? (isDark ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-amber-100 border-amber-600 text-amber-900')
                          : ui.btn
                      }`}
                      title="Filter hanya item yang file CAD fisiknya belum ada di repo GitHub R-SCUAD-BASE-DESIGN"
                    >
                      <CloudOff size={13} />
                      <span>
                        Belum di GitHub{ghLivePaths ? ` (${missingGithubCount})` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFltReadyToPush(prev => {
                          const next = !prev;
                          if (next) setFltMissingGithub(false);
                          return next;
                        });
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition ${
                        fltReadyToPush
                          ? (isDark ? 'bg-green-500/20 border-green-500 text-green-300' : 'bg-green-100 border-green-600 text-green-800')
                          : ui.btn
                      }`}
                      title="Filter item hasil editan yang sudah sesuai repo GitHub & siap di-Push ke tracker_data.json"
                    >
                      <CheckCircle2 size={13} />
                      <span>Siap Push ({readyToPushCount})</span>
                    </button>
                    <button
                      onClick={handleExportExcel}
                      disabled={exportingExcel}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border disabled:opacity-55 ${ui.btnPrimary}`}
                      title="Ekspor 3 sheet rapi (.xlsx) untuk Excel & Google Sheets"
                    >
                      {exportingExcel ? <Loader2 size={13} className="animate-spin" /> : <FileSpreadsheet size={13} />}
                      <span>{exportingExcel ? 'Mengekspor...' : 'Ekspor Excel (.xlsx)'}</span>
                    </button>
                  </div>
                </div>

                <TrackerTableView
                  yearDesigns={yearDesigns}
                  variantFilter={variantFilter}
                  fltAssembly={fltAssembly}
                  fltType={fltType}
                  fltStatus={fltStatus}
                  fltDesigner={fltDesigner}
                  fltMissingGithub={fltMissingGithub}
                  fltReadyToPush={fltReadyToPush}
                  pendingPushIds={pendingPushIds}
                  ghLivePaths={ghLivePaths}
                  quickSearch={quickSearch.trim().toLowerCase()}
                  isArchived={isReadOnly}
                  isDark={isDark}
                  ui={ui}
                  onContinue={(d) => setDesignModal({
                    open: true, editId: null,
                    preset: { family: d.family, parentId: d.id, folderPath: d.folderPath, fileType: d.fileType, variant: d.variant }
                  })}
                  onEdit={(editId) => setDesignModal({ open: true, editId, preset: {} })}
                  onDelete={handleDeleteDesign}
                  onJumpLineage={(fam) => { setSelectedLineageFamily(fam); setActiveSubTab('lineage'); }}
                  downloadingKey={downloadingKey}
                  onDownloadCad={downloadCadFileFromGithub}
                />
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: DASHBOARD ================= */}
        {activeMainTab === 'dashboard' && (
          <Suspense fallback={<div className={`p-6 text-center text-[12px] ${ui.textSec}`}>Memuat Dashboard...</div>}>
            <DashboardView
              activeYear={activeYear}
              dashboardMetrics={dashboardMetrics}
              families={families}
              violations={violations}
              yearDesigns={yearDesigns}
              appData={appData}
              activeAsmPalette={activeAsmPalette}
              paletteState={paletteState}
              setPaletteState={setPaletteState}
              showPalettePopover={showPalettePopover}
              setShowPalettePopover={setShowPalettePopover}
              isArchived={isReadOnly}
              isDark={isDark}
              ui={ui}
              openAutoFix={openAutoFix}
              setBatchFixModal={setBatchFixModal}
              onJumpToLineage={(fam) => {
                setSelectedLineageFamily(fam);
                setActiveMainTab('tracker');
                setActiveSubTab('lineage');
              }}
              onFilterDesignerInTable={(designerName) => {
                setFltDesigner(designerName);
                setFltAssembly('ALL');
                setFltType('ALL');
                setFltStatus('ALL');
                setVariantFilter('ALL');
                setFltMissingGithub(false);
                setFltReadyToPush(false);
                setQuickSearch('');
                setActiveMainTab('tracker');
                setActiveSubTab('table');
              }}
              pushToast={pushToast}
            />
          </Suspense>
        )}

        {/* ================= TAB 3: PANDUAN & DATA DIPERLUKAN ================= */}
        {activeMainTab === 'guide' && (
          <Suspense fallback={<div className={`p-6 text-center text-[12px] ${ui.textSec}`}>Memuat Panduan...</div>}>
            <GuideView
              gen={gen}
              setGen={setGen}
              genOutput={genOutput}
              copyText={copyText}
              appData={appData}
              setAppData={setAppData}
              setActiveYear={setActiveYear}
              newDesignerInput={newDesignerInput}
              setNewDesignerInput={setNewDesignerInput}
              newMaterialInput={newMaterialInput}
              setNewMaterialInput={setNewMaterialInput}
              exportJSON={exportJSON}
              importJSON={importJSON}
              exportCSV={exportCSV}
              importCSV={importCSV}
              exportExcel={handleExportExcel}
              exportingExcel={exportingExcel}
              isArchived={isReadOnly}
              setConfirmState={setConfirmState}
              isDark={isDark}
              ui={ui}
              pushToast={pushToast}
            />
          </Suspense>
        )}
      </main>

      {/* ==================== MODALS ==================== */}
      {designModal.open && (
        <DesignFormModal
          editDesign={designModal.editId ? appData.designs.find(x => x.id === designModal.editId) : null}
          preset={designModal.preset}
          activeYear={activeYear}
          flatNodes={flatNodes}
          nodeMap={nodeMap}
          yearDesigns={yearDesigns}
          families={families}
          masterData={appData.masterData}
          isDark={isDark}
          ui={ui}
          onClose={() => setDesignModal({ open: false, editId: null, preset: {} })}
          onSave={handleSaveDesign}
        />
      )}

      {githubModalOpen && (
        <GithubSyncModal
          ghConfig={ghConfig}
          setGhConfig={setGhConfig}
          ghLogs={ghLogs}
          setGhLogs={setGhLogs}
          addGhLog={addGhLog}
          ghScanRepo={ghScanRepo}
          ghPullData={ghPullData}
          ghPushData={ghPushData}
          isViewerMode={isViewerMode}
          downloadingKey={downloadingKey}
          onDownloadZip={downloadRepoZipFromGithub}
          pushToast={pushToast}
          ui={ui}
          onClose={() => setGithubModalOpen(false)}
        />
      )}

      {newYearModalOpen && (
        <NewYearModal
          newYearVal={newYearVal}
          setNewYearVal={setNewYearVal}
          onCreate={createNewYear}
          onClose={() => setNewYearModalOpen(false)}
          ui={ui}
        />
      )}

      {confirmState.open && (
        <ConfirmModal
          confirmState={confirmState}
          onClose={() => setConfirmState({ open: false, title: '', msg: '', onConfirm: null })}
          ui={ui}
        />
      )}

      {autoFixModal.open && (
        <SingleAutoFixModal
          design={appData.designs.find(x => x.id === autoFixModal.designId)}
          autoFixModal={autoFixModal}
          setAutoFixModal={setAutoFixModal}
          onEditManual={(id) => {
            setAutoFixModal({ open: false, designId: null, newFileName: '', logAudit: true });
            setDesignModal({ open: true, editId: id, preset: {} });
          }}
          onApply={applySingleAutoFix}
          isDark={isDark}
          ui={ui}
        />
      )}

      {batchFixModal.open && (
        <BatchAutoFixModal
          violations={violations}
          batchFixModal={batchFixModal}
          setBatchFixModal={setBatchFixModal}
          onApply={applyBatchAutoFix}
          isDark={isDark}
          ui={ui}
        />
      )}

      {/* ==================== TOAST STACK ==================== */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-1.5 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`pointer-events-auto px-3 py-2 rounded-[4px] border border-l-[3px] shadow-lg text-[12px] font-medium flex items-center gap-2.5 ${ui.surface} ${ui.borderStrong} ${t.type === 'success' ? 'border-l-green-600' : t.type === 'error' ? 'border-l-red-600' : 'border-l-blue-600'
              }`}
          >
            <span>{t.msg}</span>
            {t.withUndo && lastUndoSnapshot && (
              <button
                onClick={() => {
                  handleUndoAutoFix();
                  setToasts(prev => prev.filter(x => x.id !== t.id));
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-[2px] border ${isDark ? 'border-blue-500 text-blue-400 bg-blue-500/15 hover:bg-blue-500 hover:text-white' : 'border-blue-700 text-blue-700 bg-blue-50 hover:bg-blue-700 hover:text-white'
                  }`}
              >
                <Undo2 size={11} /> Batalkan (Undo)
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
