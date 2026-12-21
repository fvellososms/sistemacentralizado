# Modelagem do banco de dados

FVelloso SMS (Sistema Centralizado). Retrato do banco real e do código em 21/12/2026 (contagem feita só por leitura).

Banco **PostgreSQL** (Supabase), descrito em `src/db/schema.ts` (e no schema `portal_docs`) com Drizzle ORM: **52 tabelas** (41 no schema público e 11 do Portal de Documentos), 448 colunas e 53 chaves estrangeiras. Mudanças entram por migrações versionadas em `drizzle/migrations/`.

## Visão geral

![Visão geral dos grupos de tabelas](diagramas/bd-geral.png)

Nos diagramas: linha cheia é chave estrangeira no banco; linha tracejada é ligação feita só pelo sistema, sem garantia do banco. Aparecem as chaves; todas as colunas estão no dicionário.

## 1. Cadastros e acesso

![Diagrama: Cadastros e acesso](diagramas/bd-1.png)

| Tabela | O que guarda |
|---|---|
| `client_companies` | Empresas clientes da consultoria. |
| `projects` | Obras cadastradas (usadas por RDO, qualidade e painel). |
| `user_profiles` | Contas de acesso ao sistema. |
| `rate_limits` | Contadores contra tentativas repetidas (guarda um código embaralhado, não o endereço). |
| `audit_logs` | Histórico de ações: quem fez o quê. |

## 2. RDO

![Diagrama: RDO](diagramas/bd-2.png)

| Tabela | O que guarda |
|---|---|
| `rdos` | Registro Diário de Obra. |
| `rdo_contractors` | Empresas terceirizadas presentes no dia. |
| `rdo_activities` | Atividades executadas. |
| `rdo_non_conformities` | Não conformidades anotadas no RDO (diferentes das OMs). |
| `rdo_occurrences` | Ocorrências do dia. |
| `rdo_photos` | Fotos do RDO. |

## 3. APR

![Diagrama: APR](diagramas/bd-3.png)

| Tabela | O que guarda |
|---|---|
| `usuarios` | Pessoas no módulo APR e seu perfil (ligadas à conta pelo e-mail). |
| `obras` | Obras no módulo APR (ligadas às obras pelo código). |
| `apr` | Análise Preliminar de Riscos. |
| `apr_atividade` | Atividades da APR (cópia do texto). |
| `apr_risco` | Riscos avaliados (cópia). |
| `apr_controle` | Medidas de controle (cópia). |

## 4. Base de conhecimento SST

![Diagrama: Base de conhecimento SST](diagramas/bd-4.png)

| Tabela | O que guarda |
|---|---|
| `atividades` | Atividades da base de conhecimento. |
| `atividade_termos` | Palavras que levam a uma atividade na busca. |
| `atividade_risco` | Riscos típicos de cada atividade. |
| `riscos` | Riscos da base. |
| `risco_nr` | Liga risco e norma. |
| `nrs` | Normas Regulamentadoras. |
| `risco_controle` | Controles de cada risco. |
| `medidas_controle` | Medidas de controle e seu tipo. |
| `busca_log` | Buscas feitas, para melhorar a base. |

## 5. Inspeções e melhoria

![Diagrama: Inspeções e melhoria](diagramas/bd-5.png)

| Tabela | O que guarda |
|---|---|
| `checklist_modelos` | Modelos de checklist (um por equipamento). |
| `checklist_modelo_itens` | Perguntas de cada modelo. |
| `checklist_inspecoes` | Inspeções realizadas (com assinaturas). |
| `checklist_respostas` | Respostas, com cópia da pergunta. |
| `checklist_fotos` | Caminho das fotos no armazenamento. |
| `nao_conformidades` | Oportunidades de melhoria (OM). O nome da tabela é histórico. |
| `nc_acoes` | Plano de ação 5W2H da OM. |
| `nc_eventos` | Linha do tempo da OM. |

## 6. Espaço de trabalho

![Diagrama: Espaço de trabalho](diagramas/bd-6.png)

| Tabela | O que guarda |
|---|---|
| `workspace_activities` | Visitas, atividades manuais e eventos do ESO. |
| `workspace_activity_collaborators` | Colaboradores extras de cada visita (o primeiro fica em `workspace_activities`). Uma visita pode ter até 15 colaboradores. |
| `workspace_visit_photos` | Fotos das visitas. |
| `workspace_tasks` | Tarefas do quadro. |
| `workspace_reminders` | Lembretes pessoais. |

## 7. Comunicação

![Diagrama: Comunicação](diagramas/bd-7.png)

| Tabela | O que guarda |
|---|---|
| `comentarios` | Comentários em tarefas e OMs. |
| `notificacoes` | Avisos do sino. |

## 8. Portal de Documentos

Schema próprio `portal_docs`, separado das demais tabelas e fora da API de dados do Supabase. Ligado ao sistema por obras (`projects`) e usuários (`user_profiles`).

![Diagrama: Portal de Documentos](diagramas/bd-8.png)

| Tabela | O que guarda |
|---|---|
| `portal_docs.membros` | Perfil de cada usuário no portal (administrador, usuário ou visualizador). Sem registro, não há acesso. |
| `portal_docs.categorias` | Categorias do acervo. Nome único, sem diferenciar acentos. |
| `portal_docs.subcategorias` | Subcategorias de cada categoria. |
| `portal_docs.documentos` | Documentos do acervo, por obra. Exclusão é lógica (guarda quem excluiu e o motivo). |
| `portal_docs.revisoes` | Cada versão do arquivo, com metadados e referência ao OneDrive. Não é alterada depois de gravada. |
| `portal_docs.documentos_esperados` | Lista de documentos previstos por obra (a meta). Liga-se ao documento cadastrado. |
| `portal_docs.uploads` | Envios em andamento. Apagados se o envio for abandonado. |
| `portal_docs.acoes` | Histórico de ações do portal. Só aceita inclusão: o banco recusa alterações e exclusões. |
| `portal_docs.configuracoes` | Configuração geral do portal (módulo ligado, tamanho máximo, tipos de arquivo). |
| `portal_docs.configuracoes_empreendimento` | Prazo de alerta de vencimento por obra. |
| `portal_docs.integracao_microsoft` | Conta do OneDrive conectada. O token fica cifrado. |

## Regras de integridade

- APR aprovada é imutável, e as mudanças de situação só valem a partir da situação esperada.
- APR e inspeção guardam **cópia** dos textos: mudar o modelo ou a base não altera documentos antigos.
- Comentários são apagados de forma lógica (continuam registrados).
- `origem` (OM) e `origin_key` (tarefa) são únicos: o mesmo registro não gera duplicata.

## Pontos de melhoria no modelo

| Ponto | Risco | Sugestão |
|---|---|---|
| Dois cadastros de pessoas (`user_profiles` e `usuarios`) e dois de obras (`projects` e `obras`). | Dados divergentes. | Unificar numa migração planejada. |
| `project_id` sem chave estrangeira em OMs, inspeções e atividades. | Registro apontando para obra inexistente. | Criar a chave depois de conferir os dados. |
| Várias datas guardadas como texto. | Datas inválidas passam; consultas mais difíceis. | Migrar para o tipo `date`. |
| Fotos de RDO, OM e visitas gravadas dentro do banco. | O banco cresce rápido e os backups ficam pesados. | Levar para o armazenamento, como já é feito nos checklists. |
| `user_profiles.password_hash` tem valor padrão em texto simples. | Conta criada sem senha herdaria uma senha conhecida. | Remover o valor padrão (migração pequena). |

## Dados pessoais (LGPD)

| Dado | Onde |
|---|---|
| Nome, e-mail, telefone, nascimento, foto | user_profiles |
| Assinaturas | checklist_inspecoes |
| Imagens de pessoas em campo | rdo_photos, workspace_visit_photos, checklist_fotos, nao_conformidades |
| Informações ligadas a saúde e segurança do trabalhador (eventos do eSocial) | workspace_activities |
| Endereço de acesso nos logins | audit_logs |

## Dicionário de dados

### Cadastros e acesso

#### client_companies

Empresas clientes da consultoria.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| name | varchar(180) | sim | único |
| cnpj | varchar(20) | não |  |
| contact_name | varchar(180) | não |  |
| contact_email | varchar(255) | não |  |
| contact_phone | varchar(50) | não |  |
| active | boolean | sim | padrão: true |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### projects

Obras cadastradas (usadas por RDO, qualidade e painel).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| name | varchar(255) | sim |  |
| code | varchar(50) | sim |  |
| company_name | varchar(255) | sim | padrão: Construtora Aliança S/A |
| address | text | sim |  |
| manager_name | varchar(255) | sim | padrão: Eng. Roberto Albuquerque |
| status | varchar(50) | sim | padrão: Em andamento |
| start_date | varchar(50) | sim |  |
| client_company_id | integer | não | → client_companies.id (fica vazio) |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### user_profiles

Contas de acesso ao sistema.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| name | varchar(255) | sim |  |
| email | varchar(255) | sim | único |
| role | varchar(255) | sim | padrão: Encarregado Geral de Obra |
| phone | varchar(50) | não |  |
| birth_date | varchar(50) | não |  |
| department | varchar(255) | sim | padrão: Engenharia & Produção |
| avatar_url | text | não |  |
| password_hash | varchar(255) | não | tem valor padrão (ver Pontos de melhoria) |
| access_level | varchar(20) | sim | padrão: usuario |
| active | boolean | sim | padrão: true |
| must_change_password | boolean | sim | padrão: false |
| failed_login_attempts | integer | sim | padrão: 0 |
| locked_until | timestamp | não |  |
| last_login_at | timestamp | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### rate_limits

Contadores contra tentativas repetidas (guarda um código embaralhado, não o endereço).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| key | varchar(100) | sim | chave primária |
| count | integer | sim | padrão: 0 |
| reset_at | bigint | sim |  |

#### audit_logs

Histórico de ações: quem fez o quê.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| actor_id | integer | não |  |
| actor_name | varchar(255) | não |  |
| action | varchar(60) | sim |  |
| entity | varchar(40) | sim |  |
| entity_id | varchar(40) | não |  |
| details | text | não |  |
| ip | varchar(64) | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

### RDO

#### rdos

Registro Diário de Obra.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| project_id | integer | sim | → projects.id (apaga junto) |
| rdo_number | integer | sim |  |
| date | varchar(20) | sim |  |
| day_of_week | varchar(20) | não |  |
| day_status | varchar(50) | sim | padrão: trabalhando |
| work_condition | varchar(50) | sim | padrão: praticavel |
| work_condition_morning | varchar(50) | sim | padrão: praticavel |
| work_condition_afternoon | varchar(50) | sim | padrão: praticavel |
| weather_morning | varchar(50) | sim | padrão: sol |
| weather_afternoon | varchar(50) | sim | padrão: sol |
| own_team_count | integer | sim | padrão: 0 |
| contractor_team_count | integer | sim | padrão: 0 |
| total_headcount | integer | sim | padrão: 0 |
| total_hh | numeric(10, 2) | sim | padrão: 0 |
| has_occurrences | boolean | sim | padrão: false |
| observations | text | não |  |
| author_name | varchar(255) | sim | padrão: Carlos E. Silva |
| status | varchar(50) | sim | padrão: concluido |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### rdo_contractors

Empresas terceirizadas presentes no dia.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| rdo_id | integer | sim | → rdos.id (apaga junto) |
| company_name | varchar(255) | sim |  |
| trade | varchar(255) | sim |  |
| worker_count | integer | sim | padrão: 1 |

#### rdo_activities

Atividades executadas.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| rdo_id | integer | sim | → rdos.id (apaga junto) |
| description | text | sim |  |
| location | varchar(255) | sim |  |
| status | varchar(50) | sim | padrão: em_andamento |
| has_overtime | boolean | sim | padrão: false |
| overtime_hours | numeric(5, 2) | não | padrão: 0 |

#### rdo_non_conformities

Não conformidades anotadas no RDO (diferentes das OMs).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| rdo_id | integer | sim | → rdos.id (apaga junto) |
| description | text | sim |  |
| nr | varchar(100) | não |  |
| severity | varchar(50) | sim | padrão: media |
| corrective_action | text | não |  |
| status | varchar(50) | sim | padrão: resolvido |

#### rdo_occurrences

Ocorrências do dia.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| rdo_id | integer | sim | → rdos.id (apaga junto) |
| order_index | integer | sim | padrão: 1 |
| category | varchar(100) | sim | padrão: Geral |
| title | varchar(255) | sim |  |
| description | text | sim |  |
| impacted_hours | numeric(5, 2) | não | padrão: 0 |

#### rdo_photos

Fotos do RDO.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| rdo_id | integer | sim | → rdos.id (apaga junto) |
| activity_name | varchar(255) | sim |  |
| non_conformity_text | text | não |  |
| good_practice_text | varchar(255) | não |  |
| caption | text | não |  |
| photo_url | text | sim |  |
| timestamp | varchar(100) | não |  |
| location_text | varchar(255) | não |  |
| show_watermark | boolean | sim | padrão: true |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

### APR

#### usuarios

Pessoas no módulo APR e seu perfil (ligadas à conta pelo e-mail).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nome | text | sim |  |
| email | text | sim | único |
| senha_hash | text | não |  |
| cargo | text | não |  |
| perfil | perfil_usuario | sim | padrão: colaborador |
| criado_em | timestamptz | sim | padrão: gerado (data/hora atual) |

#### obras

Obras no módulo APR (ligadas às obras pelo código).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| codigo | text | sim | único |
| nome | text | sim |  |
| endereco | text | não |  |
| ativo | boolean | sim | padrão: true |

#### apr

Análise Preliminar de Riscos.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| codigo | text | sim | único |
| obra_id | integer | não | → obras.id (fica vazio) |
| local_obra | text | sim |  |
| responsavel | text | sim |  |
| equipe | text | não |  |
| data_execucao | date | não |  |
| descricao_servico | text | sim |  |
| status | apr_status | sim | padrão: rascunho |
| etapa_atual | integer | sim | padrão: 1 |
| revisada_pelo_autor | boolean | sim | padrão: false |
| criado_por | integer | não | → usuarios.id (fica vazio) |
| aprovado_por | integer | não | → usuarios.id (fica vazio) |
| motivo_reprovacao | text | não |  |
| criado_em | timestamptz | sim | padrão: gerado (data/hora atual) |
| atualizado_em | timestamptz | sim | padrão: gerado (data/hora atual) |
| submetido_em | timestamptz | não |  |
| aprovado_em | timestamptz | não |  |

#### apr_atividade

Atividades da APR (cópia do texto).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| apr_id | integer | sim | → apr.id (apaga junto) |
| ordem | integer | sim | padrão: 0 |
| atividade_nome_snapshot | text | sim |  |
| atividade_categoria_snapshot | text | não |  |
| atividade_origem_id | integer | não | → atividades.id (fica vazio) |
| origem | origem_item | sim | padrão: base |

#### apr_risco

Riscos avaliados (cópia).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| apr_atividade_id | integer | sim | → apr_atividade.id (apaga junto) |
| risco_nome_snapshot | text | sim |  |
| nrs_snapshot | text | não |  |
| probabilidade | text | sim | padrão: media |
| severidade | text | sim | padrão: moderada |
| revisado | boolean | sim | padrão: false |
| risco_origem_id | integer | não | → riscos.id (fica vazio) |
| origem | origem_item | sim | padrão: base |

#### apr_controle

Medidas de controle (cópia).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| apr_risco_id | integer | sim | → apr_risco.id (apaga junto) |
| controle_nome_snapshot | text | sim |  |
| tipo_controle_snapshot | tipo_controle | sim |  |
| obrigatorio | boolean | sim | padrão: false |
| selecionado | boolean | sim | padrão: true |
| justificativa | text | não |  |
| controle_origem_id | integer | não | → medidas_controle.id (fica vazio) |
| origem | origem_item | sim | padrão: base |

### Base de conhecimento SST

#### atividades

Atividades da base de conhecimento.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nome | text | sim |  |
| descricao | text | não |  |
| categoria | text | não |  |
| ativo | boolean | sim | padrão: true |
| criado_em | timestamptz | sim | padrão: gerado (data/hora atual) |

#### atividade_termos

Palavras que levam a uma atividade na busca.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| atividade_id | integer | sim | → atividades.id (apaga junto) |
| termo | text | sim |  |

#### atividade_risco

Riscos típicos de cada atividade.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| atividade_id | integer | sim | → atividades.id (apaga junto) |
| risco_id | integer | sim | → riscos.id (apaga junto) |
| probabilidade | text | sim | padrão: media |
| severidade | text | sim | padrão: moderada |

#### riscos

Riscos da base.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nome | text | sim |  |
| descricao | text | não |  |
| ativo | boolean | sim | padrão: true |
| criado_em | timestamptz | sim | padrão: gerado (data/hora atual) |

#### risco_nr

Liga risco e norma.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| risco_id | integer | sim | → riscos.id (apaga junto) |
| nr_id | integer | sim | → nrs.id (apaga junto) |

#### nrs

Normas Regulamentadoras.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| codigo | text | sim | único |
| descricao | text | sim |  |

#### risco_controle

Controles de cada risco.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| risco_id | integer | sim | → riscos.id (apaga junto) |
| controle_id | integer | sim | → medidas_controle.id (apaga junto) |
| obrigatorio | boolean | sim | padrão: false |

#### medidas_controle

Medidas de controle e seu tipo.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nome | text | sim |  |
| descricao | text | não |  |
| tipo_controle | tipo_controle | sim |  |
| ativo | boolean | sim | padrão: true |
| criado_em | timestamptz | sim | padrão: gerado (data/hora atual) |

#### busca_log

Buscas feitas, para melhorar a base.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| texto_busca | text | sim |  |
| melhor_score | real | sim | padrão: 0 |
| satisfatoria | boolean | sim | padrão: false |
| revisada | boolean | sim | padrão: false |
| usuario_id | integer | não | → usuarios.id (fica vazio) |
| criado_em | timestamptz | sim | padrão: gerado (data/hora atual) |

### Inspeções e melhoria

#### checklist_modelos

Modelos de checklist (um por equipamento).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nome | varchar(255) | sim | único |
| ativo | boolean | sim | padrão: true |
| atualizado_em | timestamp | sim | padrão: gerado (data/hora atual) |

#### checklist_modelo_itens

Perguntas de cada modelo.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| modelo_id | integer | sim | → checklist_modelos.id (apaga junto) |
| ordem | integer | sim |  |
| pergunta | text | sim |  |
| icone | varchar(120) | não |  |

#### checklist_inspecoes

Inspeções realizadas (com assinaturas).

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| client_id | varchar(36) | sim | único |
| modelo_id | integer | não | → checklist_modelos.id (fica vazio) |
| modelo_nome | varchar(255) | sim |  |
| project_id | integer | não |  |
| project_name | varchar(255) | não |  |
| empresa_cliente | varchar(180) | não |  |
| numero | varchar(255) | sim | padrão:  |
| revisao | varchar(255) | sim | padrão:  |
| contratada | varchar(255) | sim | padrão:  |
| subcontratada | varchar(255) | sim | padrão:  |
| local | varchar(255) | sim | padrão:  |
| grupo | varchar(255) | sim | padrão:  |
| frente | varchar(255) | sim | padrão:  |
| objeto | varchar(255) | sim | padrão:  |
| tag | varchar(255) | sim | padrão:  |
| periodicidade | varchar(255) | sim | padrão:  |
| inspetor | varchar(255) | sim | padrão:  |
| data_inspecao | varchar(10) | sim |  |
| nome_tecnico | varchar(255) | sim | padrão:  |
| nome_operador | varchar(255) | sim | padrão:  |
| assinatura_tecnico | text | não |  |
| assinatura_operador | text | não |  |
| criado_por_id | integer | não |  |
| criado_por_nome | varchar(255) | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### checklist_respostas

Respostas, com cópia da pergunta.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| inspecao_id | integer | sim | → checklist_inspecoes.id (apaga junto) |
| ordem | integer | sim |  |
| pergunta | text | sim |  |
| icone | varchar(120) | não |  |
| resposta | varchar(20) | sim |  |
| comentario | text | sim | padrão:  |

#### checklist_fotos

Caminho das fotos no armazenamento.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| inspecao_id | integer | sim | → checklist_inspecoes.id (apaga junto) |
| ordem | integer | sim |  |
| caminho | varchar(255) | sim |  |
| tipo | varchar(40) | sim |  |

Combinações únicas: (inspecao_id, ordem).

#### nao_conformidades

Oportunidades de melhoria (OM). O nome da tabela é histórico.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| project_id | integer | sim |  |
| project_name | varchar(255) | não |  |
| tipo | varchar(30) | sim |  |
| grau | varchar(20) | sim |  |
| data_ocorrencia | varchar(20) | sim |  |
| local_obra | text | sim |  |
| requisito_violado | text | sim |  |
| titulo | varchar(255) | sim |  |
| descricao | text | sim |  |
| responsavel_nome | varchar(255) | sim |  |
| responsavel_email | varchar(255) | sim |  |
| prazo | varchar(20) | sim |  |
| foto_url | text | não |  |
| status | varchar(30) | sim | padrão: aberta |
| resolvida_em | timestamp | não |  |
| criado_por | varchar(255) | não |  |
| acao_imediata | text | não |  |
| causa_metodo | varchar(30) | não |  |
| porques | text | não |  |
| causa_raiz | text | não |  |
| prazo_original | varchar(20) | não |  |
| verificacao_resultado | varchar(20) | não |  |
| verificacao_obs | text | não |  |
| verificado_por | varchar(255) | não |  |
| verificado_em | timestamp | não |  |
| encerrada_em | timestamp | não |  |
| cancelada_motivo | text | não |  |
| lembrete_prazo_em | timestamp | não |  |
| lembrete_vencida_em | timestamp | não |  |
| origem | varchar(40) | não | único |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### nc_acoes

Plano de ação 5W2H da OM.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nc_id | integer | sim | → nao_conformidades.id (apaga junto) |
| ordem | integer | sim | padrão: 0 |
| o_que | text | sim |  |
| por_que | text | sim |  |
| onde | text | não |  |
| quem | varchar(255) | sim |  |
| quando | varchar(20) | sim |  |
| como | text | sim |  |
| quanto | varchar(100) | não |  |
| status | varchar(20) | sim | padrão: pendente |
| concluida_em | timestamp | não |  |
| evidencia | text | não |  |
| evidencia_foto_url | text | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### nc_eventos

Linha do tempo da OM.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| nc_id | integer | sim | → nao_conformidades.id (apaga junto) |
| tipo | varchar(40) | sim |  |
| descricao | text | sim |  |
| autor | varchar(255) | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

### Espaço de trabalho

#### workspace_activities

Visitas, atividades manuais e eventos do ESO.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| source | varchar(20) | sim |  |
| external_id | varchar(180) | não |  |
| occurred_on | varchar(20) | sim |  |
| company | varchar(180) | sim |  |
| collaborator_id | integer | não | → user_profiles.id (fica vazio) |
| collaborator | varchar(180) | sim |  |
| category | varchar(180) | sim |  |
| event_code | varchar(20) | não |  |
| quantity | integer | sim |  |
| submitted_quantity | integer | sim | padrão: 0 |
| status | varchar(20) | sim |  |
| notes | text | não |  |
| project_id | integer | não |  |
| project_name | varchar(255) | não |  |
| visit_type | varchar(30) | não |  |
| objective | text | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

Combinações únicas: (source, external_id).

#### workspace_visit_photos

Fotos das visitas.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| activity_id | integer | sim | → workspace_activities.id (apaga junto) |
| photo_url | text | sim |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### workspace_tasks

Tarefas do quadro.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| title | varchar(180) | sim |  |
| company | varchar(180) | sim |  |
| collaborator_id | integer | não | → user_profiles.id (fica vazio) |
| collaborator | varchar(180) | sim |  |
| category | varchar(180) | sim | padrão: Outras atividades |
| stage | varchar(20) | sim | padrão: todo |
| due_date | varchar(20) | não |  |
| notes | text | não |  |
| recurrence_frequency | varchar(10) | não |  |
| recurrence_interval | integer | não |  |
| recurrence_month_day | integer | não |  |
| origin_key | varchar(40) | não | único |
| stage_changed_at | timestamp | sim | padrão: gerado (data/hora atual) |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### workspace_reminders

Lembretes pessoais.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| user_id | integer | sim | → user_profiles.id (apaga junto) |
| title | varchar(180) | sim |  |
| date | varchar(10) | sim |  |
| time | varchar(5) | não |  |
| notes | text | não |  |
| done | boolean | sim | padrão: false |
| done_at | timestamp | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |
| updated_at | timestamp | sim | padrão: gerado (data/hora atual) |

### Comunicação

#### comentarios

Comentários em tarefas e OMs.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| entidade | varchar(20) | sim |  |
| entidade_id | integer | sim |  |
| autor_id | integer | não |  |
| autor_nome | varchar(255) | sim |  |
| texto | text | sim |  |
| removido_em | timestamp | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

#### notificacoes

Avisos do sino.

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| id | serial | sim | chave primária |
| usuario_id | integer | sim | → user_profiles.id (apaga junto) |
| tipo | varchar(30) | sim |  |
| titulo | varchar(180) | sim |  |
| texto | text | sim | padrão:  |
| link | varchar(255) | não |  |
| chave | varchar(120) | não |  |
| lida_em | timestamp | não |  |
| created_at | timestamp | sim | padrão: gerado (data/hora atual) |

