import React, { useState } from 'react';
import { Lock, Sun, Moon, ShieldCheck, KeyRound, AlertCircle, Eye, EyeOff, GitBranch } from 'lucide-react';
import { LOCKED_REPO } from '../data/seed2026';
import rscuadLogo from '../assets/rscuad-logo.jpg';

export default function PrivateRepoLoginGate({
  checkingSavedToken,
  isDark,
  setTheme,
  ui,
  onAuthenticated
}) {
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanToken = token.trim();
    if (!cleanToken) {
      setErrorMsg('GitHub Personal Access Token (PAT) wajib diisi.');
      return;
    }

    setLoading(true);
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cleanToken}`
    };

    try {
      const userRes = await fetch('https://api.github.com/user', { headers });
      if (!userRes.ok) {
        if (userRes.status === 401) {
          throw new Error('Token PAT tidak valid atau sudah kedaluwarsa (HTTP 401).');
        }
        throw new Error(`Gagal memverifikasi akun GitHub (HTTP ${userRes.status}).`);
      }
      const userJson = await userRes.json();

      const repoRes = await fetch(
        `https://api.github.com/repos/${LOCKED_REPO.owner}/${LOCKED_REPO.repo}`,
        { headers }
      );
      if (!repoRes.ok) {
        if (repoRes.status === 403) {
          throw new Error('Akses ditolak. Pastikan PAT memiliki izin Contents ke repository ini (HTTP 403).');
        }
        if (repoRes.status === 404) {
          throw new Error(`PAT tidak memiliki akses ke ${LOCKED_REPO.owner}/${LOCKED_REPO.repo} (HTTP 404).`);
        }
        throw new Error(`Gagal memverifikasi akses repository (HTTP ${repoRes.status}).`);
      }

      const repoJson = await repoRes.json();
      if (repoJson.permissions && repoJson.permissions.pull === false) {
        throw new Error('Akun GitHub Anda tidak memiliki izin akses baca (Collaborator) ke repository ini.');
      }

      onAuthenticated(
        {
          ...LOCKED_REPO,
          token: cleanToken
        },
        {
          mode: 'github',
          username: userJson.login || '',
          name: userJson.name || userJson.login || '',
          avatarUrl: userJson.avatar_url || '',
          canPush: !!repoJson.permissions?.push,
          isAdmin: !!repoJson.permissions?.admin
        }
      );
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
            <img
              src={rscuadLogo}
              alt="R-SCUAD"
              className={`w-[26px] h-[26px] rounded-full object-cover border ${ui.borderStrong}`}
            />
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
        <div className={`w-full max-w-[440px] rounded-[4px] border shadow-sm overflow-hidden ${ui.surface} ${ui.borderStrong}`}>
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
                  {LOCKED_REPO.owner} / {LOCKED_REPO.repo}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-3.5">
                <p className={`text-[12px] leading-relaxed ${ui.textSec}`}>
                  Akses workspace terkunci untuk tim R-SCUAD. Masuk menggunakan GitHub Personal Access Token (PAT) Anda. Token hanya disimpan di <span className="font-mono">localStorage</span> browser lokal.
                </p>

                {/* Read-only Locked Repo Badge */}
                <div className={`p-2.5 rounded-[4px] border flex items-center justify-between gap-2 flex-wrap ${ui.subtle} ${ui.border}`}>
                  <div className="flex items-center gap-1.5 font-mono text-[11.5px] font-semibold min-w-0">
                    <Lock size={12} className={`shrink-0 ${ui.textMuted}`} />
                    <span className="truncate">{LOCKED_REPO.owner} / {LOCKED_REPO.repo}</span>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] font-semibold shrink-0 ${ui.surface} ${ui.border} ${ui.textSec}`}>
                    <GitBranch size={10} />
                    {LOCKED_REPO.branch}
                  </span>
                </div>

                {errorMsg && (
                  <div className={`p-2.5 rounded-[4px] border text-[11.5px] flex items-start gap-2 ${isDark ? 'bg-red-500/15 border-red-500 text-red-300' : 'bg-red-50 border-red-600 text-red-800'}`}>
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="github_pat_token" className={`block text-[11px] font-semibold mb-1 ${ui.textSec}`}>
                    GitHub Personal Access Token (PAT) *
                  </label>
                  <div className="relative">
                    <KeyRound size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textMuted}`} />
                    <input
                      id="github_pat_token"
                      name="github_pat_token"
                      type={showToken ? 'text' : 'password'}
                      autoComplete="new-password"
                      spellCheck={false}
                      required
                      autoFocus
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="github_pat_... atau ghp_..."
                      className={`w-full pl-8 pr-9 py-2 sm:py-1.5 font-mono text-[12px] rounded-[4px] border outline-none ${ui.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken(v => !v)}
                      className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-[2px] ${ui.textMuted} hover:text-current`}
                      title={showToken ? 'Sembunyikan Token' : 'Tampilkan Token'}
                      aria-label={showToken ? 'Sembunyikan Token' : 'Tampilkan Token'}
                    >
                      {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`mt-0.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12px] font-semibold rounded-[4px] border transition disabled:opacity-55 ${ui.btnPrimary}`}
                >
                  <ShieldCheck size={14} />
                  <span>{loading ? 'Memverifikasi Akses...' : 'Masuk & Sinkronkan'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
