import { makeEmailSender } from "@a2zb/node/email";
import type { MessageRequest } from "@a2zb/features/notifications";
import type { Channel } from "@/server/domain/notifications/messaging/types";

function getEmailConfig() {
  const host = process.env.EMAIL_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!host || !user || !pass) {
    throw new Error("Email config missing");
  }

  return {
    host,
    user,
    pass,
    from: `SoftwareHouse <${user}>`,
  };
}

// config is read on first send, not at import — a missing config fails the
// send (caught upstream), instead of crashing every module that imports this
const send = makeEmailSender(getEmailConfig);

export async function sendEmail({ to, subject, text, html }: MessageRequest<Channel>) {
  await send({ to, subject, text, html });
}
