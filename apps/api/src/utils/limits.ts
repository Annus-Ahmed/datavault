export const snapshotLimit = () =>
  Math.max(2, Math.min(20, Number(process.env.MAX_SNAPSHOTS) || 20));
export const jobLimit = () =>
  Math.max(10, Math.min(100, Number(process.env.MAX_WORKSPACE_JOBS) || 100));
