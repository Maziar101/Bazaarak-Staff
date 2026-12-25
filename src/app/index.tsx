import { Redirect } from "expo-router";
import Login from "@/components/login";
import { useSession } from "@/providers/app-providers";

export default function Entry() {
  const state = useSession();
  if (state.status === "active") {
    return (
      <Redirect
        href={state.user.role === "courier" ? "/courier" : "/support"}
      />
    );
  }
  return <Login />;
}
