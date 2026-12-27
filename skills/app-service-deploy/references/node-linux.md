# Example: a Node.js app on Linux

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
