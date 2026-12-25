import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';

/** HTML compiled from our own Markdown at build time. Links inside the site do not reload the page. */
export function Prose({ html }: { html: string }) {
  const navigate = useNavigate();
  const follow = (e: MouseEvent) => {
    const href = (e.target as Element).closest('a')?.getAttribute('href');
    if (!href?.startsWith('/') || href.startsWith('/pkg/') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); void navigate(href);
  };
  return <div className="prose" onClick={follow} dangerouslySetInnerHTML={{ __html: html }} />;
}
