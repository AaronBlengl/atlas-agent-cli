# 🚀 Atlas Agent CLI (`atlas`)

[![npm version](https://img.shields.io/npm/v/atlas-agent-cli.svg)](https://www.npmjs.com/package/atlas-agent-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js CI](https://github.com/atlascloud-ai/atlas-agent-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/atlascloud-ai/atlas-agent-cli/actions/workflows/ci.yml)
[![Cross-Platform](https://img.shields.io/badge/OS-Linux%20%7C%20macOS%20%7C%20Windows-blue)](https://nodejs.org)

**Atlas Agent CLI** (`atlas`) is a cross-platform, autonomous terminal coding agent powered by the **AtlasCloud.ai API**. Built with **Domain-Driven Design (DDD)** principles, it provides full feature parity with modern agentic CLI tools—including background subagents, workspace memory (`ATLAS.md`), Model Context Protocol (MCP) server support, interactive permission modes (`ASK`, `AUTO`, `PLAN`), budget safeguards, loop detection, and cybersecurity boundary guards.

---

## ✨ Features

- 💻 **Cross-Platform CLI**: Runs natively on **Linux**, **macOS**, and **Windows** (PowerShell / Bash).
- 🧠 **Workspace Memory (`ATLAS.md`)**: Auto-discovers project guidelines, conventions, and context from `ATLAS.md` or `CLAUDE.md`.
- 🛡️ **Interactive Permission Modes**: Switch between `ASK` (prompt before actions), `AUTO` (auto-approve), and `PLAN` (read-only mode) instantly using `Shift+Tab`.
- 💰 **Budget Guard & Cost Tracking**: Set strict USD budget limits (`--max-cost` or `/budget`) to prevent unexpected token expenses.
- 🔄 **Loop & Rabbit-Hole Detection**: Automatically detects repeated tool call loops or errors and offers step-by-step `/rewind` rollbacks.
- 🔍 **Full-Text Session Search & Resume**: Search past chat histories by keywords or modified filenames using `/resume <query>`.
- 🔐 **Cybersecurity & Privacy Boundaries**:
  - Excludes sensitive files (`.env`, `id_rsa`, `.pem`, `credentials`) from unauthorized reading.
  - Redacts API keys, tokens, and passwords from logs using `[REDACTED_SECRET]`.
  - Neutralizes prompt injection and command poisoning attempts via XML output boundaries.
- 🤖 **Background Subagents (`invoke_subagent`)**: Delegate sub-tasks to asynchronous background agents without blocking your interactive REPL.
- 🎨 **Terminal Theme Engine (`/theme`)**: Choose between visual palettes (`atlas`, `dark`, `cyberpunk`, `monochrome`) and enjoy syntax-highlighted code blocks.
- 🏗️ **Domain-Driven Architecture**: Powered by a decoupled `SessionAggregate`, `DomainEventBus`, `CostUsd` Value Objects, `ISessionRepository`, `ToolRegistryService`, and `AuditLogService`.

---

## 📦 Installation & Quickstart

### Run instantly with `npx`

```bash
npx atlas-agent-cli
```

### Or install globally via `npm`

```bash
npm install -g atlas-agent-cli
atlas
```

---

## 🔑 Configuration & API Key

Set your AtlasCloud API Key in your environment:

```bash
export ATLAS_API_KEY="your_atlascloud_api_key_here"
atlas
```

Or pass it once to store it permanently in `~/.atlascode/config.json`:

```bash
atlas --api-key your_atlascloud_api_key_here
```

---

## 🎮 Interactive Slash Commands

Inside the REPL, type `/` to access auto-completed slash commands:

| Command | Description |
| :--- | :--- |
| `/help` | Show available slash commands |
| `/models` | Fetch and list live AtlasCloud models or switch active model |
| `/theme [name]` | Switch UI theme (`atlas`, `dark`, `cyberpunk`, `monochrome`) |
| `/budget [usd]` | View or set session budget limit (e.g. `/budget 2.50`) |
| `/tasks` | List running & background subagent tasks |
| `/rewind [step]` | Rollback file changes & chat history to a previous step |
| `/resume [query]` | Search & resume past conversation sessions by keyword |
| `/doctor` | Run health check (API, MCP servers, registered tools, skills) |
| `/cost` | Display session token usage and estimated cost stats |
| `/compact` | Compact & summarize current conversation context |
| `/clear` | Clear current conversation history |
| `/init` | Run interactive setup wizard and generate `ATLAS.md` |
| `/config` | Display active CLI configuration |
| `/exit` | Exit the interactive CLI session |

---

## 🏗️ Domain-Driven Architecture (DDD)

```
src/
├── agent/             # Core LLM streaming loop & client
├── commands/          # Slash command handlers
├── context/           # Guard, memory, session, snapshot & task management
├── domain/            # Domain Driven Design Layer
│   ├── events.ts      # Typed Domain Event Bus
│   ├── values.ts      # Value Objects (CostUsd, StepIndex, WorkspacePath)
│   ├── session_aggregate.ts # Session Aggregate Root
│   ├── repository.ts  # SessionRepository Abstraction
│   └── services/      # ToolRegistryService & AuditLogService
├── mcp/               # Model Context Protocol (MCP) client
├── skills/            # Skill loader & executor
├── tools/             # File, shell, git, and subagent tool definitions
├── ui/                # REPL interface, formatters, and Theme Engine
└── utils/             # Secret masking, security boundaries, injection guards
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the Repository
2. Create your Feature Branch (`git checkout -b feature/amazing-feature`)
3. Run tests and verify the build (`npm test && npm run build`)
4. Commit your changes (`git commit -m 'Add amazing feature'`)
5. Push to the Branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See [`LICENSE`](./LICENSE) for details.
