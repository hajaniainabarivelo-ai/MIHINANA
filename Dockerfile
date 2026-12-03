FROM oven/bun:1
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

ENV HOST=0.0.0.0
EXPOSE 10000

CMD ["bun", "run", "start"]