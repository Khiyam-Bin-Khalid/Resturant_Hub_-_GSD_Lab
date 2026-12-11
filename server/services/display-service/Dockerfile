# display-service: built from its own folder, with its own dependencies.
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=8003
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
USER node
EXPOSE 8003
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8003/health > /dev/null || exit 1
CMD ["node", "src/server.js"]
