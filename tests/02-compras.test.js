/* Compras: seções que afundam, anti-duplicado, categoria automática, editar item. */
const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

module.exports = async (t, { boot }) => {
  const h = await boot();
  const { $, q, qa, click, ST, addMercado, tab } = h;
  tab("compras");

  const secName = id => { const s = ST().sections.find(x => x.id === id); return s ? s.name : null; };
  const items = nm => ST().mercado.filter(i => norm(i.name) === norm(nm));
  const secOf = nm => { const it = items(nm)[0]; return it ? secName(it.sectionId) : null; };
  const secId = name => ST().sections.find(s => s.name === name).id;
  const ordem = () => qa("#m-list .sec-block").map(b => b.dataset.sec);

  await t.ok("seletor de seção começa em Automático", () => $("m-sec").value === "auto");

  // categoria automática
  const casos = [["maçã", "Frutas/Vegetais"], ["frango", "Proteína"], ["cerveja", "Bebidas"], ["detergente", "Produtos de Limpeza"],
                 ["shampoo", "Farmácia"], ["arroz", "Mercearia"], ["leite condensado", "Doces"], ["molho de tomate", "Mercearia"],
                 ["pão de queijo", "Padaria"], ["leite", "Proteína"]];
  for (const [item, sec] of casos) {
    await t.ok(`automático: "${item}" vai para ${sec}`, () => { addMercado(item); return secOf(item) === sec; });
  }
  await t.ok("aviso mostra o destino", () => /Proteína/.test(h.toastText()));
  await t.ok("item desconhecido vai para Outros com aviso", () => { addMercado("xptoqualquer"); return secOf("xptoqualquer") === "Outros" && /Outros/.test(h.toastText()); });
  await t.ok("seção escolhida na mão vence o automático", () => { addMercado("banana", secId("Doces")); return secOf("banana") === "Doces"; });

  // anti-duplicado
  await t.ok("re-adicionar item ativo não duplica e avisa", () => { addMercado("maçã"); return items("maçã").length === 1 && /já está na lista/.test(h.toastText()); });
  await t.ok("re-adicionar item do carrinho desmarca", () => {
    const it = items("frango")[0];
    click(q(`#m-list li.item[data-id="${it.id}"] [data-act="toggle"]`), "check frango");
    const marcado = items("frango")[0].done;
    addMercado("Frango");
    return marcado === true && items("frango")[0].done === false && items("frango").length === 1 && /voltou pra lista/.test(h.toastText());
  });
  await t.ok("duplicado é detectado mesmo escolhendo outra seção", () => { addMercado("CERVEJA", secId("Proteína")); return items("cerveja").length === 1; });
  await t.ok("acento e maiúscula não importam (Café = cafe)", () => { addMercado("Café"); addMercado("cafe"); return items("café").length === 1; });

  // seções vazias ou concluídas afundam
  await t.ok("seções vazias ficam no fim", () => {
    const blocos = qa("#m-list .sec-block");
    const primeiraVazia = blocos.findIndex(b => !b.querySelector(".items"));
    const ultimaComItem = blocos.map(b => !!b.querySelector(".items")).lastIndexOf(true);
    return primeiraVazia === -1 || primeiraVazia > ultimaComItem;
  });
  await t.ok("seção com tudo marcado afunda e volta ao desmarcar", () => {
    const bebidas = secId("Bebidas");
    const check = () => q(`#m-list .sec-block[data-sec="${bebidas}"] [data-act="toggle"]`);
    const antes = ordem().indexOf(bebidas);
    click(check(), "check cerveja");
    const afundou = ordem().indexOf(bebidas);
    click(check(), "uncheck cerveja");
    const voltou = ordem().indexOf(bebidas);
    return afundou > antes && voltou === antes;
  });

  // editar item
  const maca = () => items("maçã")[0];
  await t.ok("tocar no item abre a edição preenchida", () => {
    click(q(`#m-list li.item[data-id="${maca().id}"] .iname`), "nome maçã");
    return h.shown("mItemScrim") && $("miName").value === "maçã";
  });
  await t.ok("editar move de seção e muda quantidade", () => {
    $("miQty").value = "3"; $("miSec").value = secId("Bebidas"); click($("miSave"));
    return !h.shown("mItemScrim") && secOf("maçã") === "Bebidas" && maca().qty === "3";
  });
  await t.ok("renomear para nome que já existe é bloqueado", () => {
    click(q(`#m-list li.item[data-id="${maca().id}"] .iname`));
    $("miName").value = "Banana"; click($("miSave"));
    const bloqueou = h.shown("mItemScrim") && maca().name === "maçã" && /Já existe/.test(h.toastText());
    click(q("#mItemScrim .sheet-x"));
    return bloqueou;
  });
  await t.ok("excluir pela edição", () => {
    click(q(`#m-list li.item[data-id="${maca().id}"] .iname`));
    click($("miDelete"));
    return !maca();
  });

  // varejo
  await t.ok("varejo adiciona item", () => {
    click(q('#subnav .seg[data-sub="varejo"]'), "sub varejo");
    $("v-name").value = "Fone"; click($("v-add"));
    return ST().varejo.some(i => i.name === "Fone");
  });
};
