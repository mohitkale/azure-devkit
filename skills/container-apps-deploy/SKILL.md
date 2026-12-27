---
name: container-apps-deploy
description: Prepare an Azure Container Apps deployment with safe defaults, including the Bicep file, registry access without passwords, health checks, scaling, and the commands to deploy, check, and roll back. Use when the user asks to deploy a container or an API to Azure Container Apps, or when a Container Apps revision fails to start.
argument-hint: "<app-name> [image] [resource-group]"
allowed-tools: Read Write Edit Glob Grep Bash(az account show *) Bash(az acr config authentication-as-arm show *) Bash(az containerapp revision list *) Bash(az containerapp logs show *) Bash(az bicep build *)
---

# Deploy to Azure Container Apps

Write a Bicep file for a container app and give the user the commands to deploy it. The user runs every command that changes Azure.

## Inputs

`$ARGUMENTS` is the app name, and optionally the image and resource group. Example: `orders-api myregistry.azurecr.io/orders-api:1.4.2 rg-orders`

Read the project first, then ask only for what is missing:

- **Image**: a full name with a version tag. Do not use `latest`.
- **Port**: look for `EXPOSE` in the Dockerfile and for the port in the code.
- **Health path**: look for `/healthz`, `/health`, or a similar route. If there is none, suggest adding one.
- **Who calls it**: the internet, or only other apps in the same environment.
- **Scale to zero**: cheaper, but the first request after a quiet time is slow. Ask for production apps.

## Check first

1. The image must be built for `linux/amd64`. On a Mac with Apple silicon, build with `docker build --platform linux/amd64`.
2. The app must not need privileged mode, because Container Apps does not allow it.
3. The app must listen on all network interfaces (`0.0.0.0`), not only on `localhost`.
4. Azure Container Registry must accept sign-in with a managed identity. This should return `enabled`:

```bash
az acr config authentication-as-arm show -r <registry>
```

## Write the Bicep file

Default path: `infra/container-app.bicep`. Follow the existing layout if the project has one, and reuse an existing environment if the user names one. Announce the path before you write.

This file creates an identity that may only pull images, a log workspace, an environment, and the app:

```bicep
targetScope = 'resourceGroup'

@description('Name of the container app, in lowercase.')
@minLength(2)
@maxLength(32)
param appName string

@description('Azure region.')
param location string = resourceGroup().location

@description('Name of an existing container registry in this resource group.')
param registryName string

@description('Image name and version tag, without the registry, such as orders-api:1.4.2.')
param image string

@description('Port the container listens on.')
param targetPort int = 8080

@description('Path that returns 200 when the app is healthy.')
param healthPath string = '/healthz'

@description('True lets the internet reach the app. False limits it to the environment.')
param externalIngress bool = false

@description('Use 0 to scale to zero. Use 2 or more for production.')
@minValue(0)
param minReplicas int = 0

@description('Upper limit, which also limits the cost.')
@minValue(1)
param maxReplicas int = 5

@description('Environment tag, such as dev or prod.')
param environmentName string = 'dev'

@description('Owner tag.')
param owner string = 'platform'

var tags = {
  environment: environmentName
  owner: owner
  managedBy: 'bicep'
}
var acrPullRoleId = '7f951dda-4ed3-4680-a7ca-43fe172d538d'

resource registry 'Microsoft.ContainerRegistry/registries@2026-11-01' existing = {
  name: registryName
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = {
  name: 'id-${appName}'
  location: location
  tags: tags
}

resource pullAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, identity.id, acrPullRoleId)
  scope: registry
  properties: {
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', acrPullRoleId)
  }
}

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' = {
  name: 'log-${appName}'
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

resource environment 'Microsoft.App/managedEnvironments@2026-07-01' = {
  name: 'cae-${appName}'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: workspace.properties.customerId
        sharedKey: workspace.listKeys().primarySharedKey
      }
    }
    workloadProfiles: [
      {
        name: 'Consumption'
        workloadProfileType: 'Consumption'
      }
    ]
  }
}

resource app 'Microsoft.App/containerApps@2026-07-01' = {
  name: appName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identity.id}': {}
    }
  }
  properties: {
    managedEnvironmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: externalIngress
        targetPort: targetPort
        transport: 'auto'
        allowInsecure: false
      }
      registries: [
        {
          server: registry.properties.loginServer
          identity: identity.id
        }
      ]
    }
    template: {
      containers: [
        {
          name: appName
          image: '${registry.properties.loginServer}/${image}'
          resources: {
            cpu: json('0.5')
            memory: '1.0Gi'
          }
          probes: [
            {
              type: 'Startup'
              httpGet: {
                path: healthPath
                port: targetPort
              }
              periodSeconds: 5
              failureThreshold: 10
            }
            {
              type: 'Liveness'
              httpGet: {
                path: healthPath
                port: targetPort
              }
              periodSeconds: 10
            }
            {
              type: 'Readiness'
              httpGet: {
                path: healthPath
                port: targetPort
              }
              periodSeconds: 5
            }
          ]
        }
      ]
      scale: {
        minReplicas: minReplicas
        maxReplicas: maxReplicas
        rules: [
          {
            name: 'http'
            http: {
              metadata: {
                concurrentRequests: '50'
              }
            }
          }
        ]
      }
    }
  }
  dependsOn: [
    pullAccess
  ]
}

output appUrl string = 'https://${app.properties.configuration.ingress.fqdn}'
output identityClientId string = identity.properties.clientId
```

Adjust it for the project:

- **Registry with repository permissions**: `AcrPull` does not work there. Use the `Container Registry Repository Reader` role instead.
- **Registry in another resource group**: move the role assignment to a module with that scope.
- **CPU and memory**: use a pair that Azure accepts, with 2 GiB of memory for each CPU core: 0.25 and 0.5Gi, 0.5 and 1.0Gi, 1.0 and 2.0Gi, up to 4.0 and 8.0Gi.
- **Worker without HTTP**: remove `ingress`, the HTTP probes, the HTTP scale rule, and the `appUrl` output. Scale on the queue instead.
- **Zone redundancy**: it needs a virtual network and can only be set when the environment is created. Ask before the first production deployment.

## Secrets

Keep secrets in Key Vault. Give the app's identity the `Key Vault Secrets User` role on the vault, then add a reference inside `configuration`:

```bicep
secrets: [
  {
    name: 'db-password'
    keyVaultUrl: '<secret-uri>'
    identity: identity.id
  }
]
```

Read it in the container with `secretRef`:

```bicep
env: [
  {
    name: 'DB_PASSWORD'
    secretRef: 'db-password'
  }
]
```

If the service supports it, use the managed identity to sign in and drop the password.

## Hand over the deployment

First, show the user what would change. Confirm the subscription with `az account show`, then give them:

```bash
az bicep build --file infra/container-app.bicep
az deployment group what-if -g <rg> -f infra/container-app.bicep --parameters appName=<app> registryName=<registry> image=<name:tag>
```

After they have read the result, they can deploy:

```bash
az deployment group create -g <rg> -f infra/container-app.bicep --parameters appName=<app> registryName=<registry> image=<name:tag>
```

The person who deploys needs permission to create role assignments. If they do not have it, ask an administrator to create the `pullAccess` assignment, and remove it from the file.

## Check the result

```bash
az containerapp revision list -n <app> -g <rg> -o table
az containerapp logs show -n <app> -g <rg> --type system --tail 50
az containerapp logs show -n <app> -g <rg> --type console --tail 50
```

System logs explain why a revision did not start. Console logs show what the app printed, which can include private data, so quote only the lines that matter.

| What you see | Likely cause | What to do |
|---|---|---|
| The image cannot be pulled | The role is missing or new, or the tag is wrong | Check the tag and role. A new role can take up to 10 minutes to work |
| The revision stays in `Provisioning` | A health check fails | Compare the port and path with what the app really serves |
| The revision is `Degraded` after 10 minutes | The app never became ready | Read the console logs for a crash or a missing setting |
| Requests fail, but the app runs | Wrong target port, or the app only listens on `localhost` | Fix `targetPort` or the listen address |
| Requests get a 403 | Network rules block the caller | Check the ingress and IP rules |
| The first request is slow | The app scaled to zero | Set `minReplicas` to 1 or more |

## Roll back

In single revision mode, deploy the previous image tag again with the same command. This keeps the Bicep file and Azure the same.

If the user wants to test a new version on part of the traffic, set `activeRevisionsMode` to `Multiple`. They can then move traffic between revisions:

```bash
az containerapp ingress traffic set -n <app> -g <rg> --revision-weight <new-revision>=20 <old-revision>=80
```

## Do not

- Do not run `az deployment group create`, `az containerapp up`, `az containerapp update`, or any command that changes traffic, secrets, or roles. Show it and let the user run it.
- Do not turn on the registry's admin user, and do not put registry passwords in the file.
- Do not make the app public unless the user asked for that. Tell them when a change makes it public.
- Do not print secret values, and do not run `az containerapp secret show`.
