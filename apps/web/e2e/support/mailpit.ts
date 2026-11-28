import { expect } from "@playwright/test";

import { requireLocalUrl } from "./environment.ts";

/**
 * Reads the sign-in emails the API delivered through its existing `mailpit` provider (S38). The code
 * reaches a test only here, through Mailpit's HTTP API (`GET /api/v1/search` and
 * `GET /api/v1/message/{ID}`, v1.33.0); the API exposes no code through any endpoint, flag, or log.
 *
 * The co-host invitation (F12; L17.3) arrives through the same provider, so its acceptance link is read here too:
 * it is the only way a test can follow the emailed link a person receives, and the token inside it is single-use.
 */

const CODE_PATTERN = /Código de acceso a InvitaMe: (\d{6})/;
/** The acceptance link the co-host invitation carries, as the API's own message builds it (L17.3). */
const COLLABORATOR_LINK_PATTERN =
  /https?:\/\/[^\s"'<>]+\/colaboraciones\/aceptar\?token=[A-Za-z0-9_-]{22}/;
/** The API answers before delivery (S24), so a message can arrive shortly after the page updates. */
const DELIVERY_TIMEOUT_MS = 15_000;

interface MailpitAddress {
  Address: string;
}

interface MailpitSummary {
  ID: string;
  To: MailpitAddress[];
}

interface MailpitMessage {
  ID: string;
  To: MailpitAddress[];
  Subject: string;
  Text: string;
}

export interface SignInEmail {
  recipients: string[];
  subject: string;
  code: string;
}

async function getJson<T>(path: string): Promise<T> {
  const url = new URL(path, requireLocalUrl("E2E_MAILPIT_URL"));
  const response = await fetch(url);

  if (!response.ok) {
    // The path only: the query names a test address.
    throw new Error(`Mailpit answered ${response.status} for ${url.pathname}.`);
  }

  return (await response.json()) as T;
}

/** Every message whose recipients include `email` exactly, oldest first. */
async function messagesTo(email: string): Promise<MailpitSummary[]> {
  const query = new URLSearchParams({ query: `to:"${email}"` });
  const result = await getJson<{ messages: MailpitSummary[] }>(`/api/v1/search?${query}`);
  return result.messages
    .filter((message) => message.To.some((to) => to.Address === email))
    .reverse();
}

async function readSignInEmail(id: string): Promise<SignInEmail> {
  const message = await getJson<MailpitMessage>(`/api/v1/message/${encodeURIComponent(id)}`);
  const code = CODE_PATTERN.exec(message.Text)?.[1];

  if (!code) {
    throw new Error("The message carries no sign-in code.");
  }

  return {
    recipients: message.To.map((to) => to.Address),
    subject: message.Subject,
    code,
  };
}

/**
 * Waits until exactly `count` messages addressed to `email` exist and returns them, oldest first.
 * Each test uses its own address, so no other test can add a message here.
 */
export async function waitForSignInEmails(email: string, count = 1): Promise<SignInEmail[]> {
  await expect
    .poll(async () => (await messagesTo(email)).length, {
      message: `sign-in emails delivered to the test address`,
      timeout: DELIVERY_TIMEOUT_MS,
    })
    .toBe(count);

  return Promise.all((await messagesTo(email)).map((message) => readSignInEmail(message.ID)));
}

/** The code of the one sign-in email delivered to `email`. */
export async function receiveSignInCode(email: string): Promise<string> {
  const [message] = await waitForSignInEmails(email);
  if (!message) {
    throw new Error("No sign-in email arrived.");
  }
  return message.code;
}

/** The full body of every message addressed to `email`, oldest first, from the list the search answered. */
async function readMessages(email: string): Promise<MailpitMessage[]> {
  const summaries = await messagesTo(email);

  return Promise.all(
    summaries.map((summary) =>
      getJson<MailpitMessage>(`/api/v1/message/${encodeURIComponent(summary.ID)}`),
    ),
  );
}

/**
 * The newest sign-in code delivered to `email`, whatever else the same address received first. A co-host's inbox holds
 * the invitation that was sent to them before the code they asked for, so `receiveSignInCode`'s "exactly one message"
 * rule would not answer; this reads the newest code instead and never assumes the mailbox holds one kind of message.
 */
export async function receiveLatestSignInCode(email: string): Promise<string> {
  const newestCode = async (): Promise<string> => {
    const codes = (await readMessages(email))
      .map((message) => CODE_PATTERN.exec(message.Text)?.[1])
      .filter((code): code is string => code !== undefined);

    return codes.at(-1) ?? "";
  };

  await expect
    .poll(newestCode, {
      message: `sign-in email delivered to the test address`,
      timeout: DELIVERY_TIMEOUT_MS,
    })
    .toMatch(/^\d{6}$/u);

  return newestCode();
}

/**
 * The acceptance link of the co-host invitation sent to `email` (F12; L17.3): the one the recipient is expected to
 * follow, read from the message's own text so nothing builds the address by hand.
 */
export async function receiveCollaboratorInvitationLink(email: string): Promise<string> {
  const newestLink = async (): Promise<string> => {
    const links = (await readMessages(email))
      .map((message) => COLLABORATOR_LINK_PATTERN.exec(message.Text)?.[0])
      .filter((link): link is string => link !== undefined);

    return links.at(-1) ?? "";
  };

  await expect
    .poll(newestLink, {
      message: `co-host invitation delivered to the test address`,
      timeout: DELIVERY_TIMEOUT_MS,
    })
    .not.toBe("");

  return newestLink();
}
