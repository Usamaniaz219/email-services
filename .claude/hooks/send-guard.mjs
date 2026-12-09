#!/usr/bin/env node

// PreToolUse guard for the Resend MCP server.
//
// Exit 0 lets the tool run; exit 2 blocks it and shows the message to Claude.
// Any other exit code would let the tool run, so every failure path below,
// including unexpected errors, exits 2: the guard fails closed.

import { createInterface } from 'readline';

const BLOCK = 2;

// Tools that can reach many people at once: never allowed in practice mode.
const ALWAYS_BLOCKED = new Set([
  'mcp__resend__send-broadcast',
  'mcp__resend__create-automation',
  'mcp__resend__send-inbox-draft',
  'mcp__resend__send-new-inbox-email',
]);

// Tools that send email: every recipient must be allowed.
const SEND_TOOLS = new Set([
  'mcp__resend__send-email',
  'mcp__resend__send-batch-emails',
]);

const RECIPIENT_FIELDS = new Set(['to', 'cc', 'bcc']);

function block(message) {
  console.error(`Blocked: ${message}`);
  process.exit(BLOCK);
}

async function readStdin() {
  const lines = [];
  const rl = createInterface({ input: process.stdin });
  for await (const line of rl) {
    lines.push(line);
  }
  return lines.join('\n');
}

// Collects every to/cc/bcc value anywhere in the input, so batch sends
// (a list of emails, each with its own recipients) are checked too.
function collectRecipients(value, found = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectRecipients(item, found);
  } else if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (RECIPIENT_FIELDS.has(key)) {
        addRecipients(child, found);
      } else {
        collectRecipients(child, found);
      }
    }
  }
  return found;
}

function addRecipients(value, found) {
  if (Array.isArray(value)) {
    for (const item of value) addRecipients(item, found);
  } else if (typeof value === 'string') {
    // One string can hold several addresses: "a@x.com, b@y.com" or "a@x.com; b@y.com".
    for (const part of value.split(/[,;]/)) {
      if (part.trim() !== '') found.push(part.trim());
    }
  } else if (value !== null && typeof value === 'object' && typeof value.email === 'string') {
    found.push(value.email.trim());
  } else {
    block(`unrecognized recipient value: ${JSON.stringify(value)}`);
  }
}

// Accepts a bare address only. "Name <a@b.com>" and anything else is rejected,
// so a display name can't hide a second address.
function normalize(address) {
  const lower = address.toLowerCase();
  return /^[^\s@<>"]+@[^\s@<>"]+$/.test(lower) ? lower : null;
}

async function main() {
  const { tool_name, tool_input } = JSON.parse(await readStdin());

  if (ALWAYS_BLOCKED.has(tool_name)) {
    block(`${tool_name} can send to multiple people and is not allowed in practice mode`);
  }

  if (!SEND_TOOLS.has(tool_name)) {
    process.exit(0);
  }

  const myEmail = (process.env.MY_EMAIL ?? '').trim().toLowerCase();
  if (!myEmail) {
    block('MY_EMAIL environment variable not set');
  }

  const recipients = collectRecipients(tool_input);
  if (recipients.length === 0) {
    block(`no recipients found in ${tool_name} input`);
  }

  for (const recipient of recipients) {
    const address = normalize(recipient);
    if (address === null) {
      block(`"${recipient}" is not a plain email address`);
    }
    if (!address.endsWith('@resend.dev') && address !== myEmail) {
      block(`Cannot send to ${recipient} (only @resend.dev and ${myEmail} allowed)`);
    }
  }

  process.exit(0);
}

main().catch((error) => {
  block(`guard error: ${error.message}`);
});
