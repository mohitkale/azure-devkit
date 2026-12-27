---
name: app-service-deploy
description: Generate an App Service deployment configuration and the az webapp up command to deploy. Use when the user asks to deploy a web app to Azure App Service, needs a web.config for Windows, a startup command for Linux, or wants a reproducible `az webapp up` invocation.
argument-hint: "<runtime> <os> [app-name] [resource-group]"
allowed-tools: Read Write Edit Glob
---

# Scaffold an App Service deployment

Generate the right platform config for App Service and the `az webapp up` command that deploys the current directory.

## Inputs

`$ARGUMENTS` is the runtime, OS, and optional app name and resource group. Examples:

- `node linux api-prod rg-prod`
- `dotnet windows orders-web rg-staging`
- `python linux analytics`

If any required field is missing, ask. Confirm the current working directory contains the app source before writing files.

## Detection steps

Before writing anything, detect the project type from files in the current directory:

- `package.json` in root: Node app. Use `linux` unless the user insists on Windows.
- `*.csproj` or `*.sln` in root: .NET app. Windows or Linux both work.
- `requirements.txt`, `pyproject.toml`, or `*.py` entry: Python. Linux only.
- `pom.xml`, `build.gradle`: Java. Linux recommended.
- `composer.json`: PHP. Linux only.

If multiple files are present, ask the user which project to deploy.

Announce the files you will write before writing them.

## Linux: startup command and settings

Linux App Service runs a Docker container under the hood. You control startup with a single startup command, not a web.config.

For Node (SvelteKit, Next.js, Express, Fastify):

```bash
STARTUP_COMMAND="node server.js"
```

For a Next.js app in production, the typical startup is:

```bash
STARTUP_COMMAND="npx next start"
```

For Python (FastAPI with Gunicorn):

```bash
STARTUP_COMMAND="gunicorn -w 4 -k uvicorn_worker.UvicornWorker -b 0.0.0.0:8000 main:app"
```

Add `uvicorn-worker` to `requirements.txt` for that worker class. The older `uvicorn.workers` module is deprecated.

For Python (Django):

```bash
STARTUP_COMMAND="gunicorn -w 4 -b 0.0.0.0:8000 myproject.wsgi:application"
```

For Java (Spring Boot):

```bash
STARTUP_COMMAND="java -jar /home/site/wwwroot/app.jar"
```

App Service sets `SERVER_PORT`, which Spring Boot reads by itself.

The app must listen on the port in the `PORT` environment variable. App Service sets it for the built-in Linux runtimes, and it is read-only. For Node, use `process.env.PORT`. Set `WEBSITES_PORT` only for a custom container that listens on a port other than 80 or 8080.

Turn on the build step and log retention:

```bash
az webapp config appsettings set -g <rg> -n <app> --settings \
  SCM_DO_BUILD_DURING_DEPLOYMENT=true \
  WEBSITE_HTTPLOGGING_RETENTION_DAYS=7
```

Then set the startup command:

```bash
az webapp config set -g <rg> -n <app> --startup-file "$STARTUP_COMMAND"
```

## Windows: web.config

For a Windows App Service running ASP.NET Core, write `web.config` at the project root (or let `dotnet publish` generate it, then customize):

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <location path="." inheritInChildApplications="false">
    <system.webServer>
      <handlers>
        <add name="aspNetCore" path="*" verb="*" modules="AspNetCoreModuleV2" resourceType="Unspecified" />
      </handlers>
      <aspNetCore processPath=".\MyApp.exe"
                  arguments=""
                  stdoutLogEnabled="true"
                  stdoutLogFile=".\logs\stdout"
                  hostingModel="InProcess">
        <environmentVariables>
          <environmentVariable name="ASPNETCORE_ENVIRONMENT" value="Production" />
          <environmentVariable name="ASPNETCORE_DETAILEDERRORS" value="false" />
        </environmentVariables>
      </aspNetCore>
    </system.webServer>
  </location>
</configuration>
```

For a Windows App Service running Node (older setups), use `iisnode`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="iisnode" path="server.js" verb="*" modules="iisnode" />
    </handlers>
    <rewrite>
      <rules>
        <rule name="nodeApp">
          <match url="/*" />
          <action type="Rewrite" url="server.js" />
        </rule>
      </rules>
    </rewrite>
    <iisnode nodeProcessCommandLine="node.exe" loggingEnabled="true" logDirectory="iisnode" />
  </system.webServer>
</configuration>
```

Linux is preferred for Node and Python. Use Windows only when a dependency requires it.

## Deploy command

The single deploy command is `az webapp up`. It creates the resource group, plan, and app if they do not exist, and deploys the current directory.

For a fresh deployment:

```bash
az webapp up \
  --name <app-name> \
  --resource-group <rg> \
  --location westeurope \
  --plan <plan-name> \
  --sku B1 \
  --os-type Linux \
  --runtime "NODE:24" \
  --logs
```

For subsequent deployments (same name and group), you can shorten to:

```bash
az webapp up --name <app-name> --resource-group <rg>
```

Common runtime values for Linux:

| Stack | Runtime string |
|---|---|
| Node.js | `NODE:24` |
| Python | `PYTHON:3.14` |
| .NET | `DOTNETCORE:10.0` |
| Java | `JAVA:21-java21` |

Runtimes come and go, so check the current list before you give the user a value. Do this for every other stack and for Windows too. If the project needs a version that is no longer listed, say that it is out of support and suggest the nearest supported one. Node.js 20, .NET 8, and .NET 9 have all reached end of support.

List the runtimes with:

```bash
az webapp list-runtimes --os-type Linux -o tsv
az webapp list-runtimes --os-type Windows -o tsv
```

## Example output for a Node app on Linux

1. Announce the files to write:
   - `.deployment` in the project root.
   - A startup command in the App Service config.

2. Write `.deployment`:

```ini
[config]
SCM_DO_BUILD_DURING_DEPLOYMENT=true
```

3. Write `package.json` `scripts.start` if it is not already present:

```json
{
  "scripts": {
    "start": "node server.js"
  }
}
```

4. Show the user the deploy commands:

```bash
az webapp up \
  --name api-prod \
  --resource-group rg-prod \
  --location westeurope \
  --plan plan-api-prod \
  --sku B1 \
  --os-type Linux \
  --runtime "NODE:24" \
  --logs

az webapp config appsettings set -g rg-prod -n api-prod --settings \
  SCM_DO_BUILD_DURING_DEPLOYMENT=true
```

## Verifying the deployment

```bash
az webapp show -g <rg> -n <app> --query "{state:state, defaultHostName:defaultHostName}" -o table
az webapp log tail -g <rg> -n <app>
curl -I https://<defaultHostName>/
```

Wait until `state` is `Running` and the health endpoint returns 200.

## Do not

- Do not set `WEBSITES_PORT` for a built-in runtime. It only works for custom containers, where it must match the port the app listens on.
- Do not commit `local.settings.json` or connection strings to the repo. Use `az webapp config appsettings set` to push them.
- Do not run `az webapp delete` or `az group delete` without explicit user approval.
- Do not use Windows hosting for Python or PHP. They are Linux-only on App Service.
- Do not use `latest` container tags for custom containers on App Service. Pin to a specific digest or version.
