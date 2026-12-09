export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.NODE_ENV !== "production") {
    const { seedDemoData } = await import("./db/seed");
    await seedDemoData();
  }
  const { startHousekeeping } = await import("./lib/housekeeping");
  startHousekeeping();
}
