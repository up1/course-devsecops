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

## 3. Security scans
### 3.1 Gitleaks
```
$gitleaks detect --source . --config .gitleaks.toml --redact
```

### 3.2 Trivy
```
$trivy fs --security-checks vuln .
```

### 3.3 Docker image scan
```
$trivy config app --severity HIGH,CRITICAL

$docker build -t tasks-api:scan app
$trivy image --severity HIGH,CRITICAL --ignore-unfixed tasks-api:scan
```

### 3.4 Snyk
```
$snyk test --all-projects
```
### 3.5 Dependency check and Dependency track
```
$dependency-check --project "tasks-api" --scan .
```

### 3.6 Static code analysis with SonarQube CLI

Sonar scanner
```
$sonar-scanner \
  -Dsonar.projectKey=tasks-api \
  -Dsonar.sources=. \
  -Dsonar.host.url=http://localhost:9000 \
  -Dsonar.login=<your-sonarqube-token>
```

[Sonar CLI](https://docs.sonarsource.com/sonarqube-cli)