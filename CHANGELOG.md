# Changelog

Registro das mudanças do FVelloso SMS, da mais recente para a mais antiga.

Como ler: os textos de **Novidades**, **Melhorias** e **Segurança** são o que aparece no sistema, na página Novidades e no sino. A seção **Técnico** é só para a equipe e não aparece no sistema. Os hashes entre parênteses permitem achar a mudança no Git.

Nomes de versão: escreva o nome depois da data no título, por exemplo `## [2026-11-26] Nome da versão`. O nome aparece na página Novidades e no aviso do sino. Sem nome, a versão aparece só com a data.

Escreva em linguagem simples: frases curtas, sem nomes de tabelas, bibliotecas ou comandos. Toda mudança visível para o usuário entra em **Não lançado** antes do commit. Quando for publicada, a seção recebe a data.

## [Não lançado]

### Novidades
- Na oportunidade de melhoria, você pode indicar mais de um responsável. Todos recebem o e-mail de abertura e os lembretes de prazo; o primeiro da lista é o principal.
- No calendário, arraste a grade para a esquerda ou para a direita para mudar de mês (no celular e no computador).
- Novo **Portal de Documentos** (menu Documentos), para acompanhar o acervo técnico de cada obra: o que já foi cadastrado, o que falta e o que está vencido ou perto de vencer. Tem painel, relatórios para imprimir ou exportar, importação da lista de documentos esperados e controle de quem pode ver e alterar. **O envio e a abertura de arquivos ainda não estão disponíveis.**
- Toda sexta-feira, perto das 8h, o Fábio Velloso recebe por e-mail o resumo das entregas atrasadas: quantas tarefas do quadro, OMs e eventos ESO estão atrasados, quais colaboradores estão atrasados e o nome de cada item, com o relatório semanal da equipe em PDF anexado (desempenho da semana, comparação com o mês anterior e tarefas concluídas e atrasadas de cada colaborador). O e-mail sai mesmo quando não há atrasos. Se o envio falhar, os administradores recebem um aviso no sino e por e-mail, e o sistema tenta de novo todos os dias às 8h até a próxima sexta-feira; o reenvio diz claramente que está atrasado.
- Novas categorias para tarefas e atividades: Relatórios, Sistemas e tecnologia, Processos e fluxogramas, Saúde ocupacional, Comunicação e Comercial e Financeiro.
- Você pode criar um checklist novo colando as perguntas direto no sistema, sem precisar de arquivo. Antes de salvar, a tela mostra as perguntas encontradas. Na mesma tela dá para importar um arquivo CSV.
- Qualquer usuário pode **editar um checklist que já existe**: escolha-o na lista para carregar as perguntas, mude o que precisar e clique em Substituir checklist (o mesmo vale ao colar ou importar com o mesmo nome, e o sistema pede a confirmação). As inspeções já feitas não mudam, e a alteração fica registrada no histórico de ações com quem fez e quantas perguntas havia antes e depois.
- Nova página **Novidades**, para ver o que mudou no sistema.
- Uma visita agora pode ter **mais de um colaborador**: no formulário, escolha cada pessoa na lista e remova quem não foi. Nas listas aparece o primeiro nome com "+2" (o texto completo aparece ao passar o mouse), o filtro por colaborador encontra a visita por qualquer um deles e a exportação traz todos os nomes. As visitas antigas continuam como estavam.
- Se o banco de dados ou a conexão falhar, aparece um aviso no topo das telas explicando que as listas podem estar vazias ou desatualizadas, com um botão para verificar de novo.
- Se uma tela quebrar, em vez da página de erro genérica você vê uma mensagem em português, com os botões "Tentar novamente" e "Ir para o início".
- A cada atualização publicada, todas as pessoas recebem um aviso no sino.
- Painel de qualidade com gráficos: conformidade por obra e por mês, os itens que mais dão problema, as pendências de cada obra e a data da última inspeção de cada uma.
- Quando um item do checklist dá problema, o sistema abre sozinho uma oportunidade de melhoria (OM). Se você reenviar o checklist, não cria outra igual.
- Editor de fotos: você pode desenhar setas, quadros, círculos e textos em cima da foto, e desfazer.
- Comentários e menções (@nome) em tarefas e oportunidades de melhoria.
- Avisos no sino: tarefa concluída (inclusive pelo sistema), tarefa atrasada, tarefa parada há uma semana, colaborador sem tarefas há uma semana e um resumo toda sexta-feira.
- O sistema registra quem fez cada ação em RDO, APR, qualidade e espaço de trabalho.

### Melhorias
- No menu do celular, cada grupo deixou de ficar dentro de outra caixa; os itens mantêm o fundo cinza claro.
- Os campos da APR (texto, lista e observações) agora têm o mesmo visual do restante do sistema.
- O nome que aparece na aba do navegador agora é "Sistema de Gestão Centralizada".
- Mensagens do sino lidas há mais de 60 dias são apagadas automaticamente.
- APR: duas pessoas decidindo ao mesmo tempo (aprovar e reprovar) não geram mais um resultado trocado: só a primeira decisão vale, e uma APR aprovada continua imutável.
- APR: duas pessoas criando uma APR ao mesmo tempo não dão mais erro para uma delas.
- APR: se o envio para aprovação e uma edição acontecerem juntos, o envio não se perde mais.
- APR: filtros da lista com data ou situação inválidas são ignorados, em vez de dar erro; a tela de edição abre com um aviso se o banco estiver fora do ar.
- Base de conhecimento da APR: dados inválidos agora voltam com uma mensagem clara, em vez de erro genérico.
- APR: ao escolher um risco da lista sem conexão (ou com erro do servidor), aparece um aviso em vez de nada acontecer.
- Login: se o navegador estiver com o armazenamento cheio ou bloqueado, a entrada não é mais recusada por isso.

### Técnico
- Migração 0022: tabela nc_responsaveis (uma linha por responsável da OM). OMs antigas continuam com o responsável único em nao_conformidades e são lidas do campo antigo.
- Obras fixas removidas do código (`STATIC_PROJECTS`, antes Hotel Marina, Smart Fit Leme e LMSG Galpão 29): as obras vêm só do banco, e uma instalação nova começa sem nenhuma e mostra "Nenhuma obra cadastrada" com o botão para cadastrar. O banco da FVelloso não muda (as 3 obras já estão gravadas nele, ids 9901 a 9903). Mudanças de comportamento: se o banco cair, a lista de obras passa a ser a última lida (ou erro 503 se o servidor acabou de iniciar), no lugar das 3 fixas; salvar um RDO de obra inexistente agora responde 404 e não recria a obra.
- Migrações limpas para instalações novas: 0005, 0009, 0010 e 0013 deixaram de inserir empresas, obra, 3 contas de colaboradores e 51 modelos de checklist (estes agora em `drizzle/seeds/checklists-fvcheck.sql`, opcional). Bancos que já aplicaram essas migrações não mudam (verificado: reaplicar não altera nada e a estrutura fica idêntica). Novo comando `npm run criar-admin` cria o primeiro administrador.
- Relatório semanal da equipe (`src/modules/weekly-report`): roda dentro do job diário `/api/cron/avisos-gestores`, todo dia decide o que fazer (`domain/schedule.ts`): na sexta envia; se falhar, registra `weekly_report_failed`, avisa os gestores no sino (aviso único por sexta, atualizado a cada tentativa), manda um e-mail de alerta ao administrador na primeira falha (`NC_VERIFICACAO_EMAIL` ou o administrador principal) e tenta de novo diariamente até a próxima sexta, sempre com os dados de sexta às 8h. Uma sexta em que o job nem rodou também é recuperada no dia seguinte, a menos que o sistema nunca tenha enviado nenhum relatório. O histórico de ações `weekly_report_sent` impede o envio duplo. O job passou de 11h10 para 11h00 UTC (8h em Brasília). Variáveis na Vercel: `SMTP_*`, `RELATORIO_SEMANAL_EMAIL` (destinatário), `SITE_URL` e `CRON_SECRET`. Envio manual: `GET /api/cron/relatorio-semanal?forcar=1` com `Authorization: Bearer <CRON_SECRET>`. Ao configurar o SMTP, os e-mails de OM e de menção, que ficavam mudos, também passam a sair.
- Portal de Documentos: aplicar a migração 0021 (cria o schema `portal_docs`, sem alterar tabelas existentes) antes de usar; sem ela, o portal mostra "ainda não foi instalado". APIs em `/api/documentos`.
- Migração 0020 (tabela `workspace_activity_collaborators`, colaboradores adicionais da visita): aplicar antes de usar vários colaboradores. Sem ela, a lista continua aparecendo e visitas com um colaborador seguem gravando; salvar uma visita com mais de um mostra o aviso "falta aplicar uma atualização do banco".
- Migração da APR: o código de `src/lib/apr` e `src/db/session.ts` foi para `modules/apr` e `modules/sst`, e os três ciclos entre módulos (audit/users, quality/workspace, changelog/notifications) foram desfeitos. Validado com 365 testes e 76 verificações pelas rotas HTTP, em banco descartável.
- Aviso de novidades: ao mudar o CHANGELOG.md na `main`, o workflow `.github/workflows/novidades.yml` chama `/api/cron/novidades`. Precisa dos secrets `APP_URL` (sem barra no final) e `CRON_SECRET` no GitHub.
- O `.env.local` aponta para o banco de produção: testar a criação de checklist ou as migrações localmente grava em produção.

## [2026-11-26]

### Novidades
- Tarefas que se repetem toda semana ou todo mês, com arquivamento e estatísticas dos últimos 30 dias.
- RDO, APR, inspeção e OM criam tarefas sozinhos.
- Registro de quem fez cada ação, com data, hora e endereço de acesso, delegação de tarefas, filtros, exportação em planilha e um painel de segurança.
- O administrador pode excluir uma OM.
- No RDO e nos PDFs, uma foto pode ter mais de uma não conformidade.

### Melhorias
- A empresa LSMG passou a se chamar LMSG. Novas categorias: PGR, PCMSO, RDO, APR e outras.
- A lista de obras atualiza logo depois do login.

### Segurança
- Sistema atualizado para corrigir um aviso de segurança.

### Técnico
- Next.js atualizado de 16.4.3 para 16.4.6 (commit 987b8d0).

## [2026-11-16]

### Novidades
- Calendário e novo menu.
- Gestão da equipe de usuários.

### Melhorias
- Ajuste de privacidade: o sistema deixou de usar CPF e endereço.

## [2026-11-09]

### Novidades
- Checklist de equipamentos: preencha com fotos, gere o PDF e veja um ícone para cada pergunta.
- Obra Fábrica PETMAX cadastrada.

### Melhorias
- Logo em SVG no checklist.

## [2026-11-06]

### Novidades
- Oportunidades de melhoria (OM) na qualidade.
- Espaço de trabalho com tarefas, tela de administração e acompanhamento completo das não conformidades.
- PDFs com novo visual.
- Detalhes da APR e menu "Mais" no celular.

### Segurança
- Login mais seguro, com limite de tentativas erradas e sessão protegida.
- Bloqueio de ações enviadas de outros sites.

### Técnico
- Senhas guardadas com hash, sessão assinada, proteção de todas as rotas da API, proteção CSRF e nodemailer atualizado.

## [2026-10-27]

### Melhorias
- RDO atualizado e correção na APR.

## [2026-10-16]

### Técnico
- Dados passam a ser guardados em banco PostgreSQL com Drizzle ORM.
- Versão inicial com arquitetura modular.
