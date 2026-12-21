# Diretrizes para Agentes de IA — FVelloso SMS

Este documento estabelece as regras obrigatórias que qualquer agente de IA ou desenvolvedor automatizado deve seguir ao analisar, modificar ou estender o código do **FVelloso SMS**.

---

## 1. Regras Mandatórias de Engenharia

1. **Inspecione o Módulo Antes de Modificar:**
   - Antes de alterar qualquer arquivo, leia `ARCHITECTURE.md` e o `index.ts` do módulo correspondente em `src/modules/<modulo>/`.
   - Entenda as fronteiras entre `domain/`, `application/` e `infrastructure/`.

2. **Respeite as Fronteiras Arquiteturais:**
   - **NUNCA** coloque regras de negócio, cálculos matemáticos ou validações complexas diretamente dentro de componentes React (`page.tsx`, `components/`) ou em Route Handlers (`route.ts`).
   - Route Handlers devem ter no máximo 15–30 linhas e atuar como adaptadores HTTP que delegam para os casos de uso em `application/`.

3. **Mantenha o Domínio Puro:**
   - Arquivos dentro de `src/modules/*/domain/` **não podem** importar React, Next.js, Drizzle ORM, classes de banco de dados ou bibliotecas de UI.
   - Funções de domínio devem ser puras, determinísticas e fáceis de testar.

4. **Reutilize as Regras Existentes (Zero Duplicação):**
   - Não recrie cálculos de Homens-Hora ($HH$). Use `calculateTotalHh` e `calculateTotalWorkers` de `@/modules/rdo`.
   - Não recrie cálculos de Score de Qualidade. Use `calculateQualityScore` de `@/modules/quality`.
   - Não recrie cálculos de Matriz de Risco $3 \times 3$. Use `calcularNivel` de `@/modules/apr`.
   - Não recrie consolidações semanais. Use `calculateRsoSummary` de `@/modules/rso`.
   - Não recrie listas de obras ou perfis padrão. As obras vêm **só do banco** (`getProjects` de `@/modules/projects`): não existe mais lista fixa (`STATIC_PROJECTS` foi removida para as instalações de clientes). Importe `DEFAULT_PROFILE` de `@/modules/users`.
   - Não recrie indicadores de conformidade, itens reprovados, última inspeção ou OMs por obra. Use as funções de `@/modules/quality` (`domain/indicators.ts`).
   - Não recrie regras de menção (`@[Nome](u:ID)`) nem de comentários. Use `@/modules/comments`. Avisos no sino passam por `notify` de `@/modules/notifications/server`.
   - Novos avisos no sino: crie o `buildXxx` puro em `@/modules/notifications` (`domain/triggers.ts`, com teste) e chame `notify` no ponto do evento, sem nunca bloquear a ação. Gestores são os administradores ativos (`listManagerIds`). Avisos lidos há mais de 60 dias são apagados pelo cron.
   - Não recrie a geometria do editor de fotos. Use `@/shared/photos/annotation`.
   - **Sem ciclos entre módulos.** Um módulo só importa outro por `@/modules/<x>` (client-safe) ou `@/modules/<x>/server`, nunca por `application/` ou `infrastructure/`. O que dois módulos precisam em comum vai para `src/shared/` (sessão em `shared/security/current-session`, datas em `shared/dates`, foto em `shared/photos`, vocabulário SST em `shared/sst`). Arquivos de `domain/` importam por caminho relativo com `.ts`, para os testes do Node rodarem.
   - **Transições da APR são atômicas** (`UPDATE` condicional ao status esperado). Não leia o status e grave depois: foi o que permitia aprovar e reprovar a mesma APR ao mesmo tempo.
   - **OM e NC são conceitos diferentes.** O que o sistema registra hoje é OM (Oportunidade de Melhoria); a promoção de OM não resolvida a NC ainda não existe. Não trate os dois como sinônimos em telas, e-mails ou textos.

5. **Integridade do Banco de Dados:**
   - O banco de dados é um PostgreSQL único gerenciado pelo Drizzle ORM (`src/db/`).
   - **NUNCA** execute `drizzle-kit push`, `DROP TABLE`, `ALTER TABLE` destrutivo ou migrações que quebrem compatibilidade sem aprovação explícita do usuário.
   - Todas as queries devem ser resilientes: inclua fallbacks com `try/catch` para que o frontend continue funcional mesmo se o banco estiver indisponível localmente.

6. **Preservação de Contratos Públicos:**
   - **Rotas Públicas:** Nunca altere as URLs das páginas (`/dashboard`, `/rdo`, `/rso`, `/apr`, `/perfil`, `/login`) ou das APIs (`/api/rdos`, `/api/rso`, `/api/projects`, etc.).
   - **Persistência do Navegador:** Mantenha as chaves de `localStorage` (`rdo_draft_v1`, `rdo_active_project_id`, `rdo_user_session`) e os cookies de sessão (`fv_usuario`, `fv_obra`).
   - **Imutabilidade Histórica:** APRs no status `aprovada` são imutáveis e possuem snapshots textuais dos itens vinculados. Nunca altere uma APR aprovada.

7. **Testes Obrigatórios:**
   - Qualquer regra de cálculo ou validação nova ou alterada deve vir acompanhada de testes unitários no padrão Node 22 (`*.test.ts`).
   - **SEMPRE** execute `npm run typecheck && npm test` antes de reportar a conclusão da tarefa.

---

## 2. Padrão de Implementação de um Novo Caso de Uso

Ao criar uma nova operação em um módulo existente (ex.: `src/modules/rdo`):

```text
1. Domain:
   - Se houver nova regra, adicione em src/modules/rdo/domain/rules.ts
   - Adicione testes em src/modules/rdo/domain/rules.test.ts

2. Application:
   - Crie o caso de uso em src/modules/rdo/application/<acao>-rdo.ts
   - Valide entradas usando as regras de domínio
   - Invoque o repositório

3. Infrastructure:
   - Implemente o método no DrizzleRdoRepository se novas queries forem necessárias

4. Export:
   - Exporte a função pública em src/modules/rdo/index.ts

5. Route Handler:
   - Invoque o caso de uso em src/app/api/...
```

---

## 3. Checklist de Conclusão de Tarefa

Antes de entregar qualquer alteração:
- [ ] `npm run typecheck` executou e retornou código 0.
- [ ] `npm test` executou e todos os testes passaram (código 0).
- [ ] Nenhuma rota pública ou contrato de API foi quebrado.
- [ ] Nenhuma regra de negócio ficou solta dentro de componentes visuais.
- [ ] O comportamento do usuário final foi 100% preservado.
- [ ] `CHANGELOG.md` atualizado na seção "Não lançado" quando a mudança aparece para o usuário (nova tela, regra, correção ou migração). Escreva em linguagem simples, para leigos; detalhes técnicos (migrações, bibliotecas, hashes) vão na seção "Técnico", que não aparece no sistema.

