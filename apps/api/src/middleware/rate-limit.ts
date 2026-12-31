import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../utils/async-handler";

/**
 * IP de quem chamou. Em produção a API fica atrás do Caddy, que escreve o IP real no fim do
 * X-Forwarded-For; o começo da lista vem do cliente e pode ser inventado, por isso não é usado.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const list = (Array.isArray(forwarded) ? forwarded.join(",") : (forwarded ?? ""))
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return list[list.length - 1] ?? req.socket.remoteAddress ?? "desconhecido";
}

/**
 * Limite simples por IP, guardado na memória do processo. Serve para rota pública que grava no
 * banco não virar alvo de enxurrada. A API roda em um container só, então memória basta.
 */
export function rateLimit({ windowMs, max, message }: { windowMs: number; max: number; message: string }) {
  const hits = new Map<string, number[]>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const now = Date.now();
    const ip = clientIp(req);
    const recent = (hits.get(ip) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= max) {
      throw new HttpError(429, message);
    }
    recent.push(now);
    hits.set(ip, recent);
    // Faxina ocasional para o mapa não crescer com IPs que nunca mais voltaram.
    if (hits.size > 5000) {
      for (const [key, times] of hits) {
        if (times.every((time) => now - time >= windowMs)) hits.delete(key);
      }
    }
    next();
  };
}
