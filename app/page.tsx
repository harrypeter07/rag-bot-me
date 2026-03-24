import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function Home() {
  // Check if user is authenticated
  const cookieStore = await cookies();
  const authToken = cookieStore.get("auth-token");

  // Redirect based on auth status
  if (authToken) {
    redirect("/dashboard");
  } else {
    redirect("/login");
  }
}
