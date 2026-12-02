/* Dados de exemplo usados pelas capturas (npm run screens) e pela auditoria (npm run auditoria). */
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

module.exports = { popular };
