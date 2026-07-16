import { nanoid } from "nanoid";
import { prisma } from "@/lib/db";
import { getChallenge } from "@/lib/content";
import { hashFlag, makeFlag } from "@/lib/security";
import { runnerToken, runnerUrl } from "@/lib/env";

const INSTANCE_TTL_MS = 30 * 60 * 1000;
const MAX_ACTIVE_INSTANCES = 2;

export async function startLab(userId: string, slug: string) {
  const challenge = getChallenge(slug);
  if (!challenge) throw new Error("Unknown challenge");

  const activeCount = await prisma.labInstance.count({
    where: { userId, stoppedAt: null, expiresAt: { gt: new Date() } }
  });
  if (activeCount >= MAX_ACTIVE_INSTANCES) {
    throw new Error("You already have two running labs. Stop one before starting another.");
  }

  const flag = makeFlag();
  const id = nanoid(12);
  const expiresAt = new Date(Date.now() + INSTANCE_TTL_MS);
  const proxyPath = `/lab/${id}`;

  const instance = await prisma.labInstance.create({
    data: {
      id,
      userId,
      slug,
      flagHash: hashFlag(flag),
      proxyPath,
      expiresAt,
      status: "starting"
    }
  });

  try {
    const runnerResponse = await fetch(`${runnerUrl()}/instances`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${runnerToken()}`
      },
      body: JSON.stringify({
        id,
        slug,
        flag,
        ttlSeconds: INSTANCE_TTL_MS / 1000
      })
    });

    if (!runnerResponse.ok) {
      throw new Error(await runnerResponse.text());
    }

    const body = (await runnerResponse.json()) as { containerId: string };
    return prisma.labInstance.update({
      where: { id },
      data: { status: "running", containerId: body.containerId }
    });
  } catch (error) {
    await prisma.labInstance.update({
      where: { id },
      data: { status: "failed", stoppedAt: new Date() }
    });
    throw error;
  }
}

export async function stopLab(userId: string, instanceId: string) {
  const instance = await prisma.labInstance.findFirst({
    where: { id: instanceId, userId }
  });
  if (!instance) throw new Error("Lab not found");

  await fetch(`${runnerUrl()}/instances/${instanceId}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${runnerToken()}` }
  }).catch(() => undefined);

  return prisma.labInstance.update({
    where: { id: instanceId },
    data: { status: "stopped", stoppedAt: new Date() }
  });
}

export async function stopAnyLab(instanceId: string) {
  const instance = await prisma.labInstance.findUnique({
    where: { id: instanceId }
  });
  if (!instance) throw new Error("Lab not found");

  await fetch(`${runnerUrl()}/instances/${instanceId}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${runnerToken()}` }
  }).catch(() => undefined);

  return prisma.labInstance.update({
    where: { id: instanceId },
    data: { status: "stopped", stoppedAt: new Date() }
  });
}
