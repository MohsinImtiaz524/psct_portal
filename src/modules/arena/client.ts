export class ArenaLoadError extends Error {
  constructor(public status: number) { super("Could not load Learning Arena."); }
}

export function retryArenaOverview(count: number, error: Error) {
  return !(error instanceof ArenaLoadError && error.status < 500) && count < 1;
}
