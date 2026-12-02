/* Capturas de tela do órbita em largura de celular, com dados de exemplo.
   Uso: npm run screens   (saída em tests/screens-out/<largura>/)
   Além das imagens, aponta automaticamente: rolagem horizontal, texto cortado na barra de abas
   e elementos que vazam da largura da tela. */
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright-core");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "screens-out");
const LARGURAS = [{ w: 390, h: 844 }, { w: 360, h: 760 }];
const EXEC = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";

/* Popula o app pela própria interface (mesmos caminhos que o usuário usa). Roda dentro da página. */
function popular() {
  const $ = id => document.getElementById(id);
  const click = el => el.click();
  const qs = s => document.querySelector(s);
  const tab = g => click(qs(`.tab[data-group="${g}"]`));
  const pad = n => String(n).padStart(2, "0");
  const t = new Date(), ym = t.getFullYear() + "-" + pad(t.getMonth() + 1);
  const hoje = ym + "-" + pad(t.getDate());

  tab("compras");
  ["maçã", "banana", "frango", "leite", "pão francês", "detergente", "cerveja", "arroz", "shampoo"].forEach(n => { $("m-name").value = n; $("m-sec").value = "auto"; click($("m-add")); });
  click(qs("#m-list li.item [data-act='toggle']"));

  tab("notas");
  [["Mercado do mês", "arroz, feijão, café"], ["Ideias", "1. órbita no celular\n2. backup semanal"], ["Senha do wifi", "fica na geladeira"]]
    .forEach(([a, b]) => { $("n-title").value = a; $("n-body").value = b; click($("n-add")); });

  tab("agenda");
  const ev = (titulo, data, cat, ini, fim, destacar, diaInteiro) => {
    click($("agenda-fab"));
    $("evTitle").value = titulo; $("evDate").value = data; $("evCat").selectedIndex = cat;
    $("evAllDay").checked = !!diaInteiro; $("evAllDay").dispatchEvent(new Event("change"));
    setTP("evStart", ini); setTP("evEnd", fim);
    $("evHighlight").checked = !!destacar;
    click($("evSave"));
  };
  ev("Reunião HC", hoje, 1, "09:00", "10:00", true);
  ev("Prova de estatística", hoje, 2, "09:30", "11:00", true);
  ev("Academia", hoje, 0, "18:00", "19:00");
  ev("Aniversário da mãe", ym + "-" + pad(Math.min(28, t.getDate() + 3)), 3, "09:00", "10:00", true, true);

  tab("lembretes");
  ["Pagar boleto do condomínio", "Ligar pro banco", "Renovar CNH"].forEach(n => { $("lem-name").value = n; click($("lem-add")); });
  // um lembrete atrasado (ontem) para a tela Hoje
  const ontem = new Date(); ontem.setDate(ontem.getDate() - 1);
  click(document.querySelectorAll("#lem-list .lem-title")[2]); $("lemDate").value = ontem.getFullYear() + "-" + pad(ontem.getMonth() + 1) + "-" + pad(ontem.getDate()); click($("lemSave"));

  tab("financeiro");
  click($("fin-add-conta")); $("contaNome").value = "Nubank"; $("contaInst").value = "Nu"; $("contaSaldoIni").value = "5000"; click($("contaSave"));
  const tx = (tipo, valor, desc, status, origem, parcelas, cat) => {
    click($("fin-fab"));
    click(qs(`#txTipo .seg[data-tt="${tipo}"]`));
    if (cat) { const o = [...$("txCat").options].find(o => o.textContent.includes(cat)); if (o) $("txCat").value = o.value; }
    if (origem === "cartao") click(qs('#txOrigemTipo .seg[data-ot="cartao"]')); else click(qs(`#txStatus .seg[data-ts="${status}"]`));
    $("txValor").value = valor; $("txDesc").value = desc;
    if (parcelas) $("txParcelas").value = parcelas;
    click($("txSave"));
  };
  tx("receita", "7500", "Salário", "realizada");
  tx("despesa", "320", "Mercado", "realizada", null, null, "Alimentação");
  tx("despesa", "180", "Conta de luz", "prevista", null, null, "Moradia");
  click(qs('#fin-nav .fseg[data-fseg="cartoes"]'));
  click($("fin-add-cartao")); $("cartaoNome").value = "Roxinho"; $("cartaoLimite").value = "8000"; $("cartaoFech").value = "5"; $("cartaoVenc").value = "12"; click($("cartaoSave"));
  tx("despesa", "2400", "Notebook", null, "cartao", "6", "Educação");
  tx("despesa", "95", "Cinema", null, "cartao", null, "Lazer");
  click(qs('#fin-nav .fseg[data-fseg="recorrentes"]'));
  click($("fin-add-rec")); $("recDesc").value = "Aluguel"; $("recValor").value = "1300"; click($("recSave2"));
  click($("fin-add-rec")); $("recDesc").value = "Netflix"; $("recValor").value = "55,90"; click(qs('#recOrigemTipo .seg[data-ro="cartao"]')); click($("recSave2"));
  click(qs('#fin-nav .fseg[data-fseg="investir"]'));
  [["Tesouro Selic", "renda_fixa", "10000", "10800"], ["ITSA4", "acoes", "3000", "2850"], ["HGLG11", "fii", "2000", "2150"]]
    .forEach(([n, c, a, v]) => { click($("fin-add-inv")); $("invNome").value = n; $("invClasse").value = c; $("invAplicado").value = a; $("invAtual").value = v; click($("invSave")); });
  click(qs('#fin-nav .fseg[data-fseg="resumo"]'));
  // orçamento: Alimentação perto do limite, Lazer estourado, Educação folgada
  click($("fin-orc-edit"));
  const lim = (nome, v) => { const r = [...document.querySelectorAll("#orcList .orc-edit-row")].find(x => x.textContent.includes(nome)); if (r) r.querySelector("input").value = v; };
  lim("Alimentação", "400"); lim("Lazer", "80"); lim("Educação", "1000");
  click($("orcSave"));
}

/* Inspeção automática de problemas de layout. Roda dentro da página. */
function inspecionar() {
  const avisos = [];
  const vw = window.innerWidth;
  if (document.documentElement.scrollWidth > vw + 1) avisos.push(`rolagem horizontal: conteúdo com ${document.documentElement.scrollWidth}px numa tela de ${vw}px`);
  document.querySelectorAll(".tab span:first-of-type").forEach(s => { if (s.scrollWidth > s.clientWidth + 1) avisos.push(`texto cortado na aba "${s.textContent}"`); });
  // Navegação por segmentos precisa caber inteira (o filtro de "vaza da tela" abaixo ignora o que está dentro de área rolável)
  document.querySelectorAll(".segmented, .fin-subnav").forEach(n => {
    if (n.offsetParent && n.scrollWidth > n.clientWidth + 1) avisos.push(`navegação não cabe: ${n.scrollWidth - n.clientWidth}px de opções escondidas em #${n.id || n.className}`);
  });
  document.querySelectorAll(".view.show *, nav.tabs *").forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.right > vw + 1 && getComputedStyle(el).position !== "fixed") {
      let p = el.parentElement, rolavel = false;
      while (p) { const ox = getComputedStyle(p).overflowX; if (ox === "auto" || ox === "scroll" || ox === "hidden") { rolavel = true; break; } p = p.parentElement; }
      if (!rolavel) avisos.push(`vaza da tela: <${el.tagName.toLowerCase()} class="${el.className}"> termina em ${Math.round(r.right)}px`);
    }
  });
  return [...new Set(avisos)].slice(0, 12);
}

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC });
  let totalAvisos = 0;
  for (const { w, h } of LARGURAS) {
    const dir = path.join(OUT, String(w));
    fs.mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const erros = [];
    page.on("pageerror", e => erros.push(e.message));
    await page.goto("file://" + path.join(ROOT, "index.html"));
    await page.evaluate(popular);
    await page.waitForTimeout(150);

    const shot = async (nome, prep) => {
      if (prep) { await page.evaluate(prep); await page.waitForTimeout(120); }
      await page.evaluate(() => document.getElementById("toast").classList.remove("show")); // aviso temporário do preenchimento
      await page.waitForTimeout(250); // espera o aviso terminar de sumir
      await page.screenshot({ path: path.join(dir, nome + ".png") });
      const avisos = await page.evaluate(inspecionar);
      totalAvisos += avisos.length;
      console.log(`${w}px  ${nome.padEnd(22)} ${avisos.length ? "ATENÇÃO" : "ok"}`);
      avisos.forEach(a => console.log("        - " + a));
    };
    const tab = g => `document.querySelector('.tab[data-group="${g}"]').click(); window.scrollTo(0,0)`;
    const fin = p => `document.querySelector('.tab[data-group="financeiro"]').click(); document.querySelector('#fin-nav .fseg[data-fseg="${p}"]').click(); window.scrollTo(0,0)`;

    await shot("00-hoje", tab("hoje"));
    await shot("00-hoje-busca", "document.getElementById('busca').value='ban'; document.getElementById('busca').dispatchEvent(new Event('input'))");
    await page.evaluate("document.getElementById('busca').value=''; document.getElementById('busca').dispatchEvent(new Event('input'))");
    await shot("01-agenda-mes", tab("agenda") + "; document.querySelector('#cal-views .seg[data-calview=\"month\"]').click()");
    await shot("02-agenda-semana", "document.querySelector('#cal-views .seg[data-calview=\"week\"]').click()");
    await shot("03-agenda-dia", "document.querySelector('#cal-views .seg[data-calview=\"day\"]').click()");
    await page.evaluate("document.querySelector('#cal-views .seg[data-calview=\"month\"]').click()");
    await shot("04-financeiro-resumo", fin("resumo"));
    await shot("05-financeiro-cartoes", fin("cartoes"));
    await shot("06-financeiro-recorrentes", fin("recorrentes"));
    await shot("07-financeiro-graficos", fin("graficos"));
    await shot("08-financeiro-investir", fin("investir"));
    await shot("09-compras-mercado", tab("compras"));
    await shot("10-notas", tab("notas"));
    await shot("11-lembretes", tab("lembretes"));
    await shot("12-sheet-lancamento", fin("resumo") + "; document.getElementById('fin-fab').click()");
    await page.evaluate("document.querySelectorAll('.scrim.show').forEach(s=>s.classList.remove('show'))");
    await shot("13-ajustes", "document.getElementById('open-settings').click()");
    await page.evaluate("document.querySelectorAll('.scrim.show').forEach(s=>s.classList.remove('show'))");
    await shot("14-orcamento-resumo", fin("resumo") + "; document.getElementById('fin-orc').scrollIntoView()");
    await shot("15-orcamento-limites", "document.getElementById('fin-orc-edit').click()");
    await page.evaluate("document.querySelectorAll('.scrim.show').forEach(s=>s.classList.remove('show'))");
    await shot("16-recorrente-cartao", fin("recorrentes") + "; document.querySelector('#fin-recs [data-recedit]:last-of-type') && [...document.querySelectorAll('#fin-recs [data-recedit]')].pop().click()");

    if (erros.length) { totalAvisos += erros.length; console.log(`${w}px  ERROS DE SCRIPT: ` + erros.join(" | ")); }
    await page.close();
  }

  // 320px (iPhone SE de 1ª geração): as sub-abas do Financeiro não cabem; precisa haver esmaecido e a aba tocada precisa ficar visível
  {
    const dir = path.join(OUT, "320");
    fs.mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 1 });
    await page.goto("file://" + path.join(ROOT, "index.html"));
    const barra = await page.evaluate(() => ({ rola: document.documentElement.scrollWidth > 321, cortadas: [...document.querySelectorAll(".tab span:first-of-type")].filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent) }));
    await page.screenshot({ path: path.join(dir, "barra-de-abas.png"), clip: { x: 0, y: 560, width: 320, height: 80 } });
    if (barra.rola || barra.cortadas.length) { totalAvisos++; console.log("320px  barra de abas: " + (barra.rola ? "rolagem horizontal " : "") + barra.cortadas.join(", ")); }
    else console.log("320px  barra-de-abas           ok");
    const r = await page.evaluate(() => {
      document.querySelector('.tab[data-group="financeiro"]').click();
      const n = document.getElementById("fin-nav"), antes = n.classList.contains("mais-dir");
      document.querySelector('#fin-nav .fseg[data-fseg="investir"]').click();
      const b = document.querySelector('#fin-nav .fseg[data-fseg="investir"]').getBoundingClientRect(), nr = n.getBoundingClientRect();
      return { rola: n.scrollWidth > n.clientWidth + 1, antes, visivel: b.left >= nr.left - 1 && b.right <= nr.right + 1, esq: n.classList.contains("mais-esq") };
    });
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(dir, "financeiro-subabas.png"), clip: { x: 0, y: 0, width: 320, height: 380 } });
    const avisos = [];
    if (r.rola && !r.antes) avisos.push("sub-abas escondidas sem esmaecido na direita");
    if (r.rola && !r.visivel) avisos.push("sub-aba tocada ficou fora da área visível");
    if (r.rola && !r.esq) avisos.push("rolou e não esmaeceu a esquerda");
    totalAvisos += avisos.length;
    console.log(`320px  ${"financeiro-subabas".padEnd(22)} ${avisos.length ? "ATENÇÃO" : "ok"}${r.rola ? "" : " (coube inteiro)"}`);
    avisos.forEach(a => console.log("        - " + a));
    await page.close();
  }
  await browser.close();
  console.log(`\nCapturas em ${path.relative(ROOT, OUT)}/  ·  ${totalAvisos ? totalAvisos + " aviso(s) de layout pra revisar" : "nenhum aviso de layout"}`);
})().catch(e => { console.error(e); process.exit(1); });
