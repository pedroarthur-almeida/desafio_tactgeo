# Imagem do backend (Django + ETL). A mesma imagem serve a API e o agendador da
# atualização dos dados; o comando de cada um fica no docker-compose.yml.

FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TZ=America/Recife

WORKDIR /app/backend

# Dependências primeiro: a camada só é refeita quando o requirements.txt muda.
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Usuário sem privilégios. As pastas de dados e logs são criadas aqui para que
# os volumes montados nelas herdem o dono.
RUN useradd --create-home --uid 1000 app \
    && mkdir -p /app/data /app/logs \
    && chown -R app:app /app
USER app

EXPOSE 8000

CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
