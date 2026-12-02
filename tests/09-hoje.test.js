/* Tela Hoje (abre por padrão) e busca no app inteiro. */
module.exports = async (t, { boot, ymd }) => {
  const h = await boot();
  const { w, $, q, qa, click, input, ST, FIN, tab } = h;
  const hoje = ymd(new Date());
  const ontem = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
  const cards = () => $("hojeCards").textContent;

  await t.ok("Hoje vazio: data por extenso e agenda e lembretes vazios", () =>
    /\d+ de [a-zç]+/.test($("hojeData").textContent) && /Nada na agenda hoje/.test(cards()) && /Nenhum lembrete para hoje/.test(cards()) && !/Hora do backup/.test(cards()));
  await t.ok("sem conta nem cartão, não mostra bloco financeiro", () => !/A pagar em 7 dias/.test(cards()));

  // agenda: evento de hoje
  tab("agenda");
  click($("agenda-fab")); $("evTitle").value = "Dentista"; $("evDate").value = hoje; $("evCat").value = ST().categories[0].id; click($("evSave"));
  // lembretes: um de hoje, um atrasado, um concluído
  tab("lembretes");
  const addLem = v => { $("lem-name").value = v; click($("lem-add")); };
  addLem("Ligar para o banco"); addLem("Renovar CNH"); addLem("Já feito");
  const L = ST().lembretes;
  // ajusta datas direto no armazenamento e recarrega o estado pelo app (o lembrete atrasado foi criado hoje)
  click(q(`li.lem[data-lem="${L.find(l => l.title === "Renovar CNH").id}"] .lem-title`)); $("lemDate").value = ontem; click($("lemSave"));
  click(q(`li.lem[data-lem="${L.find(l => l.title === "Já feito").id}"] .lem-check`));
  // compras
  tab("compras"); h.addMercado("Leite"); h.addMercado("Pão");
  // financeiro: despesa prevista amanhã e recorrente
  h.novaConta("Banco", "1000");
  h.novoLancamento({ valor: 80, desc: "Conta de luz", status: "prevista", data: hoje });
  tab("hoje");

  await t.ok("agenda mostra o evento de hoje", () => /Dentista/.test(cards()) && !/Nada na agenda hoje/.test(cards()));
  await t.ok("lembretes: hoje e atrasado aparecem, concluído não", () => /Ligar para o banco/.test(cards()) && /Renovar CNH/.test(cards()) && /atrasado/.test(cards()) && !/Já feito/.test(cards()));
  await t.ok("atrasado vem antes do de hoje", () => cards().indexOf("Renovar CNH") < cards().indexOf("Ligar para o banco"));
  await t.ok("a pagar em 7 dias lista a despesa prevista", () => /A pagar em 7 dias/.test(cards()) && /Conta de luz/.test(cards()) && /80,00/.test(cards()));
  await t.ok("compras mostra a contagem do mercado", () => /2 itens no mercado/.test(cards()));
  await t.ok("concluir lembrete pelo Hoje e Desfazer", () => {
    const id = ST().lembretes.find(l => l.title === "Ligar para o banco").id;
    click(q(`#hojeCards [data-k="lemok"][data-id="${id}"]`));
    const feito = ST().lembretes.find(l => l.id === id).done === true && !/Ligar para o banco/.test(cards());
    click(q("#toast .toast-act"), "Desfazer");
    return feito && ST().lembretes.find(l => l.id === id).done === false && /Ligar para o banco/.test(cards());
  });
  await t.ok("tocar no evento abre o compromisso", () => { click(q('#hojeCards [data-k="evento"]')); const ok = h.shown("eventScrim") && $("evTitle").value === "Dentista"; click(q("#eventScrim .sheet-x")); return ok; });
  await t.ok("abrir leva para a aba certa", () => { click(q('#hojeCards [data-k="ir"][data-id="lembretes"]')); const ok = $("view-lembretes").classList.contains("show"); tab("hoje"); return ok; });

  // busca
  tab("notas"); $("n-title").value = "Receita de pão"; $("n-body").value = "farinha, fermento"; click($("n-add"));
  tab("hoje");
  const buscar = v => { $("busca").value = v; input($("busca")); return $("buscaRes").textContent; };
  await t.ok("busca: 1 letra não busca, mostra o Hoje", () => { buscar("p"); return $("buscaRes").hidden && !$("hojeCards").hidden; });
  await t.ok("busca sem acento acha nota, compra e lançamento", () => { const r = buscar("pao"); return /Notas/.test(r) && /Receita de pão/.test(r) && /Compras/.test(r) && /Pão/.test(r) && $("hojeCards").hidden; });
  await t.ok("busca acha lançamento com valor", () => { const r = buscar("LUZ"); return /Lançamentos/.test(r) && /Conta de luz/.test(r) && /80,00/.test(r); });
  await t.ok("busca acha conta, evento e lembrete", () => /Banco/.test(buscar("banco")) && /Ligar para o banco/.test(buscar("banco")) && /Dentista/.test(buscar("dent")));
  await t.ok("busca sem resultado avisa", () => /Nada encontrado/.test(buscar("xyzw")));
  await t.ok("tocar num resultado abre o item", () => { buscar("receita"); click(q('#buscaRes [data-k="nota"]')); const ok = h.shown("noteScrim") && $("noteETitle").value === "Receita de pão"; click(q("#noteScrim .sheet-x")); return ok; });
  await t.ok("limpar a busca volta ao Hoje", () => { buscar(""); return $("buscaRes").hidden && !$("hojeCards").hidden; });
  await t.ok("sem erro de script", () => h.scriptErrors().length === 0);
};
