import { redirect } from "next/navigation";

/* /menu = halaman menu pelanggan (sama dengan /home).
   Query seperti ?qrToken=... ikut dibawa. */
export default async function MenuRedirect({ searchParams }) {
  const params = new URLSearchParams(await searchParams).toString();
  redirect(params ? `/home?${params}` : "/home");
}
