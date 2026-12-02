# órbita

Tudo o que precisa girar em torno do seu dia: agenda, finanças, compras, notas e lembretes num app só, offline, sem login e sem servidor.

**Abrir o app:** https://abbhub.github.io/ORBITA/

## Instalar no celular

- **iPhone (Safari):** abra o endereço, toque em Compartilhar e depois em "Adicionar à Tela de Início".
- **Android (Chrome):** abra o endereço, menu (três pontos) e "Instalar app".

Depois de instalado, o app abre em tela cheia e funciona sem internet. Atualizações chegam sozinhas na próxima vez que você abrir com internet.

## Seus dados

Ficam só no aparelho, no armazenamento do navegador. Nada vai para este repositório nem para servidor nenhum. Por isso, de tempos em tempos, use **Ajustes (engrenagem) > Exportar dados** e guarde o arquivo `.json` num lugar seguro. Para restaurar ou trocar de aparelho, use **Importar dados**.

## Desenvolvimento

O app inteiro é o `index.html`. Os testes ficam em `tests/`:

```
npm install
npm test          # testes de lógica e checagens (sintaxe, travessão, PWA)
npm run screens   # capturas de tela em 390px e 360px (e sub-abas em 320px) em tests/screens-out/
npm run auditoria # contraste, área de toque, zoom do iPhone e rótulos nas telas reais
```

Regras e arquitetura em [CLAUDE.md](CLAUDE.md).
