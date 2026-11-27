# 007. Segurança

Aceita em 26/11/2026.

## Contexto

A plataforma expõe dados públicos por uma API e um dashboard. Não há cadastro
de usuários, compras, uploads nem dados pessoais. Ainda assim, ela não pode
vazar informação interna, aceitar escrita indevida ou cair com abuso, e
precisa estar pronta para rodar atrás de HTTPS. As medidas seguem a checklist
de implantação da documentação do Django.

## Decisão

| Medida | Como |
|---|---|
| Segredos fora do código | `DJANGO_SECRET_KEY` e senhas no `.env`; a chave não tem valor padrão ([ADR 003](003-configuracao-por-variaveis-de-ambiente.md)) |
| `DEBUG` desligado | Desligado na base; só `development.py` liga |
| Domínios explícitos em produção | `DJANGO_ALLOWED_HOSTS` é obrigatório em `production.py` |
| HTTPS em produção | Redirecionamento para HTTPS, cookies de sessão e CSRF só por HTTPS e HSTS de 1 ano, ajustáveis por variável onde não houver HTTPS |
| Cabeçalhos de segurança | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy` |
| Content Security Policy | CSP nativa do Django 6 (`ContentSecurityPolicyMiddleware`), só com recursos do próprio servidor |
| Senhas do admin | Validadores do Django, com no mínimo 12 caracteres |
| Logs de segurança | O logger `django.security` sempre registra avisos |
| Verificação automática | `manage.py check --deploy` sem nenhum alerta, no CI a cada push ([ADR 008](008-testes-qualidade-e-ci.md)) |
| Testes das configurações | Garantem que os padrões seguros não sejam desfeitos por engano |

Na API ([ADR 011](011-api.md)):

| Medida | Como |
|---|---|
| Somente leitura | Só `GET`; os dados entram apenas pelo ETL, que roda no servidor |
| Validação de entrada | Todo parâmetro é validado; valor inválido retorna 400 |
| Erros sem detalhes internos | Formato padronizado, sem *stack trace* |
| Limite de requisições | Por IP (`AnonRateThrottle`) |
| CORS restrito | Só a origem do dashboard chama a API pelo navegador |
| SQL injection | Só ORM e parâmetros; nada de SQL montado com texto da requisição |
| Documentação sem CDN | Arquivos do Swagger servidos pelo próprio backend, compatíveis com a CSP |

## O que não se aplica

Autenticação na API, permissões por papel e tokens não fazem sentido para
dados públicos e somente leitura; se um dia houver escrita, a autenticação
entra junto. Não há upload para validar. Sem sessões nem escrita, também não
há o que proteger com CSRF na API; no admin, o CSRF continua ativo.

## Consequências

O projeto passa no `check --deploy` sem alertas, e o CI impede que isso
regrida. Para rodar os containers localmente em modo de produção, será
preciso desligar o redirecionamento para HTTPS e os cookies seguros pelas
variáveis de ambiente, já que não há HTTPS local.
