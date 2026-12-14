# Portal de Documentos: diagnóstico e proposta

Status: **aprovada, em desenvolvimento**. Feitos: regras, banco (migração 0021, ainda não aplicada em produção) e APIs que não dependem de arquivos. Faltam o OneDrive e as telas.

## 1. Arquitetura atual

| Tema | Situação |
|---|---|
| Aplicação | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, publicada na Vercel |
| Organização | Monólito modular: `src/modules/<x>/{domain,application,infrastructure}`, `index.ts` e `server.ts`; sem ciclos entre módulos |
| Banco | PostgreSQL do Supabase, Drizzle, conexão direta por `pg` (um pool compartilhado); schema único em `src/db/schema.ts` |
| Autenticação | Própria: cookie assinado (HMAC) e tabela `user_profiles`. **Não usa Supabase Auth** |
| Autorização | `proxy.ts` protege páginas e APIs; só dois níveis: `admin` e `usuario` |
| Empresas | `client_companies` são clientes da consultoria; `projects` são as obras. **Não existe conceito de tenant** e usuários não são ligados a empresas |
| RLS | Nenhuma migração cria políticas |
| Interface | `components/ui.tsx`, `components/workspace/shared.tsx` (painéis, modais, avisos, métricas), `ConfirmModal`, ícones lucide, `components/documents` (PDF) |
| Erros | `AppError`, `withDatabase`, `errorResponse`, `app/error.tsx` |
| Testes | Runner do Node, apenas `domain/` e `shared/` |

**Protótipo:** está em `../PortalDocumentos-main` (React/Vite/Express, dados em memória, sem login, PDF gerado a partir dos dados).

## 2. Protótipo: o que aproveitar

| Aproveitar (reescrito em TypeScript) | Refazer |
|---|---|
| Telas e fluxos das cinco áreas | Persistência, autenticação, permissões |
| Busca sem acentos e sugestão tolerante a erros (`fuzzyMatch`) | Arquivos reais no lugar do PDF simulado |
| Rótulo de revisão no nome (`nomeComRevisao`) | Status livre (aprovado, pendente, reprovado): removido; a situação passa a vir do vencimento |
| Indicador circular, barras por categoria, gráfico de crescimento | Metas fixas no código: passam a vir dos documentos esperados |
| Agrupamento dos relatórios e exportação CSV | Comparação por nome: passa a ser por vínculo (ID) |
| Impressão com cabeçalho e rodapé | Exclusão definitiva: passa a ser lógica |

Falhas do protótipo que não serão copiadas: Dashboard e Relatórios calculam a meta de formas diferentes; documentos vencidos somem dos alertas; CSV sem proteção contra fórmulas; subcategoria removida mesmo com documentos.

O CSS não será copiado. Botões, campos, modais e cores seguem o sistema atual.

## 3. Organização proposta

```text
src/modules/documentos/
  domain/          revisões, indicadores, vencimento, sugestão, permissões, CSV (com testes)
  application/     casos de uso
  infrastructure/  schema.ts, repositórios, onedrive-storage-service.ts
  index.ts         contrato para o navegador
  server.ts        contrato de servidor
src/app/documentos/       layout.tsx, error.tsx, loading.tsx e as páginas
src/app/api/documentos/   rotas finas
src/components/documentos/
```

`components/documents` já existe (geração de PDF); o nome em português evita confusão.

Rotas: `/documentos` (Dashboard), `/documentos/acervo`, `/documentos/acervo/[id]`, `/documentos/gerenciamento`, `/documentos/relatorios`, `/documentos/administracao`. As abas ficam dentro do módulo; o menu global ganha um item.

O módulo depende só de `shared/`, `modules/projects`, `modules/users` e componentes de interface. Nenhum módulo existente depende dele.

## 4. Isolamento

| Medida | Protege contra |
|---|---|
| `error.tsx` e `loading.tsx` próprios | Tela do portal quebrada |
| Chave "módulo ativo" no banco, mais variável de ambiente de emergência | Desligar para manutenção |
| Schema `portal_docs` separado | Mistura de dados e exposição pela API do Supabase |
| `statement_timeout` nas consultas do módulo | Consulta lenta prendendo conexões |
| Tempo limite e novas tentativas no OneDrive, sem transação aberta durante a chamada | OneDrive fora do ar |
| Tabela ausente vira "módulo ainda não instalado" | Código publicado antes da migração |

**Limite:** o processo, o pool de conexões, o banco e a publicação continuam compartilhados. Um erro de compilação, a queda do banco ou o esgotamento de recursos afetam o sistema inteiro. Não há disponibilidade independente.

Para extrair no futuro: o contrato é `server.ts`, e as ligações externas são usuário e empreendimento (`projects`).

## 5. Modelagem (schema `portal_docs`)

**Sem tenant: cada empresa que contratar o sistema tem a própria instalação.** O código é o mesmo; mudam o projeto na Vercel, o banco no Supabase, a conexão com o OneDrive e as variáveis de ambiente. Isso substitui o requisito de multiempresa com `tenant_id` e RLS.

| Ganha | Custa |
|---|---|
| Dados e arquivos separados de verdade; um erro de consulta não mostra dados de outra empresa | Cada migração e cada publicação repetida por empresa |
| Modelo e consultas mais simples | Custo de banco por empresa |
| Infraestrutura dedicada desde o início | Sem visão única entre empresas |

| Tabela | Campos principais |
|---|---|
| `membros` | usuario_id, perfil (administrador, usuario, visualizador), ativo |
| `categorias`, `subcategorias` | nome; único por pai, sem diferenciar maiúsculas e acentos |
| `documentos` | project_id, subcategoria_id, nome, criado_em/por, excluido_em/por, motivo_exclusao |
| `revisoes` | documento_id, numero (único por documento), descricao, data_expiracao, arquivo (drive_id, item_id, pasta_id, nome, extensão, mime, tamanho, sha256), enviado_por/em |
| `documentos_esperados` | project_id, subcategoria_id, nome, documento_id |
| `uploads` | envios em andamento (sessão cifrada, bytes recebidos, quem enviou) |
| `acoes` | usuario_id, nome, ação, entidade, id, data e hora, detalhes; só aceita inclusão (gatilho) |
| `configuracoes` | módulo ativo, tamanho máximo, tipos permitidos |
| `configuracoes_empreendimento` | project_id, dias de alerta |
| `integracao_microsoft` | tokens cifrados, conta conectada, drive |

O schema `portal_docs` não é exposto pela API de dados do Supabase. A RLS fica ligada nas tabelas, sem políticas, como segunda barreira; o acesso é só pelo servidor, que verifica o perfil a cada pedido.

## 6. Regras

**Sem aprovação.** Quem tem permissão para cadastrar publica direto: a revisão vale assim que o envio é confirmado. A anterior continua consultável. Saem o fluxo de aprovação (RF25) e os status pendente, aprovado e reprovado.

A situação do documento é calculada pela data de expiração da revisão atual: **vigente**, **a vencer** (dentro do prazo de alerta) ou **vencido** (antes de hoje, em São Paulo). Sem data, é vigente. O filtro por status e o panorama do Dashboard usam essa situação.

**Indicadores**

- Meta = documentos esperados mais extras (cadastrados fora da lista).
- Documento vencido continua contando como cadastrado, e aparece destacado.
- Sem meta, mostra "sem meta definida", e não 100%.

**Permissões**

Sem login, não há acesso. Com login, mas sem perfil no portal, também não há, nem como visualizador. O administrador do sistema é administrador do portal, para poder liberar os demais.

| Ação | Administrador | Usuário | Visualizador |
|---|---|---|---|
| Consultar, baixar, relatórios | sim | sim | sim |
| Cadastrar, editar, nova revisão | sim | sim | não |
| Excluir | sim | não | não |
| Administração | sim | não | não |

Contas continuam sendo criadas em `/admin/usuarios`; o portal só define o perfil no módulo.

## 7. OneDrive

### Conta e autenticação

**Conta Microsoft pessoal**, de preferência dedicada ao sistema (uma por instalação). Fluxo OAuth delegado, conectado uma vez pelo administrador, com as permissões `Files.ReadWrite.AppFolder` e `offline_access`: o sistema só enxerga a própria pasta.

O token de renovação muda com o uso, por isso fica cifrado no banco, e não em variável de ambiente. Se for revogado, a Administração mostra "Reconectar".

Variáveis: `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT`, `MS_REDIRECT_URI`, `MS_TOKEN_ENCRYPTION_KEY`.

### Pastas

`Apps/<nome do app>/{empreendimento}/{categoria}/{documento}/rev-{NN}/arquivo`

Pastas identificadas por ID. O banco localiza o arquivo pelo ID do item, então renomear não quebra nada. Nunca se sobrescreve.

### Envio e leitura

A Vercel limita cada requisição a cerca de 4,5 MB. O arquivo vai **em partes, sempre através do servidor**:

1. O servidor valida permissão, tipo e tamanho e abre uma sessão de upload no Graph. O endereço da sessão fica cifrado no banco e nunca vai ao navegador.
2. O navegador envia partes de 3,2 MB ao sistema, que confere o login, a permissão e o tamanho acumulado e repassa ao OneDrive. A primeira parte já valida a assinatura do tipo de arquivo.
3. Ao final, o servidor confere o arquivo gravado (tamanho e SHA-256) e só então cria a revisão.
4. Uma rotina diária apaga envios abandonados.

O envio direto do navegador ao OneDrive foi descartado: o endereço temporário carrega uma autorização de gravação, e quem o obtivesse poderia enviar conteúdo sem passar pelo sistema.

Limite restante: não há antivírus. Só usuários com permissão enviam, e apenas os tipos permitidos.

Na leitura, o servidor verifica a permissão e transmite o arquivo em fluxo. A pré-visualização usa `blob:` no navegador, porque o sistema bloqueia `iframe` (`X-Frame-Options: DENY`) e essa proteção não deve ser afrouxada.

### O que configurar na Microsoft

1. Criar ou escolher a conta dedicada e verificar o espaço disponível.
2. No Microsoft Entra, registrar o aplicativo (exige um diretório, que pode ser criado com uma conta Azure gratuita).
3. Em tipos de conta, escolher contas Microsoft pessoais (`MS_TENANT=consumers`).
4. Cadastrar o endereço de retorno `https://<domínio>/api/documentos/onedrive/retorno`.
5. Adicionar as permissões delegadas e criar o `client secret` (ele expira; anotar a data).
6. Colocar as variáveis na Vercel e clicar em "Conectar OneDrive" na Administração.

## 8. Impacto no que já existe

| Arquivo | Mudança |
|---|---|
| `components/nav-items.ts` | Um item de menu |
| `drizzle.config.ts` | Incluir o schema do módulo |
| `vercel.json` | Uma rotina diária de limpeza |
| `app/globals.css` | Regras de impressão restritas ao portal |
| `.env.example`, `ARCHITECTURE.md`, `CHANGELOG.md` | Documentação |

Nenhuma tabela existente é alterada. A migração só cria schema, papel, tabelas e políticas, e será aplicada por você.

## 9. Riscos

| Risco | Tratamento |
|---|---|
| Espaço do OneDrive acabar (a conta usada tem 1 TB) | Mostrar o uso na Administração |
| Alguém mexer nos arquivos direto no OneDrive | Conta dedicada; o hash acusa alteração |
| Token ou `client secret` expirar | Aviso na Administração e botão de reconectar |
| Testes locais atingirem produção (`.env.local` aponta para ela) | Testar em Postgres descartável e com OneDrive simulado; teste real só numa pasta de teste |
| Banco e arquivos fora de sincronia | Revisão só após confirmação; rotina de limpeza |
| Backups | Confirmar o plano do Supabase; o OneDrive tem lixeira, que não substitui backup |

**Pré-requisito:** há trabalho não commitado nesta branch, incluindo a migração 0020. Convém fechá-lo antes de criar a 0021.

**Achado fora do escopo, não verificado:** as migrações não habilitam RLS nas tabelas de `public`. Se a API de dados do Supabase estiver ligada e a RLS não tiver sido ativada pelo painel, a chave publicável permitiria ler essas tabelas. Para conferir, no editor SQL do Supabase:

```sql
select relname, relrowsecurity from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1;
```

## 10. Etapas

1. Regras de domínio e testes.
2. Migração e testes de permissão em Postgres descartável.
3. Prova de conceito do OneDrive (conexão, envio em partes, leitura).
4. Casos de uso e APIs.
5. Telas: Documentos e Gerenciamento.
6. Administração e auditoria.
7. Dashboard, relatórios, CSV e impressão.
8. Teste de falha do módulo, carga da lista de esperados e documentação.

## 11. Decisões

- Uma instalação por empresa, sem tenant.
- Conta Microsoft pessoal.
- Sem aprovação: usuário e administrador publicam direto. Excluir continua só com o administrador.
- Sem login ou sem perfil no portal, não há acesso.
- A lista de documentos esperados será criada pelo responsável e importada por CSV (`categoria;subcategoria;nome`); o desenvolvimento não depende dela.
