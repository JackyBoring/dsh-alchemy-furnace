# Alchemy Furnace

A session-bound tab in DSH that visualizes multi-agent collaboration for the current conversation. Zero configuration after install.

## Features

- Equal-height role cards with live activity bar (RUN/STALL/ENDED/IDLE), context trend, current task, and an Agent details drawer.
- Requirement-level Timeline filtering (active only / done only / all); nodes inside a requirement are never filtered, with real `done/total` progress.
- Terminal-style append-only activity log with keyword filter and an unread-rows hint.
- Collapsible flex-agent rail and stage duration with a persistent bottleneck chip, `SYS // TELEMETRY`, host-following light/dark blue theme, motion switch, dim mode.
- Read-only: no fake intervention controls.

## Install and uninstall

In DSH, open **Plugins → Add plugin** and enter `dsh-alchemy-furnace`. No manual setup:

- The six role skills are embedded in the package and auto-registered on load.
- `~/.dsh/AGENTS.md` is created if absent, or merged idempotently inside `<!-- alchemy-furnace:begin/end -->` markers if it already exists (add `<!-- alchemy-furnace:disabled -->` to opt out).

Uninstall removes only the tab, styles and subscriptions; no data is deleted. Requires DSH `^0.4.0-rc.2`.
