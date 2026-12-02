/* Checagens estáticas: sintaxe, travessão proibido, PWA consistente. Não sobe o app. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const EM_DASH = String.fromCharCode(0x2014); // escrito assim pra este arquivo não conter o caractere
const IGNORAR = new Set(["node_modules", ".git", "screens-out"]);

function arquivosDeTexto(dir, out = []) {
  for (const nome of fs.readdirSync(dir)) {
    if (IGNORAR.has(nome)) continue;
    const p = path.join(dir, nome);
    if (fs.statSync(p).isDirectory()) arquivosDeTexto(p, out);
    else if (/\.(html|js|md|json|webmanifest|txt|css)$/.test(nome) && nome !== "package-lock.json") out.push(p);
  }
  return out;
}

module.exports = async (t, { ROOT, HTML }) => {
  const scripts = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

  await t.ok("index.html tem exatamente 1 bloco <script>", () => scripts.length === 1);
  await t.ok("sintaxe do JS do app é válida", () => { new vm.Script(scripts[0]); return true; });
  const cedo = [...HTML.matchAll(/<script data-fase-cedo>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  await t.ok("só um script extra, curto, no <head> (aplica a fase do dia antes da pintura) e com sintaxe válida", () => {
    if (cedo.length !== 1 || cedo[0].length > 400 || HTML.indexOf("<script data-fase-cedo>") > HTML.indexOf("</head>")) return false;
    new vm.Script(cedo[0]); return (HTML.match(/<script\b/g) || []).length === 2;
  });
  await t.ok("sintaxe do sw.js é válida", () => { new vm.Script(fs.readFileSync(path.join(ROOT, "sw.js"), "utf-8")); return true; });

  const comTravessao = arquivosDeTexto(ROOT).filter(p => fs.readFileSync(p, "utf-8").includes(EM_DASH));
  await t.ok("nenhum travessão em nenhum arquivo" + (comTravessao.length ? " (achei em: " + comTravessao.map(p => path.relative(ROOT, p)).join(", ") + ")" : ""), () => comTravessao.length === 0);

  await t.ok("app sem dependência externa (nenhum src/href http)", () => !/(src|href)=["']https?:/i.test(HTML));

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf-8"));
  await t.ok("manifest: ícones referenciados existem", () => manifest.icons.every(i => fs.existsSync(path.join(ROOT, i.src))));
  await t.ok("manifest: start_url e scope relativos", () => manifest.start_url === "./" && manifest.scope === "./");

  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf-8");
  const assets = [...sw.matchAll(/"\.\/([^"]*)"/g)].map(m => m[1]).filter(Boolean);
  await t.ok("sw.js: todo arquivo do cache existe", () => assets.length > 0 && assets.every(a => fs.existsSync(path.join(ROOT, a))));
  await t.ok("sw.js: HTML em network-first", () => /isDocument\(req\)/.test(sw) && /fetch\(req\)\.then/.test(sw));

  const linksHead = [...HTML.matchAll(/<link[^>]+href="([^"]+)"/g)].map(m => m[1]);
  await t.ok("head: manifest e ícones linkados existem", () => linksHead.every(h => fs.existsSync(path.join(ROOT, h))));

  // id repetido faz $(id) pegar o elemento errado em silêncio (já trocou o título do sheet de recorrente)
  const idsHtml = [...HTML.slice(0, HTML.indexOf("<script>")).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const repetidos = idsHtml.filter((id, i) => idsHtml.indexOf(id) !== i);
  await t.ok("nenhum id repetido no HTML" + (repetidos.length ? " (" + repetidos.join(",") + ")" : ""), () => repetidos.length === 0);

  // Pendência 6: toda cor da paleta tem versão com 4,5:1 contra texto branco (a auditoria não lê degradê, então a garantia é aqui)
  const objeto = nome => { const m = HTML.match(new RegExp("const " + nome + "=(\\{[^}]+\\})")); return m ? new Function("return " + m[1])() : null; };
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contraBranco = hex => 1.05 / (lum(hex) + 0.05);
  const pal = objeto("CAT_COLORS"), palTexto = objeto("CAT_COLORS_TEXTO");
  await t.ok("cores: toda cor da paleta tem versão para texto branco com pelo menos 4,5:1", () => pal && palTexto && Object.keys(pal).every(k => palTexto[k] && contraBranco(palTexto[k]) >= 4.5));
  await t.ok("cores: a versão para texto nunca é mais clara que a original", () => Object.keys(pal).every(k => lum(palTexto[k]) <= lum(pal[k]) + 1e-9));

  // Memória do projeto: o André cita pendências pelo número, então número nunca se repete nem é reaproveitado
  const claude = fs.readFileSync(path.join(ROOT, "CLAUDE.md"), "utf-8");
  const secao = titulo => { const i = claude.indexOf("\n## " + titulo); if (i < 0) return ""; const f = claude.indexOf("\n## ", i + 4); return claude.slice(i, f < 0 ? undefined : f); };
  const pend = secao("Pendências");
  const nums = [...pend.matchAll(/^(\d+)\. /gm)].map(m => +m[1]);
  const livre = +((pend.match(/Próximo número livre: (\d+)/) || [])[1] || 0);
  await t.ok("CLAUDE.md: pendências com número único (achei " + nums.join(",") + ")", () => nums.length > 0 && new Set(nums).size === nums.length);
  await t.ok("CLAUDE.md: próximo número livre = maior pendência + 1", () => livre === Math.max(...nums) + 1);
  await t.ok("CLAUDE.md: Registro de mudanças com ao menos uma linha datada", () => /^- \d{4}-\d{2}-\d{2}: /m.test(secao("Registro de mudanças")));
};
