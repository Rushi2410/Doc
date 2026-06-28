FROM node:20-slim

WORKDIR /usr/src/app

# Install dependencies first to leverage Docker layer caching.
COPY package*.json ./
RUN npm ci

COPY . .

RUN npx prisma generate
RUN npm run build

EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "server.js"]
