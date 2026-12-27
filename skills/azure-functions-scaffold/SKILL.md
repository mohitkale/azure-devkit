---
name: azure-functions-scaffold
description: Scaffold an Azure Functions project with a handler and the right binding definition. Use when the user asks to create a new Azure Function, add an HTTP, Timer, Queue, or Blob trigger, or bootstrap a function in Node, Python, C#, or Java.
license: MIT
compatibility: Running functions locally needs Azure Functions Core Tools 4.
allowed-tools: Read Write Edit Glob
---

# Scaffold an Azure Function

Generate a working Azure Functions project with the right runtime files, a handler stub, and the correct binding definition (a `function.json` for classic models, or a decorator or annotation for modern models).

## Programming models

Azure Functions has two programming models for some runtimes. The scaffolding differs:

| Runtime | Classic model | Modern model | Binding defined by |
|---|---|---|---|
| Node | v3 (file-based) | v4 (code-first) | `function.json` in v3, `app.<trigger>()` decorator in v4 |
| Python | v1 (file-based) | v2 (decorator-based) | `function.json` in v1, `@app.function_name()` plus `@app.<trigger>()` in v2 |
| C# | in-process (support ended November 2026) | isolated worker | attributes on methods in both |
| Java | N/A | annotations | `@FunctionName` and trigger annotations |

Always use a modern model for new projects. If the user does not specify a model, scaffold the modern model for Node and Python, and isolated worker for C#.

## Inputs

The user gives the runtime and trigger type, and may give a function name. Examples:

- `node http OrderCreate`
- `python queue process-orders`
- `dotnet timer DailyReport`
- `java blob ThumbnailMaker`

If any field is missing, ask:

- Runtime (`node`, `python`, `dotnet`, `java`).
- Trigger (`http`, `timer`, `queue`, `blob`).
- Function name (PascalCase recommended for C# and Java, kebab-case for Node and Python).

Announce every file you are about to write before writing.

## Workflow

1. Detect the runtime from the files in the working directory (see "Runtime detection" below). If nothing matches, ask the user which runtime to use.
2. Confirm the trigger type. If it is Queue or Blob, confirm the storage connection setting name the user wants.
3. Decide the layout. If `host.json` already exists, add the new function to the existing project. Otherwise, scaffold a fresh project.
4. Announce every file you are about to write before writing it.
5. Write `host.json` and `local.settings.json` first (if missing), then the runtime manifest (`package.json`, `requirements.txt`, `.csproj`, or `pom.xml`), then the function files.
6. Show the user the commands to run the function locally and how to deploy it.

## Required files

Every Functions project needs, at the project root:

- `host.json`: runtime configuration.
- `local.settings.json`: local development settings (never committed).

Per runtime, also:

- Node: `package.json` and a file under `src/functions`.
- Python: `requirements.txt` and `function_app.py`.
- C# (isolated worker): `.csproj`, `Program.cs`, and a function class file.
- Java: `pom.xml` and a function class under `src/main/java`.

## Runtime detection

If the working directory already has `host.json`, this is an existing project. Add a new function to it instead of scaffolding from scratch.

If the directory has `package.json` and `host.json`, use Node. If `requirements.txt` and `host.json`, use Python. Similarly for `.csproj` or `pom.xml`.

## Examples

Read the file for the user's runtime, and change the trigger if they asked for a different one.

| File | Read it for |
| --- | --- |
| [references/node-http.md](references/node-http.md) | Node.js, and `host.json` and `local.settings.json` for any runtime |
| [references/python-queue.md](references/python-queue.md) | Python |
| [references/csharp-timer.md](references/csharp-timer.md) | C# |
| [references/java-blob.md](references/java-blob.md) | Java |

## Deploy

For a new serverless app, use the Flex Consumption plan. The older Consumption plan is a legacy plan, and its Linux version gets no new language versions. Create the app once:

```bash
az functionapp create \
  --resource-group <rg> --name <function-app-name> \
  --storage-account <storage-name> \
  --flexconsumption-location <region> \
  --runtime node --runtime-version 24
```

Once the function runs locally, deploy with:

```bash
func azure functionapp publish <function-app-name>
```

Or use Bicep to provision the function app first, then:

```bash
az functionapp deployment source config-zip \
  -g <rg> -n <function-app-name> \
  --src ./dist/functionapp.zip
```

## Verification after scaffold

1. `func --version` prints 4.x.
2. `func start` boots without errors.
3. For HTTP: `curl -X POST http://localhost:7071/api/<function-name> -H "Content-Type: application/json" -d '{"productId":"sku-1","quantity":2}'` returns 201.
4. For Timer: logs show the function running on schedule.
5. For Queue or Blob: local Azurite has the queue or container created, and dropping a message or file triggers the function.

## Do not

- Do not commit `local.settings.json`. Add it to `.gitignore` explicitly.
- Do not use `authLevel: "anonymous"` without gating the endpoint elsewhere (API Management, App Service auth, or IP restrictions).
- Do not mix in-process and isolated worker models in the same project.
- Do not use a Functions runtime older than 4. Versions 1, 2, and 3 are out of support.
- Do not start new C# work on the in-process model. Its support ended on November 10, 2026.
- Do not run `func azure functionapp publish` without user approval if the target is a production function app.
