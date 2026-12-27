# Example: the federated credential for Workload Identity

The manifests in [workload.md](workload.md) assume a federated credential already exists on the user-assigned managed identity, linking the `app/api` service account to the identity. Create it once with:

```bash
az identity federated-credential create \
  --name api-sa \
  --identity-name mi-api-prod \
  --resource-group rg-prod \
  --issuer <AKS-OIDC-ISSUER-URL> \
  --subject system:serviceaccount:app:api \
  --audience api://AzureADTokenExchange
```

Get the OIDC issuer URL once per cluster:

```bash
az aks show -g rg-prod -n <cluster> --query "oidcIssuerProfile.issuerUrl" -o tsv
```
