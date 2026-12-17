# Levantamento: o que é específico da FVelloso

Objetivo: vender o sistema como serviço mensal, uma instalação por cliente (Vercel e banco próprios). Este documento lista o que precisa mudar ou sair antes de entregar uma cópia a um cliente. Foi feito só por leitura do código; nada foi alterado.

Esforço: **P** = horas, **M** = alguns dias, **G** = uma ou duas semanas.

## 1. Bloqueios: resolver antes de qualquer cliente

| # | Achado | Por que importa | Solução | Esforço |
|---|---|---|---|---|
| 1 | A migração `0013_usuarios_equipe` cria **3 contas de colaboradores reais**, com e-mail e senha já definida | Um banco novo de cliente nasceria com essas pessoas e elas conseguiriam entrar | Tirar os dados das migrações e criar o primeiro administrador do cliente por um comando de instalação | P |
| 2 | As migrações `0005` e `0010` criam **empresas e uma obra de clientes da FVelloso** (PETMAX, Hotel Marina, LMSG e outras) | O cliente veria os clientes da FVelloso na lista | Mover para um "script de dados de exemplo", fora das migrações | P |
| 3 | A migração `0009` traz **modelos de checklist** prontos | É conteúdo útil, mas vem do FVCheck | Manter como opção, com a autorização do autor | P |
| 4 | O arquivo de obras fixas (`STATIC_PROJECTS`) é gravado no banco na primeira consulta | Toda instalação nova ganharia "Hotel Marina", "Smart Fit Leme" e "LMSG Galpão 29" | Remover, deixando só o cadastro pelo administrador | P |
| 5 | O administrador principal é definido por um e-mail fixo no código (`DEFAULT_PROFILE`) | Quem tem esse e-mail vira administrador de qualquer instalação | Passar para uma configuração por instalação | P |
| 6 | O script `seed-apr` e o `seed` têm senha fixa, nome e e-mail de pessoas | Risco de rodar em banco de cliente | Remover ou deixar só em ambiente de desenvolvimento | P |
| 7 | A chave de sessão, se não configurada, é derivada do endereço do banco | Em instalações novas, sem `SESSION_SECRET`, a segurança fica fraca | Tornar a variável obrigatória | P |
| 8 | O e-mail do relatório semanal começa com "Prezado Fábio" | Nome fixo | Nome do destinatário configurável | P |

## 2. Marca e identidade

- **25 arquivos** citam "FVelloso" (logo, telas de login e de troca de senha, menu, cabeçalho, PDFs, e-mails, mensagens de acesso novo).
- **3 imagens** de logo: `logofvelloso.png`, `logofvelloso-documento.png` e `public/checklist/fvelloso_logo.jpg`, mais `public/logos-clientes/petmax.svg`.
- O título e a descrição do site ("RDO — Registro Diário de Obra") e o `sw.js` ficam em `layout.tsx` e em `public`.
- Os PDFs têm uma constante `COMPANY` (nome, slogan, "Saúde, Meio Ambiente e Segurança") e rodapés próprios.
- Os e-mails assinam "FVelloso SMS" e "Setor de Qualidade e SST".
- Nomes internos como `fvelloso-rdos-fallback` e as chaves de cache não aparecem para o usuário e podem ficar.

**Solução:** um arquivo de configuração de marca por instalação (nome, slogan, logos, assinatura dos e-mails, cores) lido por todos esses pontos. Esforço **M**.

## 3. Design (cores e estilo)

- Só **2** usos de variáveis de cor. **76 de 114** arquivos de tela usam cores escritas direto (`bg-slate-900` aparece **68** vezes) e há **197** cores hexadecimais soltas.
- Mudar a cor principal exige trocar essas classes por cores com nome (por exemplo `bg-marca`), de forma mecânica, e revisar tela por tela. Os PDFs têm cores próprias, em outro lugar.
- Trocar só a cor e a logo é **M**. Mudar fonte, formato dos botões e a organização das telas é **G**, e depende do que o cliente pedir.

## 4. Dados e textos de exemplo

- A lista de empresas sugeridas no espaço de trabalho (`WORKSPACE_CLIENT_COMPANIES`) tem 9 clientes da FVelloso.
- `activity-label.ts` e vários testes citam PETMAX, LMSG e Hotel Marina.
- Valores padrão no banco: empresa "Construtora Aliança S/A", gerente "Eng. Roberto Albuquerque", autor "Carlos E. Silva".
- `seed.ts` tem 6 fotos de exemplo do pexels.
- A tela **Plano de ação (Maturidade digital)** é conteúdo interno da FVelloso (próprios processos, responsáveis e metas). **Não deve ir ao cliente.**
- A página **Novidades** mostra o histórico de versões da FVelloso (`CHANGELOG.md`). Cada cliente precisa começar com o seu.

## 5. Módulos

| Módulo | Situação |
|---|---|
| RDO, RSO, APR e base SST, Qualidade e OM, Checklists, Tarefas, Notificações, Comentários, Usuários, Auditoria, Obras e clientes | Genéricos: servem a qualquer empresa de obras ou SST |
| Portal de Documentos | Novo, genérico, ligável por cliente |
| Relatório semanal por e-mail | Genérico, falta configurar destinatário e textos |
| Importação ESO | Depende de um sistema de terceiros (eSocial): opcional |
| Plano de ação | Específico da FVelloso: **sai** |
| "Empresas clientes" no espaço de trabalho | Conceito de consultoria (a empresa atende clientes): precisa ser opcional |

**Solução:** uma lista de módulos ativos por instalação, que controla o menu, as rotas e as rotinas automáticas. Esforço **M**.

## 6. Infraestrutura e operação

- Repositório e projeto Vercel chamados `sistemacentralizado`; `project_id` do Supabase local `siteRDO`; fluxo do GitHub que depende de `APP_URL` e `CRON_SECRET`.
- Cada cliente precisa de: projeto na Vercel, banco novo, variáveis (`DATABASE_URL`, `SESSION_SECRET`, `CRON_SECRET`, `SMTP_*`, `SITE_URL`, destinatário do relatório) e as rotinas automáticas.
- As migrações precisam rodar em todas as instalações a cada versão: falta um roteiro padrão para isso (**M**).
- As fontes são carregadas do Google (licença livre, mas o navegador do usuário contata o Google: ponto de atenção para a LGPD).

## 7. Créditos e documentos

- Quatro arquivos citam o FVCheck e o seu autor. Manter o crédito, desde que o autor concorde.
- `docs/artefatos` e `ARCHITECTURE.md` descrevem o sistema da FVelloso: não vão ao cliente sem revisão.

## 8. Ordem sugerida

1. **Higiene do banco (itens 1 a 8 do bloco 1):** tirar dados de pessoas e clientes das migrações, administrador por configuração, chave de sessão obrigatória. **P a M.**
2. **Configuração de marca e de módulos por instalação.** **M.**
3. **Cores com nome no lugar das classes fixas**, para trocar o visual sem mexer em cada tela. **M.**
4. **Roteiro de abertura de novo cliente** (projeto, banco, variáveis, primeiro administrador, cópia de segurança). **M.**
5. **Ajustes de design pedidos pelo cliente e módulos sob medida.** **G**, variável.

Itens 1 e 2 são pré-requisito para qualquer demonstração com dados reais.
