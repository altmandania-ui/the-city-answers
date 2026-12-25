# The site and its server in one box, at one address. Render builds it from render.yaml; on a computer:
#   docker build -t haeir-ona . && docker run --rm -p 8080:8080 haeir-ona   then open http://localhost:8080
FROM node:24-slim AS site
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# an empty VITE_API means: the server is at the page's own address
ENV SITE_BASE=/ VITE_API=
RUN npm run build

FROM python:3.12-slim
RUN pip install --no-cache-dir uv
WORKDIR /srv/server
COPY server/pyproject.toml server/uv.lock ./
RUN uv sync --frozen --no-dev --no-cache
COPY server/app ./app
COPY server/data ./data
COPY --from=site /site/dist /srv/site
ENV SITE_DIR=/srv/site PLANS_DIR=/srv/site/plans OSM_DIR=/srv/server/data/osm PORT=8080 PYTHONUNBUFFERED=1
CMD ["sh", "-c", "exec .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port $PORT --no-access-log"]
