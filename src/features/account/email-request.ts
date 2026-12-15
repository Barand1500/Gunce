import "server-only";
import { randomUUID } from "node:crypto";
import { isDemo } from "@/server/auth/auth";
import { demo } from "@/server/auth/demo";
import { db } from "@/server/db";

/*
 * E-posta değişikliği isteği: giriş adresini kişi kendisi değiştiremez; patrona bildirim düşer.
 * Bildirim, güvenlik bildirimleriyle aynı yere yazılır (demo belleği / Notification tablosu).
 * Aynı kişiden 24 saat içinde okunmamış bir istek varsa yenisi eklenmez, o güncellenir.
 */

const TYPE = "REQUEST";
const WINDOW_MS = 24 * 60 * 60 * 1000;

export type EmailRequest = { userId: string; name: string; current: string; next: string; note?: string };

function content(r: EmailRequest) {
  return {
    title: `${r.name} giriş e-postasını değiştirmek istiyor`,
    body: `${r.current} → ${r.next}${r.note ? ` · “${r.note}”` : ""}`,
    href: `/ekip/${r.userId}`,
  };
}

/** İstek kime gider: şirketin patronları */
async function ownerIds(): Promise<string[]> {
  if (isDemo) {
    const d = demo();
    await d.ready;
    const users = d.db.user as Record<string, unknown>[];
    return users.filter((u) => u.role === "OWNER" && u.isActive !== false).map((u) => String(u.id));
  }
  const rows = await db().user.findMany({ where: { role: "OWNER", isActive: true }, select: { id: true } });
  return rows.map((r) => r.id);
}

/** Patronlara bildirimi yazar; kaç kişiye gittiğini döner */
export async function sendEmailRequest(r: EmailRequest): Promise<number> {
  const owners = (await ownerIds()).filter((id) => id !== r.userId);
  if (!owners.length) return 0;
  const now = new Date();
  const c = content(r);

  if (isDemo) {
    const list = demo().notifications;
    for (const ownerId of owners) {
      const i = list.findIndex(
        (n) => n.userId === ownerId && n.type === TYPE && n.href === c.href && now.getTime() - n.createdAt.getTime() < WINDOW_MS,
      );
      if (i >= 0) list.splice(i, 1);
      list.unshift({ id: randomUUID(), userId: ownerId, type: TYPE, ...c, createdAt: now });
    }
    if (list.length > 300) list.length = 300;
    return owners.length;
  }

  const prisma = db();
  for (const ownerId of owners) {
    const prev = await prisma.notification.findFirst({
      where: { userId: ownerId, type: TYPE, href: c.href, readAt: null, createdAt: { gte: new Date(now.getTime() - WINDOW_MS) } },
    });
    if (prev) await prisma.notification.update({ where: { id: prev.id }, data: { ...c, createdAt: now } });
    else await prisma.notification.create({ data: { id: randomUUID(), userId: ownerId, type: TYPE, ...c, createdAt: now } });
  }
  return owners.length;
}
