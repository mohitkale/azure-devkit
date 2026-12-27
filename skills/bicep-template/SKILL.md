---
name: bicep-template
description: Generate idiomatic Bicep templates for common Azure resources. Use when the user asks to create a Bicep file for an App Service Plan and App Service, a Container App, a Storage Account, a Key Vault, a Cosmos DB account, or Application Insights.
license: MIT
compatibility: The Azure CLI is needed only to validate the template.
allowed-tools: Read Write Edit Glob
---

# Generate a Bicep template

Write clean, idiomatic Bicep for the requested Azure resource with pinned API versions.

## Inputs

The user gives the resource type, and may give a name or region. Examples:

- `app-service api-prod westeurope`
- `container-app orders`
- `storage-account prodlogs`
- `key-vault app-secrets`
- `cosmos-db catalog`
- `app-insights api-prod`

If the user does not specify a region, default to `westeurope` and mention it in the output. If the user does not specify a name, ask for one.

## Workflow

1. Decide the file path. Default: `infra/<resource-type>.bicep`. If the repo has an existing `infra/` or `bicep/` layout, follow it.
2. Write a parameter block so the template is reusable across environments.
3. Pin the API version of every resource. Use the table below, and never omit the version. In an existing template, keep the versions it has unless the user asks to update them.
4. Set tags with `environment` and `owner` at minimum.
5. Write outputs for any value the caller will need (resource id, primary endpoint, principal id).
6. Announce the file path before writing.

## Required characteristics

- `targetScope` is always declared. Use `resourceGroup` for resource-scoped files and `subscription` for subscription-scoped files.
- Use `@minLength` and `@maxLength` decorators on name parameters.
- Use `@description` on every parameter.
- Never hardcode secrets or keys. Pass Key Vault secrets to `@secure()` module parameters with `getSecret()`, and prefer managed identity over account keys.
- Enable system-assigned managed identity by default where the resource supports it.
- Set `publicNetworkAccess: 'Disabled'` for data-plane resources in production examples, and note the private endpoint requirement.

## Pinned API versions

Use these API versions in every generated file:

| Resource | API version |
|---|---|
| `Microsoft.Web/serverfarms` | `2025-03-01` |
| `Microsoft.Web/sites` | `2025-03-01` |
| `Microsoft.App/containerApps` | `2026-07-01` |
| `Microsoft.App/managedEnvironments` | `2026-07-01` |
| `Microsoft.Storage/storageAccounts` | `2026-09-01` |
| `Microsoft.KeyVault/vaults` | `2026-05-15` |
| `Microsoft.DocumentDB/databaseAccounts` | `2026-07-15` |
| `Microsoft.Insights/components` | `2020-02-02` |
| `Microsoft.OperationalInsights/workspaces` | `2026-03-01` |

If the user asks for a resource not on this list, use the latest GA version documented on Microsoft Learn at the time of writing.

## Examples

Read only the file you need, and follow it closely.

| File | Read it for |
| --- | --- |
| [references/app-service.md](references/app-service.md) | App Service |
| [references/container-app.md](references/container-app.md) | Container Apps |
| [references/storage-account.md](references/storage-account.md) | Storage accounts |
| [references/key-vault.md](references/key-vault.md) | Key Vault |
| [references/cosmos-db.md](references/cosmos-db.md) | Cosmos DB |
| [references/application-insights.md](references/application-insights.md) | Application Insights and Log Analytics |

## Validation

After writing the file, show the user the validate and what-if commands:

```bash
az bicep build --file infra/<file>.bicep
az deployment group validate -g <rg> -f infra/<file>.bicep --parameters appName=<name>
az deployment group what-if -g <rg> -f infra/<file>.bicep --parameters appName=<name>
```

## Do not

- Do not run `az deployment group create` or `az deployment sub create` without explicit user approval. Always stop at `what-if`.
- Do not use `latest` for container images in examples. Pin to a specific tag like `nginx:1.30-alpine`.
- Do not hardcode secrets in Bicep. Use Key Vault references or deployment parameters marked `@secure()`.
- Do not omit the API version on any resource. An unversioned resource is a bug.
- Do not use deprecated resource providers such as `Microsoft.ClassicCompute` or `Microsoft.ClassicStorage`.
