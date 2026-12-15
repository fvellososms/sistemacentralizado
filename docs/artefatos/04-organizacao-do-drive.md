# Como organizar o Drive da empresa

Proposta para guardar os artefatos do FVelloso SMS e, no mesmo padrão, os documentos da empresa. Atende a ação P2 do plano de maturidade digital (repositório em nuvem, pastas por cliente e padrão de nomes).

## Três princípios

- **Cada coisa tem um lugar só.** Se está em outro lugar, é um atalho, não uma cópia.
- **O código mora no GitHub; os dados, no banco.** O Drive guarda documentos para pessoas lerem.
- **Senhas e chaves nunca vão para o Drive.** Use um gerenciador de senhas.

## Estrutura de pastas

Use um **Drive compartilhado** da empresa, para os arquivos não dependerem da conta de uma pessoa.

```
FVelloso (Drive compartilhado)
├── 00_Gestao
│   ├── Plano_Maturidade_Digital
│   ├── Indicadores_e_Reunioes
│   └── Politicas_e_Procedimentos
├── 01_Comercial
│   ├── Propostas
│   └── Contratos
├── 02_Clientes
│   └── NOME_DO_CLIENTE
│       ├── 01_Contrato_e_Cadastro
│       ├── 02_PGR
│       ├── 03_PCMSO
│       ├── 04_ASO_e_Exames        (acesso restrito)
│       ├── 05_LTCAT_e_Laudos
│       ├── 06_Treinamentos_NR
│       ├── 07_Relatorios_de_Obra  (RDO, RSO, APR, inspeções)
│       └── 08_Visitas
├── 03_Modelos
│   ├── Propostas_Contratos_Relatorios
│   └── Checklists_CSV
├── 04_Sistema_Centralizado
│   ├── 00_Leia_me
│   ├── 01_Casos_de_uso
│   ├── 02_Banco_de_dados
│   ├── 03_Bibliotecas_e_licencas
│   ├── 04_Arquitetura
│   ├── 05_Operacao
│   ├── 06_Manuais_do_usuario
│   └── 07_Versoes_e_novidades
└── 90_Arquivo_morto
```

## Onde colocar cada artefato do sistema

Subpastas de `04_Sistema_Centralizado`:

| Pasta | O que vai | De onde sai |
|---|---|---|
| 00_Leia_me | Uma página: o que é o sistema, endereço, quem é o responsável, onde está o código. | Escrever uma vez |
| 01_Casos_de_uso | Documento de casos de uso. | `01-casos-de-uso` |
| 02_Banco_de_dados | Modelagem, diagramas e dicionário. | `03-modelagem-banco` |
| 03_Bibliotecas_e_licencas | Lista de bibliotecas e serviços. | `02-bibliotecas` |
| 04_Arquitetura | Arquitetura e especificação. | `ARCHITECTURE.md` e `docs/` do código |
| 05_Operacao | Como publicar, quais variáveis existem (só os nomes), backup e o que fazer se o site cair. | A escrever |
| 06_Manuais_do_usuario | Passo a passo com imagens: RDO, APR, checklist, tarefas. | A escrever |
| 07_Versoes_e_novidades | Cópia do CHANGELOG a cada versão publicada. | `CHANGELOG.md` |

## Padrão de nomes

`AAAA-MM-DD_TIPO_CLIENTE_Assunto_vNN`

- `2026-12-07_PGR_HotelMarina_Revisao-anual_v02`
- `2026-12-07_SIS_FVelloso_Casos-de-uso_v01`

Sem acentos e sem espaços. A data vem primeiro para a ordem alfabética ser a ordem do tempo. O número da versão sobe quando o documento é reemitido; a versão antiga vai para uma subpasta `Anteriores`.

## Quem acessa o quê

| Pasta | Dir. | Administrativo | Técnicos | Cliente |
|---|---|---|---|---|
| 00_Gestao | edita | lê | não | não |
| 01_Comercial | edita | edita | não | não |
| 02_Clientes | edita | edita | edita os clientes que atende | só leitura de uma pasta de entrega, se precisar |
| 02_Clientes / ASO_e_Exames | edita | só quem cuida de exames | não | não |
| 03_Modelos | edita | edita | lê | não |
| 04_Sistema_Centralizado | edita | lê | lê | não |

**Dir.** é a direção da empresa. O responsável pelo sistema também edita a pasta 04. Compartilhe por **grupo ou função**, nunca por link aberto, e revise os acessos a cada três meses e sempre que alguém sair.

## Cuidados com dados pessoais e guarda

- ASOs, exames e eventos do eSocial são **dados de saúde**: acesso mínimo e nada em pastas pessoais.
- A NR-7 (prontuário médico) e a NR-1 (histórico do inventário de riscos) pedem guarda de longo prazo, de 20 anos. Confirme os prazos com quem responde legalmente pela empresa antes de apagar qualquer coisa.
- Ative a verificação em duas etapas para todas as contas.
- O Drive não é o backup do banco. Defina um backup próprio do banco de dados e teste a restauração.

## Rotina para manter vivo

| Quando | O que fazer | Quem |
|---|---|---|
| A cada versão publicada | Copiar o CHANGELOG e atualizar o que mudou nos casos de uso. | Responsável pelo sistema |
| Quando o banco mudar | Gerar de novo a modelagem. | Responsável pelo sistema |
| Todo trimestre | Revisar bibliotecas, acessos e pastas. | Responsável interno |

## Por onde começar

1. Criar o Drive compartilhado e as pastas de primeiro nível.
2. Colocar os documentos do sistema em `04_Sistema_Centralizado`.
3. Migrar **um** cliente como piloto e ajustar a estrutura antes de migrar os outros.
4. Escrever o Leia-me e o documento de operação.
