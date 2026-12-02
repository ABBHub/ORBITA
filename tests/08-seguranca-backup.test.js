/* Exclusões com confirmação (conta em cascata, cartão), backup exportar/importar e proteção dos dados. */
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
  await t.ok("exportar registra o último backup e Ajustes mostra (hoje)", () => {
    const m = JSON.parse(w.localStorage.getItem("orbita.meta") || "{}");
    return m.ultimoBackup && m.ultimoBackup.slice(0, 10) === new Date().toISOString().slice(0, 10) && /Último backup neste aparelho: .*\(hoje\)/.test($("setStatus").textContent);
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

  /* Rede de segurança da importação */
  const semMarca = () => !(w.localStorage.getItem("orbita.v1") || "").includes("MARCA_IMPORT_OK");
  await t.ok("importar guardou cópia dos dados de antes (sem o que veio do arquivo)", () => {
    const c = JSON.parse(w.localStorage.getItem("orbita.antesImport") || "null");
    return c && c.em && c.principal && c.financeiro && !JSON.stringify(c.principal).includes("MARCA_IMPORT_OK");
  });
  await t.ok("Ajustes oferece Desfazer importação", () => { click($("open-settings")); return $("setUndoImp").style.display === "" && /antes da importação/.test($("setStatus").textContent); });
  await t.ok("Desfazer importação volta aos dados de antes e apaga a cópia", () => {
    click($("btnUndoImport")); click($("confirmOk"));
    return semMarca() && !w.localStorage.getItem("orbita.antesImport") && !FIN().contas.some(c => c.nome === "Importada");
  });

  const realSet = w.Storage.prototype.setItem;
  const falharEm = chave => { w.Storage.prototype.setItem = function (k, v) { if (chave === "*" || k === chave) throw new w.DOMException("cheio", "QuotaExceededError"); return realSet.call(this, k, v); }; };
  const normal = () => { w.Storage.prototype.setItem = realSet; };

  falharEm("orbita.antesImport");
  await importar(JSON.stringify(payload)); click($("confirmOk")); await sleep(20);
  normal();
  await t.ok("sem espaço para a cópia de segurança, não importa", () => /Sem espaço/.test(h.toastText()) && semMarca());

  falharEm("orbita_financeiro");
  await importar(JSON.stringify(payload)); click($("confirmOk")); await sleep(20);
  normal();
  await t.ok("falha ao gravar o importado mantém os dados atuais", () => /Não consegui gravar o backup/.test(h.toastText()) && semMarca());

  /* Gravação que falha não passa em silêncio (o caso acima deixou uma falha pendente: grava normal para zerar) */
  w.save(); w.finSave();
  h.tab("compras");
  falharEm("*");
  h.addMercado("Sabão"); await sleep(10);
  await t.ok("falha ao salvar avisa, por cima do aviso da categoria automática", () => /Não consegui salvar no aparelho/.test(h.toastText()));
  await t.ok("tela Hoje mostra o alerta enquanto não salvar", () => { h.tab("hoje"); return /Alterações não salvas/.test($("hojeCards").textContent); });
  normal();
  h.tab("compras"); h.addMercado("Detergente");
  await t.ok("voltando a gravar, o alerta some", () => { h.tab("hoje"); return !/Alterações não salvas/.test($("hojeCards").textContent) && (w.localStorage.getItem("orbita.v1") || "").includes("Detergente"); });

  /* Lembrete de backup */
  const meta = o => w.localStorage.setItem("orbita.meta", JSON.stringify(o));
  const diasAtras = n => new Date(Date.now() - n * 86400000).toISOString();
  meta({ ultimoBackup: diasAtras(20) }); h.tab("agenda"); h.tab("hoje");
  await t.ok("backup de 20 dias atrás: Hoje lembra", () => /Hora do backup/.test($("hojeCards").textContent) && /há 20 dias/.test($("hojeCards").textContent));
  await t.ok("Lembrar em 3 dias some com o aviso e registra o adiamento", () => {
    click(q('#hojeCards [data-k="adiar"]'));
    const m = JSON.parse(w.localStorage.getItem("orbita.meta"));
    return !/Hora do backup/.test($("hojeCards").textContent) && m.backupAdiadoAte === w.dataMais(3);
  });
  meta({ ultimoBackup: diasAtras(5) }); h.tab("agenda"); h.tab("hoje");
  await t.ok("backup de 5 dias atrás: sem aviso", () => !/Hora do backup/.test($("hojeCards").textContent));
  meta({}); h.tab("agenda"); h.tab("hoje");
  await t.ok("nunca fez backup e tem dados: avisa", () => /ainda não fez nenhum backup/.test($("hojeCards").textContent));
};
