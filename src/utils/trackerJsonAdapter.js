import { buildTreeForYear } from '../data/seed2026';

const VALID_STATUSES = new Set([
  'Draft',
  'In Progress',
  'Review',
  'Revisi',
  'Approved',
  'Manufaktur'
]);

function inferSubsystemFromPath(fullRepoPath) {
  const segs = fullRepoPath.split('/');
  if (segs[1] === 'COMPONENT' && segs[2]) return segs[2].toUpperCase();
  if (segs[1] === 'URDF') return 'URDF';
  if (segs[1] === 'ARCHIVE') return 'ARCHIVE';
  if (segs[1] === 'DESIGN_KEEPER') return 'DESIGN_KEEPER';
  return 'ROOT';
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
  return /^(MX-|HN\d|FR\d|MF\d|NUC\d|LOGITECH|JETSON_XAVIER|THRUST_WASHER)/i.test(fileName);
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

    const normalized = {
      years,
      archivedYears: Array.isArray(parsed.archivedYears) ? parsed.archivedYears : [],
      treesByYear,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      masterData: parsed.masterData || fallbackData?.masterData || { designers: [], materials: [] },
      designs: parsed.designs
    };

    return {
      appData: normalized,
      sourceFormat: 'plm',
      count: parsed.designs.length
    };
  }

  // Case B: Base-Design components format (components array)
  if (Array.isArray(parsed.components)) {
    const year = String(parsed.year || activeYear || '2026');
    const defaultDate = parsed.updated_at || new Date().toISOString().split('T')[0];
    const picSet = new Set(fallbackData?.masterData?.designers || []);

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
      const variant = /KEEPER|BOTIS/i.test(fullRepoPath) ? 'BASE-ROBOT-KEEPER' : 'BASE-ROBOT';
      const versionFolder = detectVersionFolder(fullRepoPath);
      const family = fileName.replace(/\.(SLDPRT|SLDASM)$/i, '');
      const isCommercial = isCommercialComponent(fullRepoPath, fileName);
      const rawStatus = String(comp?.status || '').trim();
      const status = VALID_STATUSES.has(rawStatus) ? rawStatus : 'In Progress';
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
        designer: rawPic || 'Tim Mekanik',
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
      pic: d?.designer === 'Tim Mekanik' ? '' : (d?.designer || ''),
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
