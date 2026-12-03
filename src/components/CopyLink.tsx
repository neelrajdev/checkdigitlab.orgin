import { useState } from 'react';

/**
 * Copies a permalink. Clipboard access needs a secure context, so a block or a
 * plain-http origin falls back to a selectable prompt rather than failing silently.
 */
export function CopyLink({ url, label = 'Copy link' }: { url: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      window.setTimeout(() => setState('idle'), 1600);
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  return (
    <button
      type="button"
      className={`btn btn--tiny ${state === 'copied' ? 'is-copied' : ''}`}
      onClick={copy}
      title={url}
    >
      {state === 'copied' ? 'Copied' : label}
    </button>
  );
}
