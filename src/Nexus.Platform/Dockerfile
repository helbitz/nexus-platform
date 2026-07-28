# syntax=docker/dockerfile:1
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY NexusPlatform.sln ./
COPY src/SharedKernel/Nexus.Kernel.csproj src/SharedKernel/
COPY src/CatalogService/CatalogService.csproj src/CatalogService/
COPY src/OrderService/OrderService.csproj src/OrderService/
COPY src/Nexus.Platform/NexusPlatform.csproj src/Nexus.Platform/
RUN dotnet restore src/Nexus.Platform/NexusPlatform.csproj
COPY src/SharedKernel/ src/SharedKernel/
COPY src/CatalogService/ src/CatalogService/
COPY src/OrderService/ src/OrderService/
COPY src/Nexus.Platform/ src/Nexus.Platform/
RUN dotnet publish src/Nexus.Platform/NexusPlatform.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:5000
EXPOSE 5000
ENTRYPOINT ["dotnet", "NexusPlatform.dll"]
