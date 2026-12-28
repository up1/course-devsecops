# DevSecOps Workshop


## 1. Build and run with docker
```
$docker compose up -d app --build --wait

$docker compose ps
```
Check URL=http://localhost:3000/health

## 2. API testing with newman
```
$docker compose up newman --build
```