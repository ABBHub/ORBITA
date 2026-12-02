/* Notas: criar, buscar, excluir com Desfazer. */
module.exports = async (t, { boot }) => {
  const h = await boot();
  const { w, $, q, qa, click, input, ST, tab } = h;
  tab("notas");

  const nova = (titulo, corpo) => { $("n-title").value = titulo; $("n-body").value = corpo; click($("n-add")); };
  const busca = v => { $("n-search").value = v; input($("n-search")); return qa("#n-list .note-card").length; };

  nova("Mercado do mês", "arroz feijão");
  nova("Ideias do app", "órbita PWA");
  await t.ok("cria notas", () => ST().notas.length === 2);
  await t.ok("busca por título", () => busca("mercado") === 1);
  await t.ok("busca por conteúdo sem acento", () => busca("feijao") === 1);
  await t.ok("busca sem resultado avisa", () => busca("zzz") === 0 && /Nenhuma nota encontrada/.test($("n-list").textContent));
  await t.ok("limpar busca volta tudo", () => busca("") === 2);

  await t.ok("excluir sai na hora, sem confirmação, e oferece Desfazer", () => {
    const ordem = ST().notas.map(n => n.id).join();
    click(q('#n-list .note-card [data-act="del"]'), "excluir nota");
    w.__ordemAntes = ordem;
    return !h.shown("confirmScrim") && ST().notas.length === 1 && /excluída/.test(h.toastText()) && !!q("#toast .toast-act");
  });
  await t.ok("Desfazer devolve a nota na mesma posição", () => {
    click(q("#toast .toast-act"), "Desfazer");
    return ST().notas.length === 2 && ST().notas.map(n => n.id).join() === w.__ordemAntes && /restaurada/.test(h.toastText());
  });
  await t.ok("excluir pelo sheet da nota também oferece Desfazer", () => {
    click(q('#n-list .note-card [data-act="edit"]'), "abrir nota");
    click($("noteDelete"), "excluir no sheet");
    const ok = ST().notas.length === 1 && !h.shown("noteScrim") && !!q("#toast .toast-act");
    click(q("#toast .toast-act"));
    return ok && ST().notas.length === 2;
  });
};
