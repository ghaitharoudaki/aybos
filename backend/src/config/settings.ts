// Settings that differ per computer. They come from the .env file, and the server refuses to start
// when one is missing or unsafe.

import { z } from 'zod'

const settingsSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgresql:// address' }),
  JWT_SECRET: z.string().min(32, 'must have at least 32 characters'),
  PORT: z.coerce.number().int().positive().default(3000),
  STORE_TIME_ZONE: z.string().default('Asia/Damascus'),
})

export type Settings = z.infer<typeof settingsSchema>

export function readSettings(): Settings {
  const result = settingsSchema.safeParse(process.env)
  if (result.success) return result.data

  const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
  console.error(`The settings in .env are not complete:\n${problems.join('\n')}`)
  process.exit(1)
}
