# Md to Web 🏺

**Transform your markdown narratives into sophisticated web experiences.**

`md-to-web` is a high-end deployment platform designed for those who value both technical simplicity and aesthetic excellence. Inspired by the nocturnal sophistication of premium lounges, it provides a bridge between raw Markdown writing and a polished, glassmorphic digital presence.

---

## 🌙 The Vision

Writing shouldn't just be about characters; it should be about atmosphere. `md-to-web` is built for authors who want their technical or personal narratives to live in an environment that feels expensive, tactile, and fluid.

## ✨ Key Features

- **🚀 Terminal Uplink (CLI)**: Deploy directly from your local environment with our dedicated CLI.
- **🎨 Sophisticated UI**: A nocturnal, glassmorphic design system using a terracotta/clay palette.
- **🧘 Zen Editor**: A distraction-free web editor designed for flow.
- **🏷️ Intelligent Titles**: Optional explicit titles with an automated fallback system that extracts metadata from your content.
- **🔐 Device-Flow Auth**: Securely link your terminal to your web identity via a seamless browser-based handshake.
- **⚡ Performance First**: Powered by Biome for instant linting/formatting and Next.js 16 for a bleeding-edge frontend experience.

## 🛠️ Tech Stack

Engineered with a focus on **Clean Architecture** and **Type Safety**:

- **Frontend**: [Next.js 16](https://nextjs.org/) (App Router, React 19)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with a custom Earth-tone Design System.
- **Backend**: [ElysiaJS](https://elysiajs.com/) (End-to-end type safety via Eden Fetch).
- **Persistence**: [Prisma](https://www.prisma.io/) with SQLite.
- **Quality Control**: [Biome](https://biomejs.dev/) (neostandard configuration).
- **Auth**: [Better-Auth](https://better-auth.com/).

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (Mandatory for our runtime and package management).

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Dardo/md-to-web.git
   cd md-to-web
   ```

2. **Install dependencies**:
   ```bash
   bun install
   ```

3. **Setup Database**:
   ```bash
   bunx prisma db push
   ```

4. **Launch the platform**:
   ```bash
   bun dev
   ```

### Using the CLI

To deploy from your terminal, first link your local binary:

```bash
# From the root of the project
bun link
```

Now you can deploy narratives:

```bash
# Interactive deployment
md-to-web deploy my-story.md

# Deploy with an explicit title
md-to-web deploy readme.md -t "Project Manifesto"
```

## 📐 Design Philosophy

Our design system, detailed in `DESIGN.md`, follows a nocturnal aesthetic. It uses high-contrast typography (**Outfit**) against deep surfaces (#0A0A0A) with clay-toned accents. This ensures maximum legibility and battery efficiency on OLED devices while maintaining a premium "hospitality" feel.

## 💎 Quality Standards

This project follows the **neostandard** approach:
- No semicolons.
- Single quotes for strings.
- 2-space indentation.
- Automated import sorting.

To ensure your code meets these standards:
```bash
bun run check  # Format, lint, and fix in one go
```

---

Built with passion and a focus on **Solid Foundations**.
**Md to Web** — *Where your markdown goes to get dressed.*
