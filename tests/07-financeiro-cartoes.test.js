/* Financeiro: cartões, parcelas, fatura, recorrentes, investimentos, gráficos. */
module.exports = async (t, { boot, ymd }) => {
  const h = await boot();
  const { w, $, q, qa, click, change, FIN, finPane, novaConta, novoLancamento } = h;
  const now = new Date(), ym = ymd(now).slice(0, 7), primeiro = ym + "-01";

  novaConta("Conta", "2000");
  finPane("cartoes");
  await t.ok("cadastra cartão", () => {
    click($("fin-add-cartao"));
    $("cartaoNome").value = "Roxinho"; $("cartaoLimite").value = "3000"; $("cartaoFech").value = "5"; $("cartaoVenc").value = "20";
    click($("cartaoSave"));
    const c = FIN().cartoes[0];
    return c && c.limite === 300000 && c.diaFechamento === 5 && c.diaVencimento === 20;
  });

  // sheet do "+" redesenhado: valor em destaque, categorias em chips, linhas que mudam com a origem
  await t.ok("sheet: tocar num chip escolhe a categoria e o lançamento sai com ela", () => {
    click($("fin-fab")); const id = qa("#txCatChips [data-txcat]")[2].dataset.txcat; click(q(`#txCatChips [data-txcat="${id}"]`));
    const marcado = q(`#txCatChips [data-txcat="${id}"]`).getAttribute("aria-pressed") === "true" && qa('#txCatChips [aria-pressed="true"]').length === 1;
    $("txValor").value = "45"; $("txDesc").value = "Chip"; click($("txSave"));
    const tx = FIN().transacoes.find(x => x.descricao === "Chip"), ok = marcado && tx && tx.categoriaId === id;
    if (tx) { w.openTxSheet(tx); click($("txDelete")); }  // não deixa o teste mexer no saldo usado adiante
    return ok && !FIN().transacoes.some(x => x.descricao === "Chip");
  });
  await t.ok("sheet: ao sair do campo o valor aparece como dinheiro (1300 vira R$ 1.300,00; 1.300 vira R$ 1,30 e isso fica visível)", () => {
    click($("fin-fab")); const v = $("txValor");
    v.value = "1300"; v.dispatchEvent(new w.Event("blur")); const a = v.value === "R$ 1.300,00";
    v.value = "1.300"; v.dispatchEvent(new w.Event("blur")); const b = v.value === "R$ 1,30";
    click(q("#txScrim .sheet-x")); return a && b;
  });
  await t.ok("sheet: receita esconde \"Pagar com\" e a situação vira Recebida / A receber", () => {
    click($("fin-fab")); click(q('#txTipo .seg[data-tt="receita"]'));
    const ok = $("txOrigemRow").hidden && $("txOrigemLbl").textContent === "Receber em" && /Recebida/.test($("txStatus").textContent) && /A receber/.test($("txStatus").textContent) && $("txScrim").dataset.tipo === "receita";
    click(q("#txScrim .sheet-x")); return ok;
  });
  await t.ok("sheet: no cartão some a situação, aparecem parcelas e a fatura em que a compra cai", () => {
    click($("fin-fab")); click(q('#txOrigemTipo .seg[data-ot="cartao"]'));
    $("txData").value = primeiro; change($("txData"));
    const c = FIN().cartoes[0], venc = w.faturaVenc(w.faturaComp(primeiro, c.diaFechamento), c.diaFechamento, c.diaVencimento);
    const ok = $("txStatusRow").hidden && !$("txParcRow").hidden && $("txFaturaInfo").textContent === "Fatura vence " + venc.slice(8) + "/" + venc.slice(5, 7);
    click(q("#txScrim .sheet-x")); return ok;
  });
  await t.ok("sheet: parcelas mostram quanto fica cada uma (100 em 3x: 1ª de R$ 33,34 e 2x de R$ 33,33)", () => {
    click($("fin-fab")); click(q('#txOrigemTipo .seg[data-ot="cartao"]'));
    $("txValor").value = "100"; $("txParcelas").value = "3"; h.input($("txParcelas"));
    const ok = $("txParcInfo").textContent === "1ª de R$ 33,34 e 2x de R$ 33,33" && /^1ª fatura vence/.test($("txFaturaInfo").textContent);
    $("txParcelas").value = "4"; h.input($("txParcelas")); const ok2 = $("txParcInfo").textContent === "4x de R$ 25,00";
    click(q("#txScrim .sheet-x")); return ok && ok2;
  });

  novoLancamento({ valor: 1200, desc: "Notebook", origem: "cartao", parcelas: 6, data: primeiro });
  const parcelas = () => FIN().transacoes.filter(x => x.descricao === "Notebook").sort((a, b) => a.parcela.atual - b.parcela.atual);
  await t.ok("1.200 em 6x gera 6 parcelas de 200 previstas no cartão", () => {
    const ps = parcelas();
    return ps.length === 6 && ps.every(p => p.valor === 20000 && p.origemTipo === "cartao" && p.status === "prevista") && new Set(ps.map(p => p.parcela.grupoId)).size === 1;
  });
  await t.ok("parcelas 1..6 em meses seguidos a partir deste", () => {
    const ps = parcelas(), meses = ps.map(p => p.data.slice(0, 7));
    return ps.map(p => p.parcela.atual).join("") === "123456" && new Set(meses).size === 6 && meses[0] === ym;
  });
  await t.ok("divisão com resto vai na parcela 1 (100 em 3x)", () => {
    novoLancamento({ valor: 100, desc: "Resto", origem: "cartao", parcelas: 3, data: primeiro });
    const ps = FIN().transacoes.filter(x => x.descricao === "Resto").sort((a, b) => a.parcela.atual - b.parcela.atual);
    return ps.map(p => p.valor).join(",") === "3334,3333,3333";
  });
  await t.ok("limite usado e disponível", () => /1\.300,00/.test($("fin-cartoes").textContent) && /1\.700,00/.test($("fin-cartoes").textContent));
  await t.ok("compra no cartão não mexe no saldo da conta", () => /2\.000,00/.test($("fin-head").textContent));
  // fechamento 5, vencimento 20, compras no dia 1: a fatura deste mês vence dia 20 e entra no comprometido
  await t.ok("parcelas da fatura deste mês entram no comprometido (200 + 33,34)", () => /Comprometido\s*-\s*R\$\s*233,34/.test($("fin-head").textContent));
  await t.ok("disponibilidade desconta a fatura (2.000 - 233,34)", () => /Disponibilidade real\s*R\$\s*1\.766,66/.test($("fin-head").textContent));

  await t.ok("pagar fatura gera 1 despesa na conta e baixa as parcelas", () => {
    click(q("#fin-cartoes [data-pay]"), "pagar fatura");
    const f = FIN();
    const pag = f.transacoes.find(x => x.origemTipo === "conta" && /Fatura/.test(x.descricao));
    const p1 = f.transacoes.find(x => x.descricao === "Notebook" && x.parcela.atual === 1);
    return pag && pag.valor === 20000 + 3334 && pag.status === "realizada" && p1.status === "realizada";
  });
  await t.ok("limite liberado após pagar (usado 1.066,66, disponível 1.933,34)", () => /1\.066,66/.test($("fin-cartoes").textContent) && /1\.933,34/.test($("fin-cartoes").textContent));

  await t.ok("excluir uma parcela apaga a compra inteira (com confirmação no cartão)", () => {
    finPane("resumo");
    const p2 = parcelas().find(p => p.parcela.atual === 2);
    click(q(`#fin-lancs [data-tx="${p2.id}"]`)); click($("txDelete"));
    return parcelas().length === 0;
  });

  // recorrentes
  finPane("recorrentes");
  await t.ok("cadastra recorrente mensal dia 10", () => {
    click($("fin-add-rec"));
    $("recDesc").value = "Aluguel"; $("recValor").value = "1300"; $("recFreq").value = "mensal"; change($("recFreq")); $("recDiaMes").value = "10";
    click($("recSave2"));
    const r = FIN().recorrentes[0];
    return r && r.valor === 130000 && r.ativo && /-10$/.test(r.proximaData);
  });
  await t.ok("total mensal de fixos", () => /1\.300,00/.test($("fin-recs").textContent));
  await t.ok("marcar pago lança e avança a próxima data", () => {
    const antes = FIN().recorrentes[0].proximaData;
    click(q("#fin-recs [data-recpay]"));
    const f = FIN(), tx = f.transacoes.find(x => x.descricao === "Aluguel" && x.recorrenteId);
    return tx && tx.status === "realizada" && f.recorrentes[0].proximaData > antes;
  });
  await t.ok("pausar recorrente", () => { click(q("#fin-recs [data-recpause]")); return FIN().recorrentes[0].ativo === false; });

  // investimentos
  finPane("investir");
  const novoInv = (nome, classe, apl, atu) => { click($("fin-add-inv")); $("invNome").value = nome; $("invClasse").value = classe; $("invAplicado").value = apl; $("invAtual").value = atu; click($("invSave")); };
  novoInv("Tesouro", "renda_fixa", "1000", "1200");
  await t.ok("rentabilidade positiva +R$ 200 (+20%)", () => /\+R\$\s*200,00/.test($("fin-invest").textContent) && /\+20,0%/.test($("fin-invest").textContent));
  novoInv("BTC", "cripto", "500", "400");
  await t.ok("rentabilidade negativa -R$ 100 (-20%)", () => /-R\$\s*100,00/.test($("fin-invest").textContent) && /-20,0%/.test($("fin-invest").textContent));
  await t.ok("donut de alocação desenhado", () => !!q("#fin-invest svg"));
  await t.ok("investimento não entra na disponibilidade", () => !/1\.600,00/.test($("fin-head").textContent));

  // gráficos
  finPane("graficos");
  await t.ok("gráficos: 3 cards com SVG", () => qa("#fin-graf .chart-card").length === 3 && qa("#fin-graf svg").length >= 3);
  await t.ok("rótulo do mês só com a inicial maiúscula (Dezembro de 2026)", () => /^[A-ZÀ-Ú][a-zà-úç]+ de \d{4}$/.test(q("#fin-graf .lbl").textContent));
  await t.ok("navegação de mês muda o rótulo", () => { const a = q("#fin-graf .lbl").textContent; click($("graf-prev")); return q("#fin-graf .lbl").textContent !== a; });

  /* Recorrente no cartão (pendência 2) e pagamento de fatura fora dos gastos por categoria */
  {
    const o = await boot();
    const ow = o.w;
    o.novaConta("Banco", "5000");
    o.finPane("cartoes");
    o.click(o.$("fin-add-cartao")); o.$("cartaoNome").value = "Azul & Cia"; o.$("cartaoLimite").value = "2000"; o.$("cartaoFech").value = "5"; o.$("cartaoVenc").value = "20"; o.click(o.$("cartaoSave"));
    const card = () => o.FIN().cartoes[0];
    o.finPane("recorrentes");
    await t.ok("recorrente: com cartão cadastrado, dá para escolher cartão", () => {
      o.click(o.$("fin-add-rec"));
      return o.$("recOrigemTipo").style.display !== "none" && o.$("recCartaoRow").style.display === "none";
    });
    await t.ok("recorrente: salvo com origem no cartão", () => {
      o.$("recDesc").value = "Netflix"; o.$("recValor").value = "55,90"; o.$("recFreq").value = "mensal"; o.change(o.$("recFreq")); o.$("recDiaMes").value = "10";
      o.click(o.q('#recOrigemTipo .seg[data-ro="cartao"]'));
      const vis = o.$("recCartaoRow").style.display === "" && o.$("recContaRow").style.display === "none";
      o.click(o.$("recSave2"));
      const rec = o.FIN().recorrentes[0];
      return vis && rec && rec.origemTipo === "cartao" && rec.origemId === card().id && rec.valor === 5590;
    });
    await t.ok("recorrente: lista mostra o cartão como origem", () => /Azul & Cia \(cartão\)/.test(o.$("fin-recs").textContent));
    await t.ok("recorrente: editar mostra o título certo e receita não oferece cartão", () => {
      o.click(o.q("#fin-recs [data-recedit]"));
      const titulo = o.$("recSheetTitle2").textContent === "Editar recorrente";
      o.click(o.q('#recTipo .seg[data-rt="receita"]'));
      const ok = titulo && o.$("recOrigemTipo").style.display === "none" && o.$("recContaRow").style.display === "";
      o.click(o.q("#recScrim2 .sheet-x"));
      return ok;
    });
    await t.ok("recorrente no cartão entra no comprometido pelo vencimento da fatura, não pela data da cobrança", () => {
      const rec = o.FIN().recorrentes[0];
      const venc = ow.faturaVenc(ow.faturaComp(rec.proximaData, 5), 5, 20);
      return ow.recVencimento(rec) === venc && ow.comprometido() === (venc <= ow.endOfMonthStr() ? 5590 : 0);
    });
    await t.ok("marcar pago no cartão lança prevista na fatura, avisa e não mexe no saldo", () => {
      const antes = o.FIN().recorrentes[0].proximaData;
      o.click(o.q("#fin-recs [data-recpay]"));
      const f = o.FIN(), tx = f.transacoes.find(x => x.descricao === "Netflix");
      return tx && tx.origemTipo === "cartao" && tx.origemId === card().id && tx.status === "prevista" && f.recorrentes[0].proximaData > antes
        && /fatura/.test(o.toastText()) && ow.saldoConta(f.contas[0].id) === 500000 && ow.limiteUsado(card().id) === 5590;
    });
    await t.ok("fatura paga: entra no saldo, mas gasto por categoria conta só as compras", () => {
      o.novoLancamento({ valor: 100, desc: "Mercado no cartão", origem: "cartao", data: ow.todayStr() });
      ow.faturasAbertas(card().id).forEach(f => ow.pagarFatura(card().id, f.comp));
      const f = o.FIN(), pags = f.transacoes.filter(x => x.fatura);
      const meses = [...new Set(f.transacoes.map(x => x.data.slice(0, 7)))];
      const gasto = meses.reduce((a, m) => a + Object.values(ow.gastoPorCategoria(m)).reduce((x, y) => x + y, 0), 0);
      return pags.length >= 1 && pags.every(p => p.fatura.cartaoId === card().id && p.descricao === "Fatura Azul & Cia")
        && gasto === 5590 + 10000 && ow.saldoConta(f.contas[0].id) === 500000 - 15590;
    });
    await t.ok("migração: pagamento de fatura antigo é reconhecido pela descrição; o resto fica normal", () => {
      const m = ow.finMigra({ categorias: [{ id: "k", tipo: "despesa" }], recorrentes: [{ id: "r" }], cartoes: [{ id: "c1", nome: "A&B", contaPagamentoId: "b1" }],
        transacoes: [{ tipo: "despesa", origemTipo: "conta", origemId: "b1", descricao: "Fatura A&amp;B" }, { tipo: "despesa", origemTipo: "conta", origemId: "b1", descricao: "Padaria" }] });
      return m.transacoes[0].fatura.cartaoId === "c1" && m.transacoes[1].fatura === null && m.categorias[0].orcamento === 0 && m.recorrentes[0].origemTipo === "conta";
    });
    await t.ok("excluir o cartão apaga os recorrentes dele", () => {
      o.finPane("cartoes"); o.click(o.q("#fin-cartoes [data-editcard]")); o.click(o.$("cartaoDelete")); o.click(o.$("confirmOk"));
      return o.FIN().cartoes.length === 0 && o.FIN().recorrentes.length === 0;
    });
  }
};
