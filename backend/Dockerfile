FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/TerusTech.Api/TerusTech.Api.csproj ./
RUN dotnet restore
COPY src/TerusTech.Api/ ./
RUN dotnet publish --no-restore -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080 TERUS_DATA_DIR=/app/data
COPY --from=build /out ./
RUN mkdir -p /app/data && chown app:app /app/data
USER $APP_UID
ENV HOME=/app/data
EXPOSE 8080
ENTRYPOINT ["dotnet", "TerusTech.Api.dll"]
