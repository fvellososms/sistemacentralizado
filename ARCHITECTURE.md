# Arquitetura do Sistema — FVelloso SMS

Este documento detalha o desenho arquitetural do **FVelloso SMS (siteRDO)**, seus módulos de domínio, regras de dependência, padrões de projeto e diretrizes para manutenção e expansão contínua.

---

## 1. Visão Geral e Princípios Arquiteturais

A aplicação foi estruturada segundo o padrão **Monólito Modular + Feature-Based Architecture + Clean Architecture Simplificada**, incorporando conceitos práticos de **Arquitetura Hexagonal (Ports & Adapters)** nos pontos de integração com banco de dados e serviços externos.

A arquitetura foi projetada para ser mantida com extrema agilidade por um único engenheiro com auxílio de agentes de IA, priorizando:
1. **Baixo acoplamento e alta coesão:** cada módulo funcional possui seu próprio domínio, regras e casos de uso isolados.
2. **Independência do Domínio:** as regras de negócio centrais (cálculo de HH, validação de registros, matriz de risco, consolidação de relatórios) são funções puras em TypeScript, sem qualquer dependência de React, Next.js ou Drizzle.
3. **Fonte Única de Verdade:** constantes de fallback e regras de cálculo não são duplicadas entre telas ou rotas de API.
4. **Resiliência Operacional:** todas as rotas e casos de uso possuem degradação graciosa caso o banco PostgreSQL esteja temporariamente indisponível.
5. **Zero Complexidade Acidental:** sem microsserviços, sem filas desnecessárias, sem injeção de dependência pesada ou classes abstratas vazias.

---

## 2. Estrutura de Diretórios

```text
src/
├── app/                              # Camada Web / Delivery (Next.js App Router)
│   ├── (auth)/login/                 # Autenticação e sessão
│   ├── dashboard/                    # Painel executivo e qualidade
│   ├── rdo/                          # Visões de RDO (Lista, Calendário, Histograma)
│   ├── rso/                          # Relatório Semanal consolidado
│   ├── apr/                          # Wizard de APR e Base SST
│   ├── perfil/                       # Dados funcionais do usuário
│   └── api/                          # Route Handlers REST (delegam para application)
│
├── modules/                          # Módulos Funcionais Coesos
│   ├── rdo/                          # Registro Diário de Obra
│   │   ├── domain/                   # Cálculos de HH, validações, tipos
│   │   ├── application/              # Casos de uso (create, get, delete)
│   │   ├── infrastructure/           # Repositório Drizzle
│   │   └── index.ts                  # Contrato público do módulo
│   ├── rso/                          # Relatório Semanal de Obra
│   │   ├── domain/                   # Cálculos de agregação semanal
│   │   ├── application/              # Caso de uso getWeeklyRso
│   │   └── index.ts
│   ├── apr/                          # Análise Preliminar de Riscos
│   │   ├── domain/                   # Matriz de risco 3x3, máquina de estados, regras
│   │   └── index.ts
│   ├── sst/                          # Base de Conhecimento e Segurança
│   │   ├── domain/                   # NRs, medidas de controle
│   │   ├── infrastructure/           # Motor de busca (trigramas) e OpenAI adapter
│   │   └── index.ts
│   ├── quality/                      # Gestão da Qualidade
│   │   ├── domain/                   # Cálculo do Índice de Qualidade (RN03)
│   │   └── index.ts
│   ├── projects/                     # Obras e Projetos
│   │   ├── domain/                   # Entidade Project, constantes estáticas
│   │   ├── application/              # Caso de uso getProjects
│   │   └── index.ts
│   ├── workspace/                    # Espaço de trabalho do setor técnico
│   │   ├── domain/                   # Visitas e atividades manuais do sistema, eventos importados do ESO, tarefas (kanban)
│   │   ├── application/              # CRUD de atividades manuais e tarefas, importação ESO, status das integrações
│   │   ├── infrastructure/           # Repositórios Drizzle (workspace_activities, workspace_tasks)
│   │   ├── index.ts                  # Contrato client-safe (domínio)
│   │   └── server.ts                 # Contrato de servidor (domínio + casos de uso)
│   ├── clients/                      # Empresas clientes (CNPJ, contato) — cada obra pertence a uma
│   ├── audit/                        # Registro de ações administrativas (auditoria)
│   ├── notifications/                # Sino de avisos e alertas para gestores (tarefa concluída, atrasada, colaborador sem tarefas)
│   ├── comments/                     # Comentários e menções (@) em tarefas e OMs
│   └── users/                        # Usuários, login seguro, sessão, níveis de acesso e admin de contas
│       ├── domain/                   # Entidade UserProfile, perfil padrão
│       ├── application/              # getProfile, updateProfile
│       └── index.ts
│
├── components/documents/             # Template e geração de PDF (RDO, RSO, APR, NC) com @react-pdf/renderer
│   ├── template.tsx                  # Cabeçalho com logo, quadro de controle, seções, tabelas, fotos, assinaturas
│   ├── *-document.tsx                # Um documento por tipo, carregado sob demanda (import dinâmico)
│   └── PdfDownloadButton.tsx         # Botão "Baixar PDF" e downloadPdf()
│
├── shared/                           # Recursos Compartilhados Transversais
│   ├── photos/                       # Regras puras do editor de anotação de fotos (formas, coordenadas, desfazer)
│   ├── documents/                    # Regras puras dos documentos (código, nome do arquivo, datas)
│   ├── components/                   # AppLayout, TopHeader, Sidebar, BottomNav, ui.tsx
│   ├── errors/                       # AppError padronizado, withDatabase (503 quando o banco cai)
│   ├── security/                     # Hash de senha (scrypt), sessão assinada (HMAC) e regras de acesso às rotas
│   └── types/                        # Tipos utilitários globais
│
├── context/                          # Estado Reativo Global de Interface
│   └── AppContext.tsx                # Obra ativa, perfil e rascunhos locais
│
└── db/                               # Acesso a Dados
    ├── index.ts                      # Instância singleton do Drizzle ORM
    └── schema.ts                     # Schema compartilhado do PostgreSQL
```

---

### Checklists de equipamentos (`src/modules/checklists`)
Absorvido do FVCheck (Streamlit, Davi Mello Ferreira, em colaboração com a FVelloso). Os modelos vêm de CSV e cada inspeção guarda cópia das perguntas. Fotos ficam em bucket privado do Supabase Storage (`SUPABASE_SECRET_KEY`) e são servidas por rota autenticada. O PDF (`components/documents/checklist-document.tsx`) reproduz o layout original. A logo do cabeçalho vem de `public/logos-clientes/`, pela empresa vinculada à obra.

**OM automática:** ao salvar a inspeção, cada item "Não conforme" abre uma OM (`application/inspection-oms.ts`, regras em `domain/failed-items.ts`): tipo SST, grau médio, prazo de 7 dias. O responsável é o usuário ativo com o nome do gerente da obra, ou, na falta dele, quem inspecionou. A chave `origem` (`insp:<inspeção>:<item>`, coluna única em `nao_conformidades`) impede duplicar ao reenviar. Não há e-mail por item: o responsável recebe um aviso no sino. A falha dessa etapa nunca derruba o salvamento da inspeção.

### OM e NC são coisas diferentes
- **OM (Oportunidade de Melhoria):** o que o sistema registra hoje em `nao_conformidades` (telas, e-mails e textos dizem "OM").
- **NC (Não Conformidade):** conceito separado. A regra de uma OM não resolvida virar NC **ainda não foi implementada**; não use os dois nomes como sinônimos na interface.

### Indicadores de qualidade (`src/modules/quality`)
`domain/indicators.ts` reúne as regras puras: conformidade por obra e por mês, itens que mais reprovam, última inspeção por obra (em dia até 14 dias, atenção até 30, atrasada acima disso) e OMs por obra. Reaproveita `calculateComplianceFromCounts` e `calcularIndicadoresNc`. A consulta agregada fica em `infrastructure/indicators-repository.ts`, o caso de uso em `application/indicators.ts` e a rota em `GET /api/qualidade/indicadores?meses=3|6|12`. A tela (`components/quality/QualityIndicators.tsx`) recebe os agregados e aplica as regras do domínio, então trocar obra ou período não faz nova requisição.

### Notificações e avisos (`src/modules/notifications`)
Tabela `notificacoes` e sino no cabeçalho (`components/notifications/NotificationBell.tsx`, consulta a cada 60 s e ao focar a janela). `notify()` nunca lança erro: aviso é secundário. Avisos com `chave` são resumos: enquanto não lidos, são atualizados em vez de repetidos. API: `GET` e `PATCH /api/notificacoes`.

**Gatilhos** (todos os gestores = administradores ativos; quem faz a ação nunca é avisado dela). As regras puras ficam em `domain/triggers.ts`; cada módulo chama `notify` no ponto do evento, sem nunca bloquear a ação:

| Gatilho | Quem recebe | Onde nasce |
|---|---|---|
| Tarefa concluída (no quadro **ou pelo sistema**: RDO, inspeção, APR, OM encerrada) | Gestores, desde que o responsável não seja gestor | `workspace/application/tasks.ts`, `record-tasks.ts` |
| Tarefa criada ou delegada | Novo responsável | `tasks.ts` |
| Prazo alterado ou tarefa reaberta | Responsável e gestores | `tasks.ts` |
| Tarefa excluída por outra pessoa | Responsável | `tasks.ts` |
| Tarefas fora do prazo, paradas há 7 dias, vencendo hoje ou amanhã | Responsável (resumo) e gestores (resumo) | cron diário |
| Colaborador sem tarefa nova há 7 dias | Gestores | cron diário |
| OM encerrada, reaberta ou com prazo prorrogado | Quem registrou (achado pelo nome) | `quality/application/nao-conformidades.ts` |
| Obra em andamento sem inspeção há mais de 30 dias; conformidade do mês abaixo de 90% (mínimo de 10 itens); item que reprovou 3 vezes ou mais no mês na mesma obra | Gestores | cron diário (`quality/application/scheduled-alerts.ts`) |
| APR enviada para aprovação | Gestores | `api/apr/[id]/acao` |
| APR aprovada ou reprovada | Autor (liga a tabela antiga `usuarios` ao login pelo e-mail) | `api/apr/[id]/acao` |
| Usuário bloqueado por tentativas de login; usuário criado ou desativado | Gestores | `users/application/user-notices.ts` |
| Lembrete pessoal na hora marcada | O próprio usuário | gerado a cada consulta do sino (`syncDueReminders`), um aviso por lembrete |
| Resumo semanal (sexta-feira): tarefas concluídas e atrasadas, OMs registradas e em aberto | Gestores | cron diário, só às sextas; um por semana |

O cron `GET /api/cron/avisos-gestores` (11h10 UTC, `vercel.json`, protegido por `CRON_SECRET`) roda os alertas de tarefas, os de qualidade e o resumo semanal; cada etapa é independente, e uma que falhe não impede as outras. Resumos têm `chave`: enquanto não lidos são atualizados em vez de repetidos; avisos `unica` (lembretes, resumo semanal) são criados uma só vez.

**Limpeza:** o mesmo cron apaga os avisos **lidos há mais de 60 dias** (`PURGE_READ_AFTER_DAYS`); avisos não lidos nunca são apagados. O sino mostra esse aviso no rodapé.

Metas e limites ficam como constantes em `domain/triggers.ts` (`COMPLIANCE_TARGET`, `INSPECTION_ALERT_DAYS`, `STALLED_DAYS`, `RECURRING_FAILURE_MIN`).

### Comentários e menções (`src/modules/comments`)
Tabela `comentarios` (entidades `task` e `om`), exclusão lógica. A menção é gravada no texto como `@[Nome](u:ID)`: vale o id, e o servidor reescreve o nome real e transforma menções de usuários inexistentes ou desativados em texto simples. O comentário é exibido por segmentos React, nunca como HTML. Quem recebe aviso: os mencionados (sino e, se o SMTP estiver configurado, e-mail) e o responsável pelo registro, nunca o autor. Só o autor ou um administrador exclui, e a exclusão é auditada (`comment_deleted`). API: `GET` e `POST /api/comentarios`, `DELETE /api/comentarios/[id]`. Painel: `components/comments/CommentsPanel.tsx`, usado na tarefa e no detalhe da OM.

### Editor de fotos (`src/shared/photos`, `components/PhotoAnnotator.tsx`)
Código próprio, sem biblioteca. As regras puras (formas, coordenadas em pixels da imagem, desfazer) ficam em `shared/photos/annotation.ts`. O componente desenha num canvas com o tamanho real da foto e exporta JPEG, então as marcações fazem parte da imagem. Disponível no checklist, RDO, visitas, OM nova e evidência de OM. Só edita foto ainda não salva.

## 3. Responsabilidade das Camadas

### 3.1. Camada de Domínio (`domain/`)
- Contém entidades, tipos puros, invariantes e regras matemáticas/lógicas.
- **Regra de Ouro:** Não importa React, Next.js, Drizzle ou PostgreSQL.
- **Exemplos Reais:**
  - `calculateTotalHh` (`src/modules/rdo/domain/calculations.ts`): Calcula jornada padrão (8h, 4h ou 0h), efetivo próprio + terceirizado e horas extras.
  - `calcularNivel` (`src/modules/apr/domain/risk-matrix.ts`): Aplica a Matriz $3 \times 3$ ($P \times S$) e retorna o nível textual e símbolo romano (I a IV).
  - `calculateQualityScore` (`src/modules/quality/domain/calculations.ts`): Deduz 2,5% por ocorrência respeitando piso de 88%.
  - `canTransitionAprStatus` (`src/modules/apr/domain/state-machine.ts`): Valida transições de estado da APR, garantindo imutabilidade de registros aprovados.

### 3.2. Camada de Aplicação (`application/`)
- Orquestra os casos de uso do sistema.
- Executa validações de domínio, calcula valores necessários e interage com as portas de repositório.
- **Exemplos Reais:**
  - `createRdo` (`src/modules/rdo/application/create-rdo.ts`): Valida dados mínimos, computa dia da semana, calcula HH e persiste atomicamente.
  - `getWeeklyRso` (`src/modules/rso/application/get-weekly-rso.ts`): Consulta RDOs do período e gera agregação de indicadores e fotos.
  - `getProjects` (`src/modules/projects/application/get-projects.ts`): Garante fallback transparente quando o banco estiver indisponível.

### 3.3. Camada de Infraestrutura (`infrastructure/`)
- Implementa o acesso a banco de dados (Drizzle ORM), serviços de IA (OpenAI) e algoritmos em memória (trigramas).
- Encapsula erros de banco, impedindo vazamento de exceptions não tratadas para a camada web.

### 3.4. Camada de Apresentação e Rotas Web (`app/` e `components/`)
- Route Handlers (`src/app/api/*/route.ts`): Apenas recebem a requisição HTTP, extraem parâmetros, chamam o caso de uso correspondente e retornam a resposta formatada com tratamento de `AppError`.
- Componentes React: Focam exclusivamente em layout, feedback visual e interação com o usuário, delegando cálculos de negócio para as funções de domínio.

---

## 4. Estratégia de Testes Automatizados

O projeto utiliza o **Test Runner Nativo do Node 22** (`node --test --experimental-strip-types`), garantindo execução instantânea (sub-segundo) sem necessidade de dependências pesadas externas.

### Como rodar os testes:
```bash
# Executa todos os testes unitários do domínio
npm test

# Executa verificação estrita de tipagem TypeScript
npm run typecheck
```

### Escopo Atual de Testes:
- `src/modules/rdo/domain/calculations.test.ts`: 9 testes cobrindo todas as variações de jornada, efetivo e horas extras.
- `src/modules/rdo/domain/rules.test.ts`: 5 testes cobrindo dias da semana e validações obrigatórias de RDO.
- `src/modules/rso/domain/calculations.test.ts`: 2 testes de consolidação semanal de HH e efetivo.
- `src/modules/apr/domain/risk-matrix.test.ts`: 4 testes cobrindo todos os quadrantes da Matriz $3 \times 3$.
- `src/modules/apr/domain/state-machine.test.ts`: 7 testes validando transições de estado e imutabilidade de aprovação.
- `src/modules/quality/domain/calculations.test.ts`: 4 testes de dedução de qualidade e piso mínimo.
- `src/modules/quality/domain/indicators.test.ts`: indicadores de conformidade, itens reprovados, última inspeção e OMs.
- `src/modules/checklists/domain/failed-items.test.ts`: itens reprovados, chave de origem e OM gerada.
- `src/modules/notifications/domain/notifications.test.ts` e `triggers.test.ts`: avisos aos gestores, duplicidade e todos os gatilhos.
- `src/modules/comments/domain/comments.test.ts`: menções, digitação de `@`, destinatários e e-mail.
- `src/shared/photos/annotation.test.ts`: geometria e desfazer do editor de fotos.

O runner do Node não resolve o alias `@/`, então os testes cobrem só `domain/` (imports relativos). Casos de uso e consultas foram verificados em Postgres descartável, nunca no banco de produção.

### Migrações
Não rode `drizzle-kit migrate` contra produção sem o responsável. A migração `0019_comentarios_notificacoes_origem.sql` só cria as tabelas `comentarios` e `notificacoes` e a coluna `origem`; aplique antes do deploy.

---

## 5. Diretrizes para Adição de Novas Funcionalidades

Ao criar uma nova funcionalidade (ex.: relatórios de medição ou checklist de máquinas):
1. Crie o diretório em `src/modules/<nome>/`.
2. Escreva as regras puras em `domain/` acompanhadas de seus testes unitários em `domain/*.test.ts`.
3. Implemente os casos de uso em `application/`.
4. Implemente as queries Drizzle em `infrastructure/`.
5. Exporte a API pública do módulo em `src/modules/<nome>/index.ts`.
6. Conecte as rotas de API em `src/app/api/` e os componentes visuais em `src/app/`.
7. Execute `npm run typecheck && npm test` antes de considerar a tarefa concluída.

