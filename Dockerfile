FROM node:20-alpine

WORKDIR /app
COPY mcp-stdio.mjs /app/mcp-stdio.mjs

ENV SOUPUP_KYB_MCP_URL=https://kyb.soupup.ai/mcp

ENTRYPOINT ["node", "/app/mcp-stdio.mjs"]
