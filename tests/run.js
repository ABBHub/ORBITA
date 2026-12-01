/* Roda todos os testes do órbita: node tests/run.js  (ou npm test)
   Arquivos tests/NN-nome.test.js exportam async (t, helpers) => { await t.ok("rótulo", () => condição) }.
   Sai com código 1 se qualquer verificação falhar. */
const fs = require("fs");
const path = require("path");
const helpers = require("./helpers");

(async () => {
  const filtro = process.argv[2] || "";
  const files = fs.readdirSync(__dirname).filter(f => /^\d\d-.*\.test\.js$/.test(f) && f.includes(filtro)).sort();
  let total = 0, falhas = 0;
  for (const f of files) {
    const linhas = [];
    let passou = 0, rodou = 0;
    const t = {
      async ok(label, fn) {
        rodou++; total++;
        try {
          const r = await fn();
          if (r) { passou++; } else { falhas++; linhas.push("  FALHOU  " + label); }
        } catch (e) {
          falhas++; linhas.push("  ERRO    " + label + " :: " + (e && e.message));
        }
      }
    };
    try {
      await require(path.join(__dirname, f))(t, helpers);
    } catch (e) {
      falhas++; total++; linhas.push("  ERRO no arquivo :: " + (e && e.stack || e));
    }
    console.log((passou === rodou && !linhas.length ? "ok   " : "FALHA") + " " + f + "  (" + passou + "/" + rodou + ")");
    linhas.forEach(l => console.log(l));
  }
  console.log("\n" + (falhas ? "FALHOU: " + falhas + " de " + total : "Tudo passou: " + total + "/" + total) + " verificações");
  process.exit(falhas ? 1 : 0);
})();
