import { useState } from 'react';
import { downloadText } from '../lib/export';

/**
 * Copies a measured run as Markdown; if the clipboard is unavailable it saves
 * the same text as a file, so the numbers always have a way out of the tab.
 */
export function ExportButton({
  getText,
  filename,
  label = 'Copy as Markdown',
}: {
  getText: () => string;
  filename: string;
  label?: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'saved'>('idle');

  const run = async () => {
    const text = getText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      downloadText(filename, text);
      setState('saved');
    }
    window.setTimeout(() => setState('idle'), 1800);
  };

  return (
    <button type="button" className="btn btn--tiny" onClick={run}>
      {state === 'copied' ? 'Copied' : state === 'saved' ? 'Saved' : label}
    </button>
  );
}
