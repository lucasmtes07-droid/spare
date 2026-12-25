import changelog from '../../content/changelog.md';
import { Prose } from '../shell/Prose';
import { useTitle } from '../shell/Shell';

export function Changelog() {
  useTitle('Changelog');
  return <main className="page changelog"><h1>Changelog</h1><p className="lead">{changelog.summary}</p><Prose html={changelog.html} /></main>;
}
