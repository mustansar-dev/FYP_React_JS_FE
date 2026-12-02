import { useState } from 'react';
import { apiUrl } from '../services/apiClient';

export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toUpperCase();
}

/** Round profile photo with an initials fallback. `person` needs `name` and optionally `avatarPath`. */
export default function UserAvatar({ person, size = 40, className = '', group = false }) {
  const [failedPath, setFailedPath] = useState('');
  const path = person?.avatarPath;
  const showImage = Boolean(path) && failedPath !== path;
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) };
  return <span className={`user-avatar${group ? ' is-group' : ''} ${className}`.trim()} style={style} aria-hidden="true">
    {showImage ? <img src={apiUrl(path)} alt="" onError={() => setFailedPath(path)} /> : group ? <GroupGlyph /> : initialsOf(person?.name)}
  </span>;
}

function GroupGlyph() {
  return <svg viewBox="0 0 24 24" width="55%" height="55%" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="8" r="3.2" /><path d="M3 19c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 13.6c2.6.3 4.5 2.4 4.5 5.4" />
  </svg>;
}
