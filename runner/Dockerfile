FROM node:22-alpine
RUN apk add --no-cache docker-cli
WORKDIR /runner
COPY server.mjs ./
EXPOSE 4100
CMD ["node", "server.mjs"]
