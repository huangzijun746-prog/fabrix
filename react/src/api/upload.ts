const API_BASE = import.meta.env.VITE_API_BASE ?? "/api/v1";

function getToken(): string | null {
  try {
    const raw = localStorage.getItem("fabrix-auth");
    if (!raw) return null;
    return (JSON.parse(raw) as { state?: { token?: string } })?.state?.token ?? null;
  } catch {
    return null;
  }
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);

  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/v1/upload/image`, {
    method: "POST",
    headers,
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "上传失败" }));
    throw new Error((err as any).message ?? "上传失败");
  }

  const json = (await res.json()) as { data?: { url: string } };
  return json.data?.url ?? "";
}
