export default function StatusBadge({ status, isDark }) {
  const styles = {
    Manufaktur: isDark ? 'bg-green-500/15 text-green-400' : 'bg-green-100 text-green-800',
    Approved: isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-800',
    Review: isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-800',
    Revisi: isDark ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-800',
    'In Progress': isDark ? 'bg-orange-500/15 text-orange-400' : 'bg-orange-100 text-orange-800',
    Draft: isDark ? 'bg-zinc-700/60 text-zinc-300' : 'bg-zinc-100 text-zinc-700'
  };
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold whitespace-nowrap ${styles[status] || styles.Draft}`}>
      {status}
    </span>
  );
}
