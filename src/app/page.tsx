import { redirect } from "next/navigation";
import { APP_ROUTES } from "@/lib/constants";

export default function RootPage() {
  redirect(APP_ROUTES.dashboard);
}
