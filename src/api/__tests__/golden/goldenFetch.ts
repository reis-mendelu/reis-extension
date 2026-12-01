/**
 * What the golden test's mocked `fetchWithAuth` answers. Only parsers that the
 * app reaches through a fetcher alone (practice tests merge cz and en inside
 * `fetchCvicneTests`) need it; everything else is called directly.
 */
let handler: (url: string) => string = (url) => {
  throw new Error(`golden: no page served for ${url}`);
};

export function serveByLang(cz: string, en: string): void {
  handler = (url) => (/[?;&]lang=en\b/.test(url) ? en : cz);
}

export function goldenResponse(url: string): Response {
  return new Response(handler(url), { status: 200 });
}
