import { redirect } from "next/navigation";

/* Alamat utama "/" dibuka pelanggan -> splash -> menu.
   Query (misalnya ?qr=TB-2 dari QR meja) ikut dibawa ke splash.
   Admin masuk lewat /login. */
export default async function Home({ searchParams }) {
  const params = new URLSearchParams(await searchParams).toString();
  redirect(params ? `/splash?${params}` : "/splash");
}
