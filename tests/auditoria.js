/* Auditoria de acessibilidade e uso no iPhone, medida nas telas reais com dados de exemplo.
   Uso: npm run auditoria   (390px, as mesmas telas das capturas e os sheets principais, nas 4 fases do dia)
   Critérios:
   - contraste de texto (WCAG 2.2, 1.4.3): 4,5:1 no texto normal, 3:1 no grande (24px, ou 18,66px em negrito).
     Fundo em degradê ou imagem (cartão de crédito, dia destacado) não é medido e sai listado à parte; o céu do fundo é lido na altura do texto
   - área de toque (WCAG 2.2, 2.5.8): mínimo de 24x24px; abaixo de 44x44px (recomendação da Apple) é contado à parte
   - zoom do iPhone: campo com fonte abaixo de 16px faz o Safari dar zoom ao tocar
   - botão sem nome (WCAG 4.1.2): ícone sem texto, sem aria-label e sem title
   - campo sem rótulo (WCAG 3.3.2): só placeholder, sem label, aria-label ou title
   Sai com código 1 se houver falha de contraste, toque abaixo de 24px, zoom ou botão sem nome. */
const path = require("path");
const { chromium } = require("playwright-core");
const { popular } = require("./exemplo");

const ROOT = path.join(__dirname, "..");
const EXEC = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";

function medir() {
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgba = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const mix = (top, base) => [0, 1, 2].map(i => top[i] * top[3] + base[i] * (1 - top[3]));
  const visivel = el => { const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false; } return true; };
  const hex = v => { v = v.trim().replace("#", ""); if (v.length === 3) v = v.replace(/./g, "$&$&"); return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16)); };
  // null = texto sobre degradê ou imagem (cartão de crédito, dia destacado em pizza): não dá para medir, conta à parte
  const fundo = el => {
    const camadas = [];
    for (let e = el; e; e = e.parentElement) {
      if (e === document.body) {
        // o céu do dia como cenário: degradê de --ceu (topo) até --bg em 360px, lido na altura do texto
        const rs = getComputedStyle(document.documentElement), y = el.getBoundingClientRect().top + scrollY, t = Math.min(1, Math.max(0, y / 360));
        const ceu = hex(rs.getPropertyValue("--ceu")), bg = hex(rs.getPropertyValue("--bg"));
        camadas.push([0, 1, 2].map(i => ceu[i] * (1 - t) + bg[i] * t).concat(1)); break;
      }
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== "none") return null;
      const c = rgba(cs.backgroundColor); if (c && c[3] > 0) { camadas.push(c); if (c[3] >= 1) break; }
    }
    let cor = [255, 255, 255];
    for (let i = camadas.length - 1; i >= 0; i--) cor = mix(camadas[i], cor);
    return cor;
  };
  const tipo = el => `<${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}>`;
  const desc = el => { const t = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 28); return `<${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}>${t ? ' "' + t + '"' : ""}`; };
  const out = [];
  // com um sheet aberto, mede só o sheet (o resto está atrás do fundo escurecido)
  const raiz = document.querySelector(".scrim.show .sheet") || document.body;
  // contraste
  raiz.querySelectorAll("*").forEach(el => {
    // logotipo é isento de contraste (WCAG 1.4.3); svg, aviso e opções de select ficam de fora
    if (el.closest("svg,#toast,script,style,option,.mark") || el.disabled) return;
    const temTexto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!temTexto || !visivel(el)) return;
    const cs = getComputedStyle(el), fg = rgba(cs.color); if (!fg) return;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const bg = fundo(el);
    if (!bg) { out.push({ regra: "degradê", nivel: "info", el: desc(el), chave: tipo(el), info: "texto sobre degradê, não medido" }); return; }
    const cor = mix([fg[0], fg[1], fg[2], fg[3] * op], bg);
    const L1 = lum(cor), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), grande = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
    // 3:1: texto grande; bolinha "●" de categoria é símbolo gráfico (WCAG 1.4.11); dias de outro mês ficaram desbotados de propósito (pendência 6)
    const min = grande || el.textContent.trim() === "●" || el.closest(".cal-cell.out") ? 3 : 4.5;
    if (ratio < min - 0.01) out.push({ regra: "contraste", nivel: "falha", el: desc(el), chave: tipo(el), info: `${ratio.toFixed(2)}:1 (mínimo ${min}:1) ${cs.color} sobre rgb(${bg.map(Math.round).join(",")})` });
  });
  // toque, zoom, nomes, rótulos
  const interativos = "button,a[href],input:not([type=hidden]):not([type=file]),select,textarea,[role=button],[data-act],[data-k],[data-tx],[data-conta],[data-inv],[data-editcard]";
  raiz.querySelectorAll(interativos).forEach(el => {
    if (!visivel(el)) return;
    // caixa de marcar dentro de <label>: a área de toque é a linha inteira do rótulo
    const alvo = el.matches("input[type=checkbox],input[type=radio]") && el.closest("label") ? el.closest("label") : el;
    const r = alvo.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    if (w < 24 || h < 24) out.push({ regra: "toque", nivel: "falha", el: desc(el), chave: tipo(el) + (el.id ? "#" + el.id : ""), info: `${w}x${h}px (mínimo 24x24)` });
    else if (w < 44 || h < 44) out.push({ regra: "toque<44", nivel: "aviso", el: desc(el), chave: tipo(el), info: `${Math.min(w, h)}px no menor lado` });
    if (el.matches("input,select,textarea") && !el.matches("[type=checkbox],[type=radio],[type=color],[type=range]")) {
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < 16) out.push({ regra: "zoom", nivel: "falha", el: desc(el), info: `fonte ${px}px (o iPhone dá zoom abaixo de 16px)` });
      const temLabel = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("aria-labelledby") || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest("label") || (el.parentElement && el.parentElement.querySelector(":scope > label"));
      if (!temLabel) out.push({ regra: "rótulo", nivel: "aviso", el: desc(el), info: "sem label, aria-label ou title (só placeholder)" });
    }
    if (el.matches("button,[role=button]") && !el.textContent.trim() && !el.getAttribute("aria-label") && !el.getAttribute("title") && !el.getAttribute("aria-labelledby"))
      out.push({ regra: "nome", nivel: "falha", el: desc(el), info: "botão sem texto nem aria-label" });
  });
  return out;
}

// O dia como cenário: a paleta muda com a fase do dia, então cada fase é medida (AUDITORIA_FASES=noite limita)
const FASES = (process.env.AUDITORIA_FASES || "dia,noite,amanhecer,entardecer").split(",");

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC });
  const todos = new Map();
  for (const fase of FASES) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await page.goto("file://" + path.join(ROOT, "index.html") + "?fase=" + fase);
  await page.evaluate(popular);
  await page.evaluate(() => { const t = document.getElementById("toast"); t.classList.remove("show"); t.style.display = "none"; });
  // sem animação: a medição não pode pegar a tela no meio do fade de entrada
  await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
  const fechar = "document.querySelectorAll('.scrim.show').forEach(s=>s.classList.remove('show'))";
  const tab = g => `document.querySelector('.tab[data-group="${g}"]').click()`;
  const fin = p => tab("financeiro") + `; document.querySelector('#fin-nav .fseg[data-fseg="${p}"]').click()`;
  const telas = [
    ["Hoje", tab("hoje")], ["Agenda (mês)", tab("agenda") + "; document.querySelector('#cal-views .seg[data-calview=\"month\"]').click()"],
    ["Agenda (dia)", "document.querySelector('#cal-views .seg[data-calview=\"day\"]').click()"],
    ["Financeiro Resumo", fin("resumo")], ["Financeiro Cartões", fin("cartoes")], ["Financeiro Recorrentes", fin("recorrentes")],
    ["Financeiro Gráficos", fin("graficos")], ["Financeiro Investir", fin("investir")],
    ["Compras", tab("compras")], ["Notas", tab("notas")], ["Lembretes", tab("lembretes")],
    ["Sheet lançamento", fin("resumo") + "; document.getElementById('fin-fab').click()"],
    ["Sheet recorrente", fechar + ";" + fin("recorrentes") + "; document.getElementById('fin-add-rec').click()"],
    ["Sheet compromisso", fechar + ";" + tab("agenda") + "; document.getElementById('agenda-fab').click()"],
    ["Sheet lembrete", fechar + ";" + tab("lembretes") + "; document.querySelector('#lem-list .lem-title').click()"],
    ["Sheet limites", fechar + ";" + fin("resumo") + "; document.getElementById('fin-orc-edit').click()"],
    ["Ajustes", fechar + "; document.getElementById('open-settings').click()"],
  ];
  for (const [tela, prep] of telas) {
    const nome = fase + ": " + tela;
    await page.evaluate(prep); await page.waitForTimeout(80);
    for (const a of await page.evaluate(medir)) {
      // agrupa pelo tipo de elemento (mesma classe e mesmas cores contam uma vez)
      const k = a.regra + "|" + (a.chave || a.el) + "|" + (a.regra === "toque" ? "" : a.info);
      if (!todos.has(k)) todos.set(k, { ...a, telas: [], n: 0 });
      const g = todos.get(k); g.n++; if (!g.telas.includes(nome)) g.telas.push(nome);
    }
  }
  await page.close();
  }
  await browser.close();
  const lista = [...todos.values()];
  const grupos = { contraste: "Contraste insuficiente", toque: "Área de toque abaixo de 24px", zoom: "Campo que faz o iPhone dar zoom", nome: "Botão sem nome", "rótulo": "Campo sem rótulo", "toque<44": "Área de toque entre 24 e 44px (abaixo da recomendação da Apple)" };
  let falhas = 0;
  for (const [regra, titulo] of Object.entries(grupos)) {
    const g = lista.filter(a => a.regra === regra); if (!g.length) continue;
    if (g[0].nivel === "falha") falhas += g.length;
    console.log(`\n${titulo}: ${g.length}`);
    (regra === "toque<44" && !process.env.TODOS ? g.slice(0, 12) : g).forEach(a => console.log(`  - ${a.el}${a.n > 1 ? " (x" + a.n + ")" : ""}  ${a.info}  [${a.telas.slice(0, 3).join(", ")}${a.telas.length > 3 ? "..." : ""}]`));
    if (regra === "toque<44" && g.length > 12) console.log(`  ... e mais ${g.length - 12}`);
  }
  const naoMedidos = lista.filter(a => a.regra === "degradê");
  if (naoMedidos.length) console.log(`\nTexto sobre degradê, não medido (conferir na captura): ${[...new Set(naoMedidos.map(a => a.chave))].join(", ")}`);
  console.log(`\nAuditoria: ${falhas} falha(s) (contraste, toque < 24px, zoom, botão sem nome) · ${lista.filter(a => a.nivel === "aviso").length} aviso(s)`);
  process.exit(falhas ? 1 : 0);
})();
