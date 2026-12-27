# Example: a storage account with secure defaults

```bicep
targetScope = 'resourceGroup'

@description('Storage account name. Must be 3 to 24 lowercase letters and numbers.')
@minLength(3)
@maxLength(24)
param storageName string

@description('Azure region.')
param location string = resourceGroup().location

var tags = {
  environment: 'prod'
  owner: 'platform'
  managedBy: 'bicep'
}

resource storage 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: storageName
  location: location
  tags: tags
  sku: {
    name: 'Standard_ZRS'
  }
  kind: 'StorageV2'
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    supportsHttpsTrafficOnly: true
    minimumTlsVersion: 'TLS1_2'
    publicNetworkAccess: 'Disabled'
    networkAcls: {
      defaultAction: 'Deny'
      bypass: 'AzureServices'
    }
    encryption: {
      services: {
        blob: {
          enabled: true
          keyType: 'Account'
        }
        file: {
          enabled: true
          keyType: 'Account'
        }
      }
      keySource: 'Microsoft.Storage'
      requireInfrastructureEncryption: true
    }
  }
}

output storageAccountId string = storage.id
output storageAccountName string = storage.name
```

Note: `publicNetworkAccess: 'Disabled'` means the account is reachable only through a Private Endpoint. Add one in a separate module or relax this property for dev environments.
