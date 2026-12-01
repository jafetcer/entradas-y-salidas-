// Preview deployments must not migrate the production database.
if (process.env.VERCEL_ENV === "production") {
  await import("./migrate");
}
