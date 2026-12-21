# One image recipe for every backend service.
#   docker build --build-arg SERVICE_DIR=apps/services/menu-service -t unibite-menu .
FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm install --include=dev --no-audit --no-fund
ARG SERVICE_DIR
ENV SERVICE_DIR=${SERVICE_DIR}
RUN cd ${SERVICE_DIR} && npm run build
CMD ["sh", "-c", "node ${SERVICE_DIR}/dist/main.js"]
