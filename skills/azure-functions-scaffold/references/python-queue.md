# Example: a Python queue trigger

File `host.json` (same as Node).

File `local.settings.json`:

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "python",
    "QUEUE_CONNECTION": "UseDevelopmentStorage=true"
  }
}
```

File `requirements.txt`:

```
azure-functions==2.4.0
```

This version needs Python 3.13 or later. For an app that must stay on an older supported Python, pin the newest 1.x version instead.

File `function_app.py`:

```python
import json
import logging

import azure.functions as func

app = func.FunctionApp()


@app.function_name(name="process_orders")
@app.queue_trigger(arg_name="msg", queue_name="orders", connection="QUEUE_CONNECTION")
def process_orders(msg: func.QueueMessage) -> None:
    raw = msg.get_body().decode("utf-8")
    logging.info("received message id=%s", msg.id)

    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        logging.error("message is not valid JSON, dropping")
        return

    order_id = payload.get("orderId")
    if not order_id:
        logging.error("missing orderId, dropping")
        return

    logging.info("processed order %s", order_id)
```

In Azure, use a managed identity instead of a connection string. Replace the `QUEUE_CONNECTION` setting with `QUEUE_CONNECTION__queueServiceUri` set to `https://<account>.queue.core.windows.net`.

Run locally (with Azurite for storage):

```bash
pip install -r requirements.txt
func start
```
