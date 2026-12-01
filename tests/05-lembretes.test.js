/* Lembretes: adicionar, editar, alerta sem hora vira meio-dia, importância, concluir, ordenar. */
module.exports = async (t, { boot, ymd }) => {
  const h = await boot();
  const { $, q, qa, click, ST, tab } = h;
  tab("lembretes");

  const add = v => { $("lem-name").value = v; click($("lem-add")); };
  const lem = titulo => ST().lembretes.find(l => l.title === titulo);
  const abrir = titulo => click(q(`li.lem[data-lem="${lem(titulo).id}"] .lem-title`), "lembrete " + titulo);

  add("Pagar boleto");
  await t.ok("adiciona com hoje e importância 3", () => lem("Pagar boleto").date === ymd(new Date()) && lem("Pagar boleto").importance === 3);

  await t.ok("tocar abre a edição", () => { abrir("Pagar boleto"); return h.shown("lemScrim") && $("lemTitle").value === "Pagar boleto"; });
  await t.ok("alerta sem hora salva meio-dia", () => {
    $("lemHasTime").checked = false; $("lemAlert1").value = "at";
    click($("lemSave"));
    return lem("Pagar boleto").time === "12:00" && lem("Pagar boleto").alerts[0] === "at";
  });
  await t.ok("muda importância para 5", () => {
    abrir("Pagar boleto");
    click(q('#lemPrio [data-prio="5"]'), "prio 5");
    click($("lemSave"));
    return lem("Pagar boleto").importance === 5;
  });

  add("Ligar pro banco");
  await t.ok("ordenar por importância destaca o botão e põe o 5 primeiro", () => {
    click($("lem-sort-prio"));
    const primeiro = q("#lem-list li.lem .lem-title").textContent;
    return $("lem-sort-prio").classList.contains("on") && primeiro === "Pagar boleto";
  });
  await t.ok("ordenação é só visual (não muda a ordem salva)", () => ST().lembretes[0].title === "Pagar boleto" && ST().lembretes[1].title === "Ligar pro banco");
  await t.ok("tocar de novo desliga a ordenação", () => { click($("lem-sort-prio")); return !$("lem-sort-prio").classList.contains("on"); });

  await t.ok("concluir move para Concluídos", () => {
    click(q(`li.lem[data-lem="${lem("Ligar pro banco").id}"] [data-act="lemtoggle"]`));
    return lem("Ligar pro banco").done === true && /Concluídos \(1\)/.test($("lem-done-wrap").textContent) && qa("#lem-list li.lem").length === 1;
  });
};
