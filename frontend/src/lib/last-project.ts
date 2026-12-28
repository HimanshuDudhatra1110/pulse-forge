// Remembers which project was open. A pid is safe to keep in the browser.
const KEY = "lastProject";

export const readLastProject = () => localStorage.getItem(KEY);
export const saveLastProject = (pid: string) => localStorage.setItem(KEY, pid);
