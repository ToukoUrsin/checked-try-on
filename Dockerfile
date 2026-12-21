FROM node:22-alpine
WORKDIR /app
COPY server.mjs read_prompt.json ask_prompt.json compare_prompt.json colour_prompt.json ./
COPY public ./public
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
CMD ["node", "server.mjs"]
