// Cloudflare Pages middleware: desktop visitors get the "open on your phone"
// page instead of the offer page. Runs on the server, before any HTML is sent.

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile|Silk|BlackBerry/i;

function isDesktop(request) {
  const hint = request.headers.get("Sec-CH-UA-Mobile");
  if (hint === "?1") return false;
  const ua = request.headers.get("User-Agent") || "";
  if (MOBILE_UA.test(ua)) return false;
  // iPads in desktop mode report a Mac user agent, so Macs are passed through
  // and the in-page check (touch support) decides for them.
  if (/Macintosh/.test(ua)) return false;
  return true;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const isPage = url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/index";

  if (!isPage || !isDesktop(request)) {
    const res = await next();
    if (!isPage) return res;
    const out = new Response(res.body, res);
    out.headers.append("Vary", "User-Agent, Sec-CH-UA-Mobile");
    out.headers.set("Accept-CH", "Sec-CH-UA-Mobile");
    return out;
  }

  const gate = await env.ASSETS.fetch(new URL("/gate", url));
  return new Response(gate.body, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Vary": "User-Agent, Sec-CH-UA-Mobile",
      "Accept-CH": "Sec-CH-UA-Mobile",
    },
  });
}
