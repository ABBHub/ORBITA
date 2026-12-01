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
};
