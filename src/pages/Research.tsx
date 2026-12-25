import { Link, useParams } from 'react-router-dom';
import cost from '../../content/research/cost-on-solana.md';
import deriving from '../../content/research/deriving-from-a-signature.md';
import three from '../../content/research/why-three-signature-schemes.md';
import { Prose } from '../shell/Prose';
import { useTitle } from '../shell/Shell';

const ARTICLES = [three, cost, deriving];
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const Byline = ({ date }: { date: string }) => <p className="byline">SPARE, <time dateTime={date}>{day(date)}</time></p>;

export function Research() {
  useTitle('Research');
  return (
    <main className="page">
      <h1>Research</h1>
      <p className="lead">Technical notes, with their sources.</p>
      <ul className="articles">{ARTICLES.map((a) => (
        <li key={a.slug}><h2><Link to={`/research/${a.slug}`}>{a.title}</Link></h2><p>{a.summary}</p><Byline date={a.date!} /></li>
      ))}</ul>
    </main>
  );
}

export function Article() {
  const { slug } = useParams(), article = ARTICLES.find((a) => a.slug === slug);
  useTitle(article?.title ?? 'Research');
  if (!article) return <main className="page"><h1>No such article.</h1><p><Link to="/research">See all articles</Link></p></main>;
  return (
    <main className="page"><article>
      <h1>{article.title}</h1>
      <Byline date={article.date!} />
      <Prose html={article.html} />
      <p className="back"><Link to="/research">All articles</Link></p>
    </article></main>
  );
}
