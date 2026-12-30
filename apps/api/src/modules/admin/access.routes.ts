import { Router } from "express";
import type { AccountAccessDTO } from "@vortex/shared";
import { AppDataSource } from "../../config/data-source";
import { User } from "../../entities";
import { requireAuth, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { preparePanel } from "../panel/panel-defaults";

/** Tela Acessos: o admin libera ou tira o painel próprio de quem já tem conta no site. */
export const accessRouter = Router();
accessRouter.use(requireAuth, requireRole("admin"));

const userRepo = () => AppDataSource.getRepository(User);

function toAccessDTO(user: User): AccountAccessDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    panelEnabledAt: user.panelEnabledAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

async function getUserOrFail(id: string): Promise<User> {
  const user = await userRepo().findOneBy({ id });
  if (!user) throw new HttpError(404, "Conta não encontrada.");
  return user;
}

async function enablePanel(user: User): Promise<void> {
  await preparePanel(user.id);
  user.panelEnabledAt = user.panelEnabledAt ?? new Date();
}

accessRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const users = await userRepo().find({ order: { createdAt: "DESC" } });
    res.json(users.map(toAccessDTO));
  }),
);

accessRouter.post(
  "/:id/panel",
  asyncHandler(async (req, res) => {
    const user = await getUserOrFail(req.params.id);
    if (user.role === "admin") {
      throw new HttpError(400, "Essa conta é admin da loja e já vê tudo. Tire o admin dela para dar um painel próprio.");
    }
    await enablePanel(user);
    await userRepo().save(user);
    res.json(toAccessDTO(user));
  }),
);

accessRouter.delete(
  "/:id/panel",
  asyncHandler(async (req, res) => {
    const user = await getUserOrFail(req.params.id);
    // Só fecha a porta: os dados continuam lá e voltam se o acesso for liberado de novo.
    user.panelEnabledAt = null;
    await userRepo().save(user);
    res.json(toAccessDTO(user));
  }),
);

/** Troca o admin da loja por um painel próprio, vazio. */
accessRouter.delete(
  "/:id/admin",
  asyncHandler(async (req, res) => {
    if (req.params.id === req.auth!.userId) {
      throw new HttpError(400, "Você não pode tirar o próprio admin.");
    }
    const user = await getUserOrFail(req.params.id);
    if (user.role !== "admin") {
      throw new HttpError(400, "Essa conta não é admin.");
    }
    await enablePanel(user);
    user.role = "customer";
    await userRepo().save(user);
    res.json(toAccessDTO(user));
  }),
);
