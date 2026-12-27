# Example: a container app with its environment

This example is for a public image. To pull from a private registry or prepare a full deployment, use the `container-apps-deploy` skill if it is installed.

```bicep
targetScope = 'resourceGroup'

@description('Base name for the Container App.')
@minLength(3)
@maxLength(30)
param appName string

@description('Azure region.')
param location string = resourceGroup().location

@description('Container image reference, including tag.')
param image string

@description('Log Analytics workspace resource id.')
param logAnalyticsWorkspaceId string

@description('Target port the container listens on.')
param targetPort int = 8080

@description('Optional subnet resource id for the environment. Needed for zone redundancy, which cannot be changed later.')
param infrastructureSubnetId string = ''

var tags = {
  environment: 'prod'
  owner: 'platform'
  managedBy: 'bicep'
}

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' existing = {
  name: last(split(logAnalyticsWorkspaceId, '/'))
}

resource env 'Microsoft.App/managedEnvironments@2026-07-01' = {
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
    vnetConfiguration: empty(infrastructureSubnetId) ? null : {
      infrastructureSubnetId: infrastructureSubnetId
    }
    zoneRedundant: !empty(infrastructureSubnetId)
  }
}

resource app 'Microsoft.App/containerApps@2026-07-01' = {
  name: 'ca-${appName}'
  location: location
  tags: tags
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      ingress: {
        external: true
        targetPort: targetPort
        transport: 'auto'
        allowInsecure: false
      }
      activeRevisionsMode: 'Single'
    }
    template: {
      containers: [
        {
          name: appName
          image: image
          resources: {
            cpu: json('0.5')
            memory: '1.0Gi'
          }
          probes: [
            {
              type: 'Liveness'
              httpGet: {
                path: '/healthz'
                port: targetPort
              }
              initialDelaySeconds: 15
              periodSeconds: 10
            }
            {
              type: 'Readiness'
              httpGet: {
                path: '/healthz'
                port: targetPort
              }
              initialDelaySeconds: 5
              periodSeconds: 5
            }
          ]
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 10
        rules: [
          {
            name: 'http-rule'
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
}

output containerAppId string = app.id
output containerAppFqdn string = app.properties.configuration.ingress.fqdn
output principalId string = app.identity.principalId
```
