/* Financeiro: cartões, parcelas, fatura, recorrentes, investimentos, gráficos. */
module.exports = async (t, { boot, ymd }) => {
  const h = await boot();
  const { $, q, qa, click, change, FIN, finPane, novaConta, novoLancamento } = h;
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
};
