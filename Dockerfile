# Production stage - only backend with pre-built frontend
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package.json ./
COPY server/package.json ./server/

# Install production dependencies
RUN npm install --production

# Copy pre-built frontend and server
COPY dist ./dist
COPY server ./server

# Expose port
EXPOSE 3000

# Start server
CMD ["node", "server/server.js"]
