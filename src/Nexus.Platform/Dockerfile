# syntax=docker/dockerfile:1

# ============== Frontend Build Stage ==============
FROM node:20-alpine AS frontend-build
WORKDIR /src
COPY src/Nexus.Web/package*.json ./
RUN npm ci --prefer-offline
COPY src/Nexus.Web/ ./
RUN npm run build --configuration production

# ============== Backend Build Stage ==============
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY NexusPlatform.sln ./
COPY src/SharedKernel/Nexus.Kernel.csproj src/SharedKernel/
COPY src/OrderService/OrderService.csproj src/OrderService/
COPY src/Nexus.Platform/NexusPlatform.csproj src/Nexus.Platform/
RUN dotnet restore src/Nexus.Platform/NexusPlatform.csproj
COPY src/SharedKernel/ src/SharedKernel/
COPY src/OrderService/ src/OrderService/
COPY src/Nexus.Platform/ src/Nexus.Platform/
RUN dotnet publish src/Nexus.Platform/NexusPlatform.csproj -c Release -o /app

# ============== Final Stage ==============
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app .
COPY --from=frontend-build /src/dist/Nexus.Web ./wwwroot

# Serve static files and SPA fallback
ENV ASPNETCORE_URLS=http://+:5000
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 5000
ENTRYPOINT ["dotnet", "NexusPlatform.dll"]
