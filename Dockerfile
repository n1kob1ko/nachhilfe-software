# DreamStudy as one long-running server with a persistent volume at /data.
# Database (nachhilfe.db) and uploaded material (uploads/) both live there.
FROM node:22-bookworm-slim AS build
WORKDIR /app
# better-sqlite3 usually installs a prebuilt binary; the tools are for when it has to compile
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
# pdftoppm (poppler-utils): „Eigenes PDF als Heft“ macht aus den Seiten eines PDFs Bilder fürs Tablet (lib/pdf-heft.ts)
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*
# TZ: „heute“ and the times of lessons are Vienna time (the host runs in UTC); instrumentation.ts sets it too
ENV NODE_ENV=production \
    PORT=3000 \
    TZ=Europe/Vienna \
    DATABASE_PATH=/data/nachhilfe.db
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./
# files the server reads at runtime: the Lehrplan packages (Mehr › Lehrplan) and the task banks
COPY --from=build /app/curriculum ./curriculum
COPY --from=build /app/data/banks ./data/banks
# the pre-deploy step on Railway: wait until no unit is running (docs/betrieb.md, „Updates“)
COPY --from=build /app/scripts/warte-auf-pause.mjs ./scripts/warte-auf-pause.mjs
RUN mkdir -p /data && chown node:node /data
USER node
# no VOLUME line: Railway rejects it; the host mounts the volume at /data (docker run -v ...:/data)
EXPOSE 3000
CMD ["sh", "-c", "exec node_modules/.bin/next start -p ${PORT:-3000}"]
