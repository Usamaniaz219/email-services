# Email Studio: an AI-run email marketing workspace

An email marketing studio run entirely by [Claude Code](https://claude.com/claude-code). Claude plans a launch campaign, writes the emails in a fixed brand voice, personalizes them for each customer group, and sends them to a **local practice mail server**, with layered rules and a hook that make it impossible to email a real person.

The business is fictional: Kettlebird Tea launching *The Steep Club*, a monthly tea subscription. All 24 leads use the reserved `@example.com` domain.

## What's in the studio

| Path | What it does |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Studio-wide rules: plain English, never email real people, ask before deleting. Imports the brand voice. |
| [`brand/voice.md`](brand/voice.md) | How Kettlebird Tea sounds, loaded into every session |
| [`leads/`](leads) | 24 practice leads in three groups, plus a folder-scoped `CLAUDE.md` that only allows `@example.com` addresses |
| [`.claude/rules/emails.md`](.claude/rules/emails.md) | Path-scoped rule for `campaigns/**/emails/*.md`: subject ≤ 50 chars, preview ≤ 90, `{{first_name}}` greeting, one main link, required footer |
| [`.claude/skills/personalize/`](.claude/skills/personalize/SKILL.md) | Custom skill that writes one version of every campaign email per lead group, in a forked context with read/write tools only |
| [`.claude/hooks/send-guard.mjs`](.claude/hooks/send-guard.mjs) | `PreToolUse` hook on every Resend MCP tool (see below) |
| [`.mcp.json`](.mcp.json) | Resend MCP server, pointed at `localhost:4000` by default; credentials come from environment variables |
| [`campaigns/steep-club-launch/`](campaigns/steep-club-launch) | The campaign plan, 4 launch emails, and 12 group-specific versions |
| [`notes/skills-i-chose.md`](notes/skills-i-chose.md) | Which published skills and plugins to trust, and why |

## Safety: how it avoids emailing real people

Several independent layers, so one mistake can't get through:

1. **Practice data.** Every lead is `@example.com`, a domain that can't receive mail, and the leads folder's own rules forbid adding real addresses.
2. **Practice server.** `.mcp.json` defaults `RESEND_BASE_URL` to a local Resend emulator, so nothing leaves the machine unless that's deliberately overridden.
3. **Send guard hook.** Before any Resend tool runs, [`send-guard.mjs`](.claude/hooks/send-guard.mjs):
   - always blocks broadcast, automation and inbox-send tools, which can reach many people at once
   - for `send-email` and `send-batch-emails`, finds every `to`, `cc` and `bcc` anywhere in the request (including each email in a batch), splits comma- or semicolon-separated lists, and allows only `@resend.dev` test addresses and your own address from `MY_EMAIL`, compared case-insensitively
   - rejects display-name forms like `Name <a@b.com>`, requests with no recipients, and sends when `MY_EMAIL` isn't set
   - **fails closed:** any unexpected error blocks the call, because Claude Code only treats exit code 2 as "block"

   Its 19 test cases run with `bash .claude/hooks/test-send-guard.sh`.

## Run it

Requires Node.js 22+ and Claude Code.

```bash
# Terminal 1: local practice mail server (Resend emulator)
npx emulate@0.12.3 start --service resend

# Terminal 2: the studio
export MY_EMAIL=you@example.com     # PowerShell: $env:MY_EMAIL = "you@example.com"
claude                              # approve the resend MCP server when asked
```

Then ask Claude, for example: *"Personalize the steep-club-launch emails for every group"* or *"Send email 01 for tea-curious to delivered@resend.dev."*

## Credits

Built while working through the **Email Studio Lab** Claude Code course. The brand, leads, campaign and emails are fictional practice material.
