# ADR 007: Segurança

## Contexto

A aplicação expõe dados públicos, somente leitura, sem cadastro de usuários,
uploads ou dados pessoais. Os riscos relevantes são vazamento de informação
interna, escrita indevida, abuso da API e configuração insegura em produção.
Referência: checklist de implantação do Django.

## Decisão

Aplicação:

| Medida | Implementação |
|---|---|
| Segredos fora do código | `DJANGO_SECRET_KEY` e senhas no `.env`; chave sem valor padrão ([ADR 003](003-configuracao-por-variaveis-de-ambiente.md)) |
| `DEBUG` | Desligado na base; ligado só em `development.py` |
| Hosts | `DJANGO_ALLOWED_HOSTS` obrigatório em produção |
| HTTPS | Redirecionamento, cookies de sessão e CSRF só por HTTPS, HSTS de 1 ano; ajustáveis por variável |
| Cabeçalhos | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy` |
| CSP | `ContentSecurityPolicyMiddleware` (Django 6), só recursos do próprio servidor |
| Senhas do admin | Validadores do Django, mínimo de 12 caracteres |
| Logs | Logger `django.security` em nível WARNING |
| Verificação | `check --deploy` sem alertas, no CI ([ADR 008](008-testes-qualidade-e-ci.md)) |
| Testes | Cobrem as configurações de segurança |

API ([ADR 011](011-api.md)):

| Medida | Implementação |
|---|---|
| Somente leitura | Só `GET`; escrita apenas pelo ETL |
| Validação | Todo parâmetro validado; 400 em valor inválido |
| Erros | Formato padronizado, sem *stack trace* |
| Limite de requisições | `AnonRateThrottle`, por IP |
| CORS | Só a origem do dashboard |
| SQL injection | Só ORM e parâmetros |
| Documentação | Arquivos do Swagger servidos pelo backend, sem CDN |

Não aplicado:

- Autenticação, permissões por papel e tokens: dados públicos e somente
  leitura. Entram junto com qualquer endpoint de escrita.
- Validação de upload: não há upload.
- CSRF na API: sem sessão nem escrita. Continua ativo no admin.

## Consequências

- `check --deploy` roda no CI e bloqueia regressões.
- Rodar as configurações de produção sem HTTPS, num teste local, exige
  desligar o redirecionamento HTTPS e os cookies seguros pelas variáveis de
  ambiente. Os containers do `docker-compose.yml` usam as de desenvolvimento.
