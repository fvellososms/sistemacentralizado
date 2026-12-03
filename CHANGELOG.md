# Changelog

Registro das mudanças do FVelloso SMS, da mais recente para a mais antiga.

Como ler: os textos de **Novidades**, **Melhorias** e **Segurança** são o que aparece no sistema, na página Novidades e no sino. A seção **Técnico** é só para a equipe e não aparece no sistema. Os hashes entre parênteses permitem achar a mudança no Git.

Nomes de versão: escreva o nome depois da data no título, por exemplo `## [2026-11-26] Nome da versão`. O nome aparece na página Novidades e no aviso do sino. Sem nome, a versão aparece só com a data.

Escreva em linguagem simples: frases curtas, sem nomes de tabelas, bibliotecas ou comandos. Toda mudança visível para o usuário entra em **Não lançado** antes do commit. Quando for publicada, a seção recebe a data.

## [Não lançado]

### Novidades
- Você pode criar um checklist novo colando as perguntas direto no sistema, sem precisar de arquivo. Antes de salvar, a tela mostra as perguntas encontradas.
- Nova página **Novidades**, para ver o que mudou no sistema.
- A cada atualização publicada, todas as pessoas recebem um aviso no sino.
- Painel de qualidade com gráficos: conformidade por obra e por mês, os itens que mais dão problema, as pendências de cada obra e a data da última inspeção de cada uma.
- Quando um item do checklist dá problema, o sistema abre sozinho uma oportunidade de melhoria (OM). Se você reenviar o checklist, não cria outra igual.
- Editor de fotos: você pode desenhar setas, quadros, círculos e textos em cima da foto, e desfazer.
- Comentários e menções (@nome) em tarefas e oportunidades de melhoria.
- Avisos no sino: tarefa concluída (inclusive pelo sistema), tarefa atrasada, tarefa parada há uma semana, colaborador sem tarefas há uma semana e um resumo toda sexta-feira.
- O sistema registra quem fez cada ação em RDO, APR, qualidade e espaço de trabalho.

### Melhorias
- Mensagens do sino lidas há mais de 60 dias são apagadas automaticamente.

### Técnico
- Aviso de novidades: ao mudar o CHANGELOG.md na `main`, o workflow `.github/workflows/novidades.yml` chama `/api/cron/novidades`. Precisa dos secrets `APP_URL` (sem barra no final) e `CRON_SECRET` no GitHub.
- A migração 0019 (comentários, notificações e origem da OM) ainda não foi aplicada no banco de produção. Sem ela, o sino responde com lista vazia.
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
