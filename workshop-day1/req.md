# Flow of system


## Login flow
1. UI send login request (username and password) to nginx server
2. Nginx server forwards the request to the authentication service via HTTP request
3. Authentication service validates the credentials in the database
   3.1 If the credentials are valid, generate an authentication token in redis (expire 30 minutes)
   3.2 If the credentials are invalid, respond with an error message
4. Nginx server forwards the response back to the UI
5. UI stores the authentication token in http cookie with the `HttpOnly` and `Secure` flags set

## Get product by id
1. UI sends a request to get product by id to the nginx server with the authentication token
2. Nginx server forwards the request to the product service via HTTP request
3. Product service validates the authentication token in redis
   3.1 If the token is valid, retrieve the product info from the database
   3.2 If the token is invalid or expired, respond with an error message
4. Nginx server forwards the response back to the UI
5. UI updates the product info in the interface based on the response


## Technology stack
- Nginx
- Authentication service with NodeJS + express + redis
- Product service with NodeJS + express + postgresql database
- Redis
- PostgreSQL database
- Docker compose

# Project structure
```
nginx
 - Dockerfile
authentication-service
 - Dockerfile
product-service
 - Dockerfile
redis
 - Dockerfile
postgres
 - Dockerfile
docker-compose.yml
.env
```
