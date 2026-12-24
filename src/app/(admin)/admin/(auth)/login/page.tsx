import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/components/admin/auth/login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>Manage your wedding, guests and replies.</CardDescription>
      </CardHeader>
      <CardContent>
        {/* The form reads ?callbackUrl, which is only known at request time. */}
        <Suspense>
          <LoginForm />
        </Suspense>
      </CardContent>
    </Card>
  );
}
