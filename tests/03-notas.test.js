/* Notas: criar, buscar, excluir com confirmação. */
module.exports = async (t, { boot }) => {
  const h = await boot();
  const { $, q, qa, click, input, ST, tab } = h;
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

  await t.ok("excluir pede confirmação e cancelar mantém", () => {
    click(q('#n-list .note-card [data-act="del"]'), "excluir nota");
    const pediu = h.shown("confirmScrim");
    click($("confirmCancel"));
    return pediu && ST().notas.length === 2;
  });
  await t.ok("confirmar exclui", () => {
    click(q('#n-list .note-card [data-act="del"]'));
    click($("confirmOk"));
    return ST().notas.length === 1;
  });
};
