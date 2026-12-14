// Cloudflare Worker: desktop visitors get the "open on your phone" page
// instead of the offer page. Runs before any HTML is sent.

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile|Silk|BlackBerry/i;
const PAGE_PATHS = new Set(["/", "/index", "/index.html"]);

function isDesktop(request) {
  if (request.headers.get("Sec-CH-UA-Mobile") === "?1") return false;
  const ua = request.headers.get("User-Agent") || "";
  if (MOBILE_UA.test(ua)) return false;
  // iPads in desktop mode report a Mac user agent, so Macs are passed through
  // and the in-page check (touch support) decides for them.
  if (/Macintosh/.test(ua)) return false;
  return true;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!PAGE_PATHS.has(url.pathname)) return env.ASSETS.fetch(request);

    // One log line per page view, filterable in Workers Logs:
    // event "gate_shown" = desktop saw the QR screen, "qr_open" = a phone opened the QR link.
    const desktop = isDesktop(request);
    const event = desktop ? "gate_shown" : url.searchParams.get("ref") === "qr" ? "qr_open" : "page_view";
    console.log(JSON.stringify({ event, country: request.cf && request.cf.country }));

    const vary = { "Vary": "User-Agent, Sec-CH-UA-Mobile", "Accept-CH": "Sec-CH-UA-Mobile" };

    if (!desktop) {
      const res = await env.ASSETS.fetch(request);
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(vary)) out.headers.set(k, v);
      return out;
    }

    const gate = await env.ASSETS.fetch(new Request(new URL("/gate", url), request));
    return new Response(gate.body, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", ...vary },
    });
  },
};
