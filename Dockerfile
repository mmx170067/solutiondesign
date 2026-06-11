FROM node:20-alpine AS builder

RUN apk add --no-cache fontconfig ttf-dejavu

WORKDIR /build

# 依赖缓存层
COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/
COPY app/package.json ./app/
RUN npm install

# 构建 (shared types + client)
COPY shared/ ./shared/
COPY app/ ./app/
RUN npm run build

# ---- 运行阶段 ----
FROM node:20-alpine

RUN apk add --no-cache fontconfig ttf-dejavu

WORKDIR /app

# node_modules 放在 WORKDIR 根目录（npm workspaces hoists 到根）
COPY --from=builder /build/node_modules ./node_modules
# shared 包构建产物
COPY --from=builder /build/shared/dist ./shared/dist
# 服务端源码（tsx 运行时编译）
COPY --from=builder /build/app/src ./app/src
# 前端静态文件
COPY --from=builder /build/dist/client ./dist/client

ENV NODE_ENV=production
ENV PORT=4000
ENV DATA_DIR=/app/data

EXPOSE 3000

VOLUME ["/app/data"]

CMD ["node", "--import=tsx", "app/src/server/index.ts"]
