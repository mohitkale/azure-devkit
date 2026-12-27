---
name: aks-manifest
description: Generate AKS-tailored Kubernetes manifests that use Azure Workload Identity, the Azure Key Vault CSI secret driver, and Gateway API or Application Gateway Ingress. Use when the user asks for AKS-specific YAML, asks to wire a pod to Key Vault, or asks to expose a workload with Gateway API or AGIC.
license: MIT
allowed-tools: Read Write Edit Glob
---

# Generate AKS manifests

Write Kubernetes manifests that use AKS-specific integrations: Azure Workload Identity, CSI secret driver, and Gateway API or Application Gateway Ingress (AGIC).

## Inputs

The user describes the workload and its Azure integrations. Examples:

- `a Node app that reads DB password from Key Vault kv-prod, exposed via AGIC at api.contoso.com`
- `a Python worker that reads a storage account connection string from Key Vault`
- `a Deployment with 3 replicas that calls Cosmos DB using Workload Identity`

If the description is vague, ask for:

- Azure tenant id.
- Managed identity client id (for Workload Identity).
- Key Vault name (if CSI secret provider is needed).
- Hostname and TLS setup, and which ingress the cluster uses.

## Workflow

1. Confirm the required inputs are available. If not, ask before generating.
2. Decide the file path. Default: `aks/` or `manifests/` if either exists, otherwise the project root.
3. Generate one YAML file per kind, or a single bundled file with `---` separators if the user prefers.
4. Write ServiceAccount and SecretProviderClass first, then Deployment, then Service, then Ingress, then PodDisruptionBudget. The order matters because a Deployment that references a missing ServiceAccount will not start.
5. Announce each file before writing it.
6. After writing, show the apply and verify commands listed below.

## Required characteristics

1. **Labels**: `app.kubernetes.io/name` and `app.kubernetes.io/instance` on every resource.
2. **Resource requests and limits**: set on every container.
3. **Probes**: `readinessProbe` and `livenessProbe` for HTTP workloads.
4. **Security context**: `runAsNonRoot: true`, specific `runAsUser`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true` where the app allows it, `capabilities.drop: ["ALL"]`.
5. **Image tag**: pinned to a version, never `latest`.
6. **API versions**: `apps/v1`, `networking.k8s.io/v1`, `secrets-store.csi.x-k8s.io/v1`.
7. **Workload Identity**: service account has `azure.workload.identity/client-id` annotation; pod template has `azure.workload.identity/use: "true"` label and `serviceAccountName` set.

## Choose the ingress

AKS treats Gateway API as the long-term standard for ingress.

- **New setup**: use the application routing add-on with Gateway API. An owner turns it on with `az aks update -g <rg> -n <cluster> --enable-gateway-api --enable-app-routing-istio`.
- **The cluster needs Azure's own load balancer or web application firewall**: use Application Gateway for Containers, which supports Gateway API and Ingress.
- **The cluster already uses AGIC**: keep the Ingress, and tell the user that Microsoft suggests Application Gateway for Containers as the next step.
- **The cluster uses managed NGINX**: do not add new workloads to it. AKS support for it ended in November 2026.

To use Gateway API, write the same Deployment, Service, and ServiceAccount as in [references/workload.md](references/workload.md), and replace the Ingress with this:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: api
  namespace: app
spec:
  gatewayClassName: approuting-istio
  listeners:
    - name: https
      protocol: HTTPS
      port: 443
      hostname: api.contoso.com
      tls:
        mode: Terminate
        certificateRefs:
          - name: api-tls
      allowedRoutes:
        namespaces:
          from: Same
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: api
  namespace: app
spec:
  parentRefs:
    - name: api
  hostnames:
    - api.contoso.com
  rules:
    - backendRefs:
        - name: api
          port: 80
```

## AGIC prerequisite

AGIC requires the AKS add-on to be enabled. If the user has not confirmed it, show them:

```bash
az aks show -g <rg> -n <cluster> --query "addonProfiles.ingressApplicationGateway.enabled" -o tsv
```

If the output is not `true`, direct them to enable it:

```bash
az aks enable-addons -g <rg> -n <cluster> --addons ingress-appgw --appgw-name <appgw-name>
```

The add-on installs an `IngressClass` named `azure-application-gateway`. Reference it from the Ingress with `spec.ingressClassName: azure-application-gateway`. The legacy annotation `kubernetes.io/ingress.class: azure/application-gateway` is still accepted but is deprecated.

If the user chose AGIC, generate the Ingress and note the prerequisite clearly in the output.

## Examples

Read only the file you need, and follow it closely.

| File | Read it for |
| --- | --- |
| [references/workload.md](references/workload.md) | Every manifest for one app, from the ServiceAccount to the Ingress |
| [references/federated-credential.md](references/federated-credential.md) | The one-time setup that links the ServiceAccount to an Azure identity |

## AGIC with a hostname redirect

To redirect `www.contoso.com` to `contoso.com`, use two Ingress objects, not path rules. The second sets `appgw.ingress.kubernetes.io/ssl-redirect` and points at the canonical host.

## Apply and verify

```bash
kubectl apply -f aks/
kubectl rollout status deployment/api -n app
kubectl get pods -l app.kubernetes.io/name=api -n app
kubectl get ingress -n app
```

For CSI verification:

```bash
kubectl exec -n app deploy/api -- ls /mnt/secrets
kubectl get secret api-secrets -n app
```

Do not cat the secret file or print its values.

## Do not

- Do not use AAD Pod Identity (`aadpodidbinding`). It is deprecated. Use Workload Identity.
- Do not embed client secrets or connection strings in ConfigMaps, env vars, or image layers. Route all secrets through Key Vault CSI or a Secret backed by an external operator.
- Do not set `useVMManagedIdentity: "true"` on the SecretProviderClass. That uses the node pool kubelet identity, which is a shared privilege. Use `clientID` with a dedicated user-assigned identity instead.
- Do not use `image: <name>:latest` or omit the tag.
- Do not omit resource limits. An AGIC backend without limits can starve the node on burst.
