# Changelog

All notable changes to this plugin are documented here.

The format is based on Keep a Changelog, and this plugin uses semantic versioning.

## [1.3.0] - 2026-12-27

### Added

- The skills follow the open Agent Skills format, so Codex, Cursor, and other agents can load them. They have not been tested inside those agents. Install them with `npx skills add mohitkale/azure-devkit`.
- A portable `plugin.json` in the root folder, next to the Claude Code one.
- `tests/skills.js` checks that each skill uses only open format fields, has no text that only works in Claude Code, and holds every file it needs.
- The README says which protections are automatic, and in which agent.

### Changed

- `functions-scaffold` is now `azure-functions-scaffold`, because some agents show only the name. `/azure-devkit:functions-scaffold` still works and starts the renamed skill.
- Each skill holds its own files. The built-in role list moved into `rbac-azure-audit`.
- Long examples moved to `references/`, and the Container Apps Bicep file to `assets/container-app.bicep`, so the agent reads only what it needs.

## [1.2.0] - 2026-12-27

### Added

- `/azure-devkit:container-apps-deploy` prepares an Azure Container Apps deployment: a Bicep file with health checks, scaling, and registry access without passwords, plus the commands to deploy, check, and roll back. You run every command that changes Azure.

## [1.1.1] - 2026-12-27

### Fixed

- Bicep templates use current stable API versions. The Container App example only turns on zone redundancy when it has a subnet, because Azure requires one.
- Key Vault advice no longer suggests setting `enablePurgeProtection` to `false`, which Azure does not accept.
- Functions examples use supported runtimes and packages. Python uses the decorator model, C# uses .NET 10 on the isolated worker, and new apps use the Flex Consumption plan.
- App Service examples no longer use end-of-support runtimes. They use the `PORT` that Azure provides, because `WEBSITES_PORT` only works for custom containers.
- The RBAC audit looks for Owner roles left over from classic administrators, which Azure has retired.
- The role reference no longer lists roles that do not exist, and corrects what `Reader`, `Key Vault Administrator`, and `Cosmos DB Account Reader Role` can do.
- AKS guidance covers Gateway API and the end of support for managed NGINX.

### Changed

- The README has shorter install steps and a way to try the plugin without installing it.
- Added content tests, and removed an outdated screenshot of the Docker test.

## [1.1.0] - 2026-07-28

### Changed

- Removed personal email addresses from distributed plugin metadata, privacy information, and license notice.
- Added a Marketplace catalog so GitHub users can install Azure DevKit through Claude Code's supported marketplace flow.
- Reworked the README as a user-focused product guide with Windows and macOS installation paths, safety boundaries, and test evidence.
- Made AKS credential retrieval permission-gated and removed the kubeconfig overwrite instruction from automatic diagnostic permissions.
- Added post-tool hook tests and a Docker Desktop test command that makes no Azure calls.

### Fixed

- Full audit examples no longer claim last-use or credential-age findings that the command does not collect.

## [1.0.1] - 2026-04-19

### Added

- `PRIVACY.md` with data-handling disclosure for marketplace submission (Claude Code, local hooks, GitHub hosting, Anthropic product terms).

## [1.0.0] - 2026-04-18

### Added

- Initial release.
- Skill `az-debug`: diagnose AKS, App Service, and Functions failures.
- Skill `bicep-template`: generate idiomatic Bicep for common Azure resources.
- Skill `rbac-azure-audit`: audit Azure role assignments for broad permissions.
- Skill `aks-manifest`: generate AKS-tailored Kubernetes manifests.
- Skill `app-service-deploy`: scaffold App Service deployment configuration.
- Skill `functions-scaffold`: scaffold Azure Functions projects.
- Agent `azure-forensics`: specialized Azure failure diagnosis.
- Agent `bicep-author`: specialized Bicep template writer.
- Command `doctor`: real toolchain check. Reports az CLI version, active subscription and tenant, Bicep CLI version, and Functions Core Tools version.
- Hook `session-start`: Node.js detector that inspects cwd for `.bicep` files, Functions `host.json` + `local.settings.json`, `web.config`, `azure-pipelines.yml`, or `.azure/`. Injects a one-line context note so Claude knows which skills apply.
- Command `whoami`: read-only identity report. Shows signed-in user, active subscription and tenant, and all accessible subscriptions.
- Hook `post-tool-use`: PostToolUse hook that reacts to `az deployment group create`, `az webapp/aks/functionapp create`, `az role assignment create/delete`, and similar state-changing commands with a short follow-up note.
- Tests: `tests/run.js` with fixture directories that invoke the SessionStart hook against synthetic cwds and assert expected output.
- CI: `.github/workflows/validate.yml` runs required-file checks, plugin.json parse, skill/agent/command frontmatter, hook script syntax, em-dash scan, and the hook fixture tests on every push and PR.
- Reference file `reference/built-in-roles.md`: tiered catalog of Azure built-in roles (Owner, Contributor, User Access Administrator, workload-specific ones like AcrPull, Storage Blob Data Contributor, Key Vault Administrator) with risk ratings, common misuses, and narrower alternatives. Read by `rbac-azure-audit` on-demand only.
- Command `full-audit`: opt-in workflow command that chains doctor, whoami, and rbac-azure-audit into one combined report. Read-only.
