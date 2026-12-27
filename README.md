# Pi WebUI Demo

A static demo of a Pi WebUI chat interface: a session sidebar with search, a message thread with tool-call traces and code blocks, and a working composer.

Live demo: https://yuzu-muse.github.io/spaces/pi-webui-demo/

More demos: https://yuzu-muse.github.io/

## About this demo

The real interface is coupled to a local backend that runs the agent, streams responses, and persists sessions. This repository is a faithful static mock with placeholder data, built for public demonstration. It has no backend, no accounts, and no real conversations. Sending a message appends a canned reply, and switching sessions shows other placeholder threads.

## Stack

React, Vite, Tailwind CSS, and shadcn/ui components with Lucide icons. Built and deployed with Bun and GitHub Actions to GitHub Pages.

## Development

```sh
bun install
bun run dev
bun run build
```
