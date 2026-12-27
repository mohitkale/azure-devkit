# Azure DevKit for Claude Code

Azure DevKit gives Claude Code a practical Azure operating model: build safer infrastructure, investigate a production symptom, and review access without turning every request into a cloud-changing action. It is designed for individual developers, platform teams, and reviewers who need clear next steps across Bicep, AKS, Container Apps, App Service, Azure Functions, and RBAC.

It is a **Claude Code plugin**. It is not an Azure credential manager, an Azure Portal replacement, or a plugin for the Claude web/desktop chat app.

![Azure DevKit workflow](docs/images/azure-devkit-workflow.svg)

## Why install it

- Start an incident with a focused diagnostic path for AKS, App Service, or Functions.
- Generate Bicep and Kubernetes manifests that begin with secure, Azure-aware defaults.
- Review broad RBAC assignments before they become a production risk.
- Prepare deployment configuration for App Service and Azure Functions without exposing secret values in the conversation.
- Get a brief Azure-aware note when Claude Code opens a Bicep, Functions, App Service, Azure Pipelines, or `azd` project.

## What you get

| Need | Azure DevKit capability | Typical outcome |
|---|---|---|
| A web app is failing | `az-debug` and the `azure-forensics` agent | Root cause, evidence, safe fix, and verification command |
| A new workload needs infrastructure | `bicep-template` and `bicep-author` | Parameterized Bicep with pinned API versions and a `what-if` handoff |
| AKS needs deployment YAML | `aks-manifest` | Workload Identity, Key Vault CSI, Gateway API or AGIC, probes, and resource limits |
| A container needs a home in Azure | `container-apps-deploy` | Bicep with health checks, scaling, and registry access without passwords, plus deploy and rollback commands |
| Access needs review | `rbac-azure-audit` and `full-audit` | Severity-ranked broad-role findings and least-privilege alternatives |
| A project needs a deployment baseline | `app-service-deploy` or `functions-scaffold` | Runtime-appropriate files and local verification steps |

## Install

You need [Claude Code](https://code.claude.com/docs/en/setup). Inside a Claude Code session, run:

```text
/plugin marketplace add mohitkale/azure-devkit
/plugin install azure-devkit@azure-devkit
/reload-plugins
```

Then try it. This only checks your local tools and Azure sign-in:

```text
/azure-devkit:doctor
```

To update later, run `/plugin marketplace update azure-devkit`, then `/reload-plugins`.

If you want several of my plugins, add the shared marketplace once instead: `/plugin marketplace add mohitkale/claude-plugins`, then `/plugin install azure-devkit@mohitkale-plugins`.

On Windows, install `az`, `kubectl`, and Functions Core Tools in the same environment where Claude Code runs, so that they share one PATH and one Azure sign-in.

### Try it without installing

Download the source and load it for one session. This works the same on macOS, Linux, and Windows:

1. Download [the latest source as a ZIP](https://github.com/mohitkale/azure-devkit/archive/refs/heads/main.zip) and extract it.
2. Start Claude Code with the extracted folder:

```bash
claude --plugin-dir ./azure-devkit-main
```

If you cloned the repository, run `claude --plugin-dir .` from its root. Only load plugin code from a source you trust.

## Your first five minutes

```text
/azure-devkit:doctor
/azure-devkit:whoami
/azure-devkit:bicep-template app-service api-prod eastus
/azure-devkit:container-apps-deploy orders-api
/azure-devkit:rbac-azure-audit
/azure-devkit:az-debug webapp api-prod rg-prod
```

The plugin tells Claude when it needs a resource name, resource group, runtime, or other information instead of guessing.

## Safety built in

Azure DevKit is intentionally advisory-first.

- Azure deletes, stops, role changes, secret writes, and deployments require explicit approval. Bicep work ends at validation or `what-if`.
- Diagnostic commands are read-only. AKS credential retrieval is never auto-approved because it changes local kubeconfig.
- It does not print Key Vault secret values, App Service setting values, Function setting values, or other secret-bearing output.
- The full RBAC audit does not claim Entra sign-in history, credential age, PIM eligibility, or other data it did not query.
- Hooks run locally. The session hook checks only Azure project markers in the working directory; it sends no telemetry to a plugin-operated service.

## How the plugin behaves

![Session and diagnostic process](docs/images/claude-process.svg)

| Command | Use it when | Cloud effect |
|---|---|---|
| `doctor` | You want to check local Azure tooling | Read-only local checks |
| `whoami` | You need to confirm subscription and identity | Read-only Azure queries |
| `full-audit` | You explicitly want environment, identity, and RBAC review | Read-only Azure queries |
| `az-debug` | AKS, App Service, or Functions has a known symptom | Read-only until you approve a change |
| `bicep-template` | You need a reusable Azure resource template | Writes only project files after announcing them |
| `rbac-azure-audit` | You need to find overly broad access | Read-only Azure queries |
| `aks-manifest` | You need AKS-specific workload YAML | Writes only project files after announcing them |
| `app-service-deploy` | You need App Service startup/deploy configuration | Writes only project files after announcing them |
| `container-apps-deploy` | You want to run a container in Azure Container Apps | Writes only project files, and reads logs when you ask about a failure |
| `functions-scaffold` | You need a Functions starter or trigger | Writes only project files after announcing them |

## Requirements

- Claude Code 2.1.114 or newer is recommended.
- A current Node.js version enables the two optional local hooks. The commands and skills still work without it.
- Azure CLI and an `az login` are needed only for live Azure diagnostics or audit queries.
- `kubectl` is needed for pod-level AKS diagnosis; Azure Functions Core Tools v4 is needed to run generated Functions locally.

## Run the tests

The tests need Node.js and nothing else. They do not sign in to Azure or call it:

```bash
node tests/run.js
node tests/content.js
claude plugin validate .
```

To run them in a container instead:

```bash
docker run --rm -v "$PWD:/plugin:ro" -w /plugin node:24-alpine sh tests/docker-test.sh
```

In PowerShell, use `"${PWD}:/plugin:ro"` for the volume.

## Release and updates

Every published release should bump `version` in both `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`, update `CHANGELOG.md`, then pass the tests and the Claude validation check. Create and push an annotated `v<version>` tag only after the GitHub release branch is reviewed and merged. Users refresh the marketplace with `/plugin marketplace update` and then update the installed plugin from `/plugin`.

## Privacy and limits

See [PRIVACY.md](PRIVACY.md) for the local-data statement. This plugin works with Azure resource configuration and command output available to the signed-in user; it does not replace Microsoft security reviews, change control, or incident response procedures.

## License

MIT. See [LICENSE](LICENSE).
