export const channels = ["email"] as const;

export type Channel = (typeof channels)[number];
