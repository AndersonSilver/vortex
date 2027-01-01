import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRegister } from "../hooks/useAuth";
import { extractErrorMessage } from "../lib/api-client";
import { takeReturn } from "../lib/return-to";
import { AuthField, AuthScreen } from "./auth/AuthScreen";

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useRegister();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    register.mutate(
      { name, email, password },
      {
        onSuccess: (data) => navigate(takeReturn(data.user)),
        onError: (problem) => setError(extractErrorMessage(problem, "Não foi possível criar sua conta.")),
      },
    );
  };

  return (
    <AuthScreen
      title="Crie a sua conta"
      lead={(piece, download, free) => (download && free ? "Seu primeiro arquivo é grátis, sem cartão. Crie a conta e volte direto para a sua peça." : download ? "Para baixar, crie a sua conta. É rápido, e você volta direto para a sua peça." : piece ? `É rápido, e você volta direto para a sua peça: ${piece}.` : free ? "Seu primeiro arquivo é grátis, sem cartão. Os desenhos ficam guardados na Estante." : "Guarde seus desenhos na Estante e baixe o .3mf pronto para imprimir.")}
      google="Continuar com Google"
      action="Criar conta"
      busy={register.isPending}
      error={error}
      onSubmit={submit}
      other={{ ask: "Já tem conta?", label: "Entrar", to: "/entrar" }}
    >
      <AuthField label="Nome" autoComplete="name" value={name} onChange={setName} />
      <AuthField label="E-mail" type="email" autoComplete="email" value={email} onChange={setEmail} />
      <AuthField label="Senha" type="password" autoComplete="new-password" minLength={8} hint="Pelo menos 8 caracteres." value={password} onChange={setPassword} />
    </AuthScreen>
  );
}
