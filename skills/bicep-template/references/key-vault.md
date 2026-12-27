# Example: a key vault

```bicep
targetScope = 'resourceGroup'

@description('Key Vault name. Must be globally unique.')
@minLength(3)
@maxLength(24)
param vaultName string

@description('Azure region.')
param location string = resourceGroup().location

@description('Tenant id for RBAC authentication.')
param tenantId string = subscription().tenantId

var tags = {
  environment: 'prod'
  owner: 'platform'
  managedBy: 'bicep'
}

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' = {
  name: vaultName
  location: location
  tags: tags
  properties: {
    tenantId: tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled'
    networkAcls: {
      defaultAction: 'Deny'
      bypass: 'AzureServices'
    }
  }
}

output keyVaultId string = vault.id
output keyVaultUri string = vault.properties.vaultUri
```

Note: `enablePurgeProtection: true` is irreversible once set. The vault cannot be force-deleted until the retention period elapses. Keep this property on for production. For a short-lived dev or test vault, leave the property out. Azure does not accept `false`. `enableSoftDelete: true` is always on and cannot be disabled.
