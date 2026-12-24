export const messageOf = (e: unknown) => (e instanceof Error && e.message ? e.message : 'The wallet refused or closed the request.');
