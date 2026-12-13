import { buildTreeForYear, COTS_DESIGNER, DEFAULT_DESIGNER, normalizeVariant } from '../data/seed2026';
import { isCommercialWhitelist } from './namingValidator';

const VALID_STATUSES = new Set([
  'Draft',
  'In Progress',
  'Review',
  'Revisi',
  'Approved',
  'Manufaktur'
]);

const LEGACY_SEED_IDS = new Set([
  'd-01', 'd-02', 'd-03', 'd-04', 'd-05', 'd-06',
  'd-07', 'd-08', 'd-09', 'd-10', 'd-11', 'd-12'
]);

const LEGACY_SEED_DESIGNERS = new Set([
  'Rafi Pratama',
  'Dimas Saputra',
  'Nadia Kusuma',
  'Bagas Wijaya'
]);

export function stripLegacySeedItems(data) {
  if (!data || typeof data !== 'object') return data;
  const rawDesigns = Array.isArray(data.designs) ? data.designs : [];
  const cleanedDesigns = rawDesigns
    .filter(d => {
      if (LEGACY_SEED_IDS.has(d?.id)) return false;
      if (d?.fileName === 'COVER_HEAD_V1.SLDPRT' && String(d?.notes || '').includes('contoh pelanggaran penamaan')) {
        return false;
      }
      return true;
    })
    .map(d => (LEGACY_SEED_IDS.has(d?.parentId) ? { ...d, parentId: null } : d));

  const activeDesigners = new Set(cleanedDesigns.map(d => d?.designer).filter(Boolean));
  const rawDesigners = Array.isArray(data?.masterData?.designers) ? data.masterData.designers : [];
  const cleanedDesigners = rawDesigners.filter(
    name => !LEGACY_SEED_DESIGNERS.has(name) || activeDesigners.has(name)
  );
  if (cleanedDesigners.length === 0) cleanedDesigners.push(DEFAULT_DESIGNER);

  return {
    ...data,
    designs: cleanedDesigns,
    masterData: {
      ...(data.masterData || { materials: ['Komponen Komersial'] }),
      designers: cleanedDesigners
    }
  };
}

function inferSubsystemFromPath(fullRepoPath) {
  const segs = fullRepoPath.split('/');
  if (segs[1] === 'COMPONENT' && segs[2]) return segs[2].toUpperCase();
  if (segs[1] === 'URDF') return 'URDF';
  if (segs[1] === 'ARCHIVE') return 'ARCHIVE';
  if (segs[1] === 'DESIGN_KEEPER') return 'DESIGN_KEEPER';
  return 'ROOT';
}

function inferVariantFromPath(fullPath) {
  const upper = String(fullPath || '').toUpperCase();
  if (upper.includes('/URDF') || upper.includes('_URDF')) return 'URDF';
  if (upper.includes('/BALANCE') || upper.includes('_BALANCE')) return 'BALANCE';
  if (upper.includes('/KEEPER') || upper.includes('_KEEPER') || upper.includes('BOTIS')) return 'KEEPER';
  return 'BASE-ROBOT';
}

function isCommercialComponent(fullPath, fileName) {
  const upperPath = fullPath.toUpperCase();
  if (
    upperPath.includes('/SERVO/') ||
    upperPath.includes('/CAMERA/') ||
    upperPath.includes('/INTEL_NUC/') ||
    upperPath.includes('/JETSON/')
  ) {
    return true;
  }
  return isCommercialWhitelist(fileName, false);
}

function detectVersionFolder(fullPath) {
  const segs = fullPath.split('/');
  for (let i = segs.length - 1; i >= 0; i -= 1) {
    if (/^V\d+$/i.test(segs[i])) {
      return segs[i].toUpperCase();
    }
  }
  return 'V1';
}

export function parseTrackerJson(parsed, { activeYear = '2026', fallbackData = null } = {}) {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format JSON tidak valid.');
  }

  const fallbackYear = String(activeYear || '2026');

  // Case A: Native PLM format (designs array)
  if (Array.isArray(parsed.designs)) {
    const years = Array.isArray(parsed.years) && parsed.years.length
      ? parsed.years.map(String)
      : (fallbackData?.years?.length ? fallbackData.years : [fallbackYear]);
    const treesByYear = parsed.treesByYear && Object.keys(parsed.treesByYear).length
      ? parsed.treesByYear
      : (fallbackData?.treesByYear && Object.keys(fallbackData.treesByYear).length
        ? fallbackData.treesByYear
        : { [years[0]]: buildTreeForYear(years[0]) });

    const baseMaster = parsed.masterData || fallbackData?.masterData || { designers: [], materials: [] };
    const designerList = Array.isArray(baseMaster.designers) ? [...baseMaster.designers] : [];
    if (!designerList.includes(DEFAULT_DESIGNER)) designerList.unshift(DEFAULT_DESIGNER);
    if (!designerList.includes(COTS_DESIGNER)) designerList.push(COTS_DESIGNER);

    const cleaned = stripLegacySeedItems({
      years,
      archivedYears: Array.isArray(parsed.archivedYears) ? parsed.archivedYears : [],
      treesByYear,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      masterData: { ...baseMaster, designers: designerList },
      designs: parsed.designs
    });

    return {
      appData: cleaned,
      sourceFormat: 'plm',
      count: cleaned.designs.length
    };
  }

  // Case B: Base-Design components format (components array)
  if (Array.isArray(parsed.components)) {
    const year = String(parsed.year || activeYear || '2026');
    const defaultDate = parsed.updated_at || new Date().toISOString().split('T')[0];
    const picSet = new Set([DEFAULT_DESIGNER, ...(fallbackData?.masterData?.designers || [])]);
    picSet.add(COTS_DESIGNER);

    const convertedDesigns = parsed.components.map((comp, idx) => {
      const cleanRel = String(comp?.path || comp?.name || '').replace(/^\/+|\/+$/g, '');
      const fullRepoPath = cleanRel.startsWith(`${year}/`) ? cleanRel : `${year}/${cleanRel}`;
      const fileName = String(comp?.name || fullRepoPath.split('/').pop() || '').trim();
      const isAsm = String(comp?.type || '').toLowerCase() === 'assembly' || /\.SLDASM$/i.test(fileName);
      const fileType = isAsm ? 'SLDASM' : 'SLDPRT';

      const lastSlash = fullRepoPath.lastIndexOf('/');
      const folderPath = isAsm
        ? fullRepoPath
        : (lastSlash >= 0 ? fullRepoPath.slice(0, lastSlash) : year);

      const rawSub = String(comp?.subsystem || '').trim().toUpperCase();
      const assembly = rawSub || inferSubsystemFromPath(fullRepoPath);
      const variant = inferVariantFromPath(fullRepoPath);
      const versionFolder = detectVersionFolder(fullRepoPath);
      const family = fileName.replace(/\.(SLDPRT|SLDASM)$/i, '');
      const isCommercial = isCommercialComponent(fullRepoPath, fileName);
      const rawStatus = String(comp?.status || '').trim();
      const status = isCommercial && (!rawStatus || rawStatus === 'In Progress')
        ? 'Approved'
        : (VALID_STATUSES.has(rawStatus) ? rawStatus : 'In Progress');
      const rawPic = String(comp?.pic || '').trim();
      if (rawPic) picSet.add(rawPic);

      return {
        id: `comp-${year}-${String(idx + 1).padStart(3, '0')}`,
        year,
        assembly,
        folderPath,
        versionFolder,
        fileType,
        variant,
        family,
        fileName,
        parentId: null,
        designer: rawPic || (isCommercial ? COTS_DESIGNER : DEFAULT_DESIGNER),
        date: defaultDate,
        material: isCommercial ? 'Komponen Komersial' : '',
        status,
        isCommercial,
        hasStep: false,
        hasDxf: false,
        reason: '',
        notes: String(comp?.notes || '').trim()
      };
    });

    const prevYears = Array.isArray(fallbackData?.years) ? fallbackData.years.map(String) : ['2026'];
    const years = prevYears.includes(year) ? prevYears : [...prevYears, year];
    const prevTrees = fallbackData?.treesByYear || {};
    const treesByYear = {
      ...prevTrees,
      [year]: prevTrees[year] || buildTreeForYear(year)
    };
    const otherYearDesigns = Array.isArray(fallbackData?.designs)
      ? fallbackData.designs.filter(d => String(d.year || '2026') !== year)
      : [];

    const merged = {
      years,
      archivedYears: Array.isArray(fallbackData?.archivedYears) ? fallbackData.archivedYears : [],
      treesByYear,
      auditLogs: Array.isArray(fallbackData?.auditLogs) ? fallbackData.auditLogs : [],
      masterData: {
        designers: Array.from(picSet),
        materials: fallbackData?.masterData?.materials || []
      },
      designs: [...otherYearDesigns, ...convertedDesigns]
    };

    return {
      appData: merged,
      sourceFormat: 'components',
      count: convertedDesigns.length
    };
  }

  throw new Error('Format JSON tidak valid (tidak ditemukan array designs atau components).');
}

export function serializeTrackerJson(appData, activeYear = '2026') {
  const year = String(activeYear || appData?.years?.[0] || '2026');
  const allDesigns = Array.isArray(appData?.designs) ? appData.designs : [];
  const yearDesigns = allDesigns.filter(d => String(d?.year || '2026') === year);

  let assemblies = 0;
  let parts = 0;

  const components = yearDesigns.map((d) => {
    const rawFolder = String(d?.folderPath || '').replace(/^\/+|\/+$/g, '');
    const fileName = String(d?.fileName || '').trim();
    const fullPath = /\.(SLDASM|SLDPRT)$/i.test(rawFolder)
      ? rawFolder
      : (rawFolder ? `${rawFolder}/${fileName}` : fileName);
    const relPath = fullPath.startsWith(`${year}/`) ? fullPath.slice(year.length + 1) : fullPath;
    const isAsm = d?.fileType === 'SLDASM' || /\.SLDASM$/i.test(fileName);

    if (isAsm) assemblies += 1;
    else parts += 1;

    return {
      name: fileName,
      path: relPath,
      type: isAsm ? 'assembly' : 'part',
      subsystem: d?.assembly || 'ROOT',
      status: d?.status || 'In Progress',
      pic: (d?.designer === DEFAULT_DESIGNER || d?.designer === 'Tim Mekanik') ? '' : (d?.designer || ''),
      notes: d?.notes || ''
    };
  });

  return {
    year,
    updated_at: new Date().toISOString().split('T')[0],
    summary: {
      total_cad_files: components.length,
      assemblies,
      parts
    },
    components,
    years: appData?.years || [year],
    archivedYears: appData?.archivedYears || [],
    treesByYear: appData?.treesByYear || {},
    auditLogs: appData?.auditLogs || [],
    masterData: appData?.masterData || { designers: [], materials: [] },
    designs: allDesigns
  };
}

function getDesignRepoPath(d) {
  const rawFolder = String(d?.folderPath || '').replace(/^\/+|\/+$/g, '');
  const fileName = String(d?.fileName || '').trim();
  return /\.(SLDASM|SLDPRT)$/i.test(rawFolder)
    ? rawFolder
    : (rawFolder ? `${rawFolder}/${fileName}` : fileName);
}

function isDefaultStatusVal(d) {
  return !d?.status || d.status === 'In Progress' || (d?.isCommercial && d.status === 'Approved');
}

function isDefaultDesignerVal(d) {
  return (
    !d?.designer ||
    d.designer === DEFAULT_DESIGNER ||
    d.designer === 'Tim Mekanik' ||
    d.designer === COTS_DESIGNER
  );
}

function mergeMetadataIntoLive(liveItem, srcItem) {
  const nextDesigner = isDefaultDesignerVal(liveItem) && !isDefaultDesignerVal(srcItem)
    ? srcItem.designer
    : (liveItem.designer || srcItem.designer || DEFAULT_DESIGNER);
  const nextStatus = isDefaultStatusVal(liveItem) && !isDefaultStatusVal(srcItem)
    ? srcItem.status
    : (liveItem.status || srcItem.status || 'In Progress');
  const nextDate = isDefaultStatusVal(liveItem) && isDefaultDesignerVal(liveItem) && srcItem.date
    ? srcItem.date
    : (liveItem.date || srcItem.date);

  return {
    ...liveItem,
    designer: nextDesigner,
    status: nextStatus,
    date: nextDate,
    material: liveItem.material || srcItem.material || '',
    hasStep: Boolean(liveItem.hasStep || srcItem.hasStep),
    hasDxf: Boolean(liveItem.hasDxf || srcItem.hasDxf),
    isCommercial: Boolean(liveItem.isCommercial || srcItem.isCommercial),
    reason: String(liveItem.reason || '').trim() || String(srcItem.reason || '').trim(),
    notes: String(liveItem.notes || '').trim() || String(srcItem.notes || '').trim(),
    parentId: liveItem.parentId ?? srcItem.parentId ?? null
  };
}

function buildLiveEntryDesign(entry, year, today, stepKeys, dxfKeys, existingIds) {
  const fileName = entry.path.split('/').pop() || '';
  const isAsm = /\.SLDASM$/i.test(fileName);
  const lastSlash = entry.path.lastIndexOf('/');
  const folderPath = isAsm
    ? entry.path
    : (lastSlash >= 0 ? entry.path.slice(0, lastSlash) : year);
  const assembly = inferSubsystemFromPath(entry.path);
  const variant = inferVariantFromPath(entry.path);
  const versionFolder = detectVersionFolder(entry.path);
  const family = fileName.replace(/\.(SLDPRT|SLDASM)$/i, '');
  const isCommercial = isCommercialComponent(entry.path, fileName);
  const stemKey = entry.path.replace(/\.(SLDPRT|SLDASM)$/i, '').toUpperCase();

  const slug = entry.path.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let candidateId = `gh-${year}-${slug}`;
  let suffix = 1;
  while (existingIds.has(candidateId)) {
    suffix += 1;
    candidateId = `gh-${year}-${slug}-${suffix}`;
  }
  existingIds.add(candidateId);

  return {
    id: candidateId,
    year,
    assembly,
    folderPath,
    versionFolder,
    fileType: isAsm ? 'SLDASM' : 'SLDPRT',
    variant,
    family,
    fileName,
    parentId: null,
    designer: isCommercial ? COTS_DESIGNER : DEFAULT_DESIGNER,
    date: today,
    material: isCommercial ? 'Komponen Komersial' : '',
    status: isCommercial ? 'Approved' : 'In Progress',
    isCommercial,
    hasStep: stepKeys.has(stemKey),
    hasDxf: dxfKeys.has(stemKey),
    reason: '',
    notes: ''
  };
}

function pickBestCandidate(candidates, missing, getMeta) {
  if (candidates.length <= 1) return candidates[0];
  const mVar = normalizeVariant(missing?.variant);
  const mAsm = String(missing?.assembly || '').toUpperCase();
  let best = candidates[0];
  let bestScore = -1;
  for (const cand of candidates) {
    const meta = getMeta(cand);
    let score = 0;
    if (normalizeVariant(meta.variant) === mVar) score += 2;
    if (String(meta.assembly || '').toUpperCase() === mAsm) score += 1;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

export function syncDesignsWithGithubTree(existingDesigns, treeEntries, activeYear = '2026') {
  const safeDesigns = Array.isArray(existingDesigns) ? existingDesigns : [];
  const year = String(activeYear || '2026');
  const prefix = `${year}/`;
  const today = new Date().toISOString().split('T')[0];

  const cadEntries = [];
  const stepKeys = new Set();
  const dxfKeys = new Set();

  (treeEntries || []).forEach((item) => {
    if (!item?.path || item.type !== 'blob' || !item.path.startsWith(prefix)) return;
    const baseName = item.path.split('/').pop() || '';
    if (!baseName || baseName.startsWith('~$') || baseName.startsWith('.')) return;

    if (/\.(SLDPRT|SLDASM)$/i.test(baseName)) {
      cadEntries.push(item);
    } else if (/\.(STEP|STP)$/i.test(baseName)) {
      stepKeys.add(item.path.replace(/\.(STEP|STP)$/i, '').toUpperCase());
    } else if (/\.DXF$/i.test(baseName)) {
      dxfKeys.add(item.path.replace(/\.DXF$/i, '').toUpperCase());
    }
  });

  if (cadEntries.length === 0) {
    return {
      designs: safeDesigns,
      stats: { totalCad: 0, added: 0, removed: 0, merged: 0, keptMissing: 0, updatedOutputs: 0 }
    };
  }

  const livePathMap = new Map();
  cadEntries.forEach((entry) => {
    livePathMap.set(entry.path.toUpperCase(), entry);
  });

  const otherYearDesigns = [];
  const yearDesigns = [];
  safeDesigns.forEach((d) => {
    if (String(d?.year || '2026') === year) yearDesigns.push(d);
    else otherYearDesigns.push(d);
  });

  const liveByPath = new Map();
  const missingDesigns = [];
  let removed = 0;
  let merged = 0;
  let keptMissing = 0;
  let updatedOutputs = 0;

  // Pass 1: Match exact paths & deduplicate exact-path duplicates
  yearDesigns.forEach((d) => {
    const fullPath = getDesignRepoPath(d);
    const pathKey = fullPath.toUpperCase();

    if (livePathMap.has(pathKey)) {
      const stemKey = fullPath.replace(/\.(SLDPRT|SLDASM)$/i, '').toUpperCase();
      const nextHasStep = Boolean(d.hasStep || stepKeys.has(stemKey));
      const nextHasDxf = Boolean(d.hasDxf || dxfKeys.has(stemKey));
      if (nextHasStep !== Boolean(d.hasStep) || nextHasDxf !== Boolean(d.hasDxf)) {
        updatedOutputs += 1;
      }
      const nextItem = { ...d, hasStep: nextHasStep, hasDxf: nextHasDxf };
      if (liveByPath.has(pathKey)) {
        liveByPath.set(pathKey, mergeMetadataIntoLive(liveByPath.get(pathKey), nextItem));
        removed += 1;
        merged += 1;
      } else {
        liveByPath.set(pathKey, nextItem);
      }
      return;
    }

    missingDesigns.push(d);
  });

  // Pass 2: Match missing-path entries to live repo files sharing exact fileName
  const liveByFileName = new Map();
  liveByPath.forEach((design, pathKey) => {
    const fnKey = String(design?.fileName || '').trim().toUpperCase();
    if (!fnKey) return;
    if (!liveByFileName.has(fnKey)) liveByFileName.set(fnKey, []);
    liveByFileName.get(fnKey).push(pathKey);
  });

  const unmatchedEntriesByFileName = new Map();
  cadEntries.forEach((entry) => {
    const pathKey = entry.path.toUpperCase();
    if (liveByPath.has(pathKey)) return;
    const fnKey = (entry.path.split('/').pop() || '').trim().toUpperCase();
    if (!fnKey) return;
    if (!unmatchedEntriesByFileName.has(fnKey)) unmatchedEntriesByFileName.set(fnKey, []);
    unmatchedEntriesByFileName.get(fnKey).push(entry);
  });

  const existingIds = new Set(safeDesigns.map(d => d?.id).filter(Boolean));
  const keptMissingDesigns = [];

  missingDesigns.forEach((m) => {
    const fnKey = String(m?.fileName || '').trim().toUpperCase();
    const liveCandidates = fnKey ? (liveByFileName.get(fnKey) || []) : [];

    if (liveCandidates.length > 0) {
      const targetKey = pickBestCandidate(liveCandidates, m, (pk) => liveByPath.get(pk) || {});
      liveByPath.set(targetKey, mergeMetadataIntoLive(liveByPath.get(targetKey), m));
      removed += 1;
      merged += 1;
      return;
    }

    const unmatchedCandidates = fnKey ? (unmatchedEntriesByFileName.get(fnKey) || []) : [];
    if (unmatchedCandidates.length > 0) {
      const targetEntry = pickBestCandidate(unmatchedCandidates, m, (e) => ({
        variant: inferVariantFromPath(e.path),
        assembly: inferSubsystemFromPath(e.path)
      }));
      const idxToRemove = unmatchedCandidates.indexOf(targetEntry);
      if (idxToRemove >= 0) unmatchedCandidates.splice(idxToRemove, 1);

      const liveDesign = buildLiveEntryDesign(targetEntry, year, today, stepKeys, dxfKeys, existingIds);
      const relocated = mergeMetadataIntoLive(liveDesign, m);
      const targetKey = targetEntry.path.toUpperCase();
      liveByPath.set(targetKey, relocated);
      if (!liveByFileName.has(fnKey)) liveByFileName.set(fnKey, []);
      liveByFileName.get(fnKey).push(targetKey);
      merged += 1;
      return;
    }

    const isAutoId = /^(comp|gh)-/i.test(String(m?.id || ''));
    const isDefaultMeta =
      isDefaultStatusVal(m) &&
      isDefaultDesignerVal(m) &&
      !String(m?.notes || '').trim() &&
      !String(m?.reason || '').trim() &&
      !m?.parentId;

    if (isAutoId && isDefaultMeta) {
      removed += 1;
    } else {
      keptMissing += 1;
      keptMissingDesigns.push(m);
    }
  });

  // Pass 3: Add any remaining new files from GitHub repo
  const addedDesigns = [];
  let added = 0;

  cadEntries.forEach((entry) => {
    const pathKey = entry.path.toUpperCase();
    if (liveByPath.has(pathKey)) return;
    added += 1;
    const created = buildLiveEntryDesign(entry, year, today, stepKeys, dxfKeys, existingIds);
    liveByPath.set(pathKey, created);
    addedDesigns.push(created);
  });

  const orderedLiveDesigns = [];
  cadEntries.forEach((entry) => {
    const item = liveByPath.get(entry.path.toUpperCase());
    if (item && !addedDesigns.includes(item)) {
      orderedLiveDesigns.push(item);
    }
  });

  return {
    designs: [...otherYearDesigns, ...orderedLiveDesigns, ...keptMissingDesigns, ...addedDesigns],
    stats: {
      totalCad: cadEntries.length,
      added,
      removed,
      merged,
      keptMissing,
      updatedOutputs
    }
  };
}
