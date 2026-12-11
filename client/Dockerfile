# Restaurant HUB web: builds the React app, then serves it with Nginx.
# Nginx also reverse-proxies /api/* to the api-gateway (config mounted from ../nginx/conf.d).
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80 443
