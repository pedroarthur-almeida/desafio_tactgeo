# Imagem do dashboard: build de produção (Vite) servido pelo nginx.
# Para desenvolver com recarga ao editar, use o serviço frontend-dev do docker-compose.yml.

FROM node:26-alpine AS build
WORKDIR /app
# Dependências primeiro: a camada só é refeita quando o package-lock.json muda.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
