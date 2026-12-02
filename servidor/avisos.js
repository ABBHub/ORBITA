/* Servidor de avisos do órbita (Cloudflare Worker + KV + cron a cada minuto).
   Guarda só o endereço de push de cada aparelho e os HORÁRIOS dos avisos, com ids opacos.
   O título e o texto de cada aviso ficam no aparelho (IndexedDB) e o service worker do app lê na hora:
   o push é enviado vazio, sem conteúdo. As chaves VAPID nascem aqui na primeira chamada e a privada
   nunca sai do KV. */

const ORIGENS = ["https://abbhub.github.io"];
const CONTATO = "https://abbhub.github.io/ORBITA/";
const MAX_APARELHOS = 5, MAX_ALERTAS = 400, JANELA_MS = 60 * 86400000;
// só serviços de push conhecidos, para o servidor não virar disparador de requisições para qualquer lugar
const PUSH_OK = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uTexto = s => b64u(new TextEncoder().encode(s));

async function lerEstado(env) { return (await env.KV.get("estado", "json")) || { chaves: null, aparelhos: {} }; }
async function gravarEstado(env, e) { await env.KV.put("estado", JSON.stringify(e)); }

async function garantirChaves(estado) {
  if (estado.chaves) return false;
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  estado.chaves = { publica: b64u(await crypto.subtle.exportKey("raw", par.publicKey)), privada: await crypto.subtle.exportKey("jwk", par.privateKey) };
  return true;
}

/* JWT do VAPID (RFC 8292), assinado em ES256; o WebCrypto já devolve a assinatura no formato r||s que o JWT pede */
async function jwtVapid(endpoint, chaves, agoraSeg) {
  const aud = new URL(endpoint).origin;
  const corpo = b64uTexto(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + b64uTexto(JSON.stringify({ aud, exp: agoraSeg + 12 * 3600, sub: CONTATO }));
  const chave = await crypto.subtle.importKey("jwk", chaves.privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const ass = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, chave, new TextEncoder().encode(corpo));
  return corpo + "." + b64u(ass);
}

async function enviarPush(sub, chaves, agoraSeg) {
  const jwt = await jwtVapid(sub.endpoint, chaves, agoraSeg);
  const r = await fetch(sub.endpoint, { method: "POST", headers: { Authorization: `vapid t=${jwt}, k=${chaves.publica}`, TTL: "600", Urgency: "high", "Content-Length": "0" } });
  return r.status;
}

function token() { const b = new Uint8Array(24); crypto.getRandomValues(b); return b64u(b); }

function cors(req) {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": ORIGENS.includes(o) ? o : ORIGENS[0], "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
const json = (req, dados, status = 200) => new Response(JSON.stringify(dados), { status, headers: { "Content-Type": "application/json", ...cors(req) } });

/* Aparelho com push recusado pelo serviço (inscrição vencida) sai da lista */
async function avisar(estado, tk, agoraSeg) {
  const ap = estado.aparelhos[tk]; if (!ap) return 0;
  const st = await enviarPush(ap.sub, estado.chaves, agoraSeg);
  if (st === 404 || st === 410) delete estado.aparelhos[tk];
  return st;
}

async function tratar(req, env) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  const rota = new URL(req.url).pathname.replace(/\/+$/, "") || "/";
  const estado = await lerEstado(env);
  if (rota === "/chave" && req.method === "GET") {
    if (await garantirChaves(estado)) await gravarEstado(env, estado);
    return json(req, { chave: estado.chaves.publica });
  }
  if (req.method !== "POST") return json(req, { erro: "rota desconhecida" }, 404);
  let d = {}; try { d = await req.json(); } catch (_) { return json(req, { erro: "corpo inválido" }, 400); }
  const agora = Date.now();
  if (rota === "/registrar") {
    const sub = d.subscription;
    if (!sub || typeof sub.endpoint !== "string" || !PUSH_OK.test(sub.endpoint)) return json(req, { erro: "inscrição de push inválida" }, 400);
    // o mesmo aparelho reinscrito reaproveita o lugar
    for (const [tk, ap] of Object.entries(estado.aparelhos)) if (ap.sub.endpoint === sub.endpoint) delete estado.aparelhos[tk];
    if (Object.keys(estado.aparelhos).length >= MAX_APARELHOS) return json(req, { erro: "limite de aparelhos" }, 403);
    await garantirChaves(estado);
    const tk = token();
    estado.aparelhos[tk] = { sub: { endpoint: sub.endpoint, keys: sub.keys || {} }, alertas: [], criadoEm: agora };
    await gravarEstado(env, estado);
    return json(req, { token: tk });
  }
  const ap = estado.aparelhos[d.token];
  if (!ap) return json(req, { erro: "aparelho não registrado" }, 401);
  if (rota === "/agenda") {
    const lista = Array.isArray(d.alertas) ? d.alertas : [];
    ap.alertas = lista.filter(a => a && typeof a.id === "string" && a.id.length <= 120 && Number.isFinite(a.quando) && a.quando > agora - 60000 && a.quando < agora + JANELA_MS)
      .slice(0, MAX_ALERTAS).map(a => ({ id: a.id, quando: a.quando }));
    await gravarEstado(env, estado);
    return json(req, { ok: true, agendados: ap.alertas.length });
  }
  if (rota === "/teste") {
    const st = await avisar(estado, d.token, Math.floor(agora / 1000));
    await gravarEstado(env, estado);
    return json(req, { ok: st >= 200 && st < 300, status: st });
  }
  if (rota === "/desligar") {
    delete estado.aparelhos[d.token]; await gravarEstado(env, estado);
    return json(req, { ok: true });
  }
  return json(req, { erro: "rota desconhecida" }, 404);
}

/* Cron a cada minuto: um push por aparelho que tem aviso vencendo; o app mostra cada aviso devido */
async function rodarMinuto(env, agora) {
  const estado = await lerEstado(env); let mudou = false;
  for (const [tk, ap] of Object.entries(estado.aparelhos)) {
    const devidos = ap.alertas.filter(a => a.quando <= agora + 20000);
    if (!devidos.length) continue;
    ap.alertas = ap.alertas.filter(a => a.quando > agora + 20000);
    mudou = true;
    // aviso atrasado mais de 1 hora (servidor parado) não é mais útil
    if (devidos.some(a => a.quando > agora - 3600000)) await avisar(estado, tk, Math.floor(agora / 1000));
  }
  if (mudou) await gravarEstado(env, estado);
  return mudou;
}

export default {
  fetch: (req, env) => tratar(req, env).catch(e => json(req, { erro: "falha interna", detalhe: String(e && e.message || e) }, 500)),
  scheduled: (evento, env, ctx) => ctx.waitUntil(rodarMinuto(env, Date.now())),
};
export const _interno = { jwtVapid, rodarMinuto, tratar, PUSH_OK, b64u };
