# ADR 007 – Segurança

**Status:** aceita · **Etapa:** 3

## Contexto

A plataforma expõe dados públicos por uma API e um dashboard. Não há cadastro
de usuários, compras, uploads nem dados pessoais. Ainda assim, a aplicação
precisa ser segura por padrão: não vazar informações internas, não aceitar
escrita indevida, resistir a abuso e estar pronta para rodar atrás de HTTPS.
As práticas foram revisadas com base em um guia de segurança para Django.

## Decisão

### Aplicadas

| Medida | Como |
|---|---|
| Segredos fora do código | `DJANGO_SECRET_KEY` e senhas no `.env`; a chave não tem valor padrão ([ADR 003](003-configuracao-por-variaveis-de-ambiente.md)) |
| `DEBUG` desligado | Desligado na base; só `development.py` o liga |
| Domínios explícitos em produção | `DJANGO_ALLOWED_HOSTS` é obrigatório em `production.py` |
| HTTPS em produção | Redirecionamento para HTTPS, cookies de sessão e CSRF só por HTTPS, HSTS de 1 ano; padrões seguros, configuráveis por variável para ambientes sem HTTPS |
| Cabeçalhos de segurança | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy` |
| Content Security Policy | Suporte nativo do Django 6 (`ContentSecurityPolicyMiddleware`): só recursos do próprio servidor |
| Senhas do admin | Validadores do Django, com mínimo de 12 caracteres |
| Logs de segurança | O logger `django.security` sempre registra avisos |
| Verificação automática | `manage.py check --deploy` sem nenhum alerta, rodando no CI a cada push ([ADR 008](008-testes-qualidade-e-ci.md)) |
| Testes das configurações | Testes garantem que os padrões seguros não sejam desfeitos por engano |

### Previstas para a API (etapa 5)

| Medida | Como |
|---|---|
| Somente leitura | Endpoints só aceitam `GET`; os dados entram apenas pelo ETL, executado no servidor |
| Validação de entrada | Todos os parâmetros validados; valor inválido retorna `400` com mensagem clara |
| Erros sem detalhes internos | Formato padronizado de erro, sem *stack trace* |
| Limite de requisições | *Throttling* por IP (`AnonRateThrottle`) |
| CORS restrito | Só a origem do dashboard pode chamar a API pelo navegador |
| SQL injection | Somente ORM e parâmetros; nenhuma consulta montada com texto do usuário |
| Documentação da API sem CDN externo | Arquivos do Swagger servidos pelo próprio backend, compatíveis com a CSP |

### Não aplicadas, por não se aplicarem ao projeto

- **Autenticação de usuários na API, permissões por papel, tokens/JWT:** os
  dados são públicos e a API é só de leitura; exigir login seria
  complexidade sem propósito. Se surgirem operações de escrita, a autenticação
  entra junto com elas.
- **Validação de upload de arquivos:** não há upload.
- **Proteção CSRF na API:** sem sessões nem escrita, não há o que proteger; o
  CSRF continua ativo no admin.

## Consequências

- O projeto passa no `check --deploy` sem alertas, e o CI impede que isso
  regrida.
- Para rodar os containers localmente em modo de produção (etapa 7), será
  preciso desligar o redirecionamento HTTPS e os cookies seguros por variável
  de ambiente, já que não há HTTPS local.
