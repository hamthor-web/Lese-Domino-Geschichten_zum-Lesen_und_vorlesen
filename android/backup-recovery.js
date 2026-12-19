// Android packaging only: recover a transaction interrupted before commit.
  const backupJournal = 'lesegeschichten-backup-journal-v1';
  const recovery = localStorage.getItem(backupJournal);
  if (recovery !== null) {
    try {
      const entries = JSON.parse(recovery);
      const owned = k => k === profilesKey || (k.startsWith(prefix) && [':eiche', ':silvana'].some(s => k.endsWith(s)));
      if (!Array.isArray(entries) || !entries.every(e=>Array.isArray(e)&&e.length===2&&typeof e[0]==='string'&&owned(e[0])&&typeof e[1]==='string')) throw Error('journal');
      Object.keys(localStorage).filter(owned).forEach(k=>localStorage.removeItem(k));
      entries.forEach(([k,v])=>localStorage.setItem(k,v));
      localStorage.removeItem(backupJournal);
    } catch { throw new Error('Wiederherstellung unterbrochen; bitte App erneut öffnen.'); }
  }
