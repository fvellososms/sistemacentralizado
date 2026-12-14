# Casos de uso

FVelloso SMS (Sistema Centralizado). Retrato do código em 07/12/2026.

## Quem usa o sistema

| Ator | Quem é |
|---|---|
| Colaborador | Qualquer pessoa com conta ativa (nível “usuário”). |
| Administrador | Gestor com nível “admin”: contas, cadastros, auditoria e decisões sobre OMs. Faz também tudo que o colaborador faz. |
| Aprovador | Perfil da APR que aprova ou devolve análises de risco. |
| Administrador SST | Perfil da APR que mantém a base de conhecimento. Todo administrador do sistema recebe esse perfil quando não tem outro. |
| Sistema | Rotinas automáticas (agendamentos da Vercel e GitHub). |

## Índice

| Código | Caso de uso | Atores | Área |
|---|---|---|---|
| UC01 | Entrar no sistema | Colaborador, Administrador, Aprovador, Administrador SST | Acesso e conta |
| UC02 | Trocar a própria senha | Colaborador, Administrador, Aprovador, Administrador SST | Acesso e conta |
| UC03 | Atualizar o próprio perfil | Colaborador, Administrador, Aprovador, Administrador SST | Acesso e conta |
| UC04 | Gerenciar usuários | Administrador | Administração |
| UC05 | Gerenciar empresas clientes | Administrador | Administração |
| UC06 | Gerenciar obras | Administrador | Administração |
| UC07 | Consultar o histórico de ações | Administrador | Administração |
| UC08 | Selecionar a obra ativa | Colaborador, Administrador | Registros da obra |
| UC09 | Registrar RDO | Colaborador, Administrador | Registros da obra |
| UC10 | Editar ou excluir RDO | Colaborador, Administrador | Registros da obra |
| UC11 | Consultar o relatório semanal (RSO) | Colaborador, Administrador | Registros da obra |
| UC12 | Elaborar APR | Colaborador, Administrador, Administrador SST | APR e base de conhecimento SST |
| UC13 | Enviar APR para aprovação | Colaborador, Administrador, Administrador SST | APR e base de conhecimento SST |
| UC14 | Aprovar ou devolver APR | Aprovador | APR e base de conhecimento SST |
| UC15 | Consultar APRs e gerar PDF | Colaborador, Administrador, Aprovador, Administrador SST | APR e base de conhecimento SST |
| UC16 | Manter a base de conhecimento SST | Administrador SST | APR e base de conhecimento SST |
| UC17 | Criar ou editar modelo de checklist | Colaborador, Administrador | Inspeções e melhoria |
| UC18 | Ativar, desativar e importar modelos em lote | Administrador | Inspeções e melhoria |
| UC19 | Realizar inspeção de equipamento | Colaborador, Administrador | Inspeções e melhoria |
| UC20 | Registrar oportunidade de melhoria (OM) | Colaborador, Administrador | Inspeções e melhoria |
| UC21 | Tratar a OM | Colaborador, Administrador | Inspeções e melhoria |
| UC22 | Verificar, prorrogar, cancelar ou excluir a OM | Administrador | Inspeções e melhoria |
| UC23 | Acompanhar indicadores | Colaborador, Administrador | Inspeções e melhoria |
| UC24 | Gerenciar tarefas no quadro | Colaborador, Administrador | Tarefas, agenda e campo |
| UC25 | Comentar e mencionar | Colaborador, Administrador | Tarefas, agenda e campo |
| UC26 | Registrar visitas e atividades manuais | Colaborador, Administrador | Tarefas, agenda e campo |
| UC27 | Usar o calendário e lembretes | Colaborador, Administrador | Tarefas, agenda e campo |
| UC28 | Importar e consultar eventos do ESO | Colaborador, Administrador | Tarefas, agenda e campo |
| UC29 | Receber e ler avisos | Colaborador, Administrador, Aprovador, Administrador SST | Avisos, novidades e plano |
| UC30 | Ver as novidades do sistema | Colaborador, Administrador, Aprovador, Administrador SST | Avisos, novidades e plano |
| UC31 | Acompanhar o plano de maturidade digital | Colaborador, Administrador | Avisos, novidades e plano |
| UC32 | Enviar alertas diários | Sistema | Rotinas automáticas |
| UC33 | Enviar lembretes de prazo das OMs | Sistema | Rotinas automáticas |
| UC34 | Avisar sobre uma versão nova | Sistema | Rotinas automáticas |

## 1. Acesso e conta

![Diagrama de casos de uso: Acesso e conta](diagramas/uc-1.png)

### UC01 — Entrar no sistema

**Atores:** Colaborador, Administrador, Aprovador, Administrador SST  
**Objetivo:** Acessar o sistema com e-mail e senha.  
**Pré-condição:** Ter uma conta ativa.  
**Onde:** /login

**Fluxo principal**

1. Informar e-mail e senha.
2. O sistema confere a senha e abre a sessão.
3. Abre o painel (ou a tela pedida antes do login).

**Alternativas e erros**

- Senha errada: mensagem de erro e contagem de tentativa.
- 5 tentativas erradas: conta bloqueada por 15 minutos e os administradores são avisados.
- Senha temporária: o sistema obriga a troca antes de qualquer outra tela.

**Regras**

- A sessão vale 7 dias sem uso e é renovada com o uso; a conta é conferida de novo a cada hora.
- Não há recuperação de senha pela tela de login: um administrador gera uma senha temporária.

### UC02 — Trocar a própria senha

**Atores:** Colaborador, Administrador, Aprovador, Administrador SST  
**Objetivo:** Definir uma nova senha.  
**Pré-condição:** Estar logado.  
**Onde:** /alterar-senha, /perfil

**Fluxo principal**

1. Informar a senha atual e a nova.
2. O sistema valida e grava a senha protegida (hash).

**Alternativas e erros**

- Senha fraca, comum ou parecida com o e-mail: recusada.

**Regras**

- Mínimo de 8 caracteres.
- Trocar a senha encerra as outras sessões abertas.

### UC03 — Atualizar o próprio perfil

**Atores:** Colaborador, Administrador, Aprovador, Administrador SST  
**Objetivo:** Manter os próprios dados.  
**Pré-condição:** Estar logado.  
**Onde:** /perfil

**Fluxo principal**

1. Abrir o perfil e editar nome, telefone, nascimento, departamento, função e foto.
2. Salvar.

**Regras**

- CPF e endereço não são coletados (LGPD).

## 2. Administração

![Diagrama de casos de uso: Administração](diagramas/uc-2.png)

### UC04 — Gerenciar usuários

**Atores:** Administrador  
**Objetivo:** Criar e controlar as contas da equipe.  
**Pré-condição:** Ser administrador.  
**Onde:** /admin/usuarios

**Fluxo principal**

1. Criar o usuário com nível de acesso; o sistema gera senha temporária.
2. Editar dados, ativar ou desativar.
3. Redefinir senha ou desbloquear quando preciso.

**Alternativas e erros**

- E-mail já cadastrado: recusado.

**Regras**

- Toda ação fica no histórico.
- Os administradores são avisados de conta criada ou desativada.

### UC05 — Gerenciar empresas clientes

**Atores:** Administrador  
**Objetivo:** Manter o cadastro das empresas atendidas.  
**Pré-condição:** Ser administrador.  
**Onde:** /admin/empresas

**Fluxo principal**

1. Cadastrar nome, CNPJ e contato.
2. Editar ou desativar.

**Regras**

- Cada obra pertence a uma empresa cliente.

### UC06 — Gerenciar obras

**Atores:** Administrador  
**Objetivo:** Manter o cadastro das obras.  
**Pré-condição:** Ser administrador.  
**Onde:** /admin/obras

**Fluxo principal**

1. Cadastrar nome, código, endereço, gerente, situação e empresa cliente.
2. Editar.

**Regras**

- O gerente da obra recebe as OMs abertas pelas inspeções quando tem conta ativa com o mesmo nome.

### UC07 — Consultar o histórico de ações

**Atores:** Administrador  
**Objetivo:** Saber quem fez o quê e quando.  
**Pré-condição:** Ser administrador.  
**Onde:** /admin/auditoria

**Fluxo principal**

1. Abrir a auditoria, filtrar e, se quiser, exportar.

**Regras**

- Registra logins (com endereço de origem) e alterações.

## 3. Registros da obra

![Diagrama de casos de uso: Registros da obra](diagramas/uc-3.png)

### UC08 — Selecionar a obra ativa

**Atores:** Colaborador, Administrador  
**Objetivo:** Trabalhar sobre uma obra.  
**Pré-condição:** Estar logado.  
**Onde:** Cabeçalho

**Fluxo principal**

1. Escolher a obra no cabeçalho.
2. As telas passam a mostrar os dados dela.

**Regras**

- A escolha fica salva no navegador.

### UC09 — Registrar RDO

**Atores:** Colaborador, Administrador  
**Objetivo:** Registrar o diário da obra.  
**Pré-condição:** Obra selecionada.  
**Onde:** /rdo

**Fluxo principal**

1. Informar data, situação do dia e clima por turno.
2. Informar equipe própria e terceirizadas, atividades e ocorrências.
3. Anexar fotos, marcar sobre elas e apontar não conformidades e boas práticas.
4. Salvar: o sistema numera o RDO e calcula o efetivo e as horas (HH).

**Alternativas e erros**

- Fechar antes de salvar: o rascunho fica no navegador para retomar.

**Regras**

- Numeração sequencial por obra.
- Uma tarefa concluída é registrada no quadro para o autor.

### UC10 — Editar ou excluir RDO

**Atores:** Colaborador, Administrador  
**Objetivo:** Corrigir ou remover um RDO.  
**Pré-condição:** RDO existente.  
**Onde:** /rdo

**Fluxo principal**

1. Abrir o RDO.
2. Editar os dados ou excluir fotos.
3. Ou excluir o RDO, confirmando.

**Regras**

- Hoje qualquer usuário logado pode editar e excluir qualquer RDO (ver Observações).

### UC11 — Consultar o relatório semanal (RSO)

**Atores:** Colaborador, Administrador  
**Objetivo:** Ver a semana consolidada da obra.  
**Pré-condição:** Haver RDOs na semana.  
**Onde:** /rso

**Fluxo principal**

1. Escolher a semana.
2. Ver totais, efetivo, atividades, ocorrências e fotos.
3. Gerar o PDF.

**Alternativas e erros**

- Semana sem RDO: relatório vazio.

**Regras**

- É calculado a partir dos RDOs; não é digitado.
- O botão “RSO Manual” mostra confirmação, mas ainda não grava nada (ver Observações).

## 4. APR e base de conhecimento SST

![Diagrama de casos de uso: APR e base de conhecimento SST](diagramas/uc-4.png)

### UC12 — Elaborar APR

**Atores:** Colaborador, Administrador, Administrador SST  
**Objetivo:** Analisar os riscos de um serviço.  
**Pré-condição:** Obra selecionada.  
**Onde:** /apr

**Fluxo principal**

1. Informar local, data e descrição do serviço.
2. Buscar atividades na base (o sistema sugere riscos e normas).
3. Avaliar cada risco (probabilidade e gravidade).
4. Escolher as medidas de controle.
5. Revisar e salvar.

**Alternativas e erros**

- Medida obrigatória removida: exige justificativa.
- Base sem resposta: incluir atividade ou risco manualmente.

**Regras**

- Código APR-AAAA-NNNN.
- Matriz de risco 3×3 (níveis I a IV).
- A APR guarda cópia dos itens: mudar a base não muda a APR.

### UC13 — Enviar APR para aprovação

**Atores:** Colaborador, Administrador, Administrador SST  
**Objetivo:** Pedir a aprovação.  
**Pré-condição:** APR em rascunho ou devolvida, revisada pelo autor.  
**Onde:** /apr/[id]

**Fluxo principal**

1. Revisar o resumo e enviar.

**Alternativas e erros**

- Quem não é o autor nem administrador SST: recusado.

**Regras**

- Depois de enviada, não pode ser editada.
- Administradores são avisados.

### UC14 — Aprovar ou devolver APR

**Atores:** Aprovador  
**Objetivo:** Decidir sobre a APR enviada.  
**Pré-condição:** Perfil Aprovador; APR aguardando aprovação.  
**Onde:** /apr/[id]

**Fluxo principal**

1. Ler a APR.
2. Aprovar, ou devolver informando o motivo.

**Alternativas e erros**

- Duas decisões ao mesmo tempo: só a primeira vale.

**Regras**

- APR aprovada é imutável.
- O autor é avisado.
- Não há tela para definir quem é Aprovador: hoje é feito direto no banco (ver Observações).

### UC15 — Consultar APRs e gerar PDF

**Atores:** Colaborador, Administrador, Aprovador, Administrador SST  
**Objetivo:** Encontrar APRs e emitir o documento.  
**Pré-condição:** Estar logado.  
**Onde:** /apr

**Fluxo principal**

1. Filtrar por situação, atividade, texto e período.
2. Abrir e baixar o PDF.

### UC16 — Manter a base de conhecimento SST

**Atores:** Administrador SST  
**Objetivo:** Manter atividades, riscos, normas e medidas de controle.  
**Pré-condição:** Perfil Administrador SST.  
**Onde:** /api/base

**Fluxo principal**

1. Cadastrar ou editar itens e termos de busca.
2. Revisar buscas que não tiveram resposta.

**Alternativas e erros**

- Dados inválidos: mensagem clara.

**Regras**

- A interface existe no código, mas não está ligada a nenhuma tela: hoje só pela API (ver Observações).

## 5. Inspeções e melhoria

![Diagrama de casos de uso: Inspeções e melhoria](diagramas/uc-5.png)

### UC17 — Criar ou editar modelo de checklist

**Atores:** Colaborador, Administrador  
**Objetivo:** Manter as perguntas de cada equipamento.  
**Pré-condição:** Estar logado.  
**Onde:** /dashboard/qualidade/checklist-equipamentos

**Fluxo principal**

1. Colar as perguntas, importar um CSV ou carregar um modelo existente.
2. Conferir a prévia.
3. Salvar.

**Alternativas e erros**

- Nome já existe: o sistema pede confirmação para substituir.

**Regras**

- Cada criação ou substituição vai ao histórico.
- Inspeções já feitas não mudam.

### UC18 — Ativar, desativar e importar modelos em lote

**Atores:** Administrador  
**Objetivo:** Controlar os modelos disponíveis.  
**Pré-condição:** Ser administrador.  
**Onde:** /admin/checklists

**Fluxo principal**

1. Importar vários CSVs de uma vez.
2. Ativar ou desativar modelos.

**Regras**

- Só modelos ativos aparecem nas inspeções.

### UC19 — Realizar inspeção de equipamento

**Atores:** Colaborador, Administrador  
**Objetivo:** Verificar um equipamento antes do uso.  
**Pré-condição:** Modelo ativo e obra selecionada.  
**Onde:** /dashboard/qualidade/checklist-equipamentos

**Fluxo principal**

1. Escolher o equipamento e preencher a identificação.
2. Responder Conforme, Não conforme ou Não se aplica, com comentário.
3. Anexar fotos (até 12) e coletar assinaturas.
4. Salvar.

**Alternativas e erros**

- Sem conexão no meio: o rascunho fica no aparelho; reenviar não duplica.

**Regras**

- Cada item Não conforme abre uma OM (prazo de 7 dias) e avisa o responsável.
- Gera PDF.

### UC20 — Registrar oportunidade de melhoria (OM)

**Atores:** Colaborador, Administrador  
**Objetivo:** Registrar um problema a tratar.  
**Pré-condição:** Obra selecionada.  
**Onde:** /dashboard/qualidade/nao-conformidades

**Fluxo principal**

1. Informar tipo, grau, data, local, requisito, descrição, responsável e prazo.
2. Anexar foto e salvar.

**Alternativas e erros**

- E-mail não configurado: a OM é salva e o sistema informa que o e-mail não saiu.

**Regras**

- Prazo não pode ser anterior à ocorrência.
- OM é diferente de NC; a passagem de OM não resolvida para NC ainda não existe.

### UC21 — Tratar a OM

**Atores:** Colaborador, Administrador  
**Objetivo:** Resolver a OM.  
**Pré-condição:** OM aberta ou em tratamento.  
**Onde:** /dashboard/qualidade/nao-conformidades

**Fluxo principal**

1. Registrar ação imediata e causa (5 porquês ou outro método).
2. Definir o plano de ação 5W2H.
3. Concluir cada ação com evidência.
4. Enviar para verificação.

**Alternativas e erros**

- Ações pendentes: não permite enviar para verificação.

**Regras**

- Situações: aberta, em tratamento, aguardando verificação, encerrada, cancelada.

### UC22 — Verificar, prorrogar, cancelar ou excluir a OM

**Atores:** Administrador  
**Objetivo:** Controlar o encerramento.  
**Pré-condição:** Ser administrador.  
**Onde:** /dashboard/qualidade/nao-conformidades

**Fluxo principal**

1. Verificar a eficácia: eficaz encerra; ineficaz volta ao tratamento.
2. Prorrogar o prazo com justificativa, cancelar com motivo ou excluir.

**Regras**

- O prazo original fica registrado.
- Quem registrou é avisado.

### UC23 — Acompanhar indicadores

**Atores:** Colaborador, Administrador  
**Objetivo:** Ver a situação da qualidade e das obras.  
**Pré-condição:** Estar logado.  
**Onde:** /dashboard

**Fluxo principal**

1. Abrir o painel.
2. Escolher obra e período (3, 6 ou 12 meses).
3. Ver conformidade, itens que mais reprovam, OMs e última inspeção por obra.

**Regras**

- Meta de conformidade: 90%.

## 6. Tarefas, agenda e campo

![Diagrama de casos de uso: Tarefas, agenda e campo](diagramas/uc-6.png)

### UC24 — Gerenciar tarefas no quadro

**Atores:** Colaborador, Administrador  
**Objetivo:** Organizar o trabalho da equipe.  
**Pré-condição:** Estar logado.  
**Onde:** /espaco-trabalho/tarefas

**Fluxo principal**

1. Criar tarefa com responsável, empresa, categoria e prazo.
2. Mover entre A fazer, Fazendo e Feito!.
3. Delegar, editar ou excluir.

**Regras**

- Tarefas podem repetir toda semana ou mês.
- RDO, APR, inspeção e OM geram tarefas sozinhos.
- Hoje qualquer usuário logado pode alterar ou excluir qualquer tarefa.

### UC25 — Comentar e mencionar

**Atores:** Colaborador, Administrador  
**Objetivo:** Conversar sobre uma tarefa ou OM.  
**Pré-condição:** Registro existente.  
**Onde:** Tarefa e OM

**Fluxo principal**

1. Escrever o comentário, usando @ para mencionar.
2. Enviar.

**Alternativas e erros**

- Sem conexão: aparece o erro.

**Regras**

- Mencionados e responsável são avisados.
- Só o autor ou um administrador exclui (fica registrado).

### UC26 — Registrar visitas e atividades manuais

**Atores:** Colaborador, Administrador  
**Objetivo:** Registrar o trabalho de campo e entregas.  
**Pré-condição:** Estar logado.  
**Onde:** /espaco-trabalho/visitas, /atividades-manuais

**Fluxo principal**

1. Informar data, empresa, colaborador, tipo ou categoria e situação.
2. Nas visitas, anexar até 4 fotos e o resultado.

**Regras**

- Visitas: agendada, realizada ou cancelada.

### UC27 — Usar o calendário e lembretes

**Atores:** Colaborador, Administrador  
**Objetivo:** Não esquecer compromissos.  
**Pré-condição:** Estar logado.  
**Onde:** /espaco-trabalho/calendario

**Fluxo principal**

1. Criar lembrete com data e hora.
2. Na hora, o aviso aparece no sino.

**Regras**

- Cada pessoa vê só os próprios lembretes.

### UC28 — Importar e consultar eventos do ESO

**Atores:** Colaborador, Administrador  
**Objetivo:** Acompanhar envios ao eSocial.  
**Pré-condição:** Arquivo CSV exportado do ESO.  
**Onde:** /espaco-trabalho/importacao-eso

**Fluxo principal**

1. Importar o arquivo.
2. Consultar eventos S-2210, S-2220 e S-2240.

**Alternativas e erros**

- Arquivo fora do padrão: recusado com motivo.

**Regras**

- Registros do ESO só mudam por nova importação.

## 7. Avisos, novidades e plano

![Diagrama de casos de uso: Avisos, novidades e plano](diagramas/uc-7.png)

### UC29 — Receber e ler avisos

**Atores:** Colaborador, Administrador, Aprovador, Administrador SST  
**Objetivo:** Ficar sabendo do que importa.  
**Pré-condição:** Estar logado.  
**Onde:** Sino

**Fluxo principal**

1. Abrir o sino.
2. Ler, abrir o item ligado ou marcar como lido.

**Regras**

- Avisos lidos há mais de 60 dias são apagados.

### UC30 — Ver as novidades do sistema

**Atores:** Colaborador, Administrador, Aprovador, Administrador SST  
**Objetivo:** Saber o que mudou.  
**Pré-condição:** Estar logado.  
**Onde:** /dashboard/novidades

**Fluxo principal**

1. Abrir a página Novidades.

**Regras**

- O conteúdo vem do arquivo CHANGELOG.

### UC31 — Acompanhar o plano de maturidade digital

**Atores:** Colaborador, Administrador  
**Objetivo:** Marcar as ações concluídas do plano.  
**Pré-condição:** Estar logado.  
**Onde:** /plano-acao

**Fluxo principal**

1. Marcar ou desmarcar ações.
2. Filtrar pendentes e concluídas.

**Regras**

- 25 ações em 5 etapas.
- O progresso fica só no navegador de cada pessoa.
- Ainda não publicado.

## 8. Rotinas automáticas

![Diagrama de casos de uso: Rotinas automáticas](diagramas/uc-8.png)

### UC32 — Enviar alertas diários

**Atores:** Sistema  
**Objetivo:** Avisar responsáveis e administradores.  
**Pré-condição:** Todo dia, 11h10 UTC.  
**Onde:** /api/cron/avisos-gestores

**Fluxo principal**

1. Verificar tarefas atrasadas, paradas e a vencer, colaboradores sem tarefa, obras sem inspeção e conformidade baixa.
2. Às sextas, montar o resumo semanal.
3. Apagar avisos lidos antigos.

**Alternativas e erros**

- Falha em uma etapa não impede as outras.

**Regras**

- Exige o segredo CRON_SECRET.

### UC33 — Enviar lembretes de prazo das OMs

**Atores:** Sistema  
**Objetivo:** Cobrar OMs perto do prazo ou vencidas.  
**Pré-condição:** Todo dia, 11h00 UTC; e-mail configurado.  
**Onde:** /api/cron/nc-lembretes

**Fluxo principal**

1. Localizar as OMs.
2. Enviar o e-mail e registrar o envio.

**Alternativas e erros**

- Sem e-mail configurado: nada é enviado.

**Regras**

- Exige CRON_SECRET.

### UC34 — Avisar sobre uma versão nova

**Atores:** Sistema  
**Objetivo:** Colocar no sino a atualização publicada.  
**Pré-condição:** CHANGELOG alterado na branch principal.  
**Onde:** /api/cron/novidades

**Fluxo principal**

1. O GitHub envia o CHANGELOG ao sistema.
2. Cada pessoa ativa recebe um aviso por versão com data.

**Alternativas e erros**

- Sem data na versão: nada é enviado.

**Regras**

- Exige os segredos APP_URL e CRON_SECRET.

## Observações encontradas na análise

Pontos em que o sistema não faz o que a tela sugere, ou que merecem uma decisão:

| Ponto | Situação atual | Sugestão |
|---|---|---|
| RSO Manual | A tela confirma “registrado”, mas nada é gravado. | Implementar a gravação ou retirar o botão. |
| Perfil Aprovador | Não há tela para atribuí-lo; é feito direto no banco. | Campo no cadastro de usuários. |
| Base de conhecimento SST | A tela existe no código, mas não está acessível. | Publicar a tela para o Administrador SST. |
| Exclusões | Qualquer usuário logado pode excluir RDOs, fotos, tarefas e registros de visita. | Definir quem pode excluir (autor e administrador). |
| Checklist EPI e Inspeções programadas | Telas “Em desenvolvimento”. | Priorizar ou esconder do menu. |
| Especificação antiga | docs/ESPECIFICACAO_TECNICA.md cita recursos que mudaram (CPF e endereço no perfil, recuperação de senha por e-mail). | Usar este documento como referência e revisar o antigo. |
