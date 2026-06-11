FROM node:20-alpine AS builder

RUN apk add --no-cache fontconfig ttf-dejavu

WORKDIR /build

# 依赖缓存层
COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/
COPY app/package.json ./app/
RUN npm install

# 构建
COPY shared/ ./shared/
COPY app/ ./app/
RUN npm run build

# ---- 运行阶段 ----
FROM node:20-alpine

RUN apk add --no-cache fontconfig ttf-dejavu

WORKDIR /app

# 只复制运行所需
COPY package.json .
COPY --from=builder /build/node_modules ./node_modules
COPY --from=builder /build/shared ./shared
COPY --from=builder /build/app/node_modules ./app/node_modules
COPY --from=builder /build/app/src ./app/src
COPY --from=builder /build/dist ./dist

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

EXPOSE 3000

VOLUME ["/app/data"]

CMD ["node", "--import=tsx", "app/src/server/index.ts"]
