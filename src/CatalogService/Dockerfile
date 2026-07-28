# syntax=docker/dockerfile:1
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY NexusPlatform.sln ./
COPY src/SharedKernel/Nexus.Kernel.csproj src/SharedKernel/
COPY src/CatalogService/CatalogService.csproj src/CatalogService/
RUN dotnet restore src/CatalogService/CatalogService.csproj
COPY src/SharedKernel/ src/SharedKernel/
COPY src/CatalogService/ src/CatalogService/
RUN dotnet publish src/CatalogService/CatalogService.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:5001
EXPOSE 5001
ENTRYPOINT ["dotnet", "CatalogService.dll"]
