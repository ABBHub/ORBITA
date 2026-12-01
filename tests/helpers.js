/* Utilitários compartilhados pelos testes do órbita.
   Cada chamada a boot() sobe uma instância nova e limpa do app no jsdom. */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const ROOT = path.join(__dirname, "..");
const HTML = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, "0");
/* data local no formato do app (YYYY-MM-DD) */
function ymd(dt) { return dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate()); }
function thisMonth(day) { const t = new Date(); return t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(day); }

async function boot() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(e.message));
  // url https é obrigatória: sem ela o localStorage não existe no jsdom
  const dom = new JSDOM(HTML, { runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, url: "https://example.org/" });
  const w = dom.window, d = w.document;
  await sleep(30);
  const $ = id => d.getElementById(id);
  const req = (el, what) => { if (!el) throw new Error("elemento não encontrado: " + (what || "?")); return el; };
  const click = (el, what) => req(el, what).dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
  const input = (el, what) => req(el, what).dispatchEvent(new w.Event("input", { bubbles: true }));
  const change = (el, what) => req(el, what).dispatchEvent(new w.Event("change", { bubbles: true }));
  const q = sel => d.querySelector(sel);
  const qa = sel => [...d.querySelectorAll(sel)];
  const ST = () => JSON.parse(w.localStorage.getItem("orbita.v1") || "null");
  const FIN = () => JSON.parse(w.localStorage.getItem("orbita_financeiro") || "null");
  const shown = id => req($(id), id).classList.contains("show");
  const tab = group => click(q(`.tab[data-group="${group}"]`), "aba " + group);
  const finPane = p => click(q(`#fin-nav .fseg[data-fseg="${p}"]`), "sub-aba " + p);
  const toastText = () => $("toast").textContent;
  /* erros de script reais (ignora APIs que o jsdom não implementa, como scrollTo) */
  const scriptErrors = () => errors.filter(e => !/Not implemented|serviceWorker/.test(e));

  /* atalhos de fluxo usados em vários testes */
  function addMercado(name, secVal) {
    $("m-name").value = name;
    $("m-sec").value = secVal === undefined ? "auto" : secVal;
    click($("m-add"), "m-add");
  }
  function novaConta(nome, saldo) {
    tab("financeiro"); finPane("resumo");
    click($("fin-add-conta"));
    $("contaNome").value = nome; $("contaSaldoIni").value = saldo;
    click($("contaSave"));
  }
  function novoLancamento({ tipo = "despesa", valor, desc = "", status = "realizada", origem = "conta", parcelas, data }) {
    click($("fin-fab"));
    click(q(`#txTipo .seg[data-tt="${tipo}"]`), "tipo " + tipo);
    if (origem === "cartao") click(q('#txOrigemTipo .seg[data-ot="cartao"]'), "origem cartão");
    else click(q(`#txStatus .seg[data-ts="${status}"]`), "status " + status);
    $("txValor").value = String(valor); $("txDesc").value = desc;
    if (data) $("txData").value = data;
    if (parcelas) $("txParcelas").value = String(parcelas);
    click($("txSave"));
  }

  return { dom, w, d, $, q, qa, click, input, change, ST, FIN, shown, tab, finPane, toastText, scriptErrors, errors,
           addMercado, novaConta, novoLancamento, sleep, ymd, thisMonth };
}

module.exports = { boot, sleep, ymd, thisMonth, ROOT, HTML };
