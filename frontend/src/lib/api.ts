const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api";
export const apiUrl = (path: string) => `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
