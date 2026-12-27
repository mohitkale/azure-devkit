# Example: a Cosmos DB account

```bicep
targetScope = 'resourceGroup'

@description('Cosmos DB account name. Must be globally unique, lowercase.')
@minLength(3)
@maxLength(44)
param accountName string

@description('Primary Azure region.')
param location string = resourceGroup().location

@description('Secondary region for failover.')
param secondaryLocation string = 'northeurope'

var tags = {
  environment: 'prod'
  owner: 'platform'
  managedBy: 'bicep'
}

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2026-07-15' = {
  name: accountName
  location: location
  tags: tags
  kind: 'GlobalDocumentDB'
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    databaseAccountOfferType: 'Standard'
    consistencyPolicy: {
      defaultConsistencyLevel: 'Session'
    }
    locations: [
      {
        locationName: location
        failoverPriority: 0
        isZoneRedundant: true
      }
      {
        locationName: secondaryLocation
        failoverPriority: 1
        isZoneRedundant: true
      }
    ]
    enableAutomaticFailover: true
    enableMultipleWriteLocations: false
    disableLocalAuth: true
    publicNetworkAccess: 'Disabled'
    backupPolicy: {
      type: 'Continuous'
      continuousModeProperties: {
        tier: 'Continuous7Days'
      }
    }
    minimalTlsVersion: 'Tls12'
  }
}

output cosmosAccountId string = cosmos.id
output cosmosEndpoint string = cosmos.properties.documentEndpoint
```
