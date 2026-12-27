FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3800
ENV PORT=3800
CMD ["node", "server/index.mjs"]
