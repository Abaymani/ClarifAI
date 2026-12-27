import { LoginForm } from "@/app/login-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { studentLoginOpen } from "@/lib/session/student-login";
import { sv } from "@/lib/sv";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const submitted = (await searchParams).submitted;
  const receipt =
    submitted === "1"
      ? sv.session.submittedSuccess
      : submitted === "no-gemini"
        ? sv.session.noGeminiSuccess
        : null;
  const open = studentLoginOpen();

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 p-6">
      {receipt ? (
        <Alert>
          <AlertDescription>{receipt}</AlertDescription>
        </Alert>
      ) : null}
      {open ? null : (
        <Alert>
          <AlertDescription>{sv.login.closed}</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <h1 className="font-heading text-2xl leading-snug font-medium">
            {sv.login.title}
          </h1>
          <CardDescription>{sv.login.intro}</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm closed={!open} />
        </CardContent>
      </Card>
    </main>
  );
}
