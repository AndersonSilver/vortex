import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLogin } from "../hooks/useAuth";
import { extractErrorMessage } from "../lib/api-client";
import { takeReturn } from "../lib/return-to";
import { AuthField, AuthScreen } from "./auth/AuthScreen";

export function LoginPage() {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(query.has("googleError") ? "Não deu para entrar com o Google. Tente de novo ou use o e-mail." : null);

  const submit = () => {
    setError(null);
    login.mutate(
      { email, password },
      {
        onSuccess: (data) => navigate(takeReturn(data.user)),
        onError: (problem) => setError(extractErrorMessage(problem, "E-mail ou senha inválidos.")),
      },
    );
  };

  return (
    <AuthScreen
      title="Que bom te ver"
      lead={(piece, download, free) => (download && free ? "Para baixar, entre na sua conta. Se ainda não tem uma, crie: o primeiro arquivo é grátis, sem cartão." : download ? "Para baixar, entre na sua conta. Você volta direto para a sua peça." : piece ? `Entre e volte direto para a sua peça: ${piece}.` : "Seus desenhos, seus créditos e seus arquivos .3mf estão te esperando.")}
      google="Entrar com Google"
      action="Entrar"
      busy={login.isPending}
      error={error}
      onSubmit={submit}
      other={{ ask: "Ainda não tem conta?", label: "Criar conta", to: "/cadastrar" }}
    >
      <AuthField label="E-mail" type="email" autoComplete="email" value={email} onChange={setEmail} />
      <AuthField label="Senha" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
    </AuthScreen>
  );
}
