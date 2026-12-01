/* Exclusões com confirmação (conta em cascata, cartão) e backup exportar/importar. */
module.exports = async (t, { boot, sleep }) => {
  const h = await boot();
  const { w, $, q, click, change, FIN, finPane, novaConta, novoLancamento } = h;

  novaConta("Principal", "1000");
  finPane("cartoes");
  click($("fin-add-cartao")); $("cartaoNome").value = "Roxo"; $("cartaoLimite").value = "2000"; $("cartaoFech").value = "5"; $("cartaoVenc").value = "15"; click($("cartaoSave"));
  novoLancamento({ valor: 600, desc: "Compra", origem: "cartao", parcelas: 3 });

  await t.ok("excluir cartão pede confirmação e cancelar mantém", () => {
    click(q("#fin-cartoes [data-editcard]")); click($("cartaoDelete"));
    const pediu = h.shown("confirmScrim"); click($("confirmCancel"));
    return pediu && FIN().cartoes.length === 1;
  });
  await t.ok("confirmar exclui cartão e parcelas", () => {
    click($("cartaoDelete")); click($("confirmOk"));
    return FIN().cartoes.length === 0 && !FIN().transacoes.some(x => x.descricao === "Compra");
  });

  click($("fin-add-cartao")); $("cartaoNome").value = "Roxo2"; $("cartaoLimite").value = "2000"; $("cartaoFech").value = "5"; $("cartaoVenc").value = "15"; click($("cartaoSave"));
  finPane("recorrentes");
  click($("fin-add-rec")); $("recDesc").value = "Aluguel"; $("recValor").value = "800"; click($("recSave2"));
  finPane("resumo");
  await t.ok("excluir conta pede confirmação e apaga em cascata", () => {
    click(q("#fin-contas [data-conta]")); click($("contaDelete"));
    const pediu = h.shown("confirmScrim"); click($("confirmOk"));
    const f = FIN();
    return pediu && f.contas.length === 0 && f.cartoes.length === 0 && f.recorrentes.length === 0 && f.transacoes.length === 0;
  });

  // backup
  await t.ok("backup leva os dois conjuntos de dados", () => {
    const p = w.buildBackupPayload();
    return p.app === "orbita" && p.formato === 1 && Array.isArray(p.dados.principal.mercado) && Array.isArray(p.dados.financeiro.contas);
  });
  await t.ok("exportar baixa orbita-backup-AAAA-MM-DD.json e avisa", () => {
    // o jsdom não implementa download: simula o que o navegador faz e captura o nome do arquivo
    let baixado = null;
    w.URL.createObjectURL = () => "blob:teste"; w.URL.revokeObjectURL = () => {};
    const orig = w.HTMLAnchorElement.prototype.click;
    w.HTMLAnchorElement.prototype.click = function () { baixado = this.download; };
    click($("open-settings")); click($("btnExport"));
    w.HTMLAnchorElement.prototype.click = orig;
    return /^orbita-backup-\d{4}-\d{2}-\d{2}\.json$/.test(baixado || "") && /Backup exportado/.test(h.toastText());
  });

  const importar = async conteudo => {
    const f = new w.File([conteudo], "b.json", { type: "application/json" });
    Object.defineProperty($("impFile"), "files", { value: [f], configurable: true });
    change($("impFile")); await sleep(120);
  };
  await importar('{"foo":1}');
  await t.ok("importar arquivo que não é do órbita é recusado", () => /inválido/.test(h.toastText()) && !h.shown("confirmScrim"));

  const payload = JSON.parse(JSON.stringify(w.buildBackupPayload()));
  payload.dados.principal.history.varejo.push("MARCA_IMPORT_OK");
  payload.dados.financeiro.contas.push({ id: "imp1", nome: "Importada", tipo: "corrente", saldoInicial: 12300, arquivada: false });
  await importar(JSON.stringify(payload));
  await t.ok("importar válido pede confirmação", () => h.shown("confirmScrim"));
  click($("confirmOk")); await sleep(40);
  await t.ok("confirmar grava os dados principais", () => (w.localStorage.getItem("orbita.v1") || "").includes("MARCA_IMPORT_OK"));
  await t.ok("confirmar grava o financeiro", () => FIN().contas.some(c => c.nome === "Importada"));
};
