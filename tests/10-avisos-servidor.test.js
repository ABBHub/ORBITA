/* Servidor de avisos (servidor/avisos.js) rodando aqui com KV e serviço de push falsos. */
const path = require("path");
module.exports = async (t) => {
  const mod = await import(path.join(__dirname, "..", "servidor", "avisos.js"));
  const srv = mod.default, I = mod._interno;
  const kv = new Map();
  const env = { KV: { get: async (k, tipo) => { const v = kv.get(k); return v == null ? null : (tipo === "json" ? JSON.parse(v) : v); }, put: async (k, v) => { kv.set(k, v); } } };
  const enviados = []; let statusPush = 201;
  const fetchReal = global.fetch;
  global.fetch = async (url, op) => { enviados.push({ url: String(url), op }); return new Response(null, { status: statusPush }); };
  const ORIG = "https://abbhub.github.io", BASE = "https://orbita-avisos.exemplo.workers.dev";
  const req = (rota, corpo, metodo) => new Request(BASE + rota, { method: metodo || (corpo ? "POST" : "GET"), headers: { Origin: ORIG, "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
  const chama = async (rota, corpo, metodo) => { const r = await srv.fetch(req(rota, corpo, metodo), env); return { st: r.status, cors: r.headers.get("Access-Control-Allow-Origin"), j: r.status === 204 ? null : await r.json() }; };
  try {
    const k = await chama("/chave");
    await t.ok("chave pública VAPID nasce na primeira chamada (65 bytes, P-256 sem compressão) e a privada fica no KV", () => {
      const bytes = Buffer.from(k.j.chave, "base64url"); const e = JSON.parse(kv.get("estado"));
      return k.st === 200 && bytes.length === 65 && bytes[0] === 4 && e.chaves.privada.d && k.cors === ORIG;
    });
    await t.ok("a chave não muda na segunda chamada", async () => (await chama("/chave")).j.chave === k.j.chave);
    await t.ok("preflight de CORS responde 204 para o app", async () => { const r = await chama("/agenda", null, "OPTIONS"); return r.st === 204 && r.cors === ORIG; });
    await t.ok("recusa inscrição de push que não é de serviço conhecido", async () => (await chama("/registrar", { subscription: { endpoint: "https://malicioso.exemplo/x" } })).st === 400);
    const sub = { endpoint: "https://web.push.apple.com/QAbc123", keys: { p256dh: "x", auth: "y" } };
    const reg = await chama("/registrar", { subscription: sub });
    const tk = reg.j.token;
    await t.ok("registra o iPhone e devolve um token", () => reg.st === 200 && typeof tk === "string" && tk.length >= 30);
    await t.ok("sem token válido, nada passa", async () => (await chama("/agenda", { token: "errado", alertas: [] })).st === 401);
    const agora = Date.now();
    const ag = await chama("/agenda", { token: tk, alertas: [{ id: "a1", quando: agora + 30000, titulo: "NÃO PODE IR" }, { id: "a2", quando: agora + 3600000 }, { id: "velho", quando: agora - 3600000 }, { id: "longe", quando: agora + 90 * 86400000 }] });
    await t.ok("agenda guarda só id e horário, descarta passado e além de 60 dias", () => {
      const e = JSON.parse(kv.get("estado")), al = e.aparelhos[tk].alertas;
      return ag.j.agendados === 2 && al.map(a => a.id).join() === "a1,a2" && !kv.get("estado").includes("NÃO PODE IR");
    });
    enviados.length = 0;
    await I.rodarMinuto(env, agora + 15000);
    await t.ok("o minuto em que o aviso vence manda um push vazio para o serviço da Apple", () => enviados.length === 1 && enviados[0].url === sub.endpoint && !enviados[0].op.body && /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/.test(enviados[0].op.headers.Authorization) && enviados[0].op.headers.Urgency === "high");
    await t.ok("o aviso enviado sai da agenda e o que falta continua", () => JSON.parse(kv.get("estado")).aparelhos[tk].alertas.map(a => a.id).join() === "a2");
    await t.ok("assinatura do VAPID confere com a chave pública (ES256, aud = origem do serviço)", async () => {
      const jwt = enviados[0].op.headers.Authorization.match(/t=([^,]+)/)[1], [h, c, s] = jwt.split(".");
      const claims = JSON.parse(Buffer.from(c, "base64url")); const pub = await crypto.subtle.importKey("raw", Buffer.from(k.j.chave, "base64url"), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, Buffer.from(s, "base64url"), new TextEncoder().encode(h + "." + c));
      return ok && claims.aud === "https://web.push.apple.com" && claims.exp > Date.now() / 1000 && /^https:/.test(claims.sub);
    });
    enviados.length = 0;
    await I.rodarMinuto(env, agora + 60000);
    await t.ok("minuto sem aviso vencendo não manda nada", () => enviados.length === 0);
    await t.ok("teste manda um push na hora", async () => { enviados.length = 0; const r = await chama("/teste", { token: tk }); return r.j.ok && enviados.length === 1; });
    statusPush = 410;
    await t.ok("inscrição vencida (410) tira o aparelho da lista", async () => { await chama("/teste", { token: tk }); return !JSON.parse(kv.get("estado")).aparelhos[tk]; });
    statusPush = 201;
    await t.ok("limite de 5 aparelhos", async () => {
      for (let i = 0; i < 5; i++) await chama("/registrar", { subscription: { endpoint: "https://web.push.apple.com/Q" + i } });
      return (await chama("/registrar", { subscription: { endpoint: "https://web.push.apple.com/Q9" } })).st === 403;
    });
    await t.ok("reinscrever o mesmo aparelho reaproveita o lugar", async () => (await chama("/registrar", { subscription: { endpoint: "https://web.push.apple.com/Q0" } })).st === 200);
  } finally { global.fetch = fetchReal; }
};
