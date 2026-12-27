# Example: a Node.js HTTP trigger

File `host.json`:

```json
{
  "version": "2.0",
  "logging": {
    "applicationInsights": {
      "samplingSettings": {
        "isEnabled": true,
        "excludedTypes": "Request"
      }
    }
  },
  "extensionBundle": {
    "id": "Microsoft.Azure.Functions.ExtensionBundle",
    "version": "[4.*, 5.0.0)"
  }
}
```

File `local.settings.json` (add to `.gitignore`):

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "node"
  }
}
```

File `package.json`:

```json
{
  "name": "functions-app",
  "version": "1.0.0",
  "main": "src/functions/*.js",
  "scripts": {
    "start": "func start",
    "test": "node --test"
  },
  "dependencies": {
    "@azure/functions": "4.17.1"
  },
  "engines": {
    "node": ">=22"
  }
}
```

File `src/functions/OrderCreate.js`:

```javascript
const { app } = require('@azure/functions');

app.http('OrderCreate', {
  methods: ['POST'],
  authLevel: 'function',
  handler: async (request, context) => {
    context.log(`Processing ${request.method} ${request.url}`);

    let body;
    try {
      body = await request.json();
    } catch (err) {
      return { status: 400, jsonBody: { error: 'invalid JSON body' } };
    }

    if (!body.productId || !body.quantity) {
      return { status: 400, jsonBody: { error: 'productId and quantity are required' } };
    }

    const orderId = `ord_${Date.now()}`;
    context.log(`Created order ${orderId}`);

    return {
      status: 201,
      jsonBody: {
        orderId,
        productId: body.productId,
        quantity: body.quantity
      }
    };
  }
});
```

Run locally:

```bash
npm install
func start
```
