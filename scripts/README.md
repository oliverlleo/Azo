# Manutenção do AZO

## Cópia do conteúdo público

Com Node 22, a partir da raiz do projeto, indique uma pasta existente fora do repositório. Use uma pasta privada em um disco com espaço para a cópia e a restauração.

```powershell
node scripts/public-snapshot.mjs create "D:\Copias"
node scripts/public-snapshot.mjs verify "D:\Copias\azo-publico-DATA"
node scripts/public-snapshot.mjs restore "D:\Copias\azo-publico-DATA" "D:\Copias"
```

Troque o caminho de exemplo pelo diretório exibido ao criar a cópia. Só considere a cópia concluída quando a contagem final aparecer e o comando terminar sem erro. A restauração grava quatro arquivos JSON e a árvore de mídias em uma pasta nova. Nenhum desses comandos altera produção. Os hashes verificam integridade local e não autenticam a origem.

A leitura usa a chave pública do site. Inclui os campos de publicação das páginas e do portfólio, os projetos publicados, configurações e referências de mídia na pasta site do bucket azo-media. O manifesto registra a revisão do Git para localizar os arquivos estáticos correspondentes. Também é necessário reter o repositório. A cópia não inclui contas, schema, permissões, registros de obras, arquivos sem referência ou conteúdo privado. A comparação de duas leituras detecta alterações nos registros durante a coleta, sem garantia de um instante transacional único. Para recuperação completa, mantenha cópias independentes do banco e do Storage.

## Bibliotecas do navegador

O site usa os arquivos compilados de assets/vendor/azo. Para alterar versões, revise o arquivo de dependências e o de bloqueio em scripts/browser, execute os comandos abaixo e inclua os arquivos regenerados e as licenças na mesma alteração. As propostas do Dependabot requerem essa recompilação.

```powershell
Set-Location scripts/browser
npm ci --ignore-scripts
npm run build
Set-Location ../..
node --test tests/*.mjs
```

Ao modificar o mapa de importação do painel ou os scripts embutidos das páginas, confira a política de scripts de admin/index.html. O teste test_public_isolation.mjs verifica os hashes da prévia. Revalide o editor em navegador após a alteração.
