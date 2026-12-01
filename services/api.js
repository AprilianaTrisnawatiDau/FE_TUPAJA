const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem("token", token);
  else localStorage.removeItem("token");
}

export function getCustomerSession() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("warungTupaja_session");
}

export function setCustomerSession(sessionToken) {
  if (typeof window === "undefined") return;
  if (sessionToken) localStorage.setItem("warungTupaja_session", sessionToken);
  else localStorage.removeItem("warungTupaja_session");
}

export async function apiFetch(endpoint, options = {}) {
  if (!API_BASE_URL) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL belum diatur di .env.local");
  }

  const token = getToken();
  const session = getCustomerSession();

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      // Auth admin (JWT bearer) — otomatis ke semua request jika token ada
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // Session pelanggan (QR) — dipakai endpoint publik
      ...(session ? { "x-customer-session": session } : {}),
      // Lewat proxy /backend (ngrok): lewati halaman peringatan ngrok.
      // Aman dari CORS karena browser hanya memanggil server Next sendiri.
      ...(API_BASE_URL?.startsWith("/") ? { "ngrok-skip-browser-warning": "true" } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";
  const result = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (response.ok && typeof result === "string" && result.trim().startsWith("<")) {
    throw new Error("Server tidak membalas data JSON (backend/ngrok mungkin mati).");
  }

  if (!response.ok) {
    // Token admin tidak valid/kadaluarsa -> hapus supaya kembali ke login
    // BE membalas 401 (tanpa token) atau 403 (token salah/kedaluwarsa)
    if ((response.status === 401 || response.status === 403) && token && endpoint.startsWith("/admin")) {
      setToken(null);
      if (typeof window !== "undefined") window.location.replace("/login");
    }
    // Warung sedang tutup (BE: 403 "Warung sedang tutup...") -> bukan sesi berakhir
    const pesanBE = typeof result === "object" && typeof result?.message === "string" ? result.message : "";
    if (response.status === 403 && /tutup/i.test(pesanBE) && !endpoint.startsWith("/admin")) {
      const err = new Error(pesanBE);
      err.warungTutup = true;
      throw err;
    }
    // Session pelanggan berakhir (BE menutup session setelah semua pesanan Selesai/Batal)
    const sesiBerakhir =
      (response.status === 401 || response.status === 403) &&
      session &&
      !endpoint.startsWith("/admin") &&
      !endpoint.startsWith("/auth") && // login admin salah -> bukan sesi pelanggan berakhir
      !endpoint.startsWith("/sessions?");
    if (sesiBerakhir) {
      setCustomerSession(null);
      // selain di halaman Detail Pesanan, langsung buat session baru lewat splash
      if (typeof window !== "undefined" && !["/tracking", "/splash"].includes(window.location.pathname)) {
        window.location.replace("/splash");
      }
      const err = new Error("Sesi pelanggan sudah berakhir");
      err.sesiBerakhir = true;
      throw err;
    }
    const message =
      typeof result === "object" && result?.message
        ? typeof result.message === "string"
          ? result.message
          : JSON.stringify(result.message)
        : `Request gagal (${response.status})`;
    throw new Error(message);
  }

  return result;
}
