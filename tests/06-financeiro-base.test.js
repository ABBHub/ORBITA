/* Financeiro, motor base: saldo híbrido, prevista x realizada, comprometido, ajuste, privacidade. */
module.exports = async (t, { boot }) => {
  const h = await boot();
  const { $, q, click, FIN, novaConta, novoLancamento } = h;
  const head = () => $("fin-head").textContent;
  const conta = () => FIN().contas[0];

  await t.ok("estado vazio convida a criar conta", () => { h.tab("financeiro"); return /Nenhuma conta ainda/.test($("fin-contas").textContent); });
  await t.ok("categorias padrão criadas (inclui Ajuste de saldo)", () => FIN().categorias.length >= 13 && FIN().categorias.some(c => c.nome === "Ajuste de saldo"));

  novaConta("Principal", "1000");
  await t.ok("conta guarda saldo inicial em centavos", () => conta().saldoInicial === 100000);
  await t.ok("saldo total R$ 1.000,00", () => /Saldo total\s*R\$\s*1\.000,00/.test(head()));

  novoLancamento({ tipo: "receita", valor: 500, desc: "Freela" });
  await t.ok("receita realizada soma no saldo (1.500)", () => /1\.500,00/.test($("fin-contas").textContent));

  novoLancamento({ tipo: "despesa", valor: 200, desc: "Luz", status: "prevista" });
  await t.ok("despesa prevista não mexe no saldo", () => /Saldo total\s*R\$\s*1\.500,00/.test(head()));
  await t.ok("despesa prevista entra no comprometido", () => /Comprometido\s*-\s*R\$\s*200,00/.test(head()));
  await t.ok("disponibilidade real = 1.300", () => /Disponibilidade real\s*R\$\s*1\.300,00/.test(head()));

  novoLancamento({ tipo: "despesa", valor: "100,50", desc: "Mercado" });
  await t.ok("despesa realizada com centavos (1.399,50)", () => /1\.399,50/.test($("fin-contas").textContent));
  await t.ok("valores nunca viram float no storage", () => FIN().transacoes.every(x => Number.isInteger(x.valor)));

  await t.ok("ajuste de saldo cria lançamento com a diferença", () => {
    click(q("#fin-contas [data-conta]"));
    $("contaAjusteVal").value = "2000"; click($("contaAjusteBtn"));
    const aj = FIN().transacoes.find(x => x.tipo === "ajuste");
    click(q("#contaScrim .sheet-x"));
    return aj && aj.valor === 60050 && /2\.000,00/.test($("fin-contas").textContent);
  });
  await t.ok("ajuste preserva o histórico (nada apagado)", () => FIN().transacoes.length === 4);

  await t.ok("olho esconde todos os valores", () => {
    click($("fin-eye"));
    const escondeu = !/R\$\s*\d/.test(head()) && /••••/.test(head()) && !/R\$\s*\d/.test($("fin-contas").textContent);
    click($("fin-eye"));
    return escondeu && /R\$\s*\d/.test(head());
  });
  await t.ok("editar lançamento muda o valor", () => {
    click(q('#fin-lancs [data-tx]'));
    const aberto = h.shown("txScrim");
    $("txValor").value = "1"; click($("txSave"));
    return aberto && FIN().transacoes.some(x => x.valor === 100);
  });

  /* Pendência 4: sub-abas em tela estreita. O jsdom não calcula layout, então as medidas são simuladas;
     o layout real (cabe inteiro em 360px, esmaecido em 320px) é conferido pelo npm run screens. */
  const nav = $("fin-nav");
  const medir = (scroll, client, left) => {
    Object.defineProperty(nav, "scrollWidth", { value: scroll, configurable: true });
    Object.defineProperty(nav, "clientWidth", { value: client, configurable: true });
    Object.defineProperty(nav, "scrollLeft", { value: left, configurable: true, writable: true });
    h.w.finNavFit();
  };
  const cls = () => (nav.classList.contains("mais-esq") ? "E" : "") + (nav.classList.contains("mais-dir") ? "D" : "");
  await t.ok("sub-abas: cinco opções num controle segmentado", () => h.qa("#fin-nav .fseg").length === 5 && nav.parentElement.classList.contains("fin-subnav-box"));
  await t.ok("sub-abas cabendo: sem esmaecido", () => { medir(320, 320, 0); return cls() === ""; });
  await t.ok("sub-abas sobrando à direita: esmaece só a direita", () => { medir(455, 288, 0); return cls() === "D"; });
  await t.ok("sub-abas rolada até o fim: esmaece só a esquerda", () => { medir(455, 288, 167); return cls() === "E"; });
  await t.ok("sub-abas no meio da rolagem: esmaece os dois lados", () => { medir(455, 288, 80); return cls() === "ED"; });
  await t.ok("tocar numa sub-aba escondida rola até ela", () => {
    medir(455, 288, 0);
    const inv = q('#fin-nav .fseg[data-fseg="investir"]');
    Object.defineProperty(inv, "offsetLeft", { value: 378, configurable: true });
    Object.defineProperty(inv, "offsetWidth", { value: 77, configurable: true });
    h.finPane("investir");
    const ok = nav.scrollLeft === 378 + 77 - 288 + 30 && cls() === "E" && !$("pane-investir").hidden;
    h.finPane("resumo");
    return ok;
  });

  /* Orçamento por categoria (instância nova para não depender dos lançamentos acima) */
  {
    const o = await boot();
    o.novaConta("Conta", "3000");
    o.novoLancamento({ valor: 300, desc: "Feira" });
    const catId = o.FIN().transacoes.find(x => x.descricao === "Feira").categoriaId;
    const orc = () => o.$("fin-orc");
    const linha = () => o.q(`#fin-orc [data-id="${catId}"]`);
    await t.ok("orçamento: sem limites, convida a definir", () => /Defina quanto/.test(orc().textContent) && o.$("fin-orc-edit").textContent === "Definir limites");
    await t.ok("orçamento: editor lista só categorias de despesa", () => {
      o.click(o.$("fin-orc-edit"));
      const n = o.qa("#orcList [data-orc]").length, desp = o.FIN().categorias.filter(c => c.tipo === "despesa").length;
      return o.shown("orcScrim") && n === desp && n > 0;
    });
    await t.ok("orçamento: limite salva em centavos e vazio é sem limite", () => {
      o.q(`#orcList [data-orc="${catId}"]`).value = "1.000,00";
      o.click(o.$("orcSave"));
      const cs = o.FIN().categorias;
      return cs.find(c => c.id === catId).orcamento === 100000 && cs.filter(c => c.id !== catId).every(c => c.orcamento === 0) && !o.shown("orcScrim");
    });
    await t.ok("orçamento: 300 de 1.000 fica verde (30%)", () => linha() && /R\$\s*300,00 de R\$\s*1\.000,00/.test(linha().textContent) && linha().querySelector(".orc-bar i").style.width === "30%" && !linha().querySelector(".orc-vl.alto,.orc-vl.estourou"));
    o.novoLancamento({ valor: 500, desc: "Feira 2" });
    await t.ok("orçamento: 800 de 1.000 fica laranja (80%)", () => !!linha().querySelector(".orc-vl.alto") && linha().querySelector(".orc-bar i").style.width === "80%");
    o.novoLancamento({ valor: 300, desc: "Feira 3", status: "prevista" });
    await t.ok("orçamento: prevista também conta; 1.100 estoura e a barra para em 100%", () => !!linha().querySelector(".orc-vl.estourou") && linha().querySelector(".orc-bar i").style.width === "100%");
    await t.ok("orçamento: olho esconde os valores", () => { o.click(o.$("fin-eye")); const ok = /••••/.test(orc().textContent) && !/1\.100,00/.test(orc().textContent); o.click(o.$("fin-eye")); return ok; });
    await t.ok("orçamento: tocar na categoria abre o editor nela", () => { o.click(linha()); const ok = o.shown("orcScrim"); o.click(o.q("#orcScrim .sheet-x")); return ok; });
    await t.ok("orçamento: apagar o limite volta ao convite", () => {
      o.click(o.$("fin-orc-edit")); o.q(`#orcList [data-orc="${catId}"]`).value = ""; o.click(o.$("orcSave"));
      return o.FIN().categorias.find(c => c.id === catId).orcamento === 0 && /Defina quanto/.test(orc().textContent);
    });
  }
};
