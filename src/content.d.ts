declare module '*.md' {
  const page: import('../scripts/content').Page;
  export default page;
}
declare module '*?code' {
  const html: string;
  export default html;
}
declare module 'virtual:site' {
  const site: { onNpm: boolean; repo: string; file: string; install: string; packageVersion: string; siteVersion: string; commit: string; built: string };
  export default site;
}
