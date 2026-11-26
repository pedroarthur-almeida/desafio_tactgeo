"""
Configurações separadas por ambiente:

- base.py: comum a todos os ambientes;
- development.py: desenvolvimento local (padrão do manage.py);
- test.py: testes automatizados (pytest);
- production.py: produção e containers (padrão do wsgi/asgi).

O ambiente é escolhido pela variável DJANGO_SETTINGS_MODULE.
Ver docs/decisoes/006-arquitetura-do-backend.md.
"""
