export const THEME_KEY = 'rscuad_plm_theme_v1';
export const STORAGE_KEY = 'rscuad_plm_workstation_v2';
export const GH_KEY = 'rscuad_plm_gh_cfg_v2';
export const PALETTE_KEY = 'rscuad_plm_asm_palette_v1';
export const NAV_STATE_KEY = 'rscuad_plm_nav_v1';

export const COTS_DESIGNER = 'Pabrikan / COTS';
export const DEFAULT_DESIGNER = 'Tim Mekanik (Alumni)';

export const VARIANT_OPTIONS = ['BASE-ROBOT', 'KEEPER', 'BALANCE', 'URDF'];

export function normalizeVariant(v) {
  const upper = String(v || '').trim().toUpperCase();
  if (!upper || upper === 'DEFAULT' || upper === 'BASE-ROBOT') return 'BASE-ROBOT';
  if (upper === 'KEEPER' || upper === 'BASE-ROBOT-KEEPER') return 'KEEPER';
  if (upper === 'BALANCE' || upper === 'BASE-ROBOT-BALANCE') return 'BALANCE';
  if (upper === 'URDF') return 'URDF';
  if (upper === 'ALL') return 'ALL';
  return upper;
}

// Target repositori terkunci permanen ke Organization tim R-SCUAD
// agar pembagian role Read (Viewer / Non-Mekanik) vs Write (Tim Mekanik) efektif.
export const LOCKED_REPO = {
  owner: 'RSCUAD-TEAM',
  repo: 'R-SCUAD-BASE-DESIGN',
  branch: 'main',
  path: '2026/tracker_data.json'
};

export const ASM_PALETTES = {
  industrial: {
    name: 'Industrial Signal',
    light: { final: '#0F766E', review: '#1D4ED8', progress: '#D97706', draft: '#64748B' },
    dark:  { final: '#14B8A6', review: '#60A5FA', progress: '#F59E0B', draft: '#94A3B8' }
  },
  blueprint: {
    name: 'Blueprint CAD',
    light: { final: '#1E3A8A', review: '#0284C7', progress: '#C2410C', draft: '#71717A' },
    dark:  { final: '#3B82F6', review: '#38BDF8', progress: '#FB923C', draft: '#A1A1AA' }
  },
  okabe: {
    name: 'Okabe-Ito (Buta Warna)',
    light: { final: '#009E73', review: '#0072B2', progress: '#E69F00', draft: '#D55E00' },
    dark:  { final: '#009E73', review: '#56B4E9', progress: '#E69F00', draft: '#D55E00' }
  },
  monochrome: {
    name: 'Monokrom Grafit',
    light: { final: '#0F766E', review: '#334155', progress: '#64748B', draft: '#CBD5E1' },
    dark:  { final: '#14B8A6', review: '#94A3B8', progress: '#64748B', draft: '#334155' }
  }
};

export const ASCII_STRUCTURE_2026 = `R-SCUAD-BASE-DESIGN/
├── README.md                          ← Dokumentasi & aturan global tim
├── .gitignore                         ← Pengabaian file lock SolidWorks (~$*) & editor (.vscode/)
├── 2026/                              ← Desain tahun 2026
│   ├── README.md                      ← Dokumentasi & pohon file khusus tahun 2026
│   ├── tracker_data.json              ← Database metadata tracker progres desain CAD
│   ├── ROBOT_ASSEMBLY.SLDASM          ← Assembly induk manufaktur/produksi
│   ├── ROBOT_KEEPER_ASSEMBLY.SLDASM   ← Assembly induk varian Keeper
│   ├── ARCHIVE/                       ← Arsip assembly/part lama (pengganti suffix _OLD)
│   ├── COMPONENT/
│   │   ├── BODY/ (BODY_ASSEMBLY.SLDASM, BODY_KEEPER_ASSEMBLY.SLDASM, PART/...)
│   │   ├── HAND/ (DEFAULT/, KEEPER/, PART/...)
│   │   ├── HEAD/ (HEAD_ASSEMBLY.SLDASM, PART/...)
│   │   └── LEG/  (L_LEG_ASSEMBLY.SLDASM, R_LEG_ASSEMBLY.SLDASM, PART/...)
│   └── URDF/
│       ├── ROBOT_ASSEMBLY_URDF.SLDASM ← Assembly khusus sumber ekspor ROS / URDF
│       └── rscuad_model/              ← Package ROS / URDF (config/, launch/, meshes/, textures/, urdf/)
└── 2027/                              ← Tahun berikutnya: kloning struktur 2026/, dst.`;

// =============================================================================
// 2. STRUKTUR FOLDER 2026 & SEED DATA
// =============================================================================
export function buildTreeForYear(year) {
  const Y = String(year || '2026');
  const mk = (id, name, type, assembly, variant = 'ALL', children = [], subtitle = '') => ({
    id, name, type, assembly, variant, children, subtitle
  });

  return mk(Y, `${Y}/`, 'ROOT_FOLDER', 'ROOT', 'ALL', [
    mk(`${Y}/ROBOT_ASSEMBLY.SLDASM`, 'ROBOT_ASSEMBLY.SLDASM', 'ASSEMBLY', 'ROOT', 'BASE-ROBOT', [], 'BASE-ROBOT'),
    mk(`${Y}/ROBOT_KEEPER_ASSEMBLY.SLDASM`, 'ROBOT_KEEPER_ASSEMBLY.SLDASM', 'ASSEMBLY', 'ROOT', 'KEEPER', [], 'KEEPER'),
    mk(`${Y}/ARCHIVE`, 'ARCHIVE/', 'FOLDER', 'ARCHIVE', 'ALL'),
    mk(`${Y}/COMPONENT`, 'COMPONENT/', 'FOLDER', 'ROOT', 'ALL', [
      // BODY
      mk(`${Y}/COMPONENT/BODY`, 'BODY/', 'FOLDER', 'BODY', 'ALL', [
        mk(`${Y}/COMPONENT/BODY/BODY_ASSEMBLY.SLDASM`, 'BODY_ASSEMBLY.SLDASM', 'ASSEMBLY', 'BODY', 'ALL'),
        mk(`${Y}/COMPONENT/BODY/BODY_KEEPER_ASSEMBLY.SLDASM`, 'BODY_KEEPER_ASSEMBLY.SLDASM', 'ASSEMBLY', 'BODY', 'KEEPER'),
        mk(`${Y}/COMPONENT/BODY/PART`, 'PART/', 'FOLDER', 'BODY', 'ALL', [
          mk(`${Y}/COMPONENT/BODY/PART/BASE_BODY`, 'BASE_BODY/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/BASE_BODY/DEFAULT`, 'DEFAULT/', 'FOLDER', 'BODY', 'BASE-ROBOT'),
            mk(`${Y}/COMPONENT/BODY/PART/BASE_BODY/KEEPER`, 'KEEPER/', 'FOLDER', 'BODY', 'KEEPER')
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/BATTERY`, 'BATTERY/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/BATTERY/3S`, '3S/', 'FOLDER', 'BODY', 'ALL'),
            mk(`${Y}/COMPONENT/BODY/PART/BATTERY/4S`, '4S/', 'FOLDER', 'BODY', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/COVER_BODY`, 'COVER_BODY/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/COVER_BODY/DEFAULT`, 'DEFAULT/', 'FOLDER', 'BODY', 'BASE-ROBOT'),
            mk(`${Y}/COMPONENT/BODY/PART/COVER_BODY/KEEPER`, 'KEEPER/', 'FOLDER', 'BODY', 'KEEPER')
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/DAMPER`, 'DAMPER/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/DAMPER/BACK`, 'BACK/', 'FOLDER', 'BODY', 'ALL', [
              mk(`${Y}/COMPONENT/BODY/PART/DAMPER/BACK/LOWER`, 'LOWER/', 'FOLDER', 'BODY', 'ALL')
            ]),
            mk(`${Y}/COMPONENT/BODY/PART/DAMPER/FRONT`, 'FRONT/', 'FOLDER', 'BODY', 'ALL', [
              mk(`${Y}/COMPONENT/BODY/PART/DAMPER/FRONT/UPPER`, 'UPPER/', 'FOLDER', 'BODY', 'ALL')
            ])
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/HOLDER`, 'HOLDER/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/HOLDER/DEFAULT`, 'DEFAULT/', 'FOLDER', 'BODY', 'BASE-ROBOT'),
            mk(`${Y}/COMPONENT/BODY/PART/HOLDER/KEEPER`, 'KEEPER/', 'FOLDER', 'BODY', 'KEEPER')
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/HOLDING_BRACKET`, 'HOLDING_BRACKET/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/HOLDING_BRACKET/BACK`, 'BACK/', 'FOLDER', 'BODY', 'ALL'),
            mk(`${Y}/COMPONENT/BODY/PART/HOLDING_BRACKET/FRONT`, 'FRONT/', 'FOLDER', 'BODY', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/LOCK_COVER`, 'LOCK_COVER/', 'FOLDER', 'BODY', 'ALL'),
          mk(`${Y}/COMPONENT/BODY/PART/MARKER`, 'MARKER/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/MARKER/BACK`, 'BACK/', 'FOLDER', 'BODY', 'ALL'),
            mk(`${Y}/COMPONENT/BODY/PART/MARKER/FRONT`, 'FRONT/', 'FOLDER', 'BODY', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/MINI_PC`, 'MINI_PC/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/MINI_PC/COVER_JETSON`, 'COVER_JETSON/', 'FOLDER', 'BODY', 'BASE-ROBOT', [
              mk(`${Y}/COMPONENT/BODY/PART/MINI_PC/COVER_JETSON/JETSON`, 'JETSON/', 'FOLDER', 'BODY', 'BASE-ROBOT')
            ]),
            mk(`${Y}/COMPONENT/BODY/PART/MINI_PC/COVER_JETSON_BOTIS`, 'COVER_JETSON_BOTIS/', 'FOLDER', 'BODY', 'KEEPER', [
              mk(`${Y}/COMPONENT/BODY/PART/MINI_PC/COVER_JETSON_BOTIS/JETSON`, 'JETSON/', 'FOLDER', 'BODY', 'KEEPER')
            ]),
            mk(`${Y}/COMPONENT/BODY/PART/MINI_PC/COVER_NUC_BOTIS`, 'COVER_NUC_BOTIS/', 'FOLDER', 'BODY', 'KEEPER', [
              mk(`${Y}/COMPONENT/BODY/PART/MINI_PC/COVER_NUC_BOTIS/INTEL_NUC`, 'INTEL_NUC/', 'FOLDER', 'BODY', 'KEEPER')
            ])
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/NECK_LOCK`, 'NECK_LOCK/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/NECK_LOCK/DEFAULT`, 'DEFAULT/', 'FOLDER', 'BODY', 'BASE-ROBOT', [
              mk(`${Y}/COMPONENT/BODY/PART/NECK_LOCK/DEFAULT/V1`, 'V1/', 'FOLDER', 'BODY', 'BASE-ROBOT'),
              mk(`${Y}/COMPONENT/BODY/PART/NECK_LOCK/DEFAULT/V2`, 'V2/', 'FOLDER', 'BODY', 'BASE-ROBOT')
            ]),
            mk(`${Y}/COMPONENT/BODY/PART/NECK_LOCK/KEEPER`, 'KEEPER/', 'FOLDER', 'BODY', 'KEEPER', [
              mk(`${Y}/COMPONENT/BODY/PART/NECK_LOCK/KEEPER/V1`, 'V1/', 'FOLDER', 'BODY', 'KEEPER')
            ])
          ]),
          mk(`${Y}/COMPONENT/BODY/PART/SERVO`, 'SERVO/', 'FOLDER', 'BODY', 'ALL', [
            mk(`${Y}/COMPONENT/BODY/PART/SERVO/MX-28`, 'MX-28/', 'FOLDER', 'BODY', 'ALL'),
            mk(`${Y}/COMPONENT/BODY/PART/SERVO/MX-64`, 'MX-64/', 'FOLDER', 'BODY', 'ALL')
          ])
        ])
      ]),
      // HAND
      mk(`${Y}/COMPONENT/HAND`, 'HAND/', 'FOLDER', 'HAND', 'ALL', [
        mk(`${Y}/COMPONENT/HAND/DEFAULT`, 'DEFAULT/', 'FOLDER', 'HAND', 'BASE-ROBOT', [
          mk(`${Y}/COMPONENT/HAND/DEFAULT/V1`, 'V1/', 'FOLDER', 'HAND', 'BASE-ROBOT'),
          mk(`${Y}/COMPONENT/HAND/DEFAULT/V2`, 'V2/', 'FOLDER', 'HAND', 'BASE-ROBOT')
        ]),
        mk(`${Y}/COMPONENT/HAND/KEEPER`, 'KEEPER/', 'FOLDER', 'HAND', 'KEEPER', [
          mk(`${Y}/COMPONENT/HAND/KEEPER/V1`, 'V1/', 'FOLDER', 'HAND', 'KEEPER'),
          mk(`${Y}/COMPONENT/HAND/KEEPER/V2`, 'V2/', 'FOLDER', 'HAND', 'KEEPER')
        ]),
        mk(`${Y}/COMPONENT/HAND/PART`, 'PART/', 'FOLDER', 'HAND', 'ALL', [
          mk(`${Y}/COMPONENT/HAND/PART/ARM`, 'ARM/', 'FOLDER', 'HAND', 'ALL', [
            mk(`${Y}/COMPONENT/HAND/PART/ARM/ARM_DUMPER`, 'ARM_DUMPER/', 'FOLDER', 'HAND', 'ALL'),
            mk(`${Y}/COMPONENT/HAND/PART/ARM/LOWER_ARM`, 'LOWER_ARM/', 'FOLDER', 'HAND', 'ALL', [
              mk(`${Y}/COMPONENT/HAND/PART/ARM/LOWER_ARM/V1`, 'V1/', 'FOLDER', 'HAND', 'BASE-ROBOT'),
              mk(`${Y}/COMPONENT/HAND/PART/ARM/LOWER_ARM/V2`, 'V2/', 'FOLDER', 'HAND', 'BASE-ROBOT'),
              mk(`${Y}/COMPONENT/HAND/PART/ARM/LOWER_ARM/KEEPER`, 'KEEPER/', 'FOLDER', 'HAND', 'KEEPER')
            ]),
            mk(`${Y}/COMPONENT/HAND/PART/ARM/MARKER_ARM`, 'MARKER_ARM/', 'FOLDER', 'HAND', 'ALL'),
            mk(`${Y}/COMPONENT/HAND/PART/ARM/UPPER_ARM`, 'UPPER_ARM/', 'FOLDER', 'HAND', 'ALL', [
              mk(`${Y}/COMPONENT/HAND/PART/ARM/UPPER_ARM/KEEPER`, 'KEEPER/', 'FOLDER', 'HAND', 'KEEPER'),
              mk(`${Y}/COMPONENT/HAND/PART/ARM/UPPER_ARM/V1`, 'V1/', 'FOLDER', 'HAND', 'BASE-ROBOT'),
              mk(`${Y}/COMPONENT/HAND/PART/ARM/UPPER_ARM/V2`, 'V2/', 'FOLDER', 'HAND', 'BASE-ROBOT')
            ])
          ]),
          mk(`${Y}/COMPONENT/HAND/PART/SERVO`, 'SERVO/', 'FOLDER', 'HAND', 'ALL', [
            mk(`${Y}/COMPONENT/HAND/PART/SERVO/MX-28`, 'MX-28/', 'FOLDER', 'HAND', 'ALL'),
            mk(`${Y}/COMPONENT/HAND/PART/SERVO/MX-64`, 'MX-64/', 'FOLDER', 'HAND', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/HAND/PART/SHOULDER`, 'SHOULDER/', 'FOLDER', 'HAND', 'ALL', [
            mk(`${Y}/COMPONENT/HAND/PART/SHOULDER/SUPPORT_SHOULDER_28`, 'SUPPORT_SHOULDER_28/', 'FOLDER', 'HAND', 'ALL', [
              mk(`${Y}/COMPONENT/HAND/PART/SHOULDER/SUPPORT_SHOULDER_28/V1`, 'V1/', 'FOLDER', 'HAND', 'ALL'),
              mk(`${Y}/COMPONENT/HAND/PART/SHOULDER/SUPPORT_SHOULDER_28/V2`, 'V2/', 'FOLDER', 'HAND', 'ALL')
            ])
          ])
        ])
      ]),
      // HEAD
      mk(`${Y}/COMPONENT/HEAD`, 'HEAD/', 'FOLDER', 'HEAD', 'ALL', [
        mk(`${Y}/COMPONENT/HEAD/HEAD_ASSEMBLY.SLDASM`, 'HEAD_ASSEMBLY.SLDASM', 'ASSEMBLY', 'HEAD', 'ALL'),
        mk(`${Y}/COMPONENT/HEAD/PART`, 'PART/', 'FOLDER', 'HEAD', 'ALL', [
          mk(`${Y}/COMPONENT/HEAD/PART/CAMERA`, 'CAMERA/', 'FOLDER', 'HEAD', 'ALL'),
          mk(`${Y}/COMPONENT/HEAD/PART/COVER_HEAD`, 'COVER_HEAD/', 'FOLDER', 'HEAD', 'ALL'),
          mk(`${Y}/COMPONENT/HEAD/PART/FRAME_HEAD`, 'FRAME_HEAD/', 'FOLDER', 'HEAD', 'ALL'),
          mk(`${Y}/COMPONENT/HEAD/PART/NECK`, 'NECK/', 'FOLDER', 'HEAD', 'ALL'),
          mk(`${Y}/COMPONENT/HEAD/PART/SERVO`, 'SERVO/', 'FOLDER', 'HEAD', 'ALL', [
            mk(`${Y}/COMPONENT/HEAD/PART/SERVO/MX-28`, 'MX-28/', 'FOLDER', 'HEAD', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/HEAD/PART/SPACER`, 'SPACER/', 'FOLDER', 'HEAD', 'ALL')
        ])
      ]),
      // LEG
      mk(`${Y}/COMPONENT/LEG`, 'LEG/', 'FOLDER', 'LEG', 'ALL', [
        mk(`${Y}/COMPONENT/LEG/L_LEG_ASSEMBLY.SLDASM`, 'L_LEG_ASSEMBLY.SLDASM', 'ASSEMBLY', 'LEG', 'ALL'),
        mk(`${Y}/COMPONENT/LEG/R_LEG_ASSEMBLY.SLDASM`, 'R_LEG_ASSEMBLY.SLDASM', 'ASSEMBLY', 'LEG', 'ALL'),
        mk(`${Y}/COMPONENT/LEG/PART`, 'PART/', 'FOLDER', 'LEG', 'ALL', [
          mk(`${Y}/COMPONENT/LEG/PART/ANKLE`, 'ANKLE/', 'FOLDER', 'LEG', 'ALL', [
            mk(`${Y}/COMPONENT/LEG/PART/ANKLE/V1`, 'V1/', 'FOLDER', 'LEG', 'ALL'),
            mk(`${Y}/COMPONENT/LEG/PART/ANKLE/V2`, 'V2/', 'FOLDER', 'LEG', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/LEG/PART/CONNECTOR`, 'CONNECTOR/', 'FOLDER', 'LEG', 'ALL'),
          mk(`${Y}/COMPONENT/LEG/PART/HIP_YAW`, 'HIP_YAW/', 'FOLDER', 'LEG', 'ALL', [
            mk(`${Y}/COMPONENT/LEG/PART/HIP_YAW/V1`, 'V1/', 'FOLDER', 'LEG', 'ALL'),
            mk(`${Y}/COMPONENT/LEG/PART/HIP_YAW/V2`, 'V2/', 'FOLDER', 'LEG', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/LEG/PART/LEG`, 'LEG/', 'FOLDER', 'LEG', 'ALL', [
            mk(`${Y}/COMPONENT/LEG/PART/LEG/BALANCE`, 'BALANCE/', 'FOLDER', 'LEG', 'BALANCE', [
              mk(`${Y}/COMPONENT/LEG/PART/LEG/BALANCE/V1`, 'V1/', 'FOLDER', 'LEG', 'BALANCE'),
              mk(`${Y}/COMPONENT/LEG/PART/LEG/BALANCE/V2`, 'V2/', 'FOLDER', 'LEG', 'BALANCE')
            ]),
            mk(`${Y}/COMPONENT/LEG/PART/LEG/DEFAULT`, 'DEFAULT/', 'FOLDER', 'LEG', 'BASE-ROBOT')
          ]),
          mk(`${Y}/COMPONENT/LEG/PART/SERVO`, 'SERVO/', 'FOLDER', 'LEG', 'ALL', [
            mk(`${Y}/COMPONENT/LEG/PART/SERVO/MX-106`, 'MX-106/', 'FOLDER', 'LEG', 'ALL'),
            mk(`${Y}/COMPONENT/LEG/PART/SERVO/MX-64`, 'MX-64/', 'FOLDER', 'LEG', 'ALL')
          ]),
          mk(`${Y}/COMPONENT/LEG/PART/SOLE`, 'SOLE/', 'FOLDER', 'LEG', 'ALL')
        ])
      ])
    ]),
    // URDF
    mk(`${Y}/URDF`, 'URDF/', 'FOLDER', 'URDF', 'URDF', [
      mk(`${Y}/URDF/ROBOT_ASSEMBLY_URDF.SLDASM`, 'ROBOT_ASSEMBLY_URDF.SLDASM', 'ASSEMBLY', 'URDF', 'URDF', [], 'ROS / URDF'),
      mk(`${Y}/URDF/rscuad_model`, 'rscuad_model/', 'FOLDER', 'URDF', 'URDF', [
        mk(`${Y}/URDF/rscuad_model/config`, 'config/', 'FOLDER', 'URDF', 'URDF'),
        mk(`${Y}/URDF/rscuad_model/launch`, 'launch/', 'FOLDER', 'URDF', 'URDF'),
        mk(`${Y}/URDF/rscuad_model/meshes`, 'meshes/', 'FOLDER', 'URDF', 'URDF'),
        mk(`${Y}/URDF/rscuad_model/textures`, 'textures/', 'FOLDER', 'URDF', 'URDF'),
        mk(`${Y}/URDF/rscuad_model/urdf`, 'urdf/', 'FOLDER', 'URDF', 'URDF')
      ])
    ])
  ]);
}

export function getSeedData() {
  return {
    years: ['2026'],
    archivedYears: [],
    treesByYear: { '2026': buildTreeForYear('2026') },
    auditLogs: [],
    masterData: {
      designers: [DEFAULT_DESIGNER],
      materials: ['Komponen Komersial']
    },
    designs: []
  };
}

