import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { EMAIL_RE } from "./email";
import { checkEmailDomain } from "./email.server";

export const checkEmail = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().max(254).regex(EMAIL_RE) }).parse(d))
  .handler(async ({ data }) => checkEmailDomain(data.email));
