import React, { useState } from 'react';
import { Lock, Sun, Moon, ShieldCheck, KeyRound, AlertCircle } from 'lucide-react';

export default function PrivateRepoLoginGate({
  initialConfig,
  resolveGhTarget,
  checkingSavedToken,
  isDark,
  setTheme,
  ui,
  onAuthenticated
}) {
  const [form, setForm] = useState({
    owner: initialConfig.owner || 'arvinmahmud24',
    repo: initialConfig.repo || 'R-SCUAD_CAD_Progress_Tracker',
    branch: initialConfig.branch || 'main',
    path: initialConfig.path || '2026/tracker_data.json',
    token: initialConfig.token || ''
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const { owner, repo } = resolveGhTarget(form);
    const token = (form.token || '').trim();

    if (!owner || !repo) {
      setErrorMsg('Owner dan Nama Repository wajib diisi.');
      return;
    }
    if (!token) {
      setErrorMsg('Personal Access Token (PAT) wajib diisi untuk mengakses repo private.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`
        }
      });

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Token PAT tidak valid atau sudah kedaluwarsa (HTTP 401).');
        }
        if (res.status === 403) {
          throw new Error('Akses ditolak. Pastikan PAT memiliki izin Contents / Repo (HTTP 403).');
        }
        if (res.status === 404) {
          throw new Error(`Repository ${owner}/${repo} tidak ditemukan atau PAT tidak memiliki akses (HTTP 404).`);
        }
        throw new Error(`Gagal verifikasi GitHub (HTTP ${res.status}).`);
      }

      const repoData = await res.json();
      if (repoData.permissions && repoData.permissions.pull === false) {
        throw new Error('Akun GitHub Anda tidak memiliki izin akses baca (Collaborator) ke repository ini.');
      }
      onAuthenticated({
        owner,
        repo,
        branch: (form.branch || repoData.default_branch || 'main').trim(),
        path: (form.path || '2026/tracker_data.json').trim(),
        token
      });
    } catch (err) {
      setErrorMsg(err.message || 'Gagal terhubung ke GitHub API.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen flex flex-col ${ui.canvas} ${ui.text}`}>
      <header className={`border-b ${ui.surface} ${ui.border}`}>
        <div className="max-w-[1520px] mx-auto px-3 sm:px-4 h-[52px] flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 font-bold text-[13px] tracking-tight">
            <span className={`w-[22px] h-[22px] rounded-[2px] inline-flex items-center justify-center font-mono text-[11px] font-semibold ${isDark ? 'bg-[#ECEEF2] text-[#0E1013]' : 'bg-[#111418] text-white'}`}>
              RS
            </span>
            <span>R-SCUAD CAD</span>
            <span className={`hidden sm:inline font-mono text-[11px] font-medium ${ui.textMuted}`}>/ PLM WORKSTATION</span>
          </div>
          <button
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-semibold rounded-[4px] border transition ${ui.btn}`}
            title="Ganti Mode Terang / Gelap"
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
            <span>{isDark ? 'Terang' : 'Gelap'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-3 sm:p-6">
        <div className={`w-full max-w-[460px] rounded-[4px] border shadow-sm overflow-hidden ${ui.surface} ${ui.borderStrong}`}>
          <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${ui.subtle} ${ui.border}`}>
            <div className="inline-flex items-center gap-2">
              <Lock size={14} className={ui.accentText} />
              <span className="text-[12px] font-bold uppercase tracking-wider">Gerbang Login Repo Private</span>
            </div>
            <span className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold ${isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800'}`}>
              PAT AUTH
            </span>
          </div>

          <div className="p-4 sm:p-5">
            {checkingSavedToken ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2.5 text-center">
                <ShieldCheck size={24} className={`${ui.accentText} animate-pulse`} />
                <div className="text-[13px] font-semibold">Memverifikasi sesi PAT tersimpan...</div>
                <div className={`text-[11.5px] font-mono ${ui.textMuted}`}>
                  Menghubungi GitHub REST API untuk {form.owner}/{form.repo}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                <p className={`text-[12px] leading-relaxed ${ui.textSec}`}>
                  Data desain R-SCUAD dilindungi di repository private. Masukkan GitHub Personal Access Token (PAT) tim Anda untuk membuka workspace. Token hanya disimpan di <span className="font-mono">localStorage</span> browser Anda.
                </p>

                {errorMsg && (
                  <div className={`p-2.5 rounded-[4px] border text-[11.5px] flex items-start gap-2 ${isDark ? 'bg-red-500/15 border-red-500 text-red-300' : 'bg-red-50 border-red-600 text-red-800'}`}>
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Owner / Organisasi *</label>
                    <input
                      required
                      value={form.owner}
                      onChange={(e) => setForm({ ...form, owner: e.target.value })}
                      placeholder="arvinmahmud24"
                      className={`w-full px-2.5 py-2 sm:py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Repository Private *</label>
                    <input
                      required
                      value={form.repo}
                      onChange={(e) => setForm({ ...form, repo: e.target.value })}
                      placeholder="R-SCUAD_CAD_Progress_Tracker"
                      className={`w-full px-2.5 py-2 sm:py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Branch</label>
                    <input
                      value={form.branch}
                      onChange={(e) => setForm({ ...form, branch: e.target.value })}
                      className={`w-full px-2.5 py-2 sm:py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>Path JSON</label>
                    <input
                      value={form.path}
                      onChange={(e) => setForm({ ...form, path: e.target.value })}
                      className={`w-full px-2.5 py-2 sm:py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>GitHub Personal Access Token (PAT) *</label>
                  <div className="relative">
                    <KeyRound size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textMuted}`} />
                    <input
                      type="password"
                      required
                      autoFocus
                      value={form.token}
                      onChange={(e) => setForm({ ...form, token: e.target.value })}
                      placeholder="ghp_... atau github_pat_..."
                      className={`w-full pl-8 pr-2.5 py-2 sm:py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`mt-1 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] font-semibold rounded-[4px] border transition disabled:opacity-55 ${ui.btnPrimary}`}
                >
                  <ShieldCheck size={14} />
                  <span>{loading ? 'Memverifikasi Akses...' : 'Verifikasi PAT & Masuk'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
