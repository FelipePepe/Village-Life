# SDD Office 🏢

> A generative agent simulation inspired by [Park et al. (2023)](https://arxiv.org/abs/2304.03442) — where SDD sub-agents (explore, spec, design, apply, verify…) live and work inside an interactive 8-bit office with a cafeteria, memory, planning, and reflection powered by LLMs.

## Overview

Each SDD agent has:
- 🧠 **Memory** — stores experiences and decisions in natural language
- 📋 **Planning** — decides what task to work on next
- 🪞 **Reflection** — synthesizes memories into higher-level insights
- 🗣️ **Social behavior** — agents converse in the cafeteria, hallways, and desks

## Stack

- **Frontend**: Next.js 15 + TypeScript + Tailwind CSS (8-bit pixel art office)
- **Backend**: Next.js API Routes + LLM integration (OpenAI / Ollama)
- **State**: Zustand for client, SQLite/JSON for agent memory

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Branch Strategy (Gitflow)

| Branch | Purpose |
|---|---|
| `main` | Stable production releases |
| `develop` | Integration branch — all features merge here |
| `feature/*` | Individual features (`feature/office-map`, `feature/agent-memory`) |
| `release/*` | Release preparation (`release/v1.0.0`) |
| `hotfix/*` | Urgent production fixes |

```
main ←── release/v* ←── develop ←── feature/*
  ↑                                      │
  └──────── hotfix/* ────────────────────┘
```

## Contributing

1. Branch off `develop`: `git checkout -b feature/my-feature develop`
2. Commit with conventional commits: `feat:`, `fix:`, `chore:`, `docs:`
3. Open PR targeting `develop`
4. After review, merge with `--no-ff`
