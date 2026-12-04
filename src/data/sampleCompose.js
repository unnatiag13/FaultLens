/**
 * Sample docker-compose.yml used as the starter template on the
 * "Connect Application" form (documented in user_guide.md, section 3).
 *
 * This is a deliberately inert example topology — it is only a starting
 * point for new users; every discovered service/graph element is derived
 * at runtime by the backend compose parser from whatever YAML the user
 * actually submits.
 */
export const SAMPLE_COMPOSE_TEMPLATE = `version: '3.8'

services:
  api-gateway:
    image: envoyproxy/envoy:v1.28-latest
    ports:
      - "8080:8080"
    depends_on:
      - auth-service
      - order-service
      - catalog-service

  auth-service:
    image: ecom/auth-service:v2.1
    ports:
      - "8081:8081"
    environment:
      - DB_HOST=postgres-db

  order-service:
    image: ecom/order-service:v3.4
    ports:
      - "8082:8082"
    depends_on:
      - payment-service
      - inventory-service
      - notification-service
      - postgres-db

  payment-service:
    image: ecom/payment-service:v1.9
    ports:
      - "8083:8083"
    environment:
      - DB_HOST=postgres-db

  inventory-service:
    image: ecom/inventory-service:v2.0
    ports:
      - "8084:8084"
    depends_on:
      - postgres-db

  catalog-service:
    image: ecom/catalog-service:v1.5
    ports:
      - "8085:8085"
    depends_on:
      - postgres-db

  notification-service:
    image: ecom/notif-worker:v1.2
    depends_on:
      - postgres-db

  postgres-db:
    image: postgres:16-alpine
    ports:
      - "5432:5432"
    environment:
      - POSTGRES_DB=ecom_db
`;
