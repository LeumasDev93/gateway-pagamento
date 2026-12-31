FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml ./
COPY src/main ./src/main
# Os testes precisam de um PostgreSQL próprio: correr "mvn test" antes de publicar
RUN --mount=type=cache,target=/root/.m2 mvn -q -B package -Dmaven.test.skip=true

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S gateway && adduser -S gateway -G gateway
WORKDIR /app
COPY --from=build /src/target/gateway-sisp.jar app.jar
# No terminal do contentor: criar-gestor email@exemplo.cv
RUN printf '#!/bin/sh\nexec java -jar /app/app.jar criar-gestor "$@"\n' > /usr/local/bin/criar-gestor && chmod 755 /usr/local/bin/criar-gestor
USER gateway
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=5 CMD wget -qO- http://127.0.0.1:8080/actuator/health | grep -q '"status":"UP"' || exit 1
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
