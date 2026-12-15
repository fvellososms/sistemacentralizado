# Bibliotecas e serviços

FVelloso SMS (Sistema Centralizado). Retrato do código em 07/12/2026.

O sistema usa **11 bibliotecas em produção** e 12 só no desenvolvimento. Versões e licenças foram lidas dos pacotes instalados.

## Em produção

| Biblioteca | Versão | Licença | Para que serve | Onde |
|---|---|---|---|---|
| `@react-pdf/renderer` | 4.9.0 | MIT | Gera os PDFs no navegador (RDO, RSO, APR, OM, inspeção). | components/documents |
| `@supabase/ssr` | 0.12.7 | MIT | Cliente Supabase no servidor e no proxy. | src/utils/supabase |
| `@supabase/supabase-js` | 2.118.0 | MIT | Guarda as fotos dos checklists no Supabase Storage. | modules/checklists |
| `dotenv` | 17.3.1 | BSD-2-Clause | Lê variáveis de ambiente nos scripts de carga. | src/db/seed.ts |
| `drizzle-orm` | 0.45.2 | Apache-2.0 | Acesso ao banco com tipos (consultas e esquema). | src/db e infrastructure/ |
| `lucide-react` | 1.44.0 | ISC | Ícones. | Telas |
| `next` | 16.4.6 | MIT | Base da aplicação: telas, rotas de API, proteção de acesso. | Todo o sistema |
| `nodemailer` | 10.2.1 | MIT-0 | Envia e-mails (OM, lembretes, menções). | shared/email |
| `pg` | 8.20.0 | MIT | Conexão com o PostgreSQL. | src/db/index.ts |
| `react` | 19.2.6 | MIT | Construção das telas. | Todas as telas |
| `react-dom` | 19.2.6 | MIT | Liga o React ao navegador. | Todas as telas |

## Só no desenvolvimento

| Biblioteca | Versão | Licença | Para que serve | Onde |
|---|---|---|---|---|
| `@tailwindcss/postcss` | 4.1.17 | MIT | Integra o Tailwind à compilação. | postcss.config.mjs |
| `@types/node` | 22.19.15 | MIT | Tipos para o TypeScript. | Desenvolvimento |
| `@types/nodemailer` | 8.0.2 | MIT | Tipos para o TypeScript. | Desenvolvimento |
| `@types/pg` | 8.18.0 | MIT | Tipos para o TypeScript. | Desenvolvimento |
| `@types/react` | 19.2.14 | MIT | Tipos para o TypeScript. | Desenvolvimento |
| `@types/react-dom` | 19.2.3 | MIT | Tipos para o TypeScript. | Desenvolvimento |
| `drizzle-kit` | 0.31.10 | MIT | Gera e aplica as migrações do banco. | drizzle/migrations |
| `eslint` | 9.39.4 | MIT | Aponta problemas no código. | npm run lint |
| `eslint-config-next` | 16.4.6 | MIT | Regras do Next.js para o ESLint. | eslint.config.mjs |
| `postcss` | 8.5.8 | MIT | Processa o CSS. | Compilação |
| `tailwindcss` | 4.1.17 | MIT | Estilos das telas. | Telas |
| `typescript` | 5.9.3 | Apache-2.0 | Linguagem com tipos; checagem antes de publicar. | npm run typecheck |

## Licenças

As bibliotecas diretas usam Apache-2.0, BSD-2-Clause, ISC, MIT, MIT-0: licenças permissivas, que permitem uso comercial mantendo o aviso de autoria. As dependências indiretas (instaladas por estas) não foram auditadas.

## Serviços externos

| Serviço | Para que serve | Obrigatório? | Variáveis de ambiente (só os nomes) |
|---|---|---|---|
| Supabase | Banco PostgreSQL e armazenamento de fotos. | Sim | DATABASE_URL, DATABASE_MIGRATION_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY |
| Vercel | Hospedagem, publicação e agendamentos. | Sim | CRON_SECRET, SESSION_SECRET |
| GitHub | Código-fonte e aviso de novidades. | Sim | Segredos APP_URL e CRON_SECRET |
| Servidor de e-mail (SMTP) | Envio de e-mails. | Não | SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_SENDER_NAME |
| OpenAI | Interpretar a descrição do serviço na APR. | Não | OPENAI_API_KEY, OPENAI_MODEL |
| Google Fonts | Fontes das telas. | Não | — |

## Feito sem biblioteca

Código próprio, que não depende de terceiros: editor de anotação de fotos, busca de atividades da APR, sessão e proteção de senha, leitura do CHANGELOG e os testes (executor nativo do Node.js 22).

## Como manter

- A cada trimestre, rodar `npm outdated` e `npm audit`.
- Atualizar uma biblioteca por vez, com `npm run typecheck` e `npm test` antes de publicar.
- Avisos de segurança do Next.js têm prioridade.
