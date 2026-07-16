FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
ENV DB_PATH=/app/data/fsvlab.db
RUN mkdir -p /app/data
EXPOSE 4000
CMD ["npm", "start"]
