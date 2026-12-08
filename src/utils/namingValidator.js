export function validateNaming(fileName, fileType, folderPath, isCommercial) {
  const errors = [];
  const name = (fileName || '').trim();
  if (!name) return { valid: false, errors: ['Nama file wajib diisi.'] };

  const expectedExt = fileType === 'SLDASM' ? '.SLDASM' : '.SLDPRT';
  if (!name.toUpperCase().endsWith(expectedExt)) {
    errors.push(`Ekstensi harus ${expectedExt}.`);
  }
  if (/\s/.test(name)) {
    errors.push('Dilarang menggunakan spasi pada nama file.');
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(name)) {
    errors.push('Karakter ilegal terdeteksi. Hanya A-Z, 0-9, _, -, dan titik ekstensi yang diizinkan.');
  }
  if (!isCommercial) {
    const stem = name.replace(/\.(SLDPRT|SLDASM)$/i, '');
    if (stem !== stem.toUpperCase()) {
      errors.push('Wajib menggunakan UPPER_SNAKE_CASE.');
    }
    if (/(^|[_-])V\d*$/i.test(stem) || /_V\d+(_|$)/i.test(stem)) {
      errors.push('Dilarang menulis _V / _V1 di nama file. Simpan versi di folder V1/, V2/ saja.');
    }
    if (fileType === 'SLDASM' && !stem.toUpperCase().endsWith('ASSEMBLY')) {
      errors.push('File .SLDASM wajib diakhiri _ASSEMBLY.SLDASM.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function computeAutoFix(d) {
  const ext = d.fileType === 'SLDASM' ? '.SLDASM' : '.SLDPRT';
  let stem = (d.fileName || '').trim().replace(/\.(SLDPRT|SLDASM)$/i, '');
  let detectedVer = (d.versionFolder || '').trim().toUpperCase();

  const verMatch = stem.match(/(?:^|[_-])(V\d+)(?:$|[_-])/i);
  if (verMatch) {
    detectedVer = verMatch[1].toUpperCase();
    stem = stem.replace(/(?:[_-])V\d+(?=$|[_-])/gi, '').replace(/^V\d+[_-]/i, '');
  } else {
    stem = stem.replace(/(?:[_-])V$/i, '');
  }

  if (!d.isCommercial) {
    stem = stem.toUpperCase().replace(/[^A-Z0-9_-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    if (!stem) stem = (d.family || 'PART').toUpperCase();
    if (d.fileType === 'SLDASM' && !stem.endsWith('ASSEMBLY')) {
      stem = `${stem}_ASSEMBLY`;
    }
  }

  if (!detectedVer) detectedVer = 'V1';
  const newFileName = `${stem}${ext}`;

  let newFolderPath = (d.folderPath || '').replace(/\/+$/, '');
  const isAsmPath = /\.(SLDASM|SLDPRT)$/i.test(newFolderPath);
  if (!isAsmPath && !newFolderPath.toUpperCase().endsWith(`/${detectedVer}`)) {
    newFolderPath = `${newFolderPath}/${detectedVer}`;
  }

  return {
    oldFileName: d.fileName,
    newFileName,
    oldFolderPath: d.folderPath,
    newFolderPath,
    oldVersionFolder: d.versionFolder || '',
    newVersionFolder: detectedVer
  };
}

export function addFolderNodeImmutable(tree, folderPath, assembly, variant) {
  if (!tree || !folderPath) return tree;
  const idx = folderPath.lastIndexOf('/');
  if (idx === -1) return tree;
  const parentPath = folderPath.slice(0, idx);
  const leafName = folderPath.slice(idx + 1);

  function cloneAndInsert(node) {
    if (node.id === parentPath) {
      const existing = node.children || [];
      if (existing.some(c => c.id === folderPath)) return node;
      return {
        ...node,
        children: [
          ...existing,
          {
            id: folderPath,
            name: `${leafName}/`,
            type: 'FOLDER',
            assembly: assembly || node.assembly || 'ROOT',
            variant: variant || node.variant || 'ALL',
            children: [],
            subtitle: ''
          }
        ]
      };
    }
    if (!node.children || !node.children.length) return node;
    let changed = false;
    const nextChildren = node.children.map(c => {
      const nc = cloneAndInsert(c);
      if (nc !== c) changed = true;
      return nc;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  return cloneAndInsert(tree);
}

// Base64 UTF-8 helpers for GitHub Contents API
export function toB64(str) {
  let bin = '';
  new TextEncoder().encode(str).forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
export function fromB64(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

export function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let bin = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

export function buildTreeFromGithubEntries(entries, year) {
  const Y = String(year || '2026');
  const prefix = `${Y}/`;
  const inferAssembly = (p) => {
    const segs = p.split('/');
    if (segs[1] === 'COMPONENT' && segs[2]) return segs[2].toUpperCase();
    if (segs[1] === 'URDF') return 'URDF';
    if (segs[1] === 'ARCHIVE') return 'ARCHIVE';
    if (segs[1] === 'DESIGN_KEEPER') return 'DESIGN_KEEPER';
    return 'ROOT';
  };
  const inferVariant = (p) => {
    const upper = p.toUpperCase();
    if (upper.includes('/KEEPER') || upper.includes('_KEEPER')) return 'BASE-ROBOT-KEEPER';
    if (upper.includes('/DEFAULT') || upper.endsWith('/ROBOT_ASSEMBLY.SLDASM')) return 'BASE-ROBOT';
    return 'ALL';
  };

  const root = {
    id: Y,
    name: `${Y}/`,
    type: 'ROOT_FOLDER',
    assembly: 'ROOT',
    variant: 'ALL',
    children: [],
    subtitle: ''
  };
  const map = { [Y]: root };

  const ensureFolder = (folderPath) => {
    if (map[folderPath]) return map[folderPath];
    const parts = folderPath.split('/');
    const parentPath = parts.slice(0, -1).join('/');
    const parent = ensureFolder(parentPath);
    const segName = parts[parts.length - 1];
    const node = {
      id: folderPath,
      name: `${segName}/`,
      type: 'FOLDER',
      assembly: inferAssembly(folderPath),
      variant: inferVariant(folderPath),
      children: [],
      subtitle: ''
    };
    map[folderPath] = node;
    parent.children.push(node);
    return node;
  };

  const relevant = (entries || []).filter(item => {
    if (!item?.path || !item.path.startsWith(prefix)) return false;
    const baseName = item.path.split('/').pop() || '';
    if (baseName.startsWith('~$') || baseName.startsWith('.')) return false;
    if (item.type === 'tree') return true;
    return item.type === 'blob' && /\.SLDASM$/i.test(baseName);
  });

  if (relevant.length === 0) return null;

  relevant.forEach(item => {
    if (item.type === 'tree') {
      ensureFolder(item.path);
    } else {
      const parts = item.path.split('/');
      const parentPath = parts.slice(0, -1).join('/');
      const parent = ensureFolder(parentPath);
      const fileName = parts[parts.length - 1];
      if (!map[item.path]) {
        const variant = inferVariant(item.path);
        const node = {
          id: item.path,
          name: fileName,
          type: 'ASSEMBLY',
          assembly: inferAssembly(item.path),
          variant,
          children: [],
          subtitle: variant !== 'ALL' ? variant : ''
        };
        map[item.path] = node;
        parent.children.push(node);
      }
    }
  });

  const sortChildren = (node) => {
    if (!node.children?.length) return;
    node.children.sort((a, b) => {
      if (a.type === 'ASSEMBLY' && b.type !== 'ASSEMBLY') return -1;
      if (a.type !== 'ASSEMBLY' && b.type === 'ASSEMBLY') return 1;
      return a.name.localeCompare(b.name);
    });
    node.children.forEach(sortChildren);
  };
  sortChildren(root);

  return root;
}

